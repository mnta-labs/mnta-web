"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, ShieldCheck } from "lucide-react";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { recordLoginEventAction } from "@/app/admin/workspace-actions";
import {
  establishSessionSecurityAction,
  forgetTrustedDeviceAction,
  issueLoginChallengeAction,
  recordFailedLoginAttemptAction,
  verifyPreLoginSecurityAction,
} from "@/app/admin/login/security-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface LoginFormProps {
  trustedEmail?: string | null;
  initialNotice?: { type: "error" | "ok"; text: string } | null;
}

interface SolvedPow {
  challenge: string;
  issuedAt: number;
  sig: string;
  nonce: string;
}

async function solveSha256Pow(challenge: string, prefix = "000"): Promise<string> {
  const encoder = new TextEncoder();
  let nonce = 0;
  while (nonce < 500_000) {
    const candidate = nonce.toString(36);
    const digest = await window.crypto.subtle.digest(
      "SHA-256",
      encoder.encode(`${challenge}:${candidate}`),
    );
    const bytes = new Uint8Array(digest);
    const hexStart =
      bytes[0]!.toString(16).padStart(2, "0") + bytes[1]!.toString(16).padStart(2, "0");
    if (hexStart.startsWith(prefix)) {
      return candidate;
    }
    nonce += 1;
    if (nonce % 500 === 0) {
      await new Promise((r) => setTimeout(r, 0));
    }
  }
  throw new Error("Could not complete security proof.");
}

