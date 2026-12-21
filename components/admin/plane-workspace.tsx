"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  Circle,
  Clock,
  ExternalLink,
  Landmark,
  LayoutGrid,
  List,
  MessageSquare,
  Milestone,
  Newspaper,
  Plus,
  Send,
  Trash2,
  X,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  addIssueCommentAction,
  deleteProjectIssueAction,
  linkFundingProgramToProjectAction,
  syncMilestoneProgressAction,
  updateIssueStateAction,
  upsertProjectIssueAction,
} from "@/app/admin/workspace-actions";
import {
  upsertFundingDeliverableAction,
  upsertFundingMilestoneAction,
  upsertFundingUpdateAction,
} from "@/app/admin/actions";
import { cn, formatDateEn, formatIdr } from "@/lib/utils";
import type {
  FundingBudgetItemRow,
  FundingDeliverableRow,
  FundingMilestoneRow,
  FundingProgramRow,
  FundingUpdateRow,
  IssueCommentRow,
  IssuePriority,
  IssueState,
  ProjectIssueRow,
  ProjectRow,
  WorkspaceRole,
  WorkspaceUserRow,
} from "@/types/content";

interface PlaneWorkspaceProps {
  project: ProjectRow;
  initialIssues: ProjectIssueRow[];
  initialComments: IssueCommentRow[];
  workspaceUsers: WorkspaceUserRow[];
  currentUser: { id: string; role: WorkspaceRole; fullName: string };
  fundingProgram: FundingProgramRow | null;
  allFundingPrograms: FundingProgramRow[];
  milestones: FundingMilestoneRow[];
  deliverables: FundingDeliverableRow[];
  updates: FundingUpdateRow[];
  budgetItems: FundingBudgetItemRow[];
}

type WorkspaceTab = "board" | "list" | "milestones" | "funding";

const ISSUE_STATES: { id: IssueState; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "backlog", label: "Backlog", icon: Circle },
  { id: "todo", label: "Todo", icon: Circle },
  { id: "in_progress", label: "In Progress", icon: Clock },
  { id: "in_review", label: "In Review", icon: AlertCircle },
  { id: "done", label: "Done", icon: CheckCircle2 },
  { id: "cancelled", label: "Cancelled", icon: XCircle },
];

const PRIORITY_STYLES: Record<IssuePriority, string> = {
  urgent: "border-red-500/60 text-red-600 dark:text-red-400 bg-red-500/5",
  high: "border-orange-500/60 text-orange-600 dark:text-orange-400 bg-orange-500/5",
  medium: "border-amber-500/60 text-amber-600 dark:text-amber-400 bg-amber-500/5",
  low: "border-sky-500/50 text-sky-600 dark:text-sky-400 bg-sky-500/5",
  none: "border-[var(--border)] text-[var(--fg-muted)]",
};

function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

