import { requireAdmin } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { SecurityLogsViewer } from "@/components/admin/security-logs-viewer";

export default async function AdminSecurityLogsPage() {
  await requireAdmin();
  const supabase = await createServerSupabaseClient();

  const [{ data: loginLogs, error: loginError }, { data: auditLogs, error: auditError }] =
    await Promise.all([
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

  const errorBanner = loginError?.message || auditError?.message || null;

  return (
    <div className="space-y-4">
      {errorBanner && (
        <div className="border-l-2 border-[var(--brand-mark)] bg-[var(--surface)] px-4 py-3 text-xs">
          <strong>Database error:</strong> {errorBanner}
        </div>
      )}
      <SecurityLogsViewer loginLogs={loginLogs ?? []} auditLogs={auditLogs ?? []} />
    </div>
  );
}
