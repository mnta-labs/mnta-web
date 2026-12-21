import { requireAdmin } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { AccountsManager } from "@/components/admin/accounts-manager";

export default async function AdminAccountsPage() {
  const user = await requireAdmin();
  const supabase = await createServerSupabaseClient();

  const [{ data: accounts }, { data: teamMembers }] = await Promise.all([
    supabase.from("workspace_users").select("*").order("created_at", { ascending: true }),
    supabase.from("team_members").select("id, name, role").order("sort_order", { ascending: true }),
  ]);

  return (
    <AccountsManager
      initialAccounts={accounts ?? []}
      teamMembers={teamMembers ?? []}
      currentUserId={user.id}
    />
  );
}
