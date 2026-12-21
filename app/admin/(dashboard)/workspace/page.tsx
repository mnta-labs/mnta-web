import Link from "next/link";
import { ArrowUpRight, CheckCircle2, CircleDot, FolderKanban, Landmark } from "lucide-react";
import { requireWorkspaceUser } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { formatIdr } from "@/lib/utils";

export default async function WorkspaceHomePage() {
  const session = await requireWorkspaceUser();
  const supabase = await createServerSupabaseClient();

  const [{ data: projects }, { data: issues }, { data: fundingPrograms }] = await Promise.all([
    supabase.from("projects").select("*").order("sort_order", { ascending: true }),
    supabase
      .from("project_issues")
      .select("id, project_id, sequence_id, title, state, priority, assignee_id, assignee_ids, due_date")
      .order("updated_at", { ascending: false }),
    supabase.from("funding_programs").select("id, project_id, project_name, program_name, total_budget_idr"),
  ]);

  const projectMap = new Map((projects ?? []).map((p) => [p.id, p]));
  const myOpenIssues = (issues ?? []).filter(
    (i) =>
      ((i.assignee_ids ?? []).includes(session.user.id) || i.assignee_id === session.user.id) &&
      i.state !== "done" &&
      i.state !== "cancelled",
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-xs uppercase tracking-widest text-[var(--fg-muted)]">
            Team Workspace
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">
            Welcome back, {session.fullName}
          </h1>
          <p className="mt-1 text-sm text-[var(--fg-muted)]">
            Manage project tasks, track milestones, and sync progress with public funding reports.
          </p>
        </div>
      </div>

      {/* My Assigned Issues */}
      <section className="rounded-[2px] border border-[var(--border)] bg-[var(--surface)]">
        <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <CircleDot className="h-4 w-4 text-[var(--brand-mark)]" />
            <h2 className="text-sm font-semibold">My Assigned Issues ({myOpenIssues.length})</h2>
          </div>
        </div>

        {myOpenIssues.length === 0 ? (
          <p className="px-5 py-6 text-xs text-[var(--fg-muted)]">
            No open issues assigned to you right now. Open a project below to pick up or create tasks.
          </p>
        ) : (
          <div className="divide-y divide-[var(--border)]">
            {myOpenIssues.slice(0, 10).map((issue) => {
              const proj = projectMap.get(issue.project_id);
              const key = proj?.project_key || proj?.slug.slice(0, 3).toUpperCase() || "PRJ";
              return (
                <Link
                  key={issue.id}
                  href={proj ? `/admin/workspace/${proj.slug}` : "/admin/workspace"}
                  className="flex items-center justify-between gap-4 px-5 py-3 transition-colors hover:bg-[var(--bg-subtle)]"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="shrink-0 font-mono text-xs text-[var(--fg-muted)]">
                      {key}-{issue.sequence_id}
                    </span>
                    <span className="truncate text-sm font-medium">{issue.title}</span>
                  </div>
                  <div className="flex shrink-0 items-center gap-2 font-mono text-[10px] uppercase">
                    <span className="rounded-[2px] border border-[var(--border)] px-1.5 py-0.5 text-[var(--fg-muted)]">
                      {issue.state.replace("_", " ")}
                    </span>
                    <span className="rounded-[2px] border border-[var(--border)] px-1.5 py-0.5">
                      {issue.priority}
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {/* Projects Grid */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <FolderKanban className="h-4 w-4 text-[var(--fg-muted)]" />
          <h2 className="text-sm font-semibold">Projects ({(projects ?? []).length})</h2>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {(projects ?? []).map((project) => {
            const projIssues = (issues ?? []).filter((i) => i.project_id === project.id);
            const doneCount = projIssues.filter((i) => i.state === "done").length;
            const openCount = projIssues.filter(
              (i) => i.state !== "done" && i.state !== "cancelled",
            ).length;

            const linkedFunding = (fundingPrograms ?? []).find(
              (fp) =>
                fp.project_id === project.id ||
                fp.project_name.toLowerCase() === project.title.toLowerCase(),
            );

            return (
              <Link
                key={project.id}
                href={`/admin/workspace/${project.slug}`}
                className="group flex flex-col justify-between rounded-[2px] border border-[var(--border)] bg-[var(--surface)] p-5 transition-colors hover:border-[var(--brand-mark)]"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-[2px] border border-[var(--border)] bg-[var(--bg)] px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider">
                      {project.project_key || project.slug.slice(0, 3).toUpperCase()}
                    </span>
                    <ArrowUpRight className="h-4 w-4 text-[var(--fg-muted)] transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                  </div>

                  <h3 className="mt-3 text-base font-semibold tracking-tight">{project.title}</h3>
                  <p className="mt-1 line-clamp-2 text-xs text-[var(--fg-muted)]">
                    {project.summary || "Open project workspace to manage issues and milestones."}
                  </p>

                  {linkedFunding && (
                    <div className="mt-3 inline-flex items-center gap-1.5 rounded-[2px] border border-emerald-500/40 bg-emerald-500/5 px-2 py-1 font-mono text-[10px] text-emerald-700 dark:text-emerald-400">
                      <Landmark className="h-3 w-3 shrink-0" />
                      <span className="truncate">
                        Funded · {formatIdr(linkedFunding.total_budget_idr)}
                      </span>
                    </div>
                  )}
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-[var(--border)] pt-3 font-mono text-[11px] text-[var(--fg-muted)]">
                  <span>{openCount} open</span>
                  <span className="inline-flex items-center gap-1">
                    <CheckCircle2 className="h-3 w-3" />
                    {doneCount} done
                  </span>
                  <span>{project.progress}%</span>
                </div>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
