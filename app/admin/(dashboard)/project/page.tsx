import { requirePmOrAdmin } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { ProjectManager, type AdminProjectItem } from "@/components/admin/project-manager";

export default async function AdminProjectsPage() {
  await requirePmOrAdmin();
  const supabase = await createServerSupabaseClient();

  const [{ data: projects }, { data: techRows }, { data: memberLinks }, { data: mediaRows }, { data: allMembers }] =
    await Promise.all([
      supabase.from("projects").select("*").order("sort_order", { ascending: true }),
      supabase.from("project_tech").select("project_id, label"),
      supabase.from("project_members").select("project_id, member_id"),
      supabase.from("project_media").select("*").order("sort_order", { ascending: true }),
      supabase.from("team_members").select("id, name, role").order("sort_order", { ascending: true }),
    ]);

  const enriched: AdminProjectItem[] = (projects ?? []).map((p) => ({
    ...p,
    tech: (techRows ?? []).filter((t) => t.project_id === p.id).map((t) => t.label),
    memberIds: (memberLinks ?? []).filter((m) => m.project_id === p.id).map((m) => m.member_id),
    media: (mediaRows ?? []).filter((m) => m.project_id === p.id),
  }));

  return <ProjectManager initialProjects={enriched} teamMembers={allMembers ?? []} />;
}
