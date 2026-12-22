import { requireAdmin } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { SecurityLogsViewer } from "@/components/admin/security-logs-viewer";

export default async function AdminSecurityLogsPage() {
  await requireAdmin();
  const supabase = await createServerSupabaseClient();

  const [{ data: loginLogs }, { data: auditLogs }] = await Promise.all([
    supabase
      .from("workspace_login_logs")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(100),
    supabase
      .from("workspace_audit_logs")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(200),
  ]);

  return <SecurityLogsViewer loginLogs={loginLogs ?? []} auditLogs={auditLogs ?? []} />;
}
