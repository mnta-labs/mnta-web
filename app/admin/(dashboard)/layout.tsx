import { Suspense } from "react";
import { ensureRecentLoginLogged } from "@/lib/audit";
import { requireWorkspaceUser } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { AdminSidebar } from "@/components/admin/admin-sidebar";

export const metadata = {
  title: "Workspace — MNTA",
  robots: { index: false, follow: false },
};

async function AdminShell({ children }: { children: React.ReactNode }) {
  const session = await requireWorkspaceUser();
  const supabase = await createServerSupabaseClient();

  const [{ data: projects }, { data: notifications }] = await Promise.all([
    supabase
      .from("projects")
      .select("id, slug, title, project_key, status")
      .order("sort_order", { ascending: true }),
    supabase
      .from("workspace_notifications")
      .select("*")
      .eq("recipient_id", session.user.id)
      .order("created_at", { ascending: false })
      .limit(30),
    ensureRecentLoginLogged({
      userId: session.user.id,
      email: session.email,
      role: session.role,
    }),
  ]);

  return (
    <AdminSidebar
      userId={session.user.id}
      email={session.email}
      fullName={session.fullName}
      role={session.role}
      sessionExpiresAt={session.sessionExpiresAt}
      projects={projects ?? []}
      initialNotifications={notifications ?? []}
    >
      {children}
    </AdminSidebar>
  );
}

export default function AdminDashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[var(--bg)] font-mono text-xs text-[var(--fg-muted)]">
          Loading workspace...
        </div>
      }
    >
      <AdminShell>{children}</AdminShell>
    </Suspense>
  );
}
