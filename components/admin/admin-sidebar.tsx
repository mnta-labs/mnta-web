"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  Briefcase,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  FolderKanban,
  HardDrive,
  Image as ImageIcon,
  Inbox,
  Landmark,
  LayoutDashboard,
  Layers,
  LogOut,
  Megaphone,
  Menu,
  Settings,
  ShieldCheck,
  UserCircle,
  Users,
  X,
  ExternalLink,
} from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";
import { NotificationBell } from "@/components/admin/notification-bell";
import { ThemeToggle } from "@/components/theme-toggle";
import { logoutAction } from "@/app/admin/actions";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import type { WorkspaceNotificationRow, WorkspaceRole } from "@/types/content";

export interface SidebarProjectItem {
  id: string;
  slug: string;
  title: string;
  project_key: string | null;
  status: string;
}

interface AdminSidebarProps {
  userId: string;
  email: string;
  fullName: string;
  role: WorkspaceRole;
  sessionExpiresAt?: number | null;
  projects: SidebarProjectItem[];
  initialNotifications: WorkspaceNotificationRow[];
  children: React.ReactNode;
}

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: WorkspaceRole[];
  exact?: boolean;
}

const WORKSPACE_NAV: NavItem[] = [
  {
    href: "/admin",
    label: "Overview",
    icon: LayoutDashboard,
    roles: ["admin"],
    exact: true,
  },
  {
    href: "/admin/workspace",
    label: "Workspace",
    icon: FolderKanban,
    roles: ["admin", "pm", "member"],
    exact: true,
  },
  {
    href: "/admin/drive",
    label: "Studio Drive",
    icon: HardDrive,
    roles: ["admin", "pm", "member"],
  },
  {
    href: "/admin/content-calendar",
    label: "Content Calendar",
    icon: CalendarDays,
    roles: ["admin", "pm", "member"],
  },
  {
    href: "/admin/meetings",
    label: "Meetings",
    icon: Megaphone,
    roles: ["admin", "pm", "member"],
  },
];

const OPERATIONS_NAV: NavItem[] = [
  {
    href: "/admin/project",
    label: "Projects",
    icon: Briefcase,
    roles: ["admin", "pm"],
  },
  {
    href: "/admin/funding",
    label: "Funding",
    icon: Landmark,
    roles: ["admin", "pm"],
  },
];

const ADMIN_CMS_NAV: NavItem[] = [
  {
    href: "/admin/accounts",
    label: "Accounts & Roles",
    icon: ShieldCheck,
    roles: ["admin"],
  },
  {
    href: "/admin/security",
    label: "Security & Logs",
    icon: Activity,
    roles: ["admin"],
  },
  {
    href: "/admin/tim",
    label: "Team",
    icon: Users,
    roles: ["admin"],
  },
  {
    href: "/admin/layanan",
    label: "Services",
    icon: Layers,
    roles: ["admin"],
  },
  {
    href: "/admin/images",
    label: "Images",
    icon: ImageIcon,
    roles: ["admin"],
  },
  {
    href: "/admin/pengaturan",
    label: "Settings",
    icon: Settings,
    roles: ["admin"],
  },
  {
    href: "/admin/pesan",
    label: "Inbox",
    icon: Inbox,
    roles: ["admin"],
  },
];

const ROLE_BADGE_STYLES: Record<WorkspaceRole, string> = {
  admin: "border-[var(--brand-mark)] text-[var(--brand-mark)]",
  pm: "border-amber-500/60 text-amber-600 dark:text-amber-400",
  member: "border-[var(--border)] text-[var(--fg-muted)]",
};

