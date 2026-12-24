import { requireWorkspaceUser } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { MeetingsManager } from "@/components/admin/meetings-manager";

export default async function AdminMeetingsPage() {
  const session = await requireWorkspaceUser();
  const supabase = await createServerSupabaseClient();

  const [{ data: meetings }, { data: workspaceUsers }, { data: projects }] = await Promise.all([
    supabase
      .from("workspace_meetings")
      .select("*")
      .order("meeting_date", { ascending: false })
      .order("start_time", { ascending: false })
      .limit(100),
    supabase
      .from("workspace_users")
      .select("*")
      .eq("is_active", true)
      .order("full_name", { ascending: true }),
    supabase
      .from("projects")
      .select("id, title, project_key")
      .order("sort_order", { ascending: true }),
  ]);

  return (
    <MeetingsManager
      initialMeetings={meetings ?? []}
      workspaceUsers={workspaceUsers ?? []}
      projects={projects ?? []}
      currentUser={{
        id: session.user.id,
        role: session.role,
        fullName: session.fullName,
      }}
    />
  );
}
