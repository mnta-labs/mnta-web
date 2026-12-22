import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  Coins,
  FolderKanban,
  HardDrive,
  Inbox,
  Layers,
  Settings,
  ShieldCheck,
  UserCog,
  Users,
} from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";

function formatBytes(bytes: number): string {
  if (bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const idx = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / 1024 ** idx;
  return `${value >= 10 || idx === 0 ? Math.round(value) : value.toFixed(1)} ${units[idx]}`;
}

function formatShortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatRelativeTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const diffMs = Date.now() - date.getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

export default async function AdminOverviewPage() {
  const session = await requireAdmin();
  const supabase = await createServerSupabaseClient();

  const [
    projectsRes,
    issuesRes,
    teamCountRes,
    workspaceUsersCountRes,
    unreadCountRes,
    recentMessagesRes,
    milestonesRes,
    contentItemsRes,
    driveFilesRes,
    auditLogsRes,
  ] = await Promise.all([
    supabase
      .from("projects")
      .select("id, slug, title, project_key, status, progress, is_published, category")
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: false }),
    supabase
      .from("project_issues")
      .select("id, project_id, state, priority, issue_type"),
    supabase.from("team_members").select("id", { count: "exact", head: true }).eq("is_active", true),
    supabase.from("workspace_users").select("id", { count: "exact", head: true }).eq("is_active", true),
    supabase.from("contact_messages").select("id", { count: "exact", head: true }).eq("is_read", false),
    supabase
      .from("contact_messages")
      .select("id, name, email, message, is_read, created_at")
      .order("created_at", { ascending: false })
      .limit(4),
    supabase
      .from("funding_milestones")
      .select("id, title, target_date, progress, status")
      .neq("status", "completed")
      .order("target_date", { ascending: true })
      .limit(5),
    supabase
      .from("content_calendar_items")
      .select("id, title, platform, status, scheduled_date, campaign_name")
      .neq("status", "published")
      .order("scheduled_date", { ascending: true })
      .limit(5),
    supabase
      .from("drive_items")
      .select("id, size_bytes, item_type")
      .eq("item_type", "file"),
    supabase
      .from("workspace_audit_logs")
      .select("id, actor_name, actor_role, action, summary, created_at")
      .order("created_at", { ascending: false })
      .limit(6),
  ]);

  const projects = projectsRes.data ?? [];
  const issues = issuesRes.data ?? [];
  const recentMessages = recentMessagesRes.data ?? [];
  const upcomingMilestones = milestonesRes.data ?? [];
  const upcomingContent = contentItemsRes.data ?? [];
  const driveFiles = driveFilesRes.data ?? [];
  const auditLogs = auditLogsRes.data ?? [];

  const ongoingCount = projects.filter((p) => p.status === "ongoing").length;
  const publishedCount = projects.filter((p) => p.is_published).length;

  const openIssues = issues.filter((i) => i.state !== "done" && i.state !== "cancelled");
  const urgentIssuesCount = openIssues.filter(
    (i) => i.priority === "urgent" || i.issue_type === "incident",
  ).length;
  const doneIssuesCount = issues.filter((i) => i.state === "done").length;

  const issueCountByProject = new Map<string, { open: number; total: number }>();
  for (const issue of issues) {
    const entry = issueCountByProject.get(issue.project_id) ?? { open: 0, total: 0 };
    entry.total += 1;
    if (issue.state !== "done" && issue.state !== "cancelled") {
      entry.open += 1;
    }
    issueCountByProject.set(issue.project_id, entry);
  }

  const issueStateBreakdown = [
    { key: "backlog", label: "Backlog", color: "bg-neutral-500" },
    { key: "todo", label: "Todo", color: "bg-sky-500" },
    { key: "in_progress", label: "In Progress", color: "bg-amber-500" },
    { key: "in_review", label: "In Review", color: "bg-violet-500" },
    { key: "done", label: "Done", color: "bg-emerald-500" },
  ].map((st) => ({
    ...st,
    count: issues.filter((i) => i.state === st.key).length,
  }));

  const totalDriveBytes = driveFiles.reduce((acc, f) => acc + (f.size_bytes ?? 0), 0);

  const kpis = [
    {
      label: "Projects",
      value: projects.length,
      sub: `${ongoingCount} ongoing · ${publishedCount} published`,
      href: "/admin/project",
      icon: Layers,
    },
    {
      label: "Open Issues",
      value: openIssues.length,
      sub:
        urgentIssuesCount > 0
          ? `${urgentIssuesCount} urgent/incident · ${doneIssuesCount} done`
          : `${issues.length} total · ${doneIssuesCount} done`,
      href: "/admin/workspace",
      icon: urgentIssuesCount > 0 ? AlertTriangle : FolderKanban,
      highlight: urgentIssuesCount > 0,
    },
    {
      label: "Team & Accounts",
      value: workspaceUsersCountRes.count ?? 0,
      sub: `${teamCountRes.count ?? 0} public team profiles`,
      href: "/admin/accounts",
      icon: Users,
    },
    {
      label: "Content Pipeline",
      value: upcomingContent.length,
      sub: "Upcoming scheduled & draft posts",
      href: "/admin/content-calendar",
      icon: CalendarDays,
    },
    {
      label: "Studio Drive",
      value: driveFiles.length,
      sub: `${formatBytes(totalDriveBytes)} stored`,
      href: "/admin/drive",
      icon: HardDrive,
    },
    {
      label: "Unread Inbox",
      value: unreadCountRes.count ?? 0,
      sub: "Contact form messages",
      href: "/admin/pesan",
      icon: Inbox,
      highlight: (unreadCountRes.count ?? 0) > 0,
    },
  ];

  const quickLinks = [
    {
      title: "Project Workspace",
      desc: "Board, Scrum, Gantt, Table, Team Chat & GitHub Sync.",
      href: "/admin/workspace",
      icon: FolderKanban,
    },
    {
      title: "Content Calendar",
      desc: "Plan campaigns, captions, hashtags, and publish dates.",
      href: "/admin/content-calendar",
      icon: CalendarDays,
    },
    {
      title: "User Accounts & Roles",
      desc: "Invite PMs or members and manage workspace access.",
      href: "/admin/accounts",
      icon: UserCog,
    },
    {
      title: "Funding & Milestones",
      desc: "Manage grants, budgets, deliverables, and progress updates.",
      href: "/admin/funding",
      icon: Coins,
    },
    {
      title: "Security & Audit Logs",
      desc: "Inspect login devices, locations, and system activity.",
      href: "/admin/security",
      icon: ShieldCheck,
    },
    {
      title: "Site Settings & Services",
      desc: "Configure studio metadata, services, and public pages.",
      href: "/admin/pengaturan",
      icon: Settings,
    },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border)] pb-5">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-widest text-[var(--fg-muted)]">
            MNTA Studio Command Center
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">
            Overview
          </h1>
          <p className="mt-1 text-sm text-[var(--fg-muted)]">
            Welcome back, {session.email ?? "Admin"}. Here is the live status across projects, operations, marketing, and security.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/admin/workspace"
            className="inline-flex items-center gap-1.5 rounded-[2px] border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-medium transition-colors hover:border-[var(--brand-mark)]"
          >
            <FolderKanban className="h-3.5 w-3.5" />
            Open Workspace
          </Link>
          <Link
            href="/admin/security"
            className="inline-flex items-center gap-1.5 rounded-[2px] border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-medium transition-colors hover:border-[var(--brand-mark)]"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            Security Logs
          </Link>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {kpis.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.label}
              href={item.href}
              className="group rounded-[2px] border border-[var(--border)] bg-[var(--surface)] p-4 transition-colors hover:border-[var(--brand-mark)]"
            >
              <div className="flex items-center justify-between">
                <p className="font-mono text-[11px] uppercase tracking-wider text-[var(--fg-muted)]">
                  {item.label}
                </p>
                <Icon
                  className={`h-4 w-4 ${
                    item.highlight
                      ? "text-[var(--brand-mark)]"
                      : "text-[var(--fg-muted)] group-hover:text-[var(--fg)]"
                  }`}
                />
              </div>
              <p className="mt-2.5 font-mono text-2xl font-semibold tabular-nums">
                {item.value}
              </p>
              <p className="mt-1 truncate text-[11px] text-[var(--fg-muted)]">
                {item.sub}
              </p>
            </Link>
          );
        })}
      </div>

      {/* Projects Progress + Issue Breakdown */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="rounded-[2px] border border-[var(--border)] bg-[var(--surface)] p-5 lg:col-span-2">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold">Projects Progress</h2>
              <p className="text-xs text-[var(--fg-muted)]">
                Live completion and open issue load per project.
              </p>
            </div>
            <Link
              href="/admin/project"
              className="inline-flex items-center gap-1 font-mono text-[11px] text-[var(--fg-muted)] hover:text-[var(--fg)]"
            >
              Manage <ArrowUpRight className="h-3 w-3" />
            </Link>
          </div>

          {projects.length === 0 ? (
            <p className="mt-6 text-xs text-[var(--fg-muted)]">No projects yet.</p>
          ) : (
            <div className="mt-4 divide-y divide-[var(--border)]">
              {projects.slice(0, 6).map((project) => {
                const counts = issueCountByProject.get(project.id) ?? { open: 0, total: 0 };
                return (
                  <Link
                    key={project.id}
                    href={`/admin/workspace/${project.slug}`}
                    className="flex flex-col gap-2 py-3 transition-colors hover:bg-[var(--bg)] sm:flex-row sm:items-center sm:justify-between sm:px-2"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        {project.project_key && (
                          <span className="rounded-[2px] border border-[var(--border)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--fg-muted)]">
                            {project.project_key}
                          </span>
                        )}
                        <span className="truncate text-sm font-medium">{project.title}</span>
                        <span className="rounded-[2px] bg-[var(--bg)] px-1.5 py-0.5 font-mono text-[10px] uppercase text-[var(--fg-muted)]">
                          {project.status}
                        </span>
                      </div>
                      <p className="mt-0.5 font-mono text-[11px] text-[var(--fg-muted)]">
                        {counts.open} open issues · {counts.total} total · {project.is_published ? "Public" : "Hidden"}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 sm:w-44">
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--border)]">
                        <div
                          className="h-full bg-[var(--brand-mark)]"
                          style={{ width: `${Math.min(100, Math.max(0, project.progress))}%` }}
                        />
                      </div>
                      <span className="w-9 text-right font-mono text-xs tabular-nums text-[var(--fg-muted)]">
                        {project.progress}%
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>

        {/* Issue Distribution + Funding Milestones */}
        <div className="space-y-6">
          <div className="rounded-[2px] border border-[var(--border)] bg-[var(--surface)] p-5">
            <h2 className="text-sm font-semibold">Issue Pipeline</h2>
            <p className="text-xs text-[var(--fg-muted)]">
              Distribution across all workspace boards.
            </p>
            <div className="mt-4 space-y-2.5">
              {issueStateBreakdown.map((item) => {
                const pct = issues.length > 0 ? Math.round((item.count / issues.length) * 100) : 0;
                return (
                  <div key={item.key} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[var(--fg-muted)]">{item.label}</span>
                      <span className="font-mono tabular-nums">
                        {item.count} <span className="text-[var(--fg-muted)]">({pct}%)</span>
                      </span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-[var(--border)]">
                      <div className={`h-full ${item.color}`} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-[2px] border border-[var(--border)] bg-[var(--surface)] p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">Upcoming Milestones</h2>
              <Link
                href="/admin/funding"
                className="inline-flex items-center gap-1 font-mono text-[11px] text-[var(--fg-muted)] hover:text-[var(--fg)]"
              >
                Funding <ArrowUpRight className="h-3 w-3" />
              </Link>
            </div>
            {upcomingMilestones.length === 0 ? (
              <p className="mt-4 flex items-center gap-1.5 text-xs text-[var(--fg-muted)]">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                All milestones completed.
              </p>
            ) : (
              <div className="mt-3 space-y-3">
                {upcomingMilestones.map((m) => (
                  <div key={m.id} className="border-l-2 border-[var(--brand-mark)] pl-3">
                    <p className="truncate text-xs font-medium">{m.title}</p>
                    <div className="mt-0.5 flex items-center justify-between font-mono text-[10px] text-[var(--fg-muted)]">
                      <span>Due {formatShortDate(m.target_date)}</span>
                      <span>{m.progress}%</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Content Calendar + Contact Messages + Recent Audit Activity */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Upcoming Content */}
        <div className="rounded-[2px] border border-[var(--border)] bg-[var(--surface)] p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">Upcoming Content</h2>
            <Link
              href="/admin/content-calendar"
              className="inline-flex items-center gap-1 font-mono text-[11px] text-[var(--fg-muted)] hover:text-[var(--fg)]"
            >
              Calendar <ArrowUpRight className="h-3 w-3" />
            </Link>
          </div>
          {upcomingContent.length === 0 ? (
            <p className="mt-4 text-xs text-[var(--fg-muted)]">
              No upcoming content scheduled yet.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-[var(--border)]">
              {upcomingContent.map((item) => (
                <div key={item.id} className="py-2.5 first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-medium">{item.title}</span>
                    <span className="shrink-0 rounded-[2px] border border-[var(--border)] px-1.5 py-0.5 font-mono text-[10px] uppercase text-[var(--fg-muted)]">
                      {item.platform}
                    </span>
                  </div>
                  <p className="mt-0.5 font-mono text-[10px] text-[var(--fg-muted)]">
                    {formatShortDate(item.scheduled_date)} · {item.status}
                    {item.campaign_name ? ` · ${item.campaign_name}` : ""}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Contact Messages */}
        <div className="rounded-[2px] border border-[var(--border)] bg-[var(--surface)] p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">Recent Inbox</h2>
            <Link
              href="/admin/pesan"
              className="inline-flex items-center gap-1 font-mono text-[11px] text-[var(--fg-muted)] hover:text-[var(--fg)]"
            >
              All Messages <ArrowUpRight className="h-3 w-3" />
            </Link>
          </div>
          {recentMessages.length === 0 ? (
            <p className="mt-4 text-xs text-[var(--fg-muted)]">No contact messages yet.</p>
          ) : (
            <div className="mt-4 divide-y divide-[var(--border)]">
              {recentMessages.map((msg) => (
                <Link
                  key={msg.id}
                  href="/admin/pesan"
                  className="block py-2.5 first:pt-0 last:pb-0 hover:opacity-80"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 truncate text-xs font-medium">
                      {!msg.is_read && (
                        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--brand-mark)]" />
                      )}
                      {msg.name}
                    </span>
                    <span className="shrink-0 font-mono text-[10px] text-[var(--fg-muted)]">
                      {formatRelativeTime(msg.created_at)}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-[11px] text-[var(--fg-muted)]">
                    {msg.message}
                  </p>
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Recent System Activity */}
        <div className="rounded-[2px] border border-[var(--border)] bg-[var(--surface)] p-5">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-1.5 text-sm font-semibold">
              <Activity className="h-3.5 w-3.5 text-[var(--brand-mark)]" />
              Recent Activity
            </h2>
            <Link
              href="/admin/security"
              className="inline-flex items-center gap-1 font-mono text-[11px] text-[var(--fg-muted)] hover:text-[var(--fg)]"
            >
              Audit Log <ArrowUpRight className="h-3 w-3" />
            </Link>
          </div>
          {auditLogs.length === 0 ? (
            <p className="mt-4 text-xs text-[var(--fg-muted)]">No audit events recorded yet.</p>
          ) : (
            <div className="mt-4 divide-y divide-[var(--border)]">
              {auditLogs.map((log) => (
                <div key={log.id} className="py-2.5 first:pt-0 last:pb-0">
                  <p className="line-clamp-1 text-xs">{log.summary}</p>
                  <p className="mt-0.5 font-mono text-[10px] text-[var(--fg-muted)]">
                    {log.actor_name || "System"} ({log.actor_role}) · {formatRelativeTime(log.created_at)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Quick Operations Grid */}
      <div>
        <h2 className="mb-3 font-mono text-[11px] uppercase tracking-widest text-[var(--fg-muted)]">
          Quick Admin Access
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {quickLinks.map((card) => {
            const Icon = card.icon;
            return (
              <Link
                key={card.href}
                href={card.href}
                className="group flex items-start gap-3 rounded-[2px] border border-[var(--border)] bg-[var(--surface)] p-4 transition-colors hover:border-[var(--brand-mark)]"
              >
                <Icon className="mt-0.5 h-4 w-4 shrink-0 text-[var(--fg-muted)] group-hover:text-[var(--brand-mark)]" />
                <div className="min-w-0">
                  <p className="text-sm font-medium">{card.title}</p>
                  <p className="mt-0.5 text-xs text-[var(--fg-muted)]">{card.desc}</p>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}
