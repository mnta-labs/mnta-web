import { requireWorkspaceUser } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { ProfileManager } from "@/components/admin/profile-manager";

export default async function AdminProfilePage() {
  const session = await requireWorkspaceUser();
  const supabase = await createServerSupabaseClient();

  const [{ data: wsUser }, { data: linkedTeamMember }] = await Promise.all([
    supabase
      .from("workspace_users")
      .select("full_name, avatar_path, team_member_id")
      .eq("user_id", session.user.id)
      .maybeSingle(),
    session.teamMemberId
      ? supabase
          .from("team_members")
          .select("*")
          .eq("id", session.teamMemberId)
          .maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  return (
    <ProfileManager
      email={session.email}
      role={session.role}
      fullName={wsUser?.full_name || session.fullName}
      avatarPath={wsUser?.avatar_path ?? null}
      linkedTeamMember={linkedTeamMember ?? null}
    />
  );
}
