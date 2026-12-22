import { requireWorkspaceUser } from "@/lib/auth";
import { isR2Configured } from "@/lib/r2";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { StudioDrive } from "@/components/admin/studio-drive";

export default async function AdminDrivePage() {
  const session = await requireWorkspaceUser();
  const supabase = await createServerSupabaseClient();

  const [{ data: items }, { data: workspaceUsers }] = await Promise.all([
    supabase
      .from("drive_items")
      .select("*")
      .order("item_type", { ascending: false })
      .order("name", { ascending: true }),
    supabase
      .from("workspace_users")
      .select("*")
      .eq("is_active", true)
      .order("full_name", { ascending: true }),
  ]);

  return (
    <StudioDrive
      initialItems={items ?? []}
      workspaceUsers={workspaceUsers ?? []}
      currentUser={{ id: session.user.id, role: session.role, fullName: session.fullName }}
      r2Enabled={isR2Configured()}
    />
  );
}
