import { Suspense } from "react";
import { cookies, headers } from "next/headers";
import Link from "next/link";
import { BrandLogo } from "@/components/brand-logo";
import {
  hashUserAgent,
  TRUSTED_DEVICE_COOKIE,
  verifyTrustedDeviceToken,
} from "@/lib/security-crypto";
import { LoginForm } from "./login-form";

export const metadata = {
  title: "Admin Sign In",
  robots: { index: false, follow: false },
};

async function LoginContent({
  searchParams,
}: {
  searchParams: Promise<{ reason?: string; error?: string }>;
}) {
  const [cookieStore, hdrs, resolvedParams] = await Promise.all([
    cookies(),
    headers(),
    searchParams,
  ]);
  const uaHash = await hashUserAgent(hdrs.get("user-agent"));
  const trustedToken = cookieStore.get(TRUSTED_DEVICE_COOKIE)?.value;
  const trusted = await verifyTrustedDeviceToken(trustedToken, uaHash);

  let initialNotice: { type: "error" | "ok"; text: string } | null = null;
  if (resolvedParams.reason === "session_expired") {
    initialNotice = {
      type: "error",
      text: "Your 12-hour security session expired or device changed. Please sign in again.",
    };
  } else if (resolvedParams.error === "auth") {
    initialNotice = {
      type: "error",
      text: "Authentication failed or link expired. Please try signing in again.",
    };
  }

  return <LoginForm trustedEmail={trusted?.email ?? null} initialNotice={initialNotice} />;
}

export default function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ reason?: string; error?: string }>;
}) {
  return (
    <main className="flex min-h-screen flex-col justify-between bg-[var(--bg)] px-5 py-10 sm:px-8">
      <div className="mx-auto w-full max-w-sm">
        <Link href="/" className="inline-block" aria-label="Back to home">
          <BrandLogo variant="auto" priority />
        </Link>
      </div>

      <div className="mx-auto w-full max-w-sm rounded-[2px] border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8">
        <p className="font-mono text-xs uppercase tracking-widest text-[var(--fg-muted)]">
          Admin Panel
        </p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">Sign in to MNTA</h1>
        <p className="mt-1 text-sm text-[var(--fg-muted)]">
          Protected with HMAC-SHA256 session binding &amp; 12h auto-logout.
        </p>

        <Suspense
          fallback={
            <div className="mt-6 py-8 text-center font-mono text-xs text-[var(--fg-muted)]">
              Initializing security check...
            </div>
          }
        >
          <LoginContent searchParams={searchParams} />
        </Suspense>
      </div>

      <div className="mx-auto w-full max-w-sm">
        <Link
          href="/"
          className="font-mono text-xs text-[var(--fg-muted)] hover:text-[var(--fg)]"
        >
          &larr; Back to public site
        </Link>
      </div>
    </main>
  );
}