export function PlaneWorkspace({
  project,
  initialIssues,
  initialComments,
  workspaceUsers,
  currentUser,
  fundingProgram,
  allFundingPrograms,
  milestones,
  deliverables,
  updates,
  budgetItems,
}: PlaneWorkspaceProps) {
  const [tab, setTab] = useState<WorkspaceTab>("board");
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  // Filters
  const [search, setSearch] = useState("");
  const [stateFilter, setStateFilter] = useState<IssueState | "all">("all");
  const [priorityFilter, setPriorityFilter] = useState<IssuePriority | "all">("all");
  const [assigneeFilter, setAssigneeFilter] = useState<string>("all");

  // Issue Modal (Create / Edit)
  const [modalOpen, setModalOpen] = useState(false);
  const [editingIssue, setEditingIssue] = useState<ProjectIssueRow | null>(null);
  const [formTitle, setFormTitle] = useState("");
  const [formDesc, setFormDesc] = useState("");
  const [formState, setFormState] = useState<IssueState>("todo");
  const [formPriority, setFormPriority] = useState<IssuePriority>("medium");
  const [formAssignee, setFormAssignee] = useState<string>("");
  const [formMilestone, setFormMilestone] = useState<string>("");
  const [formDeliverable, setFormDeliverable] = useState<string>("");
  const [formDueDate, setFormDueDate] = useState<string>("");
  const [formLabels, setFormLabels] = useState<string>("");
  const [commentText, setCommentText] = useState("");

  // Quick Funding Update draft
  const [updateTitle, setUpdateTitle] = useState("");
  const [updateBody, setUpdateBody] = useState("");

  const isPmOrAdmin = currentUser.role === "admin" || currentUser.role === "pm";
  const projectKey = project.project_key || project.slug.slice(0, 3).toUpperCase();

  const userMap = useMemo(
    () => new Map(workspaceUsers.map((u) => [u.user_id, u])),
    [workspaceUsers],
  );
  const milestoneMap = useMemo(
    () => new Map(milestones.map((m) => [m.id, m])),
    [milestones],
  );

  const filteredIssues = useMemo(() => {
    return initialIssues.filter((issue) => {
      if (stateFilter !== "all" && issue.state !== stateFilter) return false;
      if (priorityFilter !== "all" && issue.priority !== priorityFilter) return false;
      if (assigneeFilter !== "all" && issue.assignee_id !== assigneeFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const code = `${projectKey}-${issue.sequence_id}`.toLowerCase();
        if (
          !issue.title.toLowerCase().includes(q) &&
          !code.includes(q) &&
          !issue.description.toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [initialIssues, stateFilter, priorityFilter, assigneeFilter, search, projectKey]);

  function openNewIssueModal(defaultState: IssueState = "todo") {
    setEditingIssue(null);
    setFormTitle("");
    setFormDesc("");
    setFormState(defaultState);
    setFormPriority("medium");
    setFormAssignee("");
    setFormMilestone("");
    setFormDeliverable("");
    setFormDueDate("");
    setFormLabels("");
    setCommentText("");
    setModalOpen(true);
  }

  function openEditIssueModal(issue: ProjectIssueRow) {
    setEditingIssue(issue);
    setFormTitle(issue.title);
    setFormDesc(issue.description);
    setFormState(issue.state);
    setFormPriority(issue.priority);
    setFormAssignee(issue.assignee_id ?? "");
    setFormMilestone(issue.milestone_id ?? "");
    setFormDeliverable(issue.deliverable_id ?? "");
    setFormDueDate(issue.due_date ?? "");
    setFormLabels((issue.labels ?? []).join(", "));
    setCommentText("");
    setModalOpen(true);
  }

  function handleSaveIssue(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    const labels = formLabels
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    startTransition(async () => {
      const res = await upsertProjectIssueAction({
        id: editingIssue?.id,
        project_id: project.id,
        project_slug: project.slug,
        title: formTitle,
        description: formDesc,
        state: formState,
        priority: formPriority,
        assignee_id: formAssignee || null,
        milestone_id: formMilestone || null,
        deliverable_id: formDeliverable || null,
        labels,
        due_date: formDueDate || null,
      });
      setFeedback({ ok: res.ok, text: res.message });
      if (res.ok) setModalOpen(false);
    });
  }

  function handleQuickStateChange(issueId: string, nextState: IssueState) {
    startTransition(async () => {
      const res = await updateIssueStateAction(issueId, nextState, project.slug);
      if (!res.ok) setFeedback({ ok: false, text: res.message });
    });
  }

  function handleDeleteIssue(issueId: string) {
    startTransition(async () => {
      const res = await deleteProjectIssueAction(issueId, project.slug);
      setFeedback({ ok: res.ok, text: res.message });
      if (res.ok) setModalOpen(false);
    });
  }

  function handleAddComment(e: React.FormEvent) {
    e.preventDefault();
    if (!editingIssue || !commentText.trim()) return;
    startTransition(async () => {
      const res = await addIssueCommentAction(editingIssue.id, commentText, project.slug);
      if (res.ok) {
        setCommentText("");
      } else {
        setFeedback({ ok: false, text: res.message });
      }
    });
  }

  function handleDraftUpdateFromDoneIssues() {
    const doneIssues = initialIssues.filter((i) => i.state === "done").slice(0, 8);
    if (doneIssues.length === 0) {
      setUpdateBody("Completed initial tasks and milestone checks.");
      return;
    }
    const bullets = doneIssues.map((i) => `- [${projectKey}-${i.sequence_id}] ${i.title}`).join("\n");
    setUpdateTitle(`${project.title} — Progress Update`);
    setUpdateBody(`Completed work items:\n${bullets}`);
  }

  const issueComments = editingIssue
    ? initialComments.filter((c) => c.issue_id === editingIssue.id)
    : [];

  const totalBudgetPlanned = budgetItems.reduce((sum, b) => sum + b.planned_idr, 0);
  const totalBudgetUsed = budgetItems.reduce((sum, b) => sum + b.used_idr, 0);

  return (
    <div className="space-y-6">
      {/* Project Workspace Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border)] pb-5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/admin/workspace"
              className="font-mono text-xs text-[var(--fg-muted)] hover:text-[var(--fg)]"
            >
              Workspace
            </Link>
            <span className="font-mono text-xs text-[var(--fg-muted)]">/</span>
            <span className="rounded-[2px] border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5 font-mono text-[11px] uppercase">
              {projectKey}
            </span>
            {fundingProgram && (
              <span className="inline-flex items-center gap-1 rounded-[2px] border border-emerald-500/40 bg-emerald-500/5 px-2 py-0.5 font-mono text-[11px] text-emerald-700 dark:text-emerald-400">
                <Landmark className="h-3 w-3" />
                {fundingProgram.funder_name}
              </span>
            )}
          </div>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight">{project.title}</h1>
          <p className="mt-1 text-xs text-[var(--fg-muted)]">
            {initialIssues.length} issues · {initialIssues.filter((i) => i.state === "done").length} done ·{" "}
            Project progress: {project.progress}%
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {fundingProgram && (
            <Link
              href="/funding"
              target="_blank"
              className="inline-flex items-center gap-1.5 rounded-[2px] border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs hover:border-[var(--brand-mark)]"
            >
              <span>Public /funding</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          )}
          <Button type="button" onClick={() => openNewIssueModal("todo")}>
            <Plus className="mr-1.5 h-4 w-4" />
            New Issue
          </Button>
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          className={`border-l-2 bg-[var(--surface)] px-4 py-3 text-xs ${
            feedback.ok ? "border-emerald-500" : "border-[var(--brand-mark)]"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Plane Navigation Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border)]">
        <div className="flex gap-1 overflow-x-auto">
          {[
            { id: "board" as const, label: "Board", icon: LayoutGrid },
            { id: "list" as const, label: "List", icon: List },
            {
              id: "milestones" as const,
              label: `Milestones & Deliverables (${milestones.length})`,
              icon: Milestone,
            },
            {
              id: "funding" as const,
              label: `Funding & Updates (${updates.length})`,
              icon: Newspaper,
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={cn(
                  "inline-flex items-center gap-1.5 whitespace-nowrap border-b-2 px-3 py-2.5 text-xs font-medium transition-colors cursor-pointer",
                  tab === item.id
                    ? "border-[var(--brand-mark)] text-[var(--fg)]"
                    : "border-transparent text-[var(--fg-muted)] hover:text-[var(--fg)]",
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>

        {(tab === "board" || tab === "list") && (
          <div className="flex flex-wrap items-center gap-2 pb-2">
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter issues..."
              className="h-8 w-40 text-xs"
            />
            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value as IssuePriority | "all")}
              className="h-8 rounded-[2px] border border-[var(--border)] bg-[var(--surface)] px-2 text-xs"
            >
              <option value="all">All Priorities</option>
              <option value="urgent">Urgent</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
              <option value="none">None</option>
            </select>
            <select
              value={assigneeFilter}
              onChange={(e) => setAssigneeFilter(e.target.value)}
              className="h-8 rounded-[2px] border border-[var(--border)] bg-[var(--surface)] px-2 text-xs"
            >
              <option value="all">All Assignees</option>
              {workspaceUsers.map((u) => (
                <option key={u.user_id} value={u.user_id}>
                  {u.full_name || u.email}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* TAB 1: KANBAN BOARD */}
      {tab === "board" && (
        <div className="flex gap-4 overflow-x-auto pb-4">
          {ISSUE_STATES.map((col) => {
            const colIssues = filteredIssues.filter((i) => i.state === col.id);
            const ColIcon = col.icon;
            return (
              <div
                key={col.id}
                className="flex w-72 shrink-0 flex-col rounded-[2px] border border-[var(--border)] bg-[var(--bg-subtle)]"
              >
                <div className="flex items-center justify-between border-b border-[var(--border)] px-3 py-2.5">
                  <div className="flex items-center gap-2">
                    <ColIcon className="h-3.5 w-3.5 text-[var(--fg-muted)]" />
                    <span className="text-xs font-semibold">{col.label}</span>
                    <span className="font-mono text-[11px] text-[var(--fg-muted)]">
                      {colIssues.length}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => openNewIssueModal(col.id)}
                    className="rounded-[2px] p-1 text-[var(--fg-muted)] hover:bg-[var(--surface)] hover:text-[var(--fg)] cursor-pointer"
                    title={`Add issue to ${col.label}`}
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="flex-1 space-y-2.5 p-2.5">
                  {colIssues.map((issue) => {
                    const assignee = issue.assignee_id ? userMap.get(issue.assignee_id) : null;
                    const milestone = issue.milestone_id ? milestoneMap.get(issue.milestone_id) : null;
                    const commentCount = initialComments.filter((c) => c.issue_id === issue.id).length;

                    return (
                      <div
                        key={issue.id}
                        className="rounded-[2px] border border-[var(--border)] bg-[var(--surface)] p-3 space-y-2.5 hover:border-[var(--brand-mark)] transition-colors"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[10px] text-[var(--fg-muted)]">
                            {projectKey}-{issue.sequence_id}
                          </span>
                          <select
                            aria-label="Move state"
                            value={issue.state}
                            disabled={isPending}
                            onChange={(e) =>
                              handleQuickStateChange(issue.id, e.target.value as IssueState)
                            }
                            className="h-6 rounded-[2px] border border-[var(--border)] bg-[var(--bg)] px-1 font-mono text-[10px]"
                          >
                            {ISSUE_STATES.map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.label}
                              </option>
                            ))}
                          </select>
                        </div>

                        <button
                          type="button"
                          onClick={() => openEditIssueModal(issue)}
                          className="block w-full text-left text-xs font-medium leading-snug hover:underline cursor-pointer"
                        >
                          {issue.title}
                        </button>

                        {milestone && (
                          <div className="inline-flex max-w-full items-center gap-1 rounded-[2px] border border-emerald-500/40 bg-emerald-500/5 px-1.5 py-0.5 font-mono text-[10px] text-emerald-700 dark:text-emerald-400">
                            <Milestone className="h-2.5 w-2.5 shrink-0" />
                            <span className="truncate">{milestone.title}</span>
                          </div>
                        )}

                        <div className="flex items-center justify-between gap-2 pt-1">
                          <span
                            className={cn(
                              "rounded-[2px] border px-1.5 py-0.5 font-mono text-[10px] uppercase",
                              PRIORITY_STYLES[issue.priority],
                            )}
                          >
                            {issue.priority}
                          </span>

                          <div className="flex items-center gap-2">
                            {commentCount > 0 && (
                              <span className="inline-flex items-center gap-1 font-mono text-[10px] text-[var(--fg-muted)]">
                                <MessageSquare className="h-3 w-3" />
                                {commentCount}
                              </span>
                            )}
                            {assignee && (
                              <span
                                title={assignee.full_name || assignee.email}
                                className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--bg)] font-mono text-[9px] font-semibold"
                              >
                                {getInitials(assignee.full_name || assignee.email)}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 2: LIST VIEW */}
      {tab === "list" && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <select
              value={stateFilter}
              onChange={(e) => setStateFilter(e.target.value as IssueState | "all")}
              className="h-8 rounded-[2px] border border-[var(--border)] bg-[var(--surface)] px-2 text-xs"
            >
              <option value="all">All States</option>
              {ISSUE_STATES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>

          <div className="rounded-[2px] border border-[var(--border)] bg-[var(--surface)] divide-y divide-[var(--border)]">
            {filteredIssues.length === 0 ? (
              <p className="p-6 text-center text-xs text-[var(--fg-muted)]">
                No issues match your filters.
              </p>
            ) : (
              filteredIssues.map((issue) => {
                const assignee = issue.assignee_id ? userMap.get(issue.assignee_id) : null;
                const milestone = issue.milestone_id ? milestoneMap.get(issue.milestone_id) : null;
                return (
                  <div
                    key={issue.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 hover:bg-[var(--bg-subtle)]"
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <span className="shrink-0 font-mono text-xs text-[var(--fg-muted)]">
                        {projectKey}-{issue.sequence_id}
                      </span>
                      <button
                        type="button"
                        onClick={() => openEditIssueModal(issue)}
                        className="truncate text-left text-sm font-medium hover:underline cursor-pointer"
                      >
                        {issue.title}
                      </button>
                      {milestone && (
                        <span className="hidden rounded-[2px] border border-emerald-500/40 px-1.5 py-0.5 font-mono text-[10px] text-emerald-700 dark:text-emerald-400 sm:inline">
                          {milestone.title}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <span
                        className={cn(
                          "rounded-[2px] border px-1.5 py-0.5 font-mono text-[10px] uppercase",
                          PRIORITY_STYLES[issue.priority],
                        )}
                      >
                        {issue.priority}
                      </span>
                      <select
                        value={issue.state}
                        disabled={isPending}
                        onChange={(e) =>
                          handleQuickStateChange(issue.id, e.target.value as IssueState)
                        }
                        className="h-7 rounded-[2px] border border-[var(--border)] bg-[var(--bg)] px-2 font-mono text-[11px]"
                      >
                        {ISSUE_STATES.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.label}
                          </option>
                        ))}
                      </select>
                      <span className="w-24 truncate text-right text-xs text-[var(--fg-muted)]">
                        {assignee ? assignee.full_name || assignee.email : "Unassigned"}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* TAB 3: MILESTONES & DELIVERABLES (FUNDING SYNC) */}
      {tab === "milestones" && (
        <div className="space-y-6">
          {!fundingProgram ? (
            <div className="rounded-[2px] border border-[var(--border)] bg-[var(--surface)] p-6 space-y-4">
              <p className="text-sm font-medium">No Funding Program linked to {project.title} yet.</p>
              {currentUser.role === "admin" && allFundingPrograms.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs text-[var(--fg-muted)]">Link existing program:</span>
                  {allFundingPrograms.map((fp) => (
                    <Button
                      key={fp.id}
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={isPending}
                      onClick={() =>
                        startTransition(async () => {
                          const res = await linkFundingProgramToProjectAction(
                            fp.id,
                            project.id,
                            project.slug,
                          );
                          setFeedback({ ok: res.ok, text: res.message });
                        })
                      }
                    >
                      Link &ldquo;{fp.program_name}&rdquo;
                    </Button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <>
              {/* Milestones with Issue Sync */}
              <div className="rounded-[2px] border border-[var(--border)] bg-[var(--surface)] p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-sm font-semibold">Funding Milestones</h2>
                    <p className="text-xs text-[var(--fg-muted)]">
                      Issues linked to a milestone automatically compute completion rate. PM/Admin
                      can sync directly to public <code>/funding</code>.
                    </p>
                  </div>
                </div>

                <div className="divide-y divide-[var(--border)]">
                  {milestones.map((m) => {
                    const linked = initialIssues.filter((i) => i.milestone_id === m.id);
                    const done = linked.filter((i) => i.state === "done").length;
                    const computedPct =
                      linked.length > 0 ? Math.round((done / linked.length) * 100) : m.progress;

                    return (
                      <div key={m.id} className="py-4 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <p className="text-sm font-medium">{m.title}</p>
                            <p className="font-mono text-xs text-[var(--fg-muted)]">
                              Target: {formatDateEn(m.target_date)} · Public progress: {m.progress}% ·{" "}
                              {linked.length} linked issues ({done} done → {computedPct}%)
                            </p>
                          </div>

                          {isPmOrAdmin && linked.length > 0 && (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={isPending}
                              onClick={() =>
                                startTransition(async () => {
                                  const nextStatus =
                                    computedPct >= 100
                                      ? "completed"
                                      : computedPct > 0
                                        ? "in_progress"
                                        : "planned";
                                  const res = await syncMilestoneProgressAction(
                                    m.id,
                                    computedPct,
                                    nextStatus,
                                    project.slug,
                                  );
                                  setFeedback({ ok: res.ok, text: res.message });
                                })
                              }
                            >
                              Sync {computedPct}% to /funding
                            </Button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {isPmOrAdmin && (
                  <form
                    action={(fd) =>
                      startTransition(async () => {
                        const res = await upsertFundingMilestoneAction(fd);
                        setFeedback({ ok: res.ok, text: res.message });
                      })
                    }
                    className="grid gap-3 border-t border-[var(--border)] pt-4 sm:grid-cols-4"
                  >
                    <input type="hidden" name="program_id" value={fundingProgram.id} />
                    <input type="hidden" name="is_public" value="on" />
                    <Input name="title" required placeholder="New milestone title" className="sm:col-span-2" />
                    <Input name="target_date" type="date" required />
                    <Button type="submit" disabled={isPending}>
                      Add Milestone
                    </Button>
                  </form>
                )}
              </div>

              {/* Deliverables */}
              <div className="rounded-[2px] border border-[var(--border)] bg-[var(--surface)] p-5 space-y-4">
                <h2 className="text-sm font-semibold">Deliverables ({deliverables.length})</h2>
                <div className="divide-y divide-[var(--border)]">
                  {deliverables.map((d) => {
                    const count = initialIssues.filter((i) => i.deliverable_id === d.id).length;
                    return (
                      <div key={d.id} className="flex items-center justify-between py-2.5 text-xs">
                        <span className="font-medium">{d.title}</span>
                        <div className="flex items-center gap-3 font-mono text-[var(--fg-muted)]">
                          <span>{count} issues</span>
                          <span className="rounded-[2px] border border-[var(--border)] px-1.5 py-0.5">
                            {d.status}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {isPmOrAdmin && (
                  <form
                    action={(fd) =>
                      startTransition(async () => {
                        const res = await upsertFundingDeliverableAction(fd);
                        setFeedback({ ok: res.ok, text: res.message });
                      })
                    }
                    className="grid gap-3 border-t border-[var(--border)] pt-4 sm:grid-cols-4"
                  >
                    <input type="hidden" name="program_id" value={fundingProgram.id} />
                    <input type="hidden" name="is_public" value="on" />
                    <Input name="title" required placeholder="New deliverable title" className="sm:col-span-2" />
                    <Input name="status" defaultValue="Planned" required placeholder="Status" />
                    <Button type="submit" disabled={isPending}>
                      Add Deliverable
                    </Button>
                  </form>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB 4: FUNDING & PROGRESS UPDATES */}
      {tab === "funding" && (
        <div className="space-y-6">
          {!fundingProgram ? (
            <div className="rounded-[2px] border border-[var(--border)] bg-[var(--surface)] p-6 text-xs text-[var(--fg-muted)]">
              No Funding Program linked to this project yet.
            </div>
          ) : (
            <>
              {/* Budget Summary */}
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="rounded-[2px] border border-[var(--border)] bg-[var(--surface)] p-4">
                  <p className="font-mono text-[11px] uppercase text-[var(--fg-muted)]">Total Grant</p>
                  <p className="mt-1 font-mono text-lg font-semibold">
                    {formatIdr(fundingProgram.total_budget_idr)}
                  </p>
                </div>
                <div className="rounded-[2px] border border-[var(--border)] bg-[var(--surface)] p-4">
                  <p className="font-mono text-[11px] uppercase text-[var(--fg-muted)]">Planned Items</p>
                  <p className="mt-1 font-mono text-lg font-semibold">
                    {formatIdr(totalBudgetPlanned)}
                  </p>
                </div>
                <div className="rounded-[2px] border border-[var(--border)] bg-[var(--surface)] p-4">
                  <p className="font-mono text-[11px] uppercase text-[var(--fg-muted)]">Used to Date</p>
                  <p className="mt-1 font-mono text-lg font-semibold">
                    {formatIdr(totalBudgetUsed)}
                  </p>
                </div>
              </div>

              {/* Publish Update Form (PM & Admin) */}
              {isPmOrAdmin && (
                <form
                  action={(fd) =>
                    startTransition(async () => {
                      const res = await upsertFundingUpdateAction(fd);
                      setFeedback({ ok: res.ok, text: res.message });
                      if (res.ok) {
                        setUpdateTitle("");
                        setUpdateBody("");
                      }
                    })
                  }
                  className="rounded-[2px] border border-[var(--border)] bg-[var(--surface)] p-5 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-sm font-semibold">Publish Progress Update to /funding</h2>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={handleDraftUpdateFromDoneIssues}
                    >
                      Draft from Done Issues
                    </Button>
                  </div>

                  <input type="hidden" name="program_id" value={fundingProgram.id} />
                  <input type="hidden" name="is_public" value="on" />

                  <div className="grid gap-4 sm:grid-cols-3">
                    <Input
                      name="title"
                      required
                      value={updateTitle}
                      onChange={(e) => setUpdateTitle(e.target.value)}
                      placeholder="Update title"
                      className="sm:col-span-2"
                    />
                    <Input
                      name="published_at"
                      type="date"
                      required
                      defaultValue={new Date().toISOString().slice(0, 10)}
                    />
                  </div>

                  <Textarea
                    name="body"
                    required
                    value={updateBody}
                    onChange={(e) => setUpdateBody(e.target.value)}
                    placeholder="Describe milestone progress, test results, or build updates..."
                  />

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <input
                      name="photos"
                      type="file"
                      multiple
                      accept="image/jpeg,image/png,image/webp,image/avif"
                      className="text-xs text-[var(--fg-muted)]"
                    />
                    <Button type="submit" disabled={isPending}>
                      Publish Update
                    </Button>
                  </div>
                </form>
              )}

              {/* Existing Updates */}
              <div className="rounded-[2px] border border-[var(--border)] bg-[var(--surface)] divide-y divide-[var(--border)]">
                {updates.map((u) => (
                  <div key={u.id} className="p-4 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-medium">{u.title}</p>
                      <span className="font-mono text-xs text-[var(--fg-muted)]">
                        {formatDateEn(u.published_at)} · {u.photo_paths.length} photo(s)
                      </span>
                    </div>
                    <p className="whitespace-pre-line text-xs text-[var(--fg-muted)]">{u.body}</p>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {/* ISSUE CREATE / DETAIL MODAL */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-[2px] border border-[var(--border)] bg-[var(--bg)] p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
              <span className="font-mono text-xs uppercase tracking-wider text-[var(--fg-muted)]">
                {editingIssue
                  ? `${projectKey}-${editingIssue.sequence_id}`
                  : `New Issue in ${projectKey}`}
              </span>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-[2px] p-1 text-[var(--fg-muted)] hover:text-[var(--fg)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveIssue} className="space-y-4">
              <div>
                <label className="block text-xs font-medium">Title</label>
                <Input
                  required
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder="Issue title"
                  className="mt-1.5"
                />
              </div>

              <div>
                <label className="block text-xs font-medium">Description</label>
                <Textarea
                  value={formDesc}
                  onChange={(e) => setFormDesc(e.target.value)}
                  placeholder="Acceptance criteria, notes, or links..."
                  className="mt-1.5"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-medium">State</label>
                  <select
                    value={formState}
                    onChange={(e) => setFormState(e.target.value as IssueState)}
                    className="mt-1.5 flex h-9 w-full rounded-[2px] border border-[var(--border)] bg-[var(--surface)] px-2.5 text-xs"
                  >
                    {ISSUE_STATES.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium">Priority</label>
                  <select
                    value={formPriority}
                    onChange={(e) => setFormPriority(e.target.value as IssuePriority)}
                    className="mt-1.5 flex h-9 w-full rounded-[2px] border border-[var(--border)] bg-[var(--surface)] px-2.5 text-xs"
                  >
                    <option value="none">None</option>
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="urgent">Urgent</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium">Assignee</label>
                  <select
                    value={formAssignee}
                    onChange={(e) => setFormAssignee(e.target.value)}
                    className="mt-1.5 flex h-9 w-full rounded-[2px] border border-[var(--border)] bg-[var(--surface)] px-2.5 text-xs"
                  >
                    <option value="">Unassigned</option>
                    {workspaceUsers.map((u) => (
                      <option key={u.user_id} value={u.user_id}>
                        {u.full_name || u.email} ({u.role})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium">Due Date</label>
                  <Input
                    type="date"
                    value={formDueDate}
                    onChange={(e) => setFormDueDate(e.target.value)}
                    className="mt-1.5 h-9 text-xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium">Funding Milestone</label>
                  <select
                    value={formMilestone}
                    onChange={(e) => setFormMilestone(e.target.value)}
                    className="mt-1.5 flex h-9 w-full rounded-[2px] border border-[var(--border)] bg-[var(--surface)] px-2.5 text-xs"
                  >
                    <option value="">— None —</option>
                    {milestones.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium">Funding Deliverable</label>
                  <select
                    value={formDeliverable}
                    onChange={(e) => setFormDeliverable(e.target.value)}
                    className="mt-1.5 flex h-9 w-full rounded-[2px] border border-[var(--border)] bg-[var(--surface)] px-2.5 text-xs"
                  >
                    <option value="">— None —</option>
                    {deliverables.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.title}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium">Labels (comma separated)</label>
                <Input
                  value={formLabels}
                  onChange={(e) => setFormLabels(e.target.value)}
                  placeholder="gameplay, shader, bug"
                  className="mt-1.5 h-9 text-xs"
                />
              </div>

              <div className="flex items-center justify-between pt-2">
                {editingIssue &&
                (isPmOrAdmin || editingIssue.reporter_id === currentUser.id) ? (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={isPending}
                    onClick={() => handleDeleteIssue(editingIssue.id)}
                  >
                    <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                    Delete
                  </Button>
                ) : (
                  <div />
                )}
                <Button type="submit" disabled={isPending}>
                  {isPending ? "Saving..." : editingIssue ? "Save Issue" : "Create Issue"}
                </Button>
              </div>
            </form>

            {/* Comments Thread */}
            {editingIssue && (
              <div className="border-t border-[var(--border)] pt-4 space-y-3">
                <h3 className="font-mono text-xs uppercase tracking-wider text-[var(--fg-muted)]">
                  Activity &amp; Comments ({issueComments.length})
                </h3>

                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {issueComments.map((c) => {
                    const author = userMap.get(c.author_id);
                    return (
                      <div
                        key={c.id}
                        className="rounded-[2px] border border-[var(--border)] bg-[var(--surface)] p-2.5 text-xs"
                      >
                        <div className="flex items-center justify-between text-[11px] text-[var(--fg-muted)]">
                          <span className="font-medium text-[var(--fg)]">
                            {author?.full_name || author?.email || "Member"}
                          </span>
                          <span className="font-mono">{formatDateEn(c.created_at)}</span>
                        </div>
                        <p className="mt-1 whitespace-pre-line">{c.body}</p>
                      </div>
                    );
                  })}
                </div>

                <form onSubmit={handleAddComment} className="flex gap-2">
                  <Input
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    placeholder="Write a comment..."
                    className="h-9 text-xs"
                  />
                  <Button type="submit" size="sm" disabled={isPending || !commentText.trim()}>
                    <Send className="h-3.5 w-3.5" />
                  </Button>
                </form>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
