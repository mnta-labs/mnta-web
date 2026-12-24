"use client";

import { useState, useTransition } from "react";
import {
  ChevronDown,
  ChevronRight,
  Layers,
  Plus,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { updateProjectBoardConfigAction } from "@/app/admin/jira-actions";
import {
  deleteProjectIssueAction,
  updateIssueStateAction,
  upsertProjectIssueAction,
} from "@/app/admin/workspace-actions";
import { cn, formatDateEn } from "@/lib/utils";
import type {
  IssuePriority,
  IssueState,
  ProjectBoardConfig,
  ProjectIssueRow,
  WorkspaceUserRow,
} from "@/types/content";

export const EPIC_COLOR_PALETTE: Record<
  string,
  { label: string; dot: string; badge: string; border: string }
> = {
  violet: {
    label: "Violet",
    dot: "bg-violet-500",
    badge: "border-violet-500/40 bg-violet-500/10 text-violet-600 dark:text-violet-300",
    border: "border-l-violet-500",
  },
  sky: {
    label: "Blue",
    dot: "bg-sky-500",
    badge: "border-sky-500/40 bg-sky-500/10 text-sky-600 dark:text-sky-300",
    border: "border-l-sky-500",
  },
  emerald: {
    label: "Green",
    dot: "bg-emerald-500",
    badge: "border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300",
    border: "border-l-emerald-500",
  },
  amber: {
    label: "Amber",
    dot: "bg-amber-500",
    badge: "border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-300",
    border: "border-l-amber-500",
  },
  rose: {
    label: "Red",
    dot: "bg-rose-500",
    badge: "border-rose-500/40 bg-rose-500/10 text-rose-600 dark:text-rose-300",
    border: "border-l-rose-500",
  },
};

export function getEpicColorKey(issue: ProjectIssueRow): string {
  const colorLabel = (issue.labels ?? []).find((l) => l.startsWith("epic-color:"));
  const key = colorLabel?.replace("epic-color:", "") ?? "violet";
  return EPIC_COLOR_PALETTE[key] ? key : "violet";
}

interface ProjectEpicsViewProps {
  projectId: string;
  projectSlug: string;
  projectKey: string;
  issues: ProjectIssueRow[];
  workspaceUsers: WorkspaceUserRow[];
  boardConfig: ProjectBoardConfig;
  isPmOrAdmin: boolean;
  onOpenIssue: (issue: ProjectIssueRow) => void;
  onAddChildIssue: (epicId: string) => void;
  onFilterBoardByEpic: (epicId: string) => void;
  onFeedback: (fb: { ok: boolean; text: string }) => void;
}

export function ProjectEpicsView({
  projectId,
  projectSlug,
  projectKey,
  issues,
  workspaceUsers,
  isPmOrAdmin,
  onOpenIssue,
  onAddChildIssue,
  onFilterBoardByEpic,
  onFeedback,
}: ProjectEpicsViewProps) {
  const [isPending, startTransition] = useTransition();
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [epicName, setEpicName] = useState("");
  const [epicSummary, setEpicSummary] = useState("");
  const [epicColor, setEpicColor] = useState<string>("violet");
  const [epicPriority, setEpicPriority] = useState<IssuePriority>("medium");
  const [epicDueDate, setEpicDueDate] = useState("");
  const [epicLeadId, setEpicLeadId] = useState("");
  const [expandedEpicIds, setExpandedEpicIds] = useState<Record<string, boolean>>({});

  const epics = issues.filter((i) => i.issue_type === "epic");
  const userById = new Map(workspaceUsers.map((u) => [u.user_id, u]));

  function toggleExpand(id: string) {
    setExpandedEpicIds((prev) => ({ ...prev, [id]: !(prev[id] ?? true) }));
  }

  function handleCreateEpic(e: React.FormEvent) {
    e.preventDefault();
    if (!epicName.trim()) return;
    startTransition(async () => {
      const res = await upsertProjectIssueAction({
        project_id: projectId,
        project_slug: projectSlug,
        title: epicName.trim(),
        description: epicSummary.trim(),
        state: "todo",
        priority: epicPriority,
        issue_type: "epic",
        assignee_ids: epicLeadId ? [epicLeadId] : [],
        due_date: epicDueDate || null,
        labels: [`epic-color:${epicColor}`],
      });
      onFeedback({ ok: res.ok, text: res.ok ? `Epic "${epicName.trim()}" created.` : res.message });
      if (res.ok) {
        setEpicName("");
        setEpicSummary("");
        setEpicDueDate("");
        setEpicLeadId("");
        setShowCreateForm(false);
      }
    });
  }

  function handleChangeEpicColor(epic: ProjectIssueRow, nextColor: string) {
    const nextLabels = [
      ...(epic.labels ?? []).filter((l) => !l.startsWith("epic-color:")),
      `epic-color:${nextColor}`,
    ];
    startTransition(async () => {
      const res = await upsertProjectIssueAction({
        id: epic.id,
        project_id: projectId,
        project_slug: projectSlug,
        title: epic.title,
        description: epic.description,
        state: epic.state,
        priority: epic.priority,
        issue_type: "epic",
        assignee_ids: epic.assignee_ids ?? [],
        milestone_id: epic.milestone_id,
        deliverable_id: epic.deliverable_id,
        release_id: epic.release_id,
        estimate_minutes: epic.estimate_minutes ?? 0,
        due_date: epic.due_date,
        labels: nextLabels,
      });
      if (!res.ok) onFeedback({ ok: false, text: res.message });
    });
  }

  // Also allow linking existing board config cleanly if unused
  void updateProjectBoardConfigAction;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <Layers className="h-4 w-4 text-violet-500" />
            Epics &amp; Initiatives ({epics.length})
          </h2>
          <p className="text-xs text-[var(--fg-muted)]">
            High-level containers that group related Tasks, Bugs, and Dev Requests across sprints.
          </p>
        </div>
        <Button type="button" size="sm" onClick={() => setShowCreateForm((v) => !v)}>
          <Plus className="mr-1.5 h-3.5 w-3.5" />
          {showCreateForm ? "Cancel" : "Create Epic"}
        </Button>
      </div>

      {/* Dedicated Jira-style Epic Creation Form (only Epic fields) */}
      {showCreateForm && (
        <form
          onSubmit={handleCreateEpic}
          className="rounded-[2px] border border-violet-500/40 bg-[var(--surface)] p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <span className="font-mono text-xs uppercase tracking-wider text-violet-500">
              New Epic in {projectKey}
            </span>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium">Epic Name</label>
              <Input
                required
                value={epicName}
                onChange={(e) => setEpicName(e.target.value)}
                placeholder="e.g. Chapter 1 Core Gameplay & Combat"
                className="mt-1"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium">Goal / Summary</label>
              <Textarea
                rows={2}
                value={epicSummary}
                onChange={(e) => setEpicSummary(e.target.value)}
                placeholder="What is the outcome and scope of this Epic?"
                className="mt-1"
              />
            </div>

            <div>
              <label className="block text-xs font-medium">Epic Color</label>
              <div className="mt-1.5 flex items-center gap-2">
                {Object.entries(EPIC_COLOR_PALETTE).map(([key, cfg]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setEpicColor(key)}
                    className={cn(
                      "flex items-center gap-1.5 rounded-[2px] border px-2 py-1 text-[11px] cursor-pointer",
                      epicColor === key
                        ? "border-[var(--fg)] bg-[var(--bg)] font-medium"
                        : "border-[var(--border)] text-[var(--fg-muted)]",
                    )}
                  >
                    <span className={cn("h-2.5 w-2.5 rounded-full", cfg.dot)} />
                    {cfg.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-xs font-medium">Priority</label>
                <select
                  value={epicPriority}
                  onChange={(e) => setEpicPriority(e.target.value as IssuePriority)}
                  className="mt-1 flex h-9 w-full rounded-[2px] border border-[var(--border)] bg-[var(--bg)] px-2 text-xs"
                >
                  <option value="urgent">Urgent</option>
                  <option value="high">High</option>
                  <option value="medium">Medium</option>
                  <option value="low">Low</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium">Epic Lead</label>
                <select
                  value={epicLeadId}
                  onChange={(e) => setEpicLeadId(e.target.value)}
                  className="mt-1 flex h-9 w-full rounded-[2px] border border-[var(--border)] bg-[var(--bg)] px-2 text-xs"
                >
                  <option value="">Unassigned</option>
                  {workspaceUsers.map((u) => (
                    <option key={u.user_id} value={u.user_id}>
                      {u.full_name || u.email}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium">Target Date</label>
                <Input
                  type="date"
                  value={epicDueDate}
                  onChange={(e) => setEpicDueDate(e.target.value)}
                  className="mt-1 h-9 text-xs"
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <Button type="submit" size="sm" disabled={isPending}>
              {isPending ? "Creating..." : "Create Epic"}
            </Button>
          </div>
        </form>
      )}

      {/* Epic List with Child Issues Rollup */}
      {epics.length === 0 ? (
        <div className="rounded-[2px] border border-dashed border-[var(--border)] p-10 text-center text-xs text-[var(--fg-muted)]">
          No Epics yet. Click <strong>Create Epic</strong> to organize large initiatives and link child issues.
        </div>
      ) : (
        <div className="space-y-4">
          {epics.map((epic) => {
            const colorKey = getEpicColorKey(epic);
            const palette = EPIC_COLOR_PALETTE[colorKey] ?? EPIC_COLOR_PALETTE.violet!;
            const children = issues.filter((i) => i.parent_id === epic.id);
            const doneCount = children.filter((c) => c.state === "done").length;
            const totalPts = children.reduce((acc, c) => acc + (c.story_points || 0), 0);
            const donePts = children
              .filter((c) => c.state === "done")
              .reduce((acc, c) => acc + (c.story_points || 0), 0);
            const pct = children.length > 0 ? Math.round((doneCount / children.length) * 100) : 0;
            const expanded = expandedEpicIds[epic.id] ?? true;
            const leadId = epic.assignee_ids?.[0] ?? epic.assignee_id;
            const lead = leadId ? userById.get(leadId) : null;

            return (
              <div
                key={epic.id}
                className={cn(
                  "rounded-[2px] border border-l-4 border-[var(--border)] bg-[var(--surface)]",
                  palette.border,
                )}
              >
                {/* Epic Header */}
                <div className="flex flex-wrap items-center justify-between gap-3 p-4">
                  <div className="flex min-w-0 flex-1 items-start gap-2.5">
                    <button
                      type="button"
                      onClick={() => toggleExpand(epic.id)}
                      className="mt-0.5 rounded-[2px] p-0.5 text-[var(--fg-muted)] hover:text-[var(--fg)] cursor-pointer"
                    >
                      {expanded ? (
                        <ChevronDown className="h-4 w-4" />
                      ) : (
                        <ChevronRight className="h-4 w-4" />
                      )}
                    </button>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={cn("rounded-[2px] border px-1.5 py-0.5 font-mono text-[10px] font-semibold", palette.badge)}>
                          {projectKey}-{epic.sequence_id}
                        </span>
                        <h3 className="text-sm font-semibold">{epic.title}</h3>
                        <select
                          value={epic.state}
                          disabled={isPending}
                          onChange={(e) =>
                            startTransition(async () => {
                              const res = await updateIssueStateAction(
                                epic.id,
                                e.target.value as IssueState,
                                projectSlug,
                              );
                              if (!res.ok) onFeedback({ ok: false, text: res.message });
                            })
                          }
                          className="h-6 rounded-[2px] border border-[var(--border)] bg-[var(--bg)] px-1.5 font-mono text-[10px] uppercase"
                        >
                          <option value="backlog">Backlog</option>
                          <option value="todo">Todo</option>
                          <option value="in_progress">In Progress</option>
                          <option value="in_review">In Review</option>
                          <option value="done">Done</option>
                        </select>
                      </div>
                      {epic.description && (
                        <p className="text-xs text-[var(--fg-muted)]">{epic.description}</p>
                      )}
                      <div className="flex flex-wrap items-center gap-3 font-mono text-[10px] text-[var(--fg-muted)]">
                        <span>
                          {doneCount}/{children.length} issues done ({pct}%)
                        </span>
                        <span>
                          {donePts}/{totalPts} pts
                        </span>
                        {lead && <span>Lead: {lead.full_name || lead.email}</span>}
                        {epic.due_date && <span>Target: {formatDateEn(epic.due_date)}</span>}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex items-center gap-1">
                      {Object.entries(EPIC_COLOR_PALETTE).map(([k, cfg]) => (
                        <button
                          key={k}
                          type="button"
                          title={`Set color: ${cfg.label}`}
                          onClick={() => handleChangeEpicColor(epic, k)}
                          className={cn(
                            "h-3 w-3 rounded-full cursor-pointer transition-transform",
                            cfg.dot,
                            colorKey === k ? "ring-2 ring-[var(--fg)] ring-offset-1" : "opacity-50 hover:opacity-100",
                          )}
                        />
                      ))}
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => onFilterBoardByEpic(epic.id)}
                    >
                      View on Board
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => onAddChildIssue(epic.id)}
                    >
                      <Plus className="mr-1 h-3 w-3" />
                      Add Child Issue
                    </Button>
                    {isPmOrAdmin && (
                      <button
                        type="button"
                        onClick={() =>
                          startTransition(async () => {
                            const res = await deleteProjectIssueAction(epic.id, projectSlug);
                            onFeedback({ ok: res.ok, text: res.message });
                          })
                        }
                        className="p-1.5 text-[var(--fg-muted)] hover:text-red-500 cursor-pointer"
                        title="Delete Epic"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="h-1 w-full bg-[var(--border)]">
                  <div
                    className={cn("h-full transition-all", palette.dot)}
                    style={{ width: `${pct}%` }}
                  />
                </div>

                {/* Child Issues List */}
                {expanded && (
                  <div className="divide-y divide-[var(--border)] bg-[var(--bg)]/50 px-4 py-2">
                    {children.length === 0 ? (
                      <p className="py-3 text-xs text-[var(--fg-muted)]">
                        No child issues linked to this Epic yet. Click <strong>Add Child Issue</strong> above.
                      </p>
                    ) : (
                      children.map((child) => (
                        <div
                          key={child.id}
                          className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs"
                        >
                          <button
                            type="button"
                            onClick={() => onOpenIssue(child)}
                            className="flex min-w-0 flex-1 items-center gap-2 text-left hover:underline cursor-pointer"
                          >
                            <span className="shrink-0 font-mono text-[10px] text-[var(--fg-muted)]">
                              {projectKey}-{child.sequence_id}
                            </span>
                            <span className="shrink-0 rounded-[2px] border border-[var(--border)] px-1 py-0.5 font-mono text-[9px] uppercase text-[var(--fg-muted)]">
                              {child.issue_type}
                            </span>
                            <span className="truncate font-medium">{child.title}</span>
                          </button>
                          <div className="flex items-center gap-2 font-mono text-[10px]">
                            {child.story_points > 0 && (
                              <span className="text-[var(--fg-muted)]">{child.story_points}p</span>
                            )}
                            <span className="rounded-[2px] border border-[var(--border)] px-1.5 py-0.5 uppercase text-[var(--fg-muted)]">
                              {child.state.replace("_", " ")}
                            </span>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
