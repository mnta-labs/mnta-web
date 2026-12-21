import { Suspense } from "react";
import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { BrandLogo } from "@/components/brand-logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { logoutAction } from "@/app/admin/actions";

export const metadata = {
  title: "Admin — MNTA",
  robots: { index: false, follow: false },
};

const ADMIN_NAV = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/project", label: "Projects" },
  { href: "/admin/tim", label: "Team" },
  { href: "/admin/layanan", label: "Services" },
  { href: "/admin/funding", label: "Funding" },
  { href: "/admin/images", label: "Images" },
  { href: "/admin/pengaturan", label: "Settings" },
  { href: "/admin/pesan", label: "Inbox" },
];

async function AdminShell({ children }: { children: React.ReactNode }) {
  const user = await requireAdmin();

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--fg)]">
      <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--bg)]">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-5 sm:px-8">
          <div className="flex items-center gap-4">
            <Link href="/admin" className="flex items-center gap-2" aria-label="MNTA Admin">
              <BrandLogo variant="auto" className="h-5" />
            </Link>
            <span className="font-mono text-xs text-[var(--fg-muted)]">/ admin</span>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden font-mono text-xs text-[var(--fg-muted)] sm:inline">
              {user.email}
            </span>
            <Link
              href="/"
              target="_blank"
              className="rounded-[2px] border border-[var(--border)] px-2.5 py-1 text-xs hover:border-[var(--brand-mark)]"
            >
              View Site
            </Link>
            <ThemeToggle />
            <form action={logoutAction}>
              <button
                type="submit"
                className="rounded-[2px] border border-[var(--border)] px-2.5 py-1 text-xs hover:border-[var(--brand-mark)] cursor-pointer"
              >
                Sign Out
              </button>
            </form>
          </div>
        </div>

        <nav aria-label="Admin navigation" className="border-t border-[var(--border)] bg-[var(--bg-subtle)]">
          <div className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-5 sm:px-8">
            {ADMIN_NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="whitespace-nowrap border-b-2 border-transparent px-3 py-2.5 text-xs font-medium text-[var(--fg-muted)] transition-colors hover:border-[var(--brand-mark)] hover:text-[var(--fg)]"
              >
                {item.label}
              </Link>
            ))}
          </div>
        </nav>
      </header>

      <main className="mx-auto max-w-6xl px-5 py-8 sm:px-8">{children}</main>
    </div>
  );
}

export default function AdminDashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[var(--bg)] font-mono text-xs text-[var(--fg-muted)]">
          Loading admin panel...
        </div>
      }
    >
      <AdminShell>{children}</AdminShell>
    </Suspense>
  );
}
