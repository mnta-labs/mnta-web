export const SESSION_MAX_AGE_SECONDS = 12 * 60 * 60; // 12 hours
export const SESSION_MAX_AGE_MS = SESSION_MAX_AGE_SECONDS * 1000;
export const TRUSTED_DEVICE_MAX_AGE_SECONDS = 14 * 24 * 60 * 60; // 14 days

export const SESSION_GUARD_COOKIE = "mnta_session_guard";
export const TRUSTED_DEVICE_COOKIE = "mnta_trusted_device";
export const POW_DIFFICULTY_PREFIX = "000";
export const POW_CHALLENGE_TTL_MS = 5 * 60 * 1000; // 5 minutes

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]!);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function fromBase64Url(str: string): Uint8Array {
  const padded = str.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((str.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function getMasterSecret(): string {
  const secret =
    process.env.SESSION_SIGNING_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.CONTACT_IP_SALT;
  if (secret) return secret;
  if (process.env.NODE_ENV !== "production") {
    return `mnta-dev-secret-${process.env.NEXT_PUBLIC_SUPABASE_URL ?? "local"}`;
  }
  throw new Error("Missing server signing secret (SESSION_SIGNING_SECRET / SUPABASE_SERVICE_ROLE_KEY).");
}

async function deriveHmacKey(purpose: string): Promise<CryptoKey> {
  const raw = `${purpose}:${getMasterSecret()}`;
  const digest = await globalThis.crypto.subtle.digest("SHA-256", encoder.encode(raw));
  return globalThis.crypto.subtle.importKey(
    "raw",
    digest,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
}

export async function sha256Hex(input: string): Promise<string> {
  const digest = await globalThis.crypto.subtle.digest("SHA-256", encoder.encode(input));
  const bytes = new Uint8Array(digest);
  let hex = "";
  for (let i = 0; i < bytes.length; i += 1) {
    hex += bytes[i]!.toString(16).padStart(2, "0");
  }
  return hex;
}

export async function hashUserAgent(userAgent: string | null | undefined): Promise<string> {
  const normalized = (userAgent ?? "unknown").trim().slice(0, 256) || "unknown";
  const full = await sha256Hex(`ua:${normalized}`);
  return full.slice(0, 16);
}

export async function signPayload<T>(payload: T, purpose: string): Promise<string> {
  const key = await deriveHmacKey(purpose);
  const body = toBase64Url(encoder.encode(JSON.stringify(payload)));
  const sigBuf = await globalThis.crypto.subtle.sign("HMAC", key, encoder.encode(body));
  const sig = toBase64Url(new Uint8Array(sigBuf));
  return `${body}.${sig}`;
}

export async function verifySignedPayload<T>(token: string, purpose: string): Promise<T | null> {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  if (!body || !sig) return null;

  try {
    const key = await deriveHmacKey(purpose);
    const sigBytes = fromBase64Url(sig);
    const valid = await globalThis.crypto.subtle.verify(
      "HMAC",
      key,
      sigBytes.buffer.slice(sigBytes.byteOffset, sigBytes.byteOffset + sigBytes.byteLength) as ArrayBuffer,
      encoder.encode(body),
    );
    if (!valid) return null;
    const json = decoder.decode(fromBase64Url(body));
    return JSON.parse(json) as T;
  } catch {
    return null;
  }
}

export interface SessionGuardPayload {
  uid: string;
  ua: string;
  iat: number;
  exp: number;
}

export async function createSessionGuardToken(
  uid: string,
  uaHash: string,
): Promise<{ token: string; exp: number }> {
  const iat = Date.now();
  const exp = iat + SESSION_MAX_AGE_MS;
  const token = await signPayload<SessionGuardPayload>(
    { uid, ua: uaHash, iat, exp },
    "session-guard-v1",
  );
  return { token, exp };
}

export async function verifySessionGuardToken(
  token: string | undefined,
  uid: string,
  uaHash: string,
): Promise<{ valid: boolean; exp?: number; reason?: string }> {
  if (!token) {
    return { valid: false, reason: "missing" };
  }
  const payload = await verifySignedPayload<SessionGuardPayload>(token, "session-guard-v1");
  if (!payload) {
    return { valid: false, reason: "invalid_signature" };
  }
  if (payload.uid !== uid) {
    return { valid: false, reason: "uid_mismatch" };
  }
  if (payload.ua !== uaHash) {
    return { valid: false, reason: "device_mismatch" };
  }
  if (Date.now() >= payload.exp) {
    return { valid: false, reason: "expired" };
  }
  return { valid: true, exp: payload.exp };
}

export interface TrustedDevicePayload {
  email: string;
  ua: string;
  iat: number;
  exp: number;
}

export async function createTrustedDeviceToken(email: string, uaHash: string): Promise<string> {
  const iat = Date.now();
  const exp = iat + TRUSTED_DEVICE_MAX_AGE_SECONDS * 1000;
  return signPayload<TrustedDevicePayload>(
    { email, ua: uaHash, iat, exp },
    "trusted-device-v1",
  );
}

export async function verifyTrustedDeviceToken(
  token: string | undefined,
  uaHash: string,
): Promise<TrustedDevicePayload | null> {
  if (!token) return null;
  const payload = await verifySignedPayload<TrustedDevicePayload>(token, "trusted-device-v1");
  if (!payload) return null;
  if (payload.ua !== uaHash) return null;
  if (Date.now() >= payload.exp) return null;
  return payload;
}

export interface PowChallengePayload {
  c: string;
  iat: number;
}

export async function createPowChallenge(): Promise<{
  challenge: string;
  issuedAt: number;
  sig: string;
}> {
  const random = new Uint8Array(16);
  globalThis.crypto.getRandomValues(random);
  let challenge = "";
  for (let i = 0; i < random.length; i += 1) {
    challenge += random[i]!.toString(16).padStart(2, "0");
  }
  const issuedAt = Date.now();
  const signed = await signPayload<PowChallengePayload>({ c: challenge, iat: issuedAt }, "pow-v1");
  const sig = signed.split(".")[1] ?? "";
  return { challenge, issuedAt, sig };
}

export async function verifyPowChallengeAndSolution(params: {
  challenge: string;
  issuedAt: number;
  sig: string;
  nonce: string;
}): Promise<boolean> {
  if (!params.challenge || !params.sig || !params.nonce) return false;
  if (Date.now() - params.issuedAt > POW_CHALLENGE_TTL_MS) return false;

  const body = toBase64Url(
    encoder.encode(JSON.stringify({ c: params.challenge, iat: params.issuedAt })),
  );
  const verified = await verifySignedPayload<PowChallengePayload>(`${body}.${params.sig}`, "pow-v1");
  if (!verified || verified.c !== params.challenge || verified.iat !== params.issuedAt) {
    return false;
  }

  const hash = await sha256Hex(`${params.challenge}:${params.nonce}`);
  return hash.startsWith(POW_DIFFICULTY_PREFIX);
}