export function AdminSidebar({
  userId,
  email,
  fullName,
  role,
  sessionExpiresAt,
  projects,
  initialNotifications,
  children,
}: AdminSidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [remainingText, setRemainingText] = useState<string | null>(null);

  useEffect(() => {
    if (!sessionExpiresAt) return;

    let cancelled = false;
    const forceExpire = async () => {
      if (cancelled) return;
      try {
        const supabase = createBrowserSupabaseClient();
        await supabase.auth.signOut();
      } catch {
        // Ignore signOut errors; server proxy also enforces expiry
      }
      router.replace("/admin/login?reason=session_expired");
      router.refresh();
    };

    const updateCountdown = () => {
      const diff = sessionExpiresAt - Date.now();
      if (diff <= 0) {
        void forceExpire();
        return false;
      }
      const totalMins = Math.floor(diff / 60000);
      const hrs = Math.floor(totalMins / 60);
      const mins = totalMins % 60;
      setRemainingText(`${hrs}h ${mins}m`);
      return true;
    };

    if (!updateCountdown()) return;
    const interval = setInterval(() => {
      if (!updateCountdown()) {
        clearInterval(interval);
      }
    }, 60_000);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [sessionExpiresAt, router]);

  function isActive(item: NavItem) {
    if (item.exact) return pathname === item.href;
    return pathname === item.href || pathname.startsWith(`${item.href}/`);
  }

  function renderNavGroup(title: string, items: NavItem[]) {
    const visible = items.filter((item) => item.roles.includes(role));
    if (visible.length === 0) return null;

    return (
      <div className="space-y-1">
        {!collapsed && (
          <p className="px-3 pb-1 pt-3 font-mono text-[10px] uppercase tracking-widest text-[var(--fg-muted)]">
            {title}
          </p>
        )}
        {visible.map((item) => {
          const Icon = item.icon;
          const active = isActive(item);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              title={collapsed ? item.label : undefined}
              className={cn(
                "flex items-center gap-2.5 rounded-[2px] px-3 py-2 text-xs font-medium transition-colors",
                active
                  ? "bg-[var(--fg)] text-[var(--bg)]"
                  : "text-[var(--fg-muted)] hover:bg-[var(--surface)] hover:text-[var(--fg)]",
                collapsed && "justify-center px-2",
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              {!collapsed && <span className="truncate">{item.label}</span>}
            </Link>
          );
        })}
      </div>
    );
  }

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-[var(--bg-subtle)]">
      <div>
        {/* Brand Header */}
        <div className="flex h-14 items-center justify-between border-b border-[var(--border)] px-3">
          <Link
            href={role === "admin" ? "/admin" : "/admin/workspace"}
            className="flex items-center gap-2 overflow-hidden"
            onClick={() => setMobileOpen(false)}
          >
            <BrandLogo variant="auto" className="h-4 shrink-0" />
            {!collapsed && (
              <span className="truncate font-mono text-[11px] text-[var(--fg-muted)]">
                / studio
              </span>
            )}
          </Link>

          <div className="flex items-center gap-1.5">
            {!collapsed && (
              <NotificationBell
                userId={userId}
                initialNotifications={initialNotifications}
                align="left"
              />
            )}
            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              className="hidden rounded-[2px] p-1 text-[var(--fg-muted)] hover:bg-[var(--surface)] hover:text-[var(--fg)] lg:inline-flex cursor-pointer"
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
              {collapsed ? (
                <ChevronRight className="h-4 w-4" />
              ) : (
                <ChevronLeft className="h-4 w-4" />
              )}
            </button>
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-[2px] p-1 text-[var(--fg-muted)] hover:text-[var(--fg)] lg:hidden cursor-pointer"
            aria-label="Close sidebar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Navigation */}
        <nav aria-label="Workspace sidebar" className="space-y-2 p-2.5">
          {renderNavGroup("Workspace", WORKSPACE_NAV)}

          {/* Active Projects quick links */}
          {projects.length > 0 && !collapsed && (
            <div className="space-y-1">
              <p className="px-3 pb-1 pt-3 font-mono text-[10px] uppercase tracking-widest text-[var(--fg-muted)]">
                Projects Board
              </p>
              {projects.slice(0, 8).map((p) => {
                const href = `/admin/workspace/${p.slug}`;
                const active = pathname === href;
                return (
                  <Link
                    key={p.id}
                    href={href}
                    onClick={() => setMobileOpen(false)}
                    className={cn(
                      "flex items-center justify-between gap-2 rounded-[2px] px-3 py-1.5 text-xs transition-colors",
                      active
                        ? "bg-[var(--surface)] font-medium text-[var(--fg)] border-l-2 border-[var(--brand-mark)]"
                        : "text-[var(--fg-muted)] hover:bg-[var(--surface)] hover:text-[var(--fg)]",
                    )}
                  >
                    <span className="truncate">{p.title}</span>
                    <span className="shrink-0 font-mono text-[10px] uppercase opacity-70">
                      {p.project_key || p.slug.slice(0, 3)}
                    </span>
                  </Link>
                );
              })}
            </div>
          )}

          {renderNavGroup("Operations", OPERATIONS_NAV)}
          {renderNavGroup("CMS & Admin", ADMIN_CMS_NAV)}
        </nav>
      </div>

      {/* Footer user & controls */}
      <div className="border-t border-[var(--border)] p-3 space-y-2.5">
        {!collapsed ? (
          <Link
            href="/admin/profile"
            onClick={() => setMobileOpen(false)}
            className={cn(
              "block rounded-[2px] border bg-[var(--surface)] p-2.5 transition-colors hover:border-[var(--brand-mark)]",
              pathname === "/admin/profile"
                ? "border-[var(--brand-mark)]"
                : "border-[var(--border)]",
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="truncate text-xs font-medium text-[var(--fg)]">{fullName}</span>
              <span
                className={cn(
                  "shrink-0 rounded-[2px] border px-1.5 py-0.5 font-mono text-[10px] uppercase",
                  ROLE_BADGE_STYLES[role],
                )}
              >
                {role}
              </span>
            </div>
            <p className="mt-0.5 truncate font-mono text-[10px] text-[var(--fg-muted)]">{email}</p>
          </Link>
        ) : (
          <Link
            href="/admin/profile"
            title={`${fullName} (${role}) — My Profile`}
            className={cn(
              "flex items-center justify-center rounded-[2px] border bg-[var(--surface)] p-1.5 transition-colors hover:border-[var(--brand-mark)]",
              pathname === "/admin/profile"
                ? "border-[var(--brand-mark)] text-[var(--fg)]"
                : "border-[var(--border)] text-[var(--fg-muted)]",
            )}
          >
            <UserCircle className="h-4 w-4" />
          </Link>
        )}

        <div
          className={cn(
            "flex items-center gap-1.5",
            collapsed ? "flex-col" : "justify-between",
          )}
        >
          <div className="flex items-center gap-1.5">
            <Link
              href="/"
              target="_blank"
              title="View Public Site"
              className="inline-flex items-center gap-1 rounded-[2px] border border-[var(--border)] bg-[var(--surface)] px-2 py-1.5 text-[11px] text-[var(--fg-muted)] hover:border-[var(--brand-mark)] hover:text-[var(--fg)]"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              {!collapsed && <span>Site</span>}
            </Link>
            <ThemeToggle />
          </div>

          <form action={logoutAction}>
            <button
              type="submit"
              title="Sign Out"
              className="inline-flex items-center gap-1 rounded-[2px] border border-[var(--border)] bg-[var(--surface)] px-2 py-1.5 text-[11px] text-[var(--fg-muted)] hover:border-[var(--brand-mark)] hover:text-[var(--fg)] cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              {!collapsed && <span>Out</span>}
            </button>
          </form>
        </div>
        {!collapsed && remainingText && (
          <p className="font-mono text-[10px] text-[var(--fg-muted)]">
            Auto-logout in {remainingText}
          </p>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[var(--bg)] text-[var(--fg)]">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          "hidden shrink-0 border-r border-[var(--border)] lg:block sticky top-0 h-screen overflow-y-auto transition-[width] duration-200",
          collapsed ? "w-16" : "w-64",
        )}
      >
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setMobileOpen(false)}
            aria-hidden
          />
          <aside className="relative z-10 h-full w-64 border-r border-[var(--border)] overflow-y-auto">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Top Bar */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-[var(--border)] bg-[var(--bg)] px-4 lg:hidden">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-[2px] border border-[var(--border)] p-1.5 text-[var(--fg)] cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <BrandLogo variant="auto" className="h-4" />
          </div>
          <div className="flex items-center gap-2">
            <NotificationBell
              userId={userId}
              initialNotifications={initialNotifications}
              align="right"
            />
            <span
              className={cn(
                "rounded-[2px] border px-1.5 py-0.5 font-mono text-[10px] uppercase",
                ROLE_BADGE_STYLES[role],
              )}
            >
              {role}
            </span>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-8 sm:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
