import Link from "next/link";
import { BrandLogo } from "@/components/brand-logo";
import { LoginForm } from "./login-form";

export const metadata = {
  title: "Admin Sign In",
  robots: { index: false, follow: false },
};

export default function AdminLoginPage() {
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
          Use an admin account registered in Supabase Auth.
        </p>

        <LoginForm />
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
