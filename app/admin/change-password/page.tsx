import { Suspense } from "react";
import { requireWorkspaceUser } from "@/lib/auth";
import { BrandLogo } from "@/components/brand-logo";
import { ChangePasswordForm } from "./change-password-form";

export const metadata = {
  title: "Set New Password — MNTA",
  robots: { index: false, follow: false },
};

async function ChangePasswordShell() {
  const session = await requireWorkspaceUser({ allowPasswordChangePage: true });

  return (
    <main className="flex min-h-screen flex-col justify-between bg-[var(--bg)] px-5 py-10 sm:px-8">
      <div className="mx-auto w-full max-w-sm">
        <BrandLogo variant="auto" priority />
      </div>

      <div className="mx-auto w-full max-w-sm rounded-[2px] border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8">
        <p className="font-mono text-xs uppercase tracking-widest text-[var(--fg-muted)]">
          First-Time Sign In
        </p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">Set your password</h1>
        <p className="mt-1 text-sm text-[var(--fg-muted)]">
          Signed in as <span className="font-mono text-xs text-[var(--fg)]">{session.email}</span>.
          Please replace the temporary password before entering the workspace.
        </p>

        <ChangePasswordForm role={session.role} />
      </div>

      <div className="mx-auto w-full max-w-sm" />
    </main>
  );
}

export default function ChangePasswordPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[var(--bg)] font-mono text-xs text-[var(--fg-muted)]">
          Loading...
        </div>
      }
    >
      <ChangePasswordShell />
    </Suspense>
  );
}
