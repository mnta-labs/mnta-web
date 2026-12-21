import { Suspense } from "react";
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

  const { data: projects } = await supabase
    .from("projects")
    .select("id, slug, title, project_key, status")
    .order("sort_order", { ascending: true });

  return (
    <AdminSidebar
      email={session.email}
      fullName={session.fullName}
      role={session.role}
      projects={projects ?? []}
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
