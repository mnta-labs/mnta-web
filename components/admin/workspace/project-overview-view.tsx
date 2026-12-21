"use client";

import { AlertTriangle, CheckCircle2, Clock, Landmark, Milestone, Users } from "lucide-react";
import { formatDateEn, formatIdr } from "@/lib/utils";
import type {
  FundingMilestoneRow,
  FundingProgramRow,
  IssueState,
  ProjectIssueRow,
  ProjectRow,
  WorkspaceUserRow,
} from "@/types/content";

interface ProjectOverviewViewProps {
  project: ProjectRow;
  projectKey: string;
  issues: ProjectIssueRow[];
  workspaceUsers: WorkspaceUserRow[];
  milestones: FundingMilestoneRow[];
  fundingProgram: FundingProgramRow | null;
  onOpenIssue: (issue: ProjectIssueRow) => void;
}

const STATE_LABELS: Record<IssueState, string> = {
  backlog: "Backlog",
  todo: "Todo",
  in_progress: "In Progress",
  in_review: "In Review",
  done: "Done",
  cancelled: "Cancelled",
};

export function ProjectOverviewView({
  project,
  projectKey,
  issues,
  workspaceUsers,
  milestones,
  fundingProgram,
  onOpenIssue,
}: ProjectOverviewViewProps) {
  const todayIso = new Date().toISOString().slice(0, 10);

  const total = issues.length;
  const doneCount = issues.filter((i) => i.state === "done").length;
  const inProgressCount = issues.filter(
    (i) => i.state === "in_progress" || i.state === "in_review",
  ).length;
  const overdueCount = issues.filter(
    (i) =>
      i.due_date &&
      i.due_date < todayIso &&
      i.state !== "done" &&
      i.state !== "cancelled",
  ).length;
  const completionPct = total > 0 ? Math.round((doneCount / total) * 100) : 0;

  // Workload per member
  const workloadRows = workspaceUsers.map((u) => {
    const assigned = issues.filter(
      (i) => (i.assignee_ids ?? []).includes(u.user_id) || i.assignee_id === u.user_id,
    );
    const done = assigned.filter((i) => i.state === "done").length;
    const active = assigned.filter(
      (i) => i.state === "in_progress" || i.state === "in_review",
    ).length;
    const todo = assigned.filter((i) => i.state === "todo" || i.state === "backlog").length;
    const overdue = assigned.filter(
      (i) =>
        i.due_date &&
        i.due_date < todayIso &&
        i.state !== "done" &&
        i.state !== "cancelled",
    ).length;

    return {
      user: u,
      total: assigned.length,
      done,
      active,
      todo,
      overdue,
    };
  });

  const unassignedCount = issues.filter(
    (i) =>
      (!i.assignee_ids || i.assignee_ids.length === 0) &&
      !i.assignee_id &&
      i.state !== "done" &&
      i.state !== "cancelled",
  ).length;

  const upcomingMilestones = [...milestones]
    .filter((m) => m.status !== "completed")
    .sort((a, b) => a.target_date.localeCompare(b.target_date));

  const statesOrder: IssueState[] = [
    "backlog",
    "todo",
    "in_progress",
    "in_review",
    "done",
    "cancelled",
  ];

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-[2px] border border-[var(--border)] bg-[var(--surface)] p-4">
          <p className="font-mono text-[11px] uppercase text-[var(--fg-muted)]">Total Issues</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums">{total}</p>
          <p className="mt-1 text-xs text-[var(--fg-muted)]">
            {completionPct}% completed ({doneCount} done)
          </p>
        </div>

        <div className="rounded-[2px] border border-[var(--border)] bg-[var(--surface)] p-4">
          <div className="flex items-center justify-between">
            <p className="font-mono text-[11px] uppercase text-[var(--fg-muted)]">In Progress</p>
            <Clock className="h-4 w-4 text-[var(--fg-muted)]" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums">{inProgressCount}</p>
          <p className="mt-1 text-xs text-[var(--fg-muted)]">Active + In Review</p>
        </div>

        <div className="rounded-[2px] border border-[var(--border)] bg-[var(--surface)] p-4">
          <div className="flex items-center justify-between">
            <p className="font-mono text-[11px] uppercase text-[var(--fg-muted)]">Overdue</p>
            <AlertTriangle
              className={`h-4 w-4 ${overdueCount > 0 ? "text-[var(--brand-mark)]" : "text-[var(--fg-muted)]"}`}
            />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums">{overdueCount}</p>
          <p className="mt-1 text-xs text-[var(--fg-muted)]">Past due date</p>
        </div>

        <div className="rounded-[2px] border border-[var(--border)] bg-[var(--surface)] p-4">
          <div className="flex items-center justify-between">
            <p className="font-mono text-[11px] uppercase text-[var(--fg-muted)]">
              Public Progress
            </p>
            <CheckCircle2 className="h-4 w-4 text-[var(--fg-muted)]" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums">
            {project.progress}%
          </p>
          <p className="mt-1 text-xs text-[var(--fg-muted)] capitalize">{project.status}</p>
        </div>
      </div>

      {/* Team Workload + State Breakdown */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Team Workload */}
        <div className="rounded-[2px] border border-[var(--border)] bg-[var(--surface)] p-5 lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-[var(--brand-mark)]" />
              <h2 className="text-sm font-semibold">Team Workload</h2>
            </div>
            <span className="font-mono text-[11px] text-[var(--fg-muted)]">
              {unassignedCount} unassigned open
            </span>
          </div>

          <div className="space-y-3.5">
            {workloadRows.map(({ user, total: userTotal, done, active, todo, overdue }) => {
              const donePct = userTotal > 0 ? (done / userTotal) * 100 : 0;
              const activePct = userTotal > 0 ? (active / userTotal) * 100 : 0;
              const todoPct = userTotal > 0 ? (todo / userTotal) * 100 : 0;

              return (
                <div key={user.user_id} className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{user.full_name || user.email}</span>
                      <span className="rounded-[2px] border border-[var(--border)] px-1 py-0.2 font-mono text-[9px] uppercase text-[var(--fg-muted)]">
                        {user.role}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 font-mono text-[10px] text-[var(--fg-muted)]">
                      <span>{active} active</span>
                      <span>·</span>
                      <span>{todo} queued</span>
                      <span>·</span>
                      <span>{done} done</span>
                      {overdue > 0 && (
                        <span className="text-[var(--brand-mark)]">· {overdue} overdue</span>
                      )}
                    </div>
                  </div>

                  <div className="flex h-2 w-full overflow-hidden rounded-[2px] bg-[var(--bg-subtle)] border border-[var(--border)]">
                    {donePct > 0 && (
                      <div
                        className="bg-emerald-500"
                        style={{ width: `${donePct}%` }}
                        title={`${done} Done`}
                      />
                    )}
                    {activePct > 0 && (
                      <div
                        className="bg-amber-500"
                        style={{ width: `${activePct}%` }}
                        title={`${active} In Progress / Review`}
                      />
                    )}
                    {todoPct > 0 && (
                      <div
                        className="bg-[var(--fg-muted)]/40"
                        style={{ width: `${todoPct}%` }}
                        title={`${todo} Backlog / Todo`}
                      />
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Status Distribution & Nearest Milestones */}
        <div className="space-y-6 lg:col-span-5">
          <div className="rounded-[2px] border border-[var(--border)] bg-[var(--surface)] p-5 space-y-3">
            <h2 className="text-sm font-semibold">Issues by Status</h2>
            <div className="space-y-2">
              {statesOrder.map((st) => {
                const count = issues.filter((i) => i.state === st).length;
                const pct = total > 0 ? Math.round((count / total) * 100) : 0;
                return (
                  <div key={st} className="flex items-center justify-between gap-3 text-xs">
                    <span className="w-24 text-[var(--fg-muted)]">{STATE_LABELS[st]}</span>
                    <div className="h-1.5 flex-1 overflow-hidden bg-[var(--bg-subtle)]">
                      <div className="h-full bg-[var(--fg)]" style={{ width: `${pct}%` }} />
                    </div>
                    <span className="w-10 text-right font-mono text-[11px] tabular-nums">
                      {count}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-[2px] border border-[var(--border)] bg-[var(--surface)] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Milestone className="h-4 w-4 text-[var(--brand-mark)]" />
                <h2 className="text-sm font-semibold">Upcoming Milestones</h2>
              </div>
              {fundingProgram && (
                <span className="inline-flex items-center gap-1 font-mono text-[10px] text-emerald-700 dark:text-emerald-400">
                  <Landmark className="h-3 w-3" />
                  {formatIdr(fundingProgram.total_budget_idr)}
                </span>
              )}
            </div>

            {upcomingMilestones.length === 0 ? (
              <p className="text-xs text-[var(--fg-muted)]">No upcoming milestones.</p>
            ) : (
              <div className="divide-y divide-[var(--border)]">
                {upcomingMilestones.slice(0, 4).map((m) => (
                  <div key={m.id} className="flex items-center justify-between gap-3 py-2 text-xs">
                    <span className="truncate font-medium">{m.title}</span>
                    <span className="shrink-0 font-mono text-[11px] text-[var(--fg-muted)]">
                      {formatDateEn(m.target_date)} · {m.progress}%
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Overdue / High Priority Attention */}
      {overdueCount > 0 && (
        <div className="rounded-[2px] border border-[var(--brand-mark)]/40 bg-[var(--surface)] p-5 space-y-3">
          <h2 className="text-sm font-semibold text-[var(--brand-mark)]">
            Overdue Issues ({overdueCount})
          </h2>
          <div className="divide-y divide-[var(--border)]">
            {issues
              .filter(
                (i) =>
                  i.due_date &&
                  i.due_date < todayIso &&
                  i.state !== "done" &&
                  i.state !== "cancelled",
              )
              .map((issue) => (
                <button
                  key={issue.id}
                  type="button"
                  onClick={() => onOpenIssue(issue)}
                  className="flex w-full items-center justify-between gap-3 py-2 text-left text-xs hover:underline cursor-pointer"
                >
                  <span>
                    <span className="mr-2 font-mono text-[var(--fg-muted)]">
                      {projectKey}-{issue.sequence_id}
                    </span>
                    {issue.title}
                  </span>
                  <span className="font-mono text-[11px] text-[var(--brand-mark)]">
                    Due {issue.due_date}
                  </span>
                </button>
              ))}
          </div>
        </div>
      )}
    </div>
  );
}
