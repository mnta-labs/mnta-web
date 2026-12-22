import { requireWorkspaceUser } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { ContentCalendar } from "@/components/admin/content-calendar";

export default async function AdminContentCalendarPage() {
  const session = await requireWorkspaceUser();
  const supabase = await createServerSupabaseClient();

  const [{ data: items }, { data: projects }, { data: workspaceUsers }] = await Promise.all([
    supabase
      .from("content_calendar_items")
      .select("*")
      .order("scheduled_date", { ascending: true })
      .order("scheduled_time", { ascending: true }),
    supabase
      .from("projects")
      .select("id, title, slug")
      .order("sort_order", { ascending: true }),
    supabase
      .from("workspace_users")
      .select("*")
      .eq("is_active", true)
      .order("full_name", { ascending: true }),
  ]);

  return (
    <ContentCalendar
      initialItems={items ?? []}
      projects={projects ?? []}
      workspaceUsers={workspaceUsers ?? []}
      currentUser={{ id: session.user.id, role: session.role, fullName: session.fullName }}
    />
  );
}
