import { createServerSupabaseClient } from "@/lib/supabase/server";
import { TeamManager } from "@/components/admin/team-manager";

export default async function AdminTeamPage() {
  const supabase = await createServerSupabaseClient();
  const { data: members } = await supabase
    .from("team_members")
    .select("*")
    .order("sort_order", { ascending: true });

  return <TeamManager initialMembers={members ?? []} />;
}
