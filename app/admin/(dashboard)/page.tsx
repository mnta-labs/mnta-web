import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export default async function AdminOverviewPage() {
  await requireAdmin();
  const supabase = await createServerSupabaseClient();

  const [
    { count: projectCount },
    { count: ongoingCount },
    { count: teamCount },
    { count: unreadCount },
  ] = await Promise.all([
    supabase.from("projects").select("id", { count: "exact", head: true }),
    supabase.from("projects").select("id", { count: "exact", head: true }).eq("status", "ongoing"),
    supabase.from("team_members").select("id", { count: "exact", head: true }).eq("is_active", true),
    supabase.from("contact_messages").select("id", { count: "exact", head: true }).eq("is_read", false),
  ]);

  const stats = [
    { label: "Total Projects", value: projectCount ?? 0, href: "/admin/project" },
    { label: "Ongoing", value: ongoingCount ?? 0, href: "/admin/project" },
    { label: "Active Team", value: teamCount ?? 0, href: "/admin/tim" },
    { label: "Unread Messages", value: unreadCount ?? 0, href: "/admin/pesan" },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Overview</h1>
        <p className="mt-1 text-sm text-[var(--fg-muted)]">
          Manage MNTA public content, team photos, and project progress.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((item) => (
          <Link
            key={item.label}
            href={item.href}
            className="rounded-[2px] border border-[var(--border)] bg-[var(--surface)] p-5 transition-colors hover:border-[var(--brand-mark)]"
          >
            <p className="font-mono text-xs text-[var(--fg-muted)]">{item.label}</p>
            <p className="mt-3 font-mono text-3xl font-medium tabular-nums">{item.value}</p>
          </Link>
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Link
          href="/admin/project"
          className="rounded-[2px] border border-[var(--border)] p-5 hover:border-[var(--brand-mark)]"
        >
          <p className="text-sm font-medium">Update project progress &amp; gallery</p>
          <p className="mt-1 text-xs text-[var(--fg-muted)]">
            Adjust completion percentage, status, thumbnails, and gallery media.
          </p>
        </Link>
        <Link
          href="/admin/tim"
          className="rounded-[2px] border border-[var(--border)] p-5 hover:border-[var(--brand-mark)]"
        >
          <p className="text-sm font-medium">Manage team &amp; portraits</p>
          <p className="mt-1 text-xs text-[var(--fg-muted)]">
            Upload portraits to Supabase Storage, edit roles, or toggle active status.
          </p>
        </Link>
      </div>
    </div>
  );
}
