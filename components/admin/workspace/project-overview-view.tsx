"use client";

import { useState } from "react";
import { AlertTriangle, CheckCircle2, Clock, Landmark, Milestone, Users, X } from "lucide-react";
import { cn, formatDateEn, formatIdr } from "@/lib/utils";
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

  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [hoveredUserId, setHoveredUserId] = useState<string | null>(null);

  const selectedMemberRow = selectedUserId
    ? workloadRows.find((r) => r.user.user_id === selectedUserId) ?? null
    : null;
  const selectedMemberIssues = selectedUserId
    ? issues.filter((i) => {
        const ids = i.assignee_ids?.length ? i.assignee_ids : i.assignee_id ? [i.assignee_id] : [];
        return ids.includes(selectedUserId) && i.state !== "cancelled";
      })
    : [];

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
        {/* Team Workload (Interactive Circular Donut Charts) */}
        <div className="rounded-[2px] border border-[var(--border)] bg-[var(--surface)] p-5 lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-[var(--brand-mark)]" />
              <h2 className="text-sm font-semibold">Team Workload</h2>
            </div>
            <div className="flex flex-wrap items-center gap-3 font-mono text-[10px] text-[var(--fg-muted)]">
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-emerald-500" /> Done
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-amber-500" /> Active
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-[var(--fg-muted)]/40" /> Queued
              </span>
              <span>· {unassignedCount} unassigned</span>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {workloadRows.map(({ user, total: userTotal, done, active, todo, overdue }) => {
              const radius = 26;
              const circumference = 2 * Math.PI * radius;
              const doneLen = userTotal > 0 ? (done / userTotal) * circumference : 0;
              const activeLen = userTotal > 0 ? (active / userTotal) * circumference : 0;
              const todoLen = userTotal > 0 ? (todo / userTotal) * circumference : 0;
              const donePct = userTotal > 0 ? Math.round((done / userTotal) * 100) : 0;
              const isSelected = selectedUserId === user.user_id;
              const isHovered = hoveredUserId === user.user_id;

              return (
                <button
                  key={user.user_id}
                  type="button"
                  onClick={() =>
                    setSelectedUserId((prev) => (prev === user.user_id ? null : user.user_id))
                  }
                  onMouseEnter={() => setHoveredUserId(user.user_id)}
                  onMouseLeave={() => setHoveredUserId(null)}
                  className={cn(
                    "flex items-center gap-3.5 rounded-[2px] border p-3 text-left transition-all cursor-pointer",
                    isSelected
                      ? "border-[var(--brand-mark)] bg-[var(--brand-mark)]/5"
                      : "border-[var(--border)] bg-[var(--bg)] hover:border-[var(--fg-muted)]",
                  )}
                >
                  <div className="relative h-16 w-16 shrink-0">
                    <svg viewBox="0 0 64 64" className="h-16 w-16 -rotate-90">
                      <circle
                        cx="32"
                        cy="32"
                        r={radius}
                        fill="none"
                        stroke="var(--border)"
                        strokeWidth="6"
                      />
                      {todoLen > 0 && (
                        <circle
                          cx="32"
                          cy="32"
                          r={radius}
                          fill="none"
                          stroke="currentColor"
                          className="text-[var(--fg-muted)]/40 transition-all duration-300"
                          strokeWidth={isHovered || isSelected ? 7 : 6}
                          strokeDasharray={`${todoLen} ${circumference}`}
                          strokeDashoffset={-(doneLen + activeLen)}
                        />
                      )}
                      {activeLen > 0 && (
                        <circle
                          cx="32"
                          cy="32"
                          r={radius}
                          fill="none"
                          stroke="#f59e0b"
                          className="transition-all duration-300"
                          strokeWidth={isHovered || isSelected ? 7 : 6}
                          strokeDasharray={`${activeLen} ${circumference}`}
                          strokeDashoffset={-doneLen}
                        />
                      )}
                      {doneLen > 0 && (
                        <circle
                          cx="32"
                          cy="32"
                          r={radius}
                          fill="none"
                          stroke="#10b981"
                          className="transition-all duration-300"
                          strokeWidth={isHovered || isSelected ? 7 : 6}
                          strokeDasharray={`${doneLen} ${circumference}`}
                          strokeDashoffset={0}
                        />
                      )}
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center font-mono">
                      <span className="text-xs font-semibold tabular-nums">
                        {isHovered ? `${donePct}%` : userTotal}
                      </span>
                      <span className="text-[8px] uppercase text-[var(--fg-muted)]">
                        {isHovered ? "done" : "tasks"}
                      </span>
                    </div>
                  </div>

                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-xs font-semibold">
                        {user.full_name || user.email}
                      </span>
                      <span className="shrink-0 rounded-[2px] border border-[var(--border)] px-1 py-0.2 font-mono text-[9px] uppercase text-[var(--fg-muted)]">
                        {user.role}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-x-2 gap-y-0.5 font-mono text-[10px] text-[var(--fg-muted)]">
                      <span className="text-amber-500">{active} active</span>
                      <span>{todo} queued</span>
                      <span className="text-emerald-500">{done} done</span>
                      {overdue > 0 && (
                        <span className="text-[var(--brand-mark)]">{overdue} overdue</span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {selectedMemberRow && (
            <div className="rounded-[2px] border border-[var(--border)] bg-[var(--bg)] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] font-semibold">
                  {selectedMemberRow.user.full_name || selectedMemberRow.user.email} — Assigned Issues ({selectedMemberIssues.length})
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedUserId(null)}
                  className="rounded-[2px] p-0.5 text-[var(--fg-muted)] hover:text-[var(--fg)] cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              {selectedMemberIssues.length === 0 ? (
                <p className="text-xs text-[var(--fg-muted)]">No issues assigned.</p>
              ) : (
                <div className="max-h-48 divide-y divide-[var(--border)] overflow-y-auto">
                  {selectedMemberIssues.map((iss) => (
                    <button
                      key={iss.id}
                      type="button"
                      onClick={() => onOpenIssue(iss)}
                      className="flex w-full items-center justify-between gap-2 py-1.5 text-left text-xs hover:underline cursor-pointer"
                    >
                      <span className="truncate">
                        <span className="mr-1.5 font-mono text-[10px] text-[var(--fg-muted)]">
                          {projectKey}-{iss.sequence_id}
                        </span>
                        {iss.title}
                      </span>
                      <span className="shrink-0 rounded-[2px] border border-[var(--border)] px-1.5 py-0.5 font-mono text-[9px] uppercase text-[var(--fg-muted)]">
                        {STATE_LABELS[iss.state]}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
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
