"use client";

import { useTransition } from "react";
import { upsertProjectIssueAction } from "@/app/admin/workspace-actions";
import type {
  FundingMilestoneRow,
  IssuePriority,
  IssueState,
  ProjectIssueRow,
  WorkspaceUserRow,
} from "@/types/content";

interface ProjectTableViewProps {
  projectId: string;
  projectSlug: string;
  projectKey: string;
  issues: ProjectIssueRow[];
  workspaceUsers: WorkspaceUserRow[];
  milestones: FundingMilestoneRow[];
  onOpenIssue: (issue: ProjectIssueRow) => void;
  onFeedback: (fb: { ok: boolean; text: string }) => void;
}

const STATES: { id: IssueState; label: string }[] = [
  { id: "backlog", label: "Backlog" },
  { id: "todo", label: "Todo" },
  { id: "in_progress", label: "In Progress" },
  { id: "in_review", label: "In Review" },
  { id: "done", label: "Done" },
  { id: "cancelled", label: "Cancelled" },
];

const PRIORITIES: { id: IssuePriority; label: string }[] = [
  { id: "none", label: "None" },
  { id: "low", label: "Low" },
  { id: "medium", label: "Medium" },
  { id: "high", label: "High" },
  { id: "urgent", label: "Urgent" },
];

export function ProjectTableView({
  projectId,
  projectSlug,
  projectKey,
  issues,
  workspaceUsers,
  milestones,
  onOpenIssue,
  onFeedback,
}: ProjectTableViewProps) {
  const [isPending, startTransition] = useTransition();

  function updateField(
    issue: ProjectIssueRow,
    patch: Partial<
      Pick<
        ProjectIssueRow,
        "state" | "priority" | "assignee_ids" | "milestone_id" | "due_date"
      >
    >,
  ) {
    startTransition(async () => {
      const currentAssignees =
        issue.assignee_ids && issue.assignee_ids.length > 0
          ? issue.assignee_ids
          : issue.assignee_id
            ? [issue.assignee_id]
            : [];
      const res = await upsertProjectIssueAction({
        id: issue.id,
        project_id: projectId,
        project_slug: projectSlug,
        title: issue.title,
        description: issue.description,
        state: patch.state ?? issue.state,
        priority: patch.priority ?? issue.priority,
        issue_type: (issue.issue_type as "task" | "epic" | "incident" | "dev_request" | "bug") || "task",
        severity: (issue.severity as "sev1" | "sev2" | "sev3" | "sev4" | null) ?? null,
        story_points: issue.story_points ?? 0,
        sprint_id: issue.sprint_id,
        github_issue_url: issue.github_issue_url,
        parent_id: issue.parent_id,
        estimate_minutes: issue.estimate_minutes ?? 0,
        release_id: issue.release_id,
        assignee_ids: patch.assignee_ids !== undefined ? patch.assignee_ids : currentAssignees,
        milestone_id: patch.milestone_id !== undefined ? patch.milestone_id : issue.milestone_id,
        deliverable_id: issue.deliverable_id,
        labels: issue.labels,
        due_date: patch.due_date !== undefined ? patch.due_date : issue.due_date,
      });
      if (!res.ok) {
        onFeedback({ ok: false, text: res.message });
      }
    });
  }

  return (
    <div className="overflow-x-auto rounded-[2px] border border-[var(--border)] bg-[var(--surface)]">
      <table className="w-full min-w-[820px] border-collapse text-left text-xs">
        <thead>
          <tr className="border-b border-[var(--border)] bg-[var(--bg-subtle)] font-mono text-[10px] uppercase tracking-wider text-[var(--fg-muted)]">
            <th className="px-3 py-2.5 w-24">ID</th>
            <th className="px-3 py-2.5">Task Name</th>
            <th className="px-3 py-2.5 w-32">Status</th>
            <th className="px-3 py-2.5 w-28">Priority</th>
            <th className="px-3 py-2.5 w-40">Assignee</th>
            <th className="px-3 py-2.5 w-44">Milestone</th>
            <th className="px-3 py-2.5 w-36">Due Date</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--border)]">
          {issues.length === 0 ? (
            <tr>
              <td colSpan={7} className="px-4 py-8 text-center text-[var(--fg-muted)]">
                No issues in this view.
              </td>
            </tr>
          ) : (
            issues.map((issue) => (
              <tr key={issue.id} className="hover:bg-[var(--bg-subtle)]/60">
                <td className="px-3 py-2 font-mono text-[11px] text-[var(--fg-muted)]">
                  {projectKey}-{issue.sequence_id}
                </td>
                <td className="px-3 py-2">
                  <button
                    type="button"
                    onClick={() => onOpenIssue(issue)}
                    className="font-medium text-left hover:underline cursor-pointer"
                  >
                    {issue.title}
                  </button>
                </td>
                <td className="px-3 py-2">
                  <select
                    value={issue.state}
                    disabled={isPending}
                    onChange={(e) =>
                      updateField(issue, { state: e.target.value as IssueState })
                    }
                    className="h-7 w-full rounded-[2px] border border-[var(--border)] bg-[var(--bg)] px-1.5 font-mono text-[11px]"
                  >
                    {STATES.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="px-3 py-2">
                  <select
                    value={issue.priority}
                    disabled={isPending}
                    onChange={(e) =>
                      updateField(issue, { priority: e.target.value as IssuePriority })
                    }
                    className="h-7 w-full rounded-[2px] border border-[var(--border)] bg-[var(--bg)] px-1.5 font-mono text-[11px] uppercase"
                  >
                    {PRIORITIES.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="px-3 py-2">
                  <div className="flex flex-wrap items-center gap-1">
                    {workspaceUsers.map((u) => {
                      const assigned =
                        (issue.assignee_ids ?? []).includes(u.user_id) ||
                        issue.assignee_id === u.user_id;
                      return (
                        <button
                          key={u.user_id}
                          type="button"
                          disabled={isPending}
                          onClick={() => {
                            const current =
                              issue.assignee_ids && issue.assignee_ids.length > 0
                                ? issue.assignee_ids
                                : issue.assignee_id
                                  ? [issue.assignee_id]
                                  : [];
                            const next = assigned
                              ? current.filter((id) => id !== u.user_id)
                              : [...current, u.user_id];
                            updateField(issue, { assignee_ids: next });
                          }}
                          title={u.full_name || u.email}
                          className={`rounded-[2px] border px-1.5 py-0.5 font-mono text-[10px] cursor-pointer ${
                            assigned
                              ? "border-[var(--fg)] bg-[var(--fg)] text-[var(--bg)]"
                              : "border-[var(--border)] text-[var(--fg-muted)] hover:border-[var(--brand-mark)]"
                          }`}
                        >
                          {(u.full_name || u.email).split(/\s+/)[0]}
                        </button>
                      );
                    })}
                  </div>
                </td>
                <td className="px-3 py-2">
                  <select
                    value={issue.milestone_id ?? ""}
                    disabled={isPending}
                    onChange={(e) =>
                      updateField(issue, { milestone_id: e.target.value || null })
                    }
                    className="h-7 w-full rounded-[2px] border border-[var(--border)] bg-[var(--bg)] px-1.5 text-[11px]"
                  >
                    <option value="">— None —</option>
                    {milestones.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.title}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="px-3 py-2">
                  <input
                    type="date"
                    value={issue.due_date ?? ""}
                    disabled={isPending}
                    onChange={(e) =>
                      updateField(issue, { due_date: e.target.value || null })
                    }
                    className="h-7 w-full rounded-[2px] border border-[var(--border)] bg-[var(--bg)] px-1.5 font-mono text-[11px]"
                  />
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
