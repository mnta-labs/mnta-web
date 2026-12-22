"use server";

import { cookies, headers } from "next/headers";
import { logAuditEvent } from "@/lib/audit";
import {
  createPowChallenge,
  createSessionGuardToken,
  createTrustedDeviceToken,
  hashUserAgent,
  POW_CHALLENGE_TTL_MS,
  SESSION_GUARD_COOKIE,
  SESSION_MAX_AGE_SECONDS,
  sha256Hex,
  TRUSTED_DEVICE_COOKIE,
  TRUSTED_DEVICE_MAX_AGE_SECONDS,
  verifyPowChallengeAndSolution,
} from "@/lib/security-crypto";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const MAX_FAILED_ATTEMPTS = 5;
const FAILED_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
const LOCKOUT_MS = 5 * 60 * 1000; // 5 minutes

interface RateLimitEntry {
  count: number;
  firstAt: number;
  lockedUntil: number;
}

const failedAttemptsStore = new Map<string, RateLimitEntry>();
const usedChallengeStore = new Map<string, number>();

function cleanupStores(now: number) {
  if (usedChallengeStore.size > 500) {
    for (const [k, exp] of usedChallengeStore.entries()) {
      if (now > exp) usedChallengeStore.delete(k);
    }
  }
  if (failedAttemptsStore.size > 500) {
    for (const [k, entry] of failedAttemptsStore.entries()) {
      if (now - entry.firstAt > FAILED_WINDOW_MS && now > entry.lockedUntil) {
        failedAttemptsStore.delete(k);
      }
    }
  }
}

async function getClientIpAndUa(): Promise<{ ip: string; ua: string }> {
  const hdrs = await headers();
  const forwarded = hdrs.get("x-forwarded-for");
  const ip = forwarded?.split(",")[0]?.trim() || hdrs.get("x-real-ip") || "unknown";
  const ua = hdrs.get("user-agent") || "unknown";
  return { ip, ua };
}

export async function issueLoginChallengeAction() {
  return createPowChallenge();
}

export async function verifyPreLoginSecurityAction(input: {
  email: string;
  challenge: string;
  issuedAt: number;
  sig: string;
  nonce: string;
}): Promise<{ ok: boolean; message?: string }> {
  const now = Date.now();
  cleanupStores(now);

  const { ip } = await getClientIpAndUa();
  const cleanEmail = input.email.trim().toLowerCase();
  const rateKey = await sha256Hex(`rl:${cleanEmail}:${ip}`);
  const existing = failedAttemptsStore.get(rateKey);

  if (existing && existing.lockedUntil > now) {
    const secs = Math.ceil((existing.lockedUntil - now) / 1000);
    return {
      ok: false,
      message: `Too many failed attempts. Please wait ${secs}s before trying again.`,
    };
  }

  // Prevent replay of the same cryptographic challenge
  if (usedChallengeStore.has(input.challenge)) {
    return {
      ok: false,
      message: "Verification challenge already used. Please check the verification box again.",
    };
  }

  const powOk = await verifyPowChallengeAndSolution({
    challenge: input.challenge,
    issuedAt: input.issuedAt,
    sig: input.sig,
    nonce: input.nonce,
  });

  if (!powOk) {
    return {
      ok: false,
      message: "Security verification failed or expired. Please check the verification box again.",
    };
  }

  usedChallengeStore.set(input.challenge, now + POW_CHALLENGE_TTL_MS);
  return { ok: true };
}

export async function recordFailedLoginAttemptAction(email: string): Promise<{ lockedSeconds: number }> {
  const now = Date.now();
  const { ip } = await getClientIpAndUa();
  const cleanEmail = email.trim().toLowerCase();
  const rateKey = await sha256Hex(`rl:${cleanEmail}:${ip}`);
  const current = failedAttemptsStore.get(rateKey);

  if (!current || now - current.firstAt > FAILED_WINDOW_MS) {
    failedAttemptsStore.set(rateKey, { count: 1, firstAt: now, lockedUntil: 0 });
    return { lockedSeconds: 0 };
  }

  const nextCount = current.count + 1;
  const lockedUntil = nextCount >= MAX_FAILED_ATTEMPTS ? now + LOCKOUT_MS : 0;
  failedAttemptsStore.set(rateKey, {
    count: nextCount,
    firstAt: current.firstAt,
    lockedUntil,
  });

  if (lockedUntil > 0) {
    await logAuditEvent({
      actorId: null,
      actorEmail: cleanEmail,
      actorName: cleanEmail,
      actorRole: "unknown",
      action: "auth.rate_limited",
      entityType: "auth",
      entityId: rateKey.slice(0, 12),
      summary: `Temporary 5m login lockout triggered for ${cleanEmail} after ${nextCount} failed attempts`,
    });
    return { lockedSeconds: Math.ceil(LOCKOUT_MS / 1000) };
  }

  return { lockedSeconds: 0 };
}

export async function establishSessionSecurityAction(options: {
  rememberDevice: boolean;
  accessToken?: string;
}): Promise<{ ok: boolean; expiresAt?: number }> {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = options.accessToken
    ? await supabase.auth.getUser(options.accessToken)
    : await supabase.auth.getUser();

  if (!user) {
    return { ok: false };
  }

  const { ip, ua } = await getClientIpAndUa();
  const uaHash = await hashUserAgent(ua);
  const { token, exp } = await createSessionGuardToken(user.id, uaHash);

  const cookieStore = await cookies();
  const isProd = process.env.NODE_ENV === "production";

  cookieStore.set(SESSION_GUARD_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isProd,
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });

  const cleanEmail = (user.email ?? "").trim().toLowerCase();
  if (cleanEmail) {
    const rateKey = await sha256Hex(`rl:${cleanEmail}:${ip}`);
    failedAttemptsStore.delete(rateKey);
  }

  if (options.rememberDevice && cleanEmail) {
    const trustedToken = await createTrustedDeviceToken(cleanEmail, uaHash);
    cookieStore.set(TRUSTED_DEVICE_COOKIE, trustedToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: isProd,
      path: "/",
      maxAge: TRUSTED_DEVICE_MAX_AGE_SECONDS,
    });
  } else {
    cookieStore.delete(TRUSTED_DEVICE_COOKIE);
  }

  return { ok: true, expiresAt: exp };
}

export async function forgetTrustedDeviceAction(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(TRUSTED_DEVICE_COOKIE);
}