export function LoginForm({ trustedEmail = null, initialNotice = null }: LoginFormProps) {
  const router = useRouter();
  const [mode, setMode] = useState<"password" | "magic">("password");
  const [email, setEmail] = useState(trustedEmail ?? "");
  const [hasTrustedDevice, setHasTrustedDevice] = useState(Boolean(trustedEmail));
  const [rememberDevice, setRememberDevice] = useState(Boolean(trustedEmail));
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [powState, setPowState] = useState<"idle" | "verifying" | "verified">("idle");
  const [solvedPow, setSolvedPow] = useState<SolvedPow | null>(null);
  const [message, setMessage] = useState<{ type: "error" | "ok"; text: string } | null>(
    initialNotice,
  );

  async function handleHumanCheckToggle() {
    if (powState === "verifying") return;
    if (powState === "verified") {
      setPowState("idle");
      setSolvedPow(null);
      return;
    }
    setPowState("verifying");
    setMessage(null);
    try {
      const challengeData = await issueLoginChallengeAction();
      const nonce = await solveSha256Pow(challengeData.challenge, "000");
      setSolvedPow({
        challenge: challengeData.challenge,
        issuedAt: challengeData.issuedAt,
        sig: challengeData.sig,
        nonce,
      });
      setPowState("verified");
    } catch {
      setPowState("idle");
      setSolvedPow(null);
      setMessage({ type: "error", text: "Failed to run cryptographic check. Try again." });
    }
  }

  async function handleForgetDevice() {
    await forgetTrustedDeviceAction();
    setHasTrustedDevice(false);
    setRememberDevice(false);
    setEmail("");
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);

    if (powState !== "verified" || !solvedPow) {
      setMessage({
        type: "error",
        text: "Please check the human verification box first.",
      });
      return;
    }

    setLoading(true);

    try {
      const cleanEmail = email.trim();
      const preCheck = await verifyPreLoginSecurityAction({
        email: cleanEmail,
        challenge: solvedPow.challenge,
        issuedAt: solvedPow.issuedAt,
        sig: solvedPow.sig,
        nonce: solvedPow.nonce,
      });

      // Consume the PoW challenge on every attempt
      setPowState("idle");
      setSolvedPow(null);

      if (!preCheck.ok) {
        setMessage({ type: "error", text: preCheck.message ?? "Security check failed." });
        return;
      }

      const supabase = createBrowserSupabaseClient();

      if (mode === "password") {
        const { error } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });
        if (error) {
          const { lockedSeconds } = await recordFailedLoginAttemptAction(cleanEmail);
          setMessage({
            type: "error",
            text:
              lockedSeconds > 0
                ? `Invalid credentials. Account temporarily locked for ${Math.ceil(lockedSeconds / 60)} minutes.`
                : error.message || "Invalid email or password.",
          });
          return;
        }
        const { data: userData } = await supabase.auth.getUser();
        const uid = userData.user?.id;

        let allowed = false;
        let mustChange = false;
        let role: string | null = null;

        if (uid) {
          const { data: wsUser, error: wsErr } = await supabase
            .from("workspace_users")
            .select("role, is_active, must_change_password")
            .eq("user_id", uid)
            .maybeSingle();

          if (!wsErr && wsUser) {
            allowed = wsUser.is_active;
            mustChange = wsUser.must_change_password;
            role = wsUser.role;
          } else {
            const { data: isAdmin } = await supabase.rpc("is_admin");
            allowed = Boolean(isAdmin);
            role = isAdmin ? "admin" : null;
          }
        }

        if (!allowed) {
          await supabase.auth.signOut();
          setMessage({ type: "error", text: "This account does not have workspace access." });
          return;
        }

        await establishSessionSecurityAction({ rememberDevice });

        try {
          await recordLoginEventAction("password");
        } catch {
          // Never block sign-in if login logging fails
        }

        if (mustChange) {
          router.push("/admin/change-password");
          router.refresh();
          return;
        }

        router.push(role === "admin" ? "/admin" : "/admin/workspace");
        router.refresh();
      } else {
        const redirectTo = `${window.location.origin}/auth/callback?next=/admin`;
        const { error } = await supabase.auth.signInWithOtp({
          email: cleanEmail,
          options: { emailRedirectTo: redirectTo, shouldCreateUser: false },
        });
        if (error) {
          setMessage({ type: "error", text: error.message });
          return;
        }
        setMessage({ type: "ok", text: "Sign-in link sent to your email." });
      }
    } catch {
      setMessage({ type: "error", text: "An error occurred while signing in." });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mt-6">
      {hasTrustedDevice && (
        <div className="mb-4 flex items-center justify-between gap-2 rounded-[2px] border border-emerald-500/40 bg-emerald-500/5 px-3 py-2 text-[11px]">
          <span className="flex items-center gap-1.5 font-mono text-emerald-500">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
            Trusted Device · Quick Login
          </span>
          <button
            type="button"
            onClick={handleForgetDevice}
            className="font-mono text-[10px] text-[var(--fg-muted)] underline hover:text-[var(--fg)] cursor-pointer"
          >
            Forget
          </button>
        </div>
      )}

      <div className="mb-5 grid grid-cols-2 border border-[var(--border)]">
        <button
          type="button"
          onClick={() => {
            setMode("password");
            setMessage(null);
          }}
          className={`py-2 text-xs font-medium transition-colors cursor-pointer ${
            mode === "password"
              ? "bg-[var(--fg)] text-[var(--bg)]"
              : "bg-transparent text-[var(--fg-muted)] hover:text-[var(--fg)]"
          }`}
        >
          Password
        </button>
        <button
          type="button"
          onClick={() => {
            setMode("magic");
            setMessage(null);
          }}
          className={`py-2 text-xs font-medium transition-colors cursor-pointer ${
            mode === "magic"
              ? "bg-[var(--fg)] text-[var(--bg)]"
              : "bg-transparent text-[var(--fg-muted)] hover:text-[var(--fg)]"
          }`}
        >
          Magic Link
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="admin-email" className="block text-xs font-medium">
            Email
          </label>
          <Input
            id="admin-email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="admin@mnta.studio"
            className="mt-1.5"
          />
        </div>

        {mode === "password" && (
          <div>
            <label htmlFor="admin-password" className="block text-xs font-medium">
              Password
            </label>
            <Input
              id="admin-password"
              type="password"
              required
              minLength={6}
              autoComplete="current-password"
              autoFocus={hasTrustedDevice}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="mt-1.5"
            />
          </div>
        )}

        {/* Quick Login: Trust this device */}
        <label className="flex items-center gap-2 text-xs text-[var(--fg-muted)] cursor-pointer select-none">
          <input
            type="checkbox"
            checked={rememberDevice}
            onChange={(e) => setRememberDevice(e.target.checked)}
            className="h-3.5 w-3.5 accent-[var(--brand-mark)] cursor-pointer"
          />
          <span>Remember this device (Quick Login)</span>
        </label>

        {/* Cryptographic Human Verification (SHA-256 Proof-of-Work) */}
        <button
          type="button"
          onClick={handleHumanCheckToggle}
          disabled={powState === "verifying"}
          className={`flex w-full items-center justify-between rounded-[2px] border px-3 py-2.5 text-left text-xs transition-colors cursor-pointer ${
            powState === "verified"
              ? "border-emerald-500/50 bg-emerald-500/5"
              : "border-[var(--border)] bg-[var(--bg)] hover:border-[var(--fg-muted)]"
          }`}
        >
          <span className="flex items-center gap-2.5">
            <span
              className={`flex h-4 w-4 items-center justify-center rounded-[2px] border ${
                powState === "verified"
                  ? "border-emerald-500 bg-emerald-500 text-white"
                  : "border-[var(--fg-muted)]"
              }`}
            >
              {powState === "verifying" && <Loader2 className="h-3 w-3 animate-spin" />}
              {powState === "verified" && <Check className="h-3 w-3" />}
            </span>
            <span className="font-medium">
              {powState === "verifying"
                ? "Verifying browser proof..."
                : powState === "verified"
                  ? "Verified human"
                  : "Verify you are human"}
            </span>
          </span>
          <span className="font-mono text-[10px] text-[var(--fg-muted)]">SHA-256 PoW</span>
        </button>

        {message && (
          <p
            role="status"
            className={`border-l-2 pl-3 text-xs ${
              message.type === "error" ? "border-[var(--brand-mark)]" : "border-[var(--fg)]"
            }`}
          >
            {message.text}
          </p>
        )}

        <Button
          type="submit"
          disabled={loading || powState === "verifying"}
          className="w-full"
        >
          {loading ? "Signing in..." : mode === "password" ? "Sign In" : "Send Magic Link"}
        </Button>

        <p className="text-center font-mono text-[10px] text-[var(--fg-muted)]">
          Auto-logout every 12 hours · HMAC-SHA256 &amp; device-bound
        </p>
      </form>
    </div>
  );
}
