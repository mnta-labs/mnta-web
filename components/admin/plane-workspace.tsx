"use client";

import { useEffect, useId, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import {
  AlertCircle,
  BarChart3,
  Calendar,
  CheckCircle2,
  Circle,
  Clock,
  ExternalLink,
  FileText,
  GanttChart,
  GitBranch,
  GripVertical,
  Landmark,
  Layers,
  LayoutGrid,
  Link2,
  List,
  MessageSquare,
  MessagesSquare,
  Milestone,
  Newspaper,
  Package,
  PenTool,
  Plus,
  Rocket,
  Send,
  Table2,
  Trash2,
  TrendingDown,
  Upload,
  X,
  XCircle,
} from "lucide-react";
import { IssueJiraPanels } from "@/components/admin/workspace/issue-jira-panels";
import {
  EPIC_COLOR_PALETTE,
  getEpicColorKey,
  ProjectEpicsView,
} from "@/components/admin/workspace/project-epics-view";
import { ProjectCalendarView } from "@/components/admin/workspace/project-calendar-view";
import { ProjectGanttView } from "@/components/admin/workspace/project-gantt-view";
import { ProjectGithubView } from "@/components/admin/workspace/project-github-view";
import { ProjectOverviewView } from "@/components/admin/workspace/project-overview-view";
import { ProjectReleasesView } from "@/components/admin/workspace/project-releases-view";
import { ProjectReportsView } from "@/components/admin/workspace/project-reports-view";
import { ProjectScrumView } from "@/components/admin/workspace/project-scrum-view";
import { ProjectTableView } from "@/components/admin/workspace/project-table-view";
import { ProjectWhiteboardView } from "@/components/admin/workspace/project-whiteboard-view";
import { Button } from "@/components/ui/button";
import { FileInput } from "@/components/ui/file-input";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import {
  bulkUpdateIssuesAction,
  updateProjectBoardConfigAction,
} from "@/app/admin/jira-actions";
import {
  addIssueCommentAction,
  createProjectDocumentAction,
  deleteProjectDocumentAction,
  deleteProjectIssueAction,
  getR2DownloadUrlAction,
  getR2UploadUrlAction,
  linkFundingProgramToProjectAction,
  sendProjectMessageAction,
  syncMilestoneProgressAction,
  updateIssueStateAction,
  upsertProjectIssueAction,
} from "@/app/admin/workspace-actions";
import {
  upsertFundingDeliverableAction,
  upsertFundingMilestoneAction,
  upsertFundingUpdateAction,
} from "@/app/admin/actions";
import { cn, formatDateEn, formatIdr, safeHref } from "@/lib/utils";
import type {
  FundingBudgetItemRow,
  FundingDeliverableRow,
  FundingMilestoneRow,
  FundingProgramRow,
  FundingUpdateRow,
  IncidentSeverity,
  IssueAttachmentRow,
  IssueCommentRow,
  IssueHistoryRow,
  IssueLinkRow,
  IssuePriority,
  IssueState,
  IssueType,
  IssueWorklogRow,
  ProjectBoardConfig,
  ProjectDocumentRow,
  ProjectIssueRow,
  ProjectMessageRow,
  ProjectReleaseRow,
  ProjectRow,
  ProjectSprintRow,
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
  initialDocuments: ProjectDocumentRow[];
  initialMessages: ProjectMessageRow[];
  initialWhiteboard: unknown[];
  initialSprints: ProjectSprintRow[];
  initialReleases: ProjectReleaseRow[];
  initialIssueLinks: IssueLinkRow[];
  initialWorklogs: IssueWorklogRow[];
  initialHistory: IssueHistoryRow[];
  initialAttachments: IssueAttachmentRow[];
  r2Enabled: boolean;
}

type WorkspaceTab =
  | "overview"
  | "board"
  | "list"
  | "table"
  | "epics"
  | "scrum"
  | "reports"
  | "releases"
  | "calendar"
  | "gantt"
  | "whiteboard"
  | "chat"
  | "milestones"
  | "funding"
  | "documents"
  | "github";

const ISSUE_TYPE_LABELS: Record<IssueType, { label: string; badgeClass: string }> = {
  task: { label: "Task", badgeClass: "border-[var(--border)] text-[var(--fg-muted)]" },
  epic: {
    label: "Epic",
    badgeClass: "border-[var(--fg)]/40 bg-[var(--fg)]/5 text-[var(--fg)]",
  },
  incident: {
    label: "Incident",
    badgeClass: "border-[var(--brand-mark)]/60 bg-[var(--brand-mark)]/10 text-[var(--brand-mark)]",
  },
  dev_request: {
    label: "Dev Req",
    badgeClass: "border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--fg)]",
  },
  bug: {
    label: "Bug",
    badgeClass: "border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--fg)]",
  },
};

const ISSUE_STATES: { id: IssueState; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "backlog", label: "Backlog", icon: Circle },
  { id: "todo", label: "Todo", icon: Circle },
  { id: "in_progress", label: "In Progress", icon: Clock },
  { id: "in_review", label: "In Review", icon: AlertCircle },
  { id: "done", label: "Done", icon: CheckCircle2 },
  { id: "cancelled", label: "Cancelled", icon: XCircle },
];

const PRIORITY_STYLES: Record<IssuePriority, string> = {
  urgent: "border-[var(--brand-mark)]/60 text-[var(--brand-mark)] bg-[var(--brand-mark)]/5",
  high: "border-[var(--fg)]/50 text-[var(--fg)] bg-[var(--fg)]/5",
  medium: "border-[var(--border)] text-[var(--fg)]",
  low: "border-[var(--border)] text-[var(--fg-muted)]",
  none: "border-[var(--border)] text-[var(--fg-muted)]/70",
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
  initialDocuments,
  initialMessages,
  initialWhiteboard,
  initialSprints,
  initialReleases,
  initialIssueLinks,
  initialWorklogs,
  initialHistory,
  initialAttachments,
  r2Enabled,
}: PlaneWorkspaceProps) {
  const boardConfig = (project.board_config ?? {}) as ProjectBoardConfig;
  const [tab, setTab] = useState<WorkspaceTab>("board");
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  // Filters, Swimlanes & Bulk Selection
  const [search, setSearch] = useState("");
  const [stateFilter, setStateFilter] = useState<IssueState | "all">("all");
  const [priorityFilter, setPriorityFilter] = useState<IssuePriority | "all">("all");
  const [typeFilter, setTypeFilter] = useState<IssueType | "all">("all");
  const [sprintFilter, setSprintFilter] = useState<string>("all");
  const [epicFilter, setEpicFilter] = useState<string>("all");
  const [assigneeFilter, setAssigneeFilter] = useState<string>("all");
  const [swimlaneMode, setSwimlaneMode] = useState<"none" | "priority">("none");
  const [selectedIssueIds, setSelectedIssueIds] = useState<string[]>([]);
  const [bulkState, setBulkState] = useState<IssueState | "">("");
  const [bulkSprintId, setBulkSprintId] = useState<string>("");
  const [bulkReleaseId, setBulkReleaseId] = useState<string>("");
  const [draggedIssueId, setDraggedIssueId] = useState<string | null>(null);
  const [dragOverState, setDragOverState] = useState<IssueState | null>(null);
  const [optimisticStates, setOptimisticStates] = useState<Record<string, IssueState>>({});

  // Issue Modal (Create / Edit)
  const [modalOpen, setModalOpen] = useState(false);
  const [editingIssue, setEditingIssue] = useState<ProjectIssueRow | null>(null);
  const [formTitle, setFormTitle] = useState("");
  const [formDesc, setFormDesc] = useState("");
  const [formState, setFormState] = useState<IssueState>("todo");
  const [formPriority, setFormPriority] = useState<IssuePriority>("medium");
  const [formIssueType, setFormIssueType] = useState<IssueType>("task");
  const [formSeverity, setFormSeverity] = useState<IncidentSeverity>("sev2");
  const [formStoryPoints, setFormStoryPoints] = useState<number>(0);
  const [formEstimateMinutes, setFormEstimateMinutes] = useState<number>(0);
  const [formParentId, setFormParentId] = useState<string>("");
  const [formReleaseId, setFormReleaseId] = useState<string>("");
  const [formSprintId, setFormSprintId] = useState<string>("");
  const [formGithubUrl, setFormGithubUrl] = useState<string>("");
  const [formAssignees, setFormAssignees] = useState<string[]>([]);
  const [formMilestone, setFormMilestone] = useState<string>("");
  const [formDeliverable, setFormDeliverable] = useState<string>("");
  const [formDueDate, setFormDueDate] = useState<string>("");
  const [formLabels, setFormLabels] = useState<string>("");
  const [commentText, setCommentText] = useState("");

  // Quick Funding Update draft
  const [updateTitle, setUpdateTitle] = useState("");
  const [updateBody, setUpdateBody] = useState("");

  // Documents & Files vault
  const [docCategoryFilter, setDocCategoryFilter] = useState<string>("all");
  const [docMode, setDocMode] = useState<"external_link" | "r2">("external_link");
  const [docTitle, setDocTitle] = useState("");
  const [docCategory, setDocCategory] = useState<
    "gdd" | "design" | "build" | "legal_funding" | "reference" | "general"
  >("gdd");
  const [docUrl, setDocUrl] = useState("");
  const [docSizeLabel, setDocSizeLabel] = useState("");
  const [docNotes, setDocNotes] = useState("");
  const [docFile, setDocFile] = useState<File | null>(null);
  const [docUploading, setDocUploading] = useState(false);

  // Team-only Project Chat (Realtime)
  const [realtimeMessages, setRealtimeMessages] = useState<ProjectMessageRow[]>([]);
  const [deletedMessageIds, setDeletedMessageIds] = useState<string[]>([]);
  const [chatDraft, setChatDraft] = useState("");
  const chatEndRef = useRef<HTMLDivElement>(null);
  const chatChannelId = useId();

  const chatMessages = useMemo(() => {
    const deletedSet = new Set(deletedMessageIds);
    const merged = new Map<string, ProjectMessageRow>();
    for (const m of initialMessages) {
      if (!deletedSet.has(m.id)) merged.set(m.id, m);
    }
    for (const m of realtimeMessages) {
      if (!deletedSet.has(m.id)) merged.set(m.id, m);
    }
    return Array.from(merged.values()).sort((a, b) =>
      a.created_at.localeCompare(b.created_at),
    );
  }, [initialMessages, realtimeMessages, deletedMessageIds]);

  useEffect(() => {
    const supabase = createBrowserSupabaseClient();
    const channel = supabase
      .channel(`project-chat-${project.id}-${chatChannelId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "project_messages",
          filter: `project_id=eq.${project.id}`,
        },
        (payload) => {
          const incoming = payload.new as ProjectMessageRow;
          setRealtimeMessages((prev) =>
            prev.some((m) => m.id === incoming.id) ? prev : [...prev, incoming],
          );
        },
      )
      .on(
        "postgres_changes",
        {
          event: "DELETE",
          schema: "public",
          table: "project_messages",
          filter: `project_id=eq.${project.id}`,
        },
        (payload) => {
          const removedId = (payload.old as { id?: string }).id;
          if (removedId) {
            setDeletedMessageIds((prev) =>
              prev.includes(removedId) ? prev : [...prev, removedId],
            );
          }
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
}, [project.id, chatChannelId]);

useEffect(() => {
  if (tab === "chat") {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }
}, [chatMessages.length, tab]);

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

const effectiveIssues = useMemo(() => {
  return initialIssues.map((issue) => {
    const override = optimisticStates[issue.id];
    return override ? { ...issue, state: override } : issue;
  });
}, [initialIssues, optimisticStates]);

const epicList = useMemo(
  () => effectiveIssues.filter((i) => i.issue_type === "epic"),
  [effectiveIssues],
);

const epicMap = useMemo(() => {
  const m = new Map<string, ProjectIssueRow>();
  for (const e of epicList) m.set(e.id, e);
  return m;
}, [epicList]);

const filteredIssues = useMemo(() => {
  return effectiveIssues.filter((issue) => {
    if (stateFilter !== "all" && issue.state !== stateFilter) return false;
    if (priorityFilter !== "all" && issue.priority !== priorityFilter) return false;
    if (typeFilter !== "all" && issue.issue_type !== typeFilter) return false;
    if (sprintFilter !== "all" && issue.sprint_id !== sprintFilter) return false;
    if (epicFilter !== "all" && issue.parent_id !== epicFilter && issue.id !== epicFilter) {
      return false;
    }
    if (assigneeFilter !== "all") {
      const ids =
        issue.assignee_ids && issue.assignee_ids.length > 0
          ? issue.assignee_ids
          : issue.assignee_id
            ? [issue.assignee_id]
            : [];
      if (!ids.includes(assigneeFilter)) return false;
    }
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
}, [effectiveIssues, stateFilter, priorityFilter, typeFilter, sprintFilter, epicFilter, assigneeFilter, search, projectKey]);

function openNewIssueModal(
  defaultState: IssueState = "todo",
  defaultType: IssueType = "task",
  defaultSprintId: string | null = null,
  defaultParentId: string | null = null,
) {
  setEditingIssue(null);
  setFormTitle("");
  setFormDesc("");
  setFormState(defaultState);
  setFormPriority(defaultType === "incident" ? "urgent" : "medium");
  setFormIssueType(defaultType);
  setFormSeverity("sev2");
  setFormStoryPoints(0);
  setFormEstimateMinutes(0);
  setFormParentId(defaultParentId ?? "");
  setFormReleaseId("");
  setFormSprintId(defaultType === "epic" ? "" : (defaultSprintId ?? ""));
  setFormGithubUrl("");
  setFormAssignees([]);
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
  setFormIssueType((issue.issue_type as IssueType) || "task");
  setFormSeverity((issue.severity as IncidentSeverity) || "sev2");
  setFormStoryPoints(issue.story_points ?? 0);
  setFormEstimateMinutes(issue.estimate_minutes ?? 0);
  setFormParentId(issue.parent_id ?? "");
  setFormReleaseId(issue.release_id ?? "");
  setFormSprintId(issue.sprint_id ?? "");
  setFormGithubUrl(issue.github_issue_url ?? "");
  setFormAssignees(
    issue.assignee_ids && issue.assignee_ids.length > 0
      ? issue.assignee_ids
      : issue.assignee_id
        ? [issue.assignee_id]
        : [],
  );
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
      issue_type: formIssueType,
      severity: formIssueType === "incident" ? formSeverity : null,
      story_points: formStoryPoints,
      estimate_minutes: formEstimateMinutes,
      parent_id: formParentId || null,
      release_id: formReleaseId || null,
      sprint_id: formSprintId || null,
      github_issue_url: formGithubUrl || null,
      assignee_ids: formAssignees,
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
  setOptimisticStates((prev) => ({ ...prev, [issueId]: nextState }));
  startTransition(async () => {
    const res = await updateIssueStateAction(issueId, nextState, project.slug);
    setOptimisticStates((prev) => {
      const next = { ...prev };
      delete next[issueId];
      return next;
    });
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

function handleBulkApply() {
  if (selectedIssueIds.length === 0) return;
  startTransition(async () => {
    const res = await bulkUpdateIssuesAction({
      projectId: project.id,
      projectSlug: project.slug,
      issueIds: selectedIssueIds,
      state: bulkState || undefined,
      sprintId: bulkSprintId === "__none__" ? null : bulkSprintId || undefined,
      releaseId: bulkReleaseId === "__none__" ? null : bulkReleaseId || undefined,
    });
    setFeedback({ ok: res.ok, text: res.message });
    if (res.ok) {
      setSelectedIssueIds([]);
      setBulkState("");
      setBulkSprintId("");
      setBulkReleaseId("");
    }
  });
}

function handleSaveCurrentFilter() {
  const filterName = window.prompt("Name for this saved filter:");
  if (!filterName?.trim()) return;
  const nextFilters = [
    ...(boardConfig.savedFilters ?? []),
    {
      id: `${Date.now()}`,
      name: filterName.trim(),
      query: search || undefined,
      state: stateFilter !== "all" ? stateFilter : undefined,
      issueType: typeFilter !== "all" ? typeFilter : undefined,
      priority: priorityFilter !== "all" ? priorityFilter : undefined,
      assigneeId: assigneeFilter !== "all" ? assigneeFilter : undefined,
      sprintId: sprintFilter !== "all" ? sprintFilter : undefined,
    },
  ];
  startTransition(async () => {
    const res = await updateProjectBoardConfigAction({
      projectId: project.id,
      projectSlug: project.slug,
      config: { ...boardConfig, savedFilters: nextFilters },
    });
    setFeedback({ ok: res.ok, text: res.ok ? `Saved filter "${filterName.trim()}".` : res.message });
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

async function handleSaveDocument(e: React.FormEvent) {
  e.preventDefault();
  setFeedback(null);

  if (docMode === "r2") {
    if (!docFile) {
      setFeedback({ ok: false, text: "Select a file to upload to Cloudflare R2." });
      return;
    }
    if (docFile.size > 25 * 1024 * 1024) {
      setFeedback({ ok: false, text: "File must be 25 MB or smaller per upload." });
      return;
    }
    setDocUploading(true);
    try {
      const presign = await getR2UploadUrlAction(project.id, docFile.name, docFile.size);
      if (!presign.ok || !presign.uploadUrl || !presign.objectKey) {
        setFeedback({ ok: false, text: presign.message ?? "Failed to get upload URL." });
        return;
      }
      const putRes = await fetch(presign.uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": docFile.type || "application/octet-stream" },
        body: docFile,
      });
      if (!putRes.ok) {
        setFeedback({ ok: false, text: `R2 upload failed (${putRes.status}).` });
        return;
      }
      const sizeMb =
        docFile.size >= 1024 * 1024
          ? `${(docFile.size / (1024 * 1024)).toFixed(1)} MB`
          : `${Math.max(1, Math.round(docFile.size / 1024))} KB`;

      const res = await createProjectDocumentAction({
        project_id: project.id,
        project_slug: project.slug,
        title: docTitle || docFile.name,
        category: docCategory,
        storage_provider: "r2",
        url: presign.objectKey,
        file_size_label: sizeMb,
        notes: docNotes,
      });
      setFeedback({ ok: res.ok, text: res.message });
      if (res.ok) {
        setDocTitle("");
        setDocFile(null);
        setDocSizeLabel("");
        setDocNotes("");
      }
    } finally {
      setDocUploading(false);
    }
    return;
  }

  startTransition(async () => {
    const res = await createProjectDocumentAction({
      project_id: project.id,
      project_slug: project.slug,
      title: docTitle,
      category: docCategory,
      storage_provider: "external_link",
      url: docUrl,
      file_size_label: docSizeLabel || null,
      notes: docNotes,
    });
    setFeedback({ ok: res.ok, text: res.message });
    if (res.ok) {
      setDocTitle("");
      setDocUrl("");
      setDocSizeLabel("");
      setDocNotes("");
    }
  });
}

async function handleOpenR2Document(objectKey: string) {
  const res = await getR2DownloadUrlAction(objectKey);
  if (res.ok && res.downloadUrl) {
    window.open(res.downloadUrl, "_blank", "noopener,noreferrer");
  } else {
    setFeedback({ ok: false, text: res.message ?? "Could not generate download link." });
  }
}

function handleSendChatMessage(e: React.FormEvent) {
  e.preventDefault();
  const trimmed = chatDraft.trim();
  if (!trimmed) return;
  setFeedback(null);
  setChatDraft("");
  startTransition(async () => {
    const res = await sendProjectMessageAction(project.id, project.slug, trimmed);
    if (!res.ok) {
      setFeedback({ ok: false, text: res.message });
      setChatDraft(trimmed);
    }
  });
}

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
        className={`border-l-2 bg-[var(--surface)] px-4 py-3 text-xs ${feedback.ok ? "border-emerald-500" : "border-[var(--brand-mark)]"
          }`}
      >
        {feedback.text}
      </div>
    )}

    {/* Plane Navigation Tabs */}
    <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border)]">
      <div className="flex gap-1 overflow-x-auto">
        {[
          { id: "overview" as const, label: "Overview", icon: BarChart3 },
          { id: "board" as const, label: "Board", icon: LayoutGrid },
          { id: "list" as const, label: "List", icon: List },
          { id: "table" as const, label: "Table", icon: Table2 },
          { id: "epics" as const, label: `Epics (${epicList.length})`, icon: Layers },
          { id: "scrum" as const, label: `Scrum (${initialSprints.length})`, icon: Rocket },
          { id: "reports" as const, label: "Reports", icon: TrendingDown },
          { id: "releases" as const, label: `Releases (${initialReleases.length})`, icon: Package },
          { id: "calendar" as const, label: "Calendar", icon: Calendar },
          { id: "gantt" as const, label: "Gantt", icon: GanttChart },
          { id: "whiteboard" as const, label: "Whiteboard", icon: PenTool },
          {
            id: "chat" as const,
            label: `Team Chat (${chatMessages.length})`,
            icon: MessagesSquare,
          },
          {
            id: "milestones" as const,
            label: `Milestones (${milestones.length})`,
            icon: Milestone,
          },
          {
            id: "funding" as const,
            label: `Funding (${updates.length})`,
            icon: Newspaper,
          },
          {
            id: "documents" as const,
            label: `Files (${initialDocuments.length})`,
            icon: FileText,
          },
          {
            id: "github" as const,
            label: "GitHub",
            icon: GitBranch,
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

      {(tab === "board" || tab === "list" || tab === "table") && (
        <div className="flex flex-wrap items-center gap-2 pb-2">
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter issues..."
            className="h-8 w-40 text-xs"
          />
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as IssueType | "all")}
            className="h-8 rounded-[2px] border border-[var(--border)] bg-[var(--surface)] px-2 text-xs"
          >
            <option value="all">All Types</option>
            <option value="task">Task</option>
            <option value="epic">Top-level Planning</option>
            <option value="dev_request">Dev Request</option>
            <option value="bug">Bug Tracking</option>
            <option value="incident">Incident Response</option>
          </select>
          {initialSprints.length > 0 && (
            <select
              value={sprintFilter}
              onChange={(e) => setSprintFilter(e.target.value)}
              className="h-8 rounded-[2px] border border-[var(--border)] bg-[var(--surface)] px-2 text-xs"
            >
              <option value="all">All Sprints</option>
              {initialSprints.map((sp) => (
                <option key={sp.id} value={sp.id}>
                  {sp.name}
                </option>
              ))}
            </select>
          )}
          {epicList.length > 0 && (
            <select
              value={epicFilter}
              onChange={(e) => setEpicFilter(e.target.value)}
              className="h-8 rounded-[2px] border border-[var(--border)] bg-[var(--surface)] px-2 text-xs"
            >
              <option value="all">All Epics</option>
              {epicList.map((ep) => (
                <option key={ep.id} value={ep.id}>
                  {ep.title}
                </option>
              ))}
            </select>
          )}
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
          {tab === "board" && (
            <button
              type="button"
              onClick={() => setSwimlaneMode((m) => (m === "none" ? "priority" : "none"))}
              className={cn(
                "h-8 rounded-[2px] border px-2.5 text-xs cursor-pointer",
                swimlaneMode === "priority"
                  ? "border-[var(--brand-mark)] bg-[var(--brand-mark)]/10 text-[var(--fg)]"
                  : "border-[var(--border)] bg-[var(--surface)] text-[var(--fg-muted)]",
              )}
            >
              Swimlanes: {swimlaneMode === "priority" ? "Priority" : "Off"}
            </button>
          )}
          {(boardConfig.savedFilters ?? []).length > 0 && (
            <select
              defaultValue=""
              onChange={(e) => {
                const sf = (boardConfig.savedFilters ?? []).find((f) => f.id === e.target.value);
                if (!sf) return;
                setSearch(sf.query ?? "");
                setStateFilter((sf.state as IssueState) || "all");
                setTypeFilter((sf.issueType as IssueType) || "all");
                setPriorityFilter((sf.priority as IssuePriority) || "all");
                setAssigneeFilter(sf.assigneeId || "all");
                setSprintFilter(sf.sprintId || "all");
              }}
              className="h-8 rounded-[2px] border border-[var(--border)] bg-[var(--surface)] px-2 text-xs"
            >
              <option value="">Saved Filters</option>
              {(boardConfig.savedFilters ?? []).map((sf) => (
                <option key={sf.id} value={sf.id}>
                  {sf.name}
                </option>
              ))}
            </select>
          )}
          {isPmOrAdmin && (
            <button
              type="button"
              onClick={handleSaveCurrentFilter}
              className="h-8 rounded-[2px] border border-[var(--border)] bg-[var(--surface)] px-2.5 text-xs text-[var(--fg-muted)] hover:text-[var(--fg)] cursor-pointer"
            >
              Save Filter
            </button>
          )}
        </div>
      )}
    </div>

    {/* TAB 0: OVERVIEW & WORKLOAD */}
    {tab === "overview" && (
      <ProjectOverviewView
        project={project}
        projectKey={projectKey}
        issues={effectiveIssues}
        workspaceUsers={workspaceUsers}
        milestones={milestones}
        fundingProgram={fundingProgram}
        onOpenIssue={openEditIssueModal}
      />
    )}

    {/* TAB 1: KANBAN BOARD */}
    {tab === "board" && (
      <div className="flex gap-4 overflow-x-auto pb-4">
        {ISSUE_STATES.map((col) => {
          const colIssues = filteredIssues.filter(
            (i) => i.state === col.id && (typeFilter === "epic" || i.issue_type !== "epic"),
          );
          const ColIcon = col.icon;
          const isDropTarget = dragOverState === col.id;
          return (
            <div
              key={col.id}
              onDragOver={(e) => {
                e.preventDefault();
                if (dragOverState !== col.id) setDragOverState(col.id);
              }}
              onDragLeave={() => {
                if (dragOverState === col.id) setDragOverState(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                setDragOverState(null);
                const droppedId = e.dataTransfer.getData("text/plain") || draggedIssueId;
                setDraggedIssueId(null);
                if (!droppedId) return;
                const targetIssue = effectiveIssues.find((i) => i.id === droppedId);
                if (targetIssue && targetIssue.state !== col.id) {
                  handleQuickStateChange(droppedId, col.id);
                }
              }}
              className={cn(
                "flex w-72 shrink-0 flex-col rounded-[2px] border transition-colors",
                isDropTarget
                  ? "border-[var(--brand-mark)] bg-[var(--brand-mark)]/5"
                  : "border-[var(--border)] bg-[var(--bg-subtle)]",
              )}
            >
              <div className="flex items-center justify-between border-b border-[var(--border)] px-3 py-2.5">
                <div className="flex items-center gap-2">
                  <ColIcon className="h-3.5 w-3.5 text-[var(--fg-muted)]" />
                  <span className="text-xs font-semibold">
                    {boardConfig.columnLabels?.[col.id] || col.label}
                  </span>
                  {(() => {
                    const wipLimit = boardConfig.wipLimits?.[col.id] ?? 0;
                    const overWip = wipLimit > 0 && colIssues.length > wipLimit;
                    return (
                      <span
                        className={cn(
                          "font-mono text-[11px]",
                          overWip ? "font-semibold text-red-500" : "text-[var(--fg-muted)]",
                        )}
                        title={wipLimit > 0 ? `WIP Limit: ${wipLimit}` : undefined}
                      >
                        {wipLimit > 0 ? `${colIssues.length}/${wipLimit}` : colIssues.length}
                      </span>
                    );
                  })()}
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
                {(swimlaneMode === "priority"
                  ? [...colIssues].sort((a, b) => {
                      const order: Record<IssuePriority, number> = {
                        urgent: 0,
                        high: 1,
                        medium: 2,
                        low: 3,
                        none: 4,
                      };
                      return order[a.priority] - order[b.priority];
                    })
                  : colIssues
                ).map((issue, idx, arr) => {
                  const showSwimlaneHeader =
                    swimlaneMode === "priority" &&
                    (idx === 0 || arr[idx - 1]?.priority !== issue.priority);
                  const assigneeIds =
                    issue.assignee_ids && issue.assignee_ids.length > 0
                      ? issue.assignee_ids
                      : issue.assignee_id
                        ? [issue.assignee_id]
                        : [];
                  const assignees = assigneeIds
                    .map((id) => userMap.get(id))
                    .filter((u): u is WorkspaceUserRow => Boolean(u));
                  const milestone = issue.milestone_id ? milestoneMap.get(issue.milestone_id) : null;
                  const commentCount = initialComments.filter((c) => c.issue_id === issue.id).length;

                  return (
                    <div key={issue.id} className="space-y-1.5">
                      {showSwimlaneHeader && (
                        <div className="pt-1 font-mono text-[10px] uppercase tracking-widest text-[var(--fg-muted)]">
                          ── {issue.priority}
                        </div>
                      )}
                      <div
                        draggable
                        onClick={() => openEditIssueModal(issue)}
                        onDragStart={(e) => {
                          setDraggedIssueId(issue.id);
                          e.dataTransfer.setData("text/plain", issue.id);
                          e.dataTransfer.effectAllowed = "move";
                        }}
                        onDragEnd={() => {
                          setDraggedIssueId(null);
                          setDragOverState(null);
                        }}
                        className={cn(
                          "group rounded-[2px] border border-[var(--border)] bg-[var(--surface)] p-3 space-y-2.5 hover:border-[var(--fg)]/40 transition-colors cursor-pointer active:cursor-grabbing",
                          draggedIssueId === issue.id && "opacity-50",
                        )}
                      >
                        <p className="text-[13px] font-medium leading-snug text-[var(--fg)] group-hover:underline">
                          {issue.title}
                        </p>

                        {(issue.parent_id || milestone) && (
                          <div className="flex flex-wrap gap-1.5">
                            {(() => {
                              const parentEpic = issue.parent_id
                                ? epicMap.get(issue.parent_id)
                                : null;
                              if (!parentEpic) return null;
                              return (
                                <span className="inline-flex max-w-full items-center rounded-[2px] border border-[var(--border)] bg-[var(--bg-subtle)] px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-tight text-[var(--fg)]">
                                  <span className="truncate">{parentEpic.title}</span>
                                </span>
                              );
                            })()}
                            {milestone && (
                              <span className="inline-flex max-w-full items-center gap-1 rounded-[2px] border border-[var(--border)] bg-[var(--bg)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--fg-muted)]">
                                <Milestone className="h-2.5 w-2.5 shrink-0" />
                                <span className="truncate">{milestone.title}</span>
                              </span>
                            )}
                          </div>
                        )}

                        <div className="flex items-center justify-between gap-2 pt-0.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="inline-flex items-center gap-1 font-mono text-[10px] text-[var(--fg-muted)]">
                              <GripVertical className="h-3 w-3 opacity-40" />
                              {projectKey}-{issue.sequence_id}
                            </span>
                            {issue.issue_type !== "task" && (
                              <span
                                className={cn(
                                  "rounded-[2px] border px-1 py-0.2 font-mono text-[9px] uppercase",
                                  ISSUE_TYPE_LABELS[(issue.issue_type as IssueType) || "task"]
                                    .badgeClass,
                                )}
                              >
                                {ISSUE_TYPE_LABELS[(issue.issue_type as IssueType) || "task"].label}
                              </span>
                            )}
                            {issue.priority !== "none" && (
                              <span
                                className={cn(
                                  "rounded-[2px] border px-1 py-0.2 font-mono text-[9px] uppercase",
                                  PRIORITY_STYLES[issue.priority],
                                )}
                              >
                                {issue.priority}
                              </span>
                            )}
                            {issue.story_points > 0 && (
                              <span className="rounded-full border border-[var(--border)] bg-[var(--bg)] px-1.5 py-0.2 font-mono text-[9px] text-[var(--fg-muted)]">
                                {issue.story_points}
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-2">
                            {commentCount > 0 && (
                              <span className="inline-flex items-center gap-1 font-mono text-[10px] text-[var(--fg-muted)]">
                                <MessageSquare className="h-3 w-3" />
                                {commentCount}
                              </span>
                            )}
                            {assignees.length > 0 && (
                              <div className="flex -space-x-1.5">
                                {assignees.slice(0, 3).map((a) => (
                                  <span
                                    key={a.user_id}
                                    title={a.full_name || a.email}
                                    className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--bg)] font-mono text-[9px] font-semibold"
                                  >
                                    {getInitials(a.full_name || a.email)}
                                  </span>
                                ))}
                                {assignees.length > 3 && (
                                  <span className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--bg-subtle)] font-mono text-[9px]">
                                    +{assignees.length - 3}
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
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
        <div className="flex flex-wrap items-center justify-between gap-2">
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

          {selectedIssueIds.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 rounded-[2px] border border-[var(--brand-mark)]/50 bg-[var(--surface)] px-3 py-1.5 text-xs">
              <span className="font-mono text-[11px] font-medium">
                {selectedIssueIds.length} selected
              </span>
              <select
                value={bulkState}
                onChange={(e) => setBulkState(e.target.value as IssueState | "")}
                className="h-7 rounded-[2px] border border-[var(--border)] bg-[var(--bg)] px-1.5 text-xs"
              >
                <option value="">State...</option>
                {ISSUE_STATES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
              <select
                value={bulkSprintId}
                onChange={(e) => setBulkSprintId(e.target.value)}
                className="h-7 rounded-[2px] border border-[var(--border)] bg-[var(--bg)] px-1.5 text-xs"
              >
                <option value="">Sprint...</option>
                <option value="__none__">No Sprint</option>
                {initialSprints.map((sp) => (
                  <option key={sp.id} value={sp.id}>
                    {sp.name}
                  </option>
                ))}
              </select>
              <select
                value={bulkReleaseId}
                onChange={(e) => setBulkReleaseId(e.target.value)}
                className="h-7 rounded-[2px] border border-[var(--border)] bg-[var(--bg)] px-1.5 text-xs"
              >
                <option value="">Release...</option>
                <option value="__none__">No Release</option>
                {initialReleases.map((rel) => (
                  <option key={rel.id} value={rel.id}>
                    {rel.name}
                  </option>
                ))}
              </select>
              <Button type="button" size="sm" disabled={isPending} onClick={handleBulkApply}>
                Apply
              </Button>
              <button
                type="button"
                onClick={() => setSelectedIssueIds([])}
                className="text-[11px] text-[var(--fg-muted)] hover:text-[var(--fg)] cursor-pointer"
              >
                Clear
              </button>
            </div>
          )}
        </div>

        <div className="rounded-[2px] border border-[var(--border)] bg-[var(--surface)] divide-y divide-[var(--border)]">
          {filteredIssues.length === 0 ? (
            <p className="p-6 text-center text-xs text-[var(--fg-muted)]">
              No issues match your filters.
            </p>
          ) : (
            filteredIssues.map((issue) => {
              const assigneeIds =
                issue.assignee_ids && issue.assignee_ids.length > 0
                  ? issue.assignee_ids
                  : issue.assignee_id
                    ? [issue.assignee_id]
                    : [];
              const assignees = assigneeIds
                .map((id) => userMap.get(id))
                .filter((u): u is WorkspaceUserRow => Boolean(u));
              const milestone = issue.milestone_id ? milestoneMap.get(issue.milestone_id) : null;
              return (
                <div
                  key={issue.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 hover:bg-[var(--bg-subtle)]"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <input
                      type="checkbox"
                      aria-label={`Select ${issue.title}`}
                      checked={selectedIssueIds.includes(issue.id)}
                      onChange={(e) =>
                        setSelectedIssueIds((prev) =>
                          e.target.checked
                            ? [...prev, issue.id]
                            : prev.filter((id) => id !== issue.id),
                        )
                      }
                      className="h-3.5 w-3.5 shrink-0 accent-[var(--brand-mark)] cursor-pointer"
                    />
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
                    {(() => {
                      const parentEpic = issue.parent_id ? epicMap.get(issue.parent_id) : null;
                      if (!parentEpic) return null;
                      const palette =
                        EPIC_COLOR_PALETTE[getEpicColorKey(parentEpic)] ??
                        EPIC_COLOR_PALETTE.violet!;
                      return (
                        <span
                          className={cn(
                            "hidden shrink-0 rounded-[2px] border px-1.5 py-0.5 font-mono text-[10px] font-medium sm:inline",
                            palette.badge,
                          )}
                        >
                          {parentEpic.title}
                        </span>
                      );
                    })()}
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
                    <span className="w-32 truncate text-right text-xs text-[var(--fg-muted)]">
                      {assignees.length > 0
                        ? assignees.map((a) => (a.full_name || a.email).split(/\s+/)[0]).join(", ")
                        : "Unassigned"}
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    )}

    {/* TAB 2B: CLICKUP-STYLE TABLE VIEW */}
    {tab === "table" && (
      <ProjectTableView
        projectId={project.id}
        projectSlug={project.slug}
        projectKey={projectKey}
        issues={filteredIssues}
        workspaceUsers={workspaceUsers}
        milestones={milestones}
        onOpenIssue={openEditIssueModal}
        onFeedback={setFeedback}
      />
    )}

    {/* TAB 2C: CALENDAR VIEW */}
    {tab === "calendar" && (
      <ProjectCalendarView
        projectKey={projectKey}
        issues={initialIssues}
        milestones={milestones}
        onOpenIssue={openEditIssueModal}
      />
    )}

    {/* TAB 2D: CLICKUP-STYLE GANTT VIEW */}
    {tab === "gantt" && (
      <ProjectGanttView
        projectKey={projectKey}
        issues={initialIssues}
        milestones={milestones}
        onOpenIssue={openEditIssueModal}
      />
    )}

    {/* TAB 2E: INTERACTIVE WHITEBOARD */}
    {tab === "whiteboard" && (
      <ProjectWhiteboardView
        projectId={project.id}
        projectSlug={project.slug}
        projectTitle={project.title}
        initialElements={initialWhiteboard}
        onFeedback={setFeedback}
      />
    )}

    {/* TAB 2E-2: JIRA-STYLE EPICS */}
    {tab === "epics" && (
      <ProjectEpicsView
        projectId={project.id}
        projectSlug={project.slug}
        projectKey={projectKey}
        issues={effectiveIssues}
        workspaceUsers={workspaceUsers}
        boardConfig={boardConfig}
        isPmOrAdmin={isPmOrAdmin}
        onOpenIssue={openEditIssueModal}
        onAddChildIssue={(epicId) => openNewIssueModal("todo", "task", null, epicId)}
        onFilterBoardByEpic={(epicId) => {
          setEpicFilter(epicId);
          setTab("board");
        }}
        onFeedback={setFeedback}
      />
    )}

    {/* TAB 2F: SCRUM & PLANNING */}
    {tab === "scrum" && (
      <ProjectScrumView
        projectId={project.id}
        projectSlug={project.slug}
        projectKey={projectKey}
        issues={effectiveIssues}
        sprints={initialSprints}
        isPmOrAdmin={isPmOrAdmin}
        onOpenIssue={openEditIssueModal}
        onCreateTypedIssue={(t, sId) => {
          if (t === "epic") {
            setTab("epics");
          } else {
            openNewIssueModal("todo", t, sId);
          }
        }}
        onFeedback={setFeedback}
      />
    )}

    {/* TAB 2F-2: REPORTS (BURNDOWN, VELOCITY, TIME TRACKING) */}
    {tab === "reports" && (
      <ProjectReportsView
        issues={effectiveIssues}
        sprints={initialSprints}
        worklogs={initialWorklogs}
        workspaceUsers={workspaceUsers}
      />
    )}

    {/* TAB 2F-3: RELEASES & BOARD SETTINGS */}
    {tab === "releases" && (
      <ProjectReleasesView
        projectId={project.id}
        projectSlug={project.slug}
        projectKey={projectKey}
        issues={effectiveIssues}
        releases={initialReleases}
        boardConfig={boardConfig}
        isPmOrAdmin={isPmOrAdmin}
        onFeedback={setFeedback}
      />
    )}

    {/* TAB 2G: GITHUB INTEGRATION */}
    {tab === "github" && (
      <ProjectGithubView
        projectId={project.id}
        projectSlug={project.slug}
        initialRepo={project.github_repo}
        isPmOrAdmin={isPmOrAdmin}
        onFeedback={setFeedback}
      />
    )}

    {/* TAB 3: TEAM-ONLY PROJECT CHAT */}
    {tab === "chat" && (
      <div className="flex h-[65vh] min-h-[420px] flex-col overflow-hidden rounded-[2px] border border-[var(--border)] bg-[var(--surface)]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--bg-subtle)] px-4 py-3">
          <div className="flex items-center gap-2 min-w-0">
            <MessagesSquare className="h-4 w-4 shrink-0 text-[var(--brand-mark)]" />
            <span className="truncate text-xs font-semibold">
              Team Discussion — {project.title}
            </span>
          </div>
          <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--fg-muted)]">
            Team-only · Visible to all members
          </span>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
          {chatMessages.length === 0 ? (
            <div className="flex h-full items-center justify-center text-center text-xs text-[var(--fg-muted)]">
              No messages yet. Start a team discussion for {project.title}.
            </div>
          ) : (
            chatMessages.map((msg) => {
              const author = userMap.get(msg.author_id);
              const authorName = author?.full_name || author?.email || "Member";
              const authorRole = author?.role ?? "member";
              const isOwn = msg.author_id === currentUser.id;
              const timeLabel = new Intl.DateTimeFormat("en-US", {
                month: "short",
                day: "numeric",
                hour: "2-digit",
                minute: "2-digit",
              }).format(new Date(msg.created_at));

              return (
                <div
                  key={msg.id}
                  className={cn(
                    "flex gap-2.5",
                    isOwn ? "justify-end" : "justify-start",
                  )}
                >
                  {!isOwn && (
                    <span
                      title={authorName}
                      className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--bg-subtle)] font-mono text-[10px] font-semibold text-[var(--fg)]"
                    >
                      {getInitials(authorName)}
                    </span>
                  )}

                  <div
                    className={cn(
                      "flex max-w-[80%] flex-col gap-1 sm:max-w-[68%]",
                      isOwn ? "items-end" : "items-start",
                    )}
                  >
                    <div
                      className={cn(
                        "flex flex-wrap items-center gap-1.5 px-0.5 text-[11px]",
                        isOwn ? "flex-row-reverse" : "flex-row",
                      )}
                    >
                      <span className="font-medium text-[var(--fg)]">
                        {isOwn ? "You" : authorName}
                      </span>
                      <span className="rounded-[2px] border border-[var(--border)] px-1 py-0.2 font-mono text-[9px] uppercase text-[var(--fg-muted)]">
                        {authorRole}
                      </span>
                      <span className="font-mono text-[10px] text-[var(--fg-muted)]">
                        {timeLabel}
                      </span>
                    </div>

                    <div
                      className={cn(
                        "rounded-[2px] px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-line break-words",
                        isOwn
                          ? "bg-[var(--fg)] text-[var(--bg)]"
                          : "border border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--fg)]",
                      )}
                    >
                      {msg.body}
                    </div>
                  </div>
                </div>
              );
            })
          )}
          <div ref={chatEndRef} />
        </div>

        <div className="relative border-t border-[var(--border)] bg-[var(--bg-subtle)] p-3">
          {(() => {
            const match = chatDraft.match(/@([^\s@]*)$/);
            if (!match) return null;
            const q = (match[1] ?? "").toLowerCase();
            const candidates = [
              { id: "all", label: "all", sub: "Notify entire team" },
              ...workspaceUsers
                .filter((u) => u.user_id !== currentUser.id)
                .map((u) => ({
                  id: u.user_id,
                  label: u.full_name || u.email.split("@")[0] || "member",
                  sub: `${u.role.toUpperCase()} · ${u.email}`,
                })),
            ].filter((c) => c.label.toLowerCase().includes(q));

            if (candidates.length === 0) return null;
            return (
              <div className="absolute bottom-full left-3 right-3 mb-1 max-h-44 overflow-y-auto rounded-[2px] border border-[var(--border)] bg-[var(--bg)] shadow-md">
                {candidates.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setChatDraft((prev) =>
                        prev.replace(/@([^\s@]*)$/, `@${c.label} `),
                      );
                    }}
                    className="flex w-full items-center justify-between px-3 py-2 text-left text-xs hover:bg-[var(--bg-subtle)] cursor-pointer"
                  >
                    <span className="font-medium">@{c.label}</span>
                    <span className="font-mono text-[10px] text-[var(--fg-muted)]">
                      {c.sub}
                    </span>
                  </button>
                ))}
              </div>
            );
          })()}

          <form onSubmit={handleSendChatMessage} className="flex items-center gap-2">
            <Input
              value={chatDraft}
              onChange={(e) => setChatDraft(e.target.value)}
              placeholder={`Message ${project.title} team... (type @ to tag someone)`}
              maxLength={4000}
              className="flex-1 bg-[var(--surface)] text-xs"
            />
            <Button type="submit" size="sm" disabled={isPending || !chatDraft.trim()}>
              <Send className="mr-1.5 h-3.5 w-3.5" />
              Send
            </Button>
          </form>
        </div>
      </div>
    )}

    {/* TAB 4: MILESTONES & DELIVERABLES (FUNDING SYNC) */}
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
                  <FileInput
                    name="photos"
                    multiple
                    accept="image/jpeg,image/png,image/webp,image/avif"
                    maxSizeMb={10}
                    className="flex-1 min-w-[240px]"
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

    {/* TAB 5: DOCUMENTS & FILES VAULT */}
    {tab === "documents" && (
      <div className="space-y-6">
        <div className="rounded-[2px] border border-[var(--border)] bg-[var(--bg-subtle)] p-4 text-xs text-[var(--fg-muted)]">
          <strong className="text-[var(--fg)]">Large-File Architecture:</strong> Files are not
          stored in Supabase Storage (1 GB limit). Save organized links from{" "}
          <strong className="text-[var(--fg)]">Google Drive, Figma, Notion, or GitHub</strong>
          {r2Enabled
            ? ", or upload directly to Cloudflare R2 (10 GB free, zero egress)."
            : " — or add Cloudflare R2 env vars later to enable direct multi-GB uploads."}
        </div>

        {/* Add Document Form */}
        <form
          onSubmit={handleSaveDocument}
          className="rounded-[2px] border border-[var(--border)] bg-[var(--surface)] p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-semibold">Add Project Document or File</h2>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => setDocMode("external_link")}
                className={cn(
                  "inline-flex items-center gap-1 rounded-[2px] border px-2.5 py-1 text-xs cursor-pointer",
                  docMode === "external_link"
                    ? "border-[var(--fg)] bg-[var(--fg)] text-[var(--bg)]"
                    : "border-[var(--border)] text-[var(--fg-muted)]",
                )}
              >
                <Link2 className="h-3 w-3" />
                External Link
              </button>
              {r2Enabled && (
                <button
                  type="button"
                  onClick={() => setDocMode("r2")}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-[2px] border px-2.5 py-1 text-xs cursor-pointer",
                    docMode === "r2"
                      ? "border-[var(--fg)] bg-[var(--fg)] text-[var(--bg)]"
                      : "border-[var(--border)] text-[var(--fg-muted)]",
                  )}
                >
                  <Upload className="h-3 w-3" />
                  Upload (R2)
                </button>
              )}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <Input
              required
              value={docTitle}
              onChange={(e) => setDocTitle(e.target.value)}
              placeholder="Document title (e.g. GDD v1.4, Build v0.3)"
              className="sm:col-span-2"
            />
            <select
              value={docCategory}
              onChange={(e) =>
                setDocCategory(
                  e.target.value as
                  | "gdd"
                  | "design"
                  | "build"
                  | "legal_funding"
                  | "reference"
                  | "general",
                )
              }
              className="flex h-10 w-full rounded-[2px] border border-[var(--border)] bg-[var(--surface)] px-3 text-xs"
            >
              <option value="gdd">GDD / Technical Spec</option>
              <option value="design">Art / Audio / Design</option>
              <option value="build">Game / App Build</option>
              <option value="legal_funding">Legal &amp; Funding Docs</option>
              <option value="reference">Research &amp; Reference</option>
              <option value="general">General</option>
            </select>
          </div>

          {docMode === "external_link" ? (
            <div className="grid gap-3 sm:grid-cols-3">
              <Input
                required
                type="url"
                value={docUrl}
                onChange={(e) => setDocUrl(e.target.value)}
                placeholder="https://drive.google.com/... or Figma / Notion / GitHub URL"
                className="sm:col-span-2"
              />
              <Input
                value={docSizeLabel}
                onChange={(e) => setDocSizeLabel(e.target.value)}
                placeholder="Size (optional, e.g. 1.2 GB)"
              />
            </div>
          ) : (
            <FileInput
              required
              maxSizeMb={25}
              onFilesChange={(files) => setDocFile(files[0] ?? null)}
            />
          )}

          <Input
            value={docNotes}
            onChange={(e) => setDocNotes(e.target.value)}
            placeholder="Optional notes (version, access instructions, changelog)..."
          />

          <div className="flex justify-end">
            <Button type="submit" disabled={isPending || docUploading}>
              {docUploading ? "Uploading to R2..." : "Save Document"}
            </Button>
          </div>
        </form>

        {/* Documents List */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <select
              value={docCategoryFilter}
              onChange={(e) => setDocCategoryFilter(e.target.value)}
              className="h-8 rounded-[2px] border border-[var(--border)] bg-[var(--surface)] px-2 text-xs"
            >
              <option value="all">All Categories</option>
              <option value="gdd">GDD / Technical Spec</option>
              <option value="design">Art / Audio / Design</option>
              <option value="build">Game / App Build</option>
              <option value="legal_funding">Legal &amp; Funding Docs</option>
              <option value="reference">Research &amp; Reference</option>
              <option value="general">General</option>
            </select>
          </div>

          <div className="rounded-[2px] border border-[var(--border)] bg-[var(--surface)] divide-y divide-[var(--border)]">
            {initialDocuments
              .filter((d) => docCategoryFilter === "all" || d.category === docCategoryFilter)
              .map((doc) => {
                const uploader = doc.uploaded_by ? userMap.get(doc.uploaded_by) : null;
                const canDelete = isPmOrAdmin || doc.uploaded_by === currentUser.id;
                return (
                  <div
                    key={doc.id}
                    className="flex flex-wrap items-center justify-between gap-3 p-4"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-[2px] border border-[var(--border)] px-1.5 py-0.5 font-mono text-[10px] uppercase text-[var(--fg-muted)]">
                          {doc.category.replace("_", " ")}
                        </span>
                        <span className="rounded-[2px] border border-[var(--border)] px-1.5 py-0.5 font-mono text-[10px] uppercase">
                          {doc.storage_provider === "r2" ? "R2" : "Link"}
                        </span>
                        <span className="text-sm font-medium">{doc.title}</span>
                        {doc.file_size_label && (
                          <span className="font-mono text-[11px] text-[var(--fg-muted)]">
                            ({doc.file_size_label})
                          </span>
                        )}
                      </div>
                      {doc.notes && (
                        <p className="text-xs text-[var(--fg-muted)]">{doc.notes}</p>
                      )}
                      <p className="font-mono text-[10px] text-[var(--fg-muted)]">
                        Added by {uploader?.full_name || uploader?.email || "Member"} ·{" "}
                        {formatDateEn(doc.created_at)}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      {doc.storage_provider === "r2" ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => handleOpenR2Document(doc.url)}
                        >
                          <ExternalLink className="mr-1.5 h-3.5 w-3.5" />
                          Download
                        </Button>
                      ) : (
                        <a
                          href={safeHref(doc.url) ?? "#"}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-[2px] border border-[var(--border)] px-3 py-1.5 text-xs hover:border-[var(--brand-mark)]"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                          Open
                        </a>
                      )}

                      {canDelete && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={isPending}
                          onClick={() =>
                            startTransition(async () => {
                              const res = await deleteProjectDocumentAction(doc.id, project.slug);
                              setFeedback({ ok: res.ok, text: res.message });
                            })
                          }
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            {initialDocuments.length === 0 && (
              <p className="p-6 text-center text-xs text-[var(--fg-muted)]">
                No documents or files saved for this project yet.
              </p>
            )}
          </div>
        </div>
      </div>
    )}

    {/* ISSUE CREATE / DETAIL MODAL (2-Column Monochrome Jira Layout) */}
    {modalOpen && (() => {
      const liveEditingIssue = editingIssue
        ? effectiveIssues.find((i) => i.id === editingIssue.id) ?? editingIssue
        : null;

      return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 sm:p-5">
          <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-[2px] border border-[var(--border)] bg-[var(--bg)]">
            {/* Top Modal Breadcrumb Bar */}
            <div className="flex items-center justify-between border-b border-[var(--border)] bg-[var(--surface)] px-5 py-3">
              <div className="flex items-center gap-2 font-mono text-xs text-[var(--fg-muted)]">
                <span>{projectKey}</span>
                <span>/</span>
                <span className="font-semibold text-[var(--fg)]">
                  {liveEditingIssue
                    ? `${formIssueType === "epic" ? "EPIC · " : ""}${projectKey}-${liveEditingIssue.sequence_id}`
                    : formIssueType === "epic"
                      ? "New Epic"
                      : "New Issue"}
                </span>
              </div>
              <div className="flex items-center gap-2">
                {liveEditingIssue &&
                  (isPmOrAdmin || liveEditingIssue.reporter_id === currentUser.id) && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={isPending}
                      onClick={() => handleDeleteIssue(liveEditingIssue.id)}
                    >
                      <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                      Delete
                    </Button>
                  )}
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-[2px] p-1 text-[var(--fg-muted)] hover:text-[var(--fg)] cursor-pointer"
                  aria-label="Close modal"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* 2-Column Scrollable Body */}
            <div className="grid flex-1 overflow-y-auto lg:grid-cols-12">
              {/* Left Column: Title, Description, Jira Panels, Comments */}
              <div className="space-y-6 p-5 sm:p-6 lg:col-span-7 lg:border-r lg:border-[var(--border)]">
                <form id="jira-issue-form" onSubmit={handleSaveIssue} className="space-y-4">
                  <div>
                    <label className="block font-mono text-[10px] uppercase tracking-wider text-[var(--fg-muted)]">
                      {formIssueType === "epic" ? "Epic Name" : "Summary"}
                    </label>
                    <Input
                      required
                      value={formTitle}
                      onChange={(e) => setFormTitle(e.target.value)}
                      placeholder={
                        formIssueType === "epic"
                          ? "Epic / Top-level initiative title"
                          : "Issue summary"
                      }
                      className="mt-1.5 text-sm font-medium"
                    />
                  </div>

                  <div>
                    <label className="block font-mono text-[10px] uppercase tracking-wider text-[var(--fg-muted)]">
                      Description
                    </label>
                    <Textarea
                      rows={4}
                      value={formDesc}
                      onChange={(e) => setFormDesc(e.target.value)}
                      placeholder="Acceptance criteria, technical notes, or links..."
                      className="mt-1.5 text-xs"
                    />
                  </div>

                  <div className="flex justify-end">
                    <Button type="submit" size="sm" disabled={isPending}>
                      {isPending
                        ? "Saving..."
                        : liveEditingIssue
                          ? formIssueType === "epic"
                            ? "Save Epic"
                            : "Save Changes"
                          : formIssueType === "epic"
                            ? "Create Epic"
                            : "Create Issue"}
                    </Button>
                  </div>
                </form>

                {liveEditingIssue && (
                  <IssueJiraPanels
                    issue={liveEditingIssue}
                    projectId={project.id}
                    projectSlug={project.slug}
                    projectKey={projectKey}
                    allIssues={effectiveIssues}
                    issueLinks={initialIssueLinks}
                    worklogs={initialWorklogs}
                    history={initialHistory}
                    attachments={initialAttachments}
                    workspaceUsers={workspaceUsers}
                    r2Enabled={r2Enabled}
                    onOpenIssue={openEditIssueModal}
                    onAddSubtask={(parentId) => openNewIssueModal("todo", "task", null, parentId)}
                    onFeedback={setFeedback}
                  />
                )}

                {liveEditingIssue && (
                  <div className="border-t border-[var(--border)] pt-4 space-y-3">
                    <h3 className="font-mono text-[10px] uppercase tracking-wider text-[var(--fg-muted)]">
                      Comments ({issueComments.length})
                    </h3>

                    <div className="max-h-48 space-y-2 overflow-y-auto">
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
                        placeholder="Add a comment..."
                        className="h-9 text-xs"
                      />
                      <Button type="submit" size="sm" disabled={isPending || !commentText.trim()}>
                        <Send className="h-3.5 w-3.5" />
                      </Button>
                    </form>
                  </div>
                )}
              </div>

              {/* Right Column: Structured Jira Details Sidebar */}
              <div className="space-y-4 bg-[var(--surface)] p-5 sm:p-6 lg:col-span-5">
                <p className="font-mono text-[10px] uppercase tracking-widest text-[var(--fg-muted)]">
                  Details
                </p>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-[var(--fg-muted)]">
                      Status
                    </label>
                    <select
                      form="jira-issue-form"
                      value={formState}
                      onChange={(e) => setFormState(e.target.value as IssueState)}
                      className="mt-1 flex h-8 w-full rounded-[2px] border border-[var(--border)] bg-[var(--bg)] px-2 text-xs"
                    >
                      {ISSUE_STATES.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-[var(--fg-muted)]">
                      Type
                    </label>
                    <select
                      form="jira-issue-form"
                      value={formIssueType}
                      onChange={(e) => setFormIssueType(e.target.value as IssueType)}
                      className="mt-1 flex h-8 w-full rounded-[2px] border border-[var(--border)] bg-[var(--bg)] px-2 text-xs"
                    >
                      <option value="task">Task</option>
                      <option value="epic">Epic</option>
                      <option value="dev_request">Dev Request</option>
                      <option value="bug">Bug</option>
                      <option value="incident">Incident</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-[var(--fg-muted)]">
                      Priority
                    </label>
                    <select
                      form="jira-issue-form"
                      value={formPriority}
                      onChange={(e) => setFormPriority(e.target.value as IssuePriority)}
                      className="mt-1 flex h-8 w-full rounded-[2px] border border-[var(--border)] bg-[var(--bg)] px-2 text-xs"
                    >
                      <option value="none">None</option>
                      <option value="low">Low</option>
                      <option value="medium">Medium</option>
                      <option value="high">High</option>
                      <option value="urgent">Urgent</option>
                    </select>
                  </div>

                  {formIssueType === "incident" ? (
                    <div>
                      <label className="block text-[11px] font-medium text-[var(--fg-muted)]">
                        Severity
                      </label>
                      <select
                        form="jira-issue-form"
                        value={formSeverity}
                        onChange={(e) => setFormSeverity(e.target.value as IncidentSeverity)}
                        className="mt-1 flex h-8 w-full rounded-[2px] border border-[var(--border)] bg-[var(--bg)] px-2 text-xs"
                      >
                        <option value="sev1">SEV1</option>
                        <option value="sev2">SEV2</option>
                        <option value="sev3">SEV3</option>
                        <option value="sev4">SEV4</option>
                      </select>
                    </div>
                  ) : (
                    <div>
                      <label className="block text-[11px] font-medium text-[var(--fg-muted)]">
                        Story Points
                      </label>
                      <Input
                        form="jira-issue-form"
                        type="number"
                        min={0}
                        max={100}
                        value={formStoryPoints}
                        onChange={(e) => setFormStoryPoints(Number(e.target.value) || 0)}
                        className="mt-1 h-8 text-xs"
                      />
                    </div>
                  )}

                  <div>
                    <label className="block text-[11px] font-medium text-[var(--fg-muted)]">
                      Estimate (mins)
                    </label>
                    <Input
                      form="jira-issue-form"
                      type="number"
                      min={0}
                      max={100000}
                      value={formEstimateMinutes}
                      onChange={(e) => setFormEstimateMinutes(Number(e.target.value) || 0)}
                      className="mt-1 h-8 text-xs"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-[var(--fg-muted)]">
                      Due Date
                    </label>
                    <Input
                      form="jira-issue-form"
                      type="date"
                      value={formDueDate}
                      onChange={(e) => setFormDueDate(e.target.value)}
                      className="mt-1 h-8 text-xs"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-[var(--fg-muted)]">
                    Assignees ({formAssignees.length})
                  </label>
                  <div className="mt-1 flex flex-wrap gap-1.5 rounded-[2px] border border-[var(--border)] bg-[var(--bg)] p-2">
                    {workspaceUsers.map((u) => {
                      const checked = formAssignees.includes(u.user_id);
                      return (
                        <button
                          key={u.user_id}
                          type="button"
                          onClick={() =>
                            setFormAssignees((prev) =>
                              checked
                                ? prev.filter((id) => id !== u.user_id)
                                : [...prev, u.user_id],
                            )
                          }
                          className={cn(
                            "inline-flex items-center gap-1 rounded-[2px] border px-2 py-0.5 text-[11px] cursor-pointer transition-colors",
                            checked
                              ? "border-[var(--fg)] bg-[var(--fg)] text-[var(--bg)]"
                              : "border-[var(--border)] bg-[var(--surface)] text-[var(--fg-muted)] hover:border-[var(--fg)]/40",
                          )}
                        >
                          <span>{u.full_name || u.email}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {formIssueType !== "epic" && (
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-medium text-[var(--fg-muted)]">
                        Sprint
                      </label>
                      <select
                        form="jira-issue-form"
                        value={formSprintId}
                        onChange={(e) => setFormSprintId(e.target.value)}
                        className="mt-1 flex h-8 w-full rounded-[2px] border border-[var(--border)] bg-[var(--bg)] px-2 text-xs"
                      >
                        <option value="">Backlog</option>
                        {initialSprints.map((sp) => (
                          <option key={sp.id} value={sp.id}>
                            {sp.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium text-[var(--fg-muted)]">
                        Parent / Epic
                      </label>
                      <select
                        form="jira-issue-form"
                        value={formParentId}
                        onChange={(e) => setFormParentId(e.target.value)}
                        className="mt-1 flex h-8 w-full rounded-[2px] border border-[var(--border)] bg-[var(--bg)] px-2 text-xs"
                      >
                        <option value="">None</option>
                        {effectiveIssues
                          .filter((i) => i.id !== liveEditingIssue?.id)
                          .map((i) => (
                            <option key={i.id} value={i.id}>
                              {projectKey}-{i.sequence_id}: {i.title}
                            </option>
                          ))}
                      </select>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-[var(--fg-muted)]">
                      Release / Version
                    </label>
                    <select
                      form="jira-issue-form"
                      value={formReleaseId}
                      onChange={(e) => setFormReleaseId(e.target.value)}
                      className="mt-1 flex h-8 w-full rounded-[2px] border border-[var(--border)] bg-[var(--bg)] px-2 text-xs"
                    >
                      <option value="">None</option>
                      {initialReleases.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-[var(--fg-muted)]">
                      Labels
                    </label>
                    <Input
                      form="jira-issue-form"
                      value={formLabels}
                      onChange={(e) => setFormLabels(e.target.value)}
                      placeholder="gameplay, ui"
                      className="mt-1 h-8 text-xs"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-[var(--fg-muted)]">
                      Milestone
                    </label>
                    <select
                      form="jira-issue-form"
                      value={formMilestone}
                      onChange={(e) => setFormMilestone(e.target.value)}
                      className="mt-1 flex h-8 w-full rounded-[2px] border border-[var(--border)] bg-[var(--bg)] px-2 text-xs"
                    >
                      <option value="">None</option>
                      {milestones.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.title}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-[var(--fg-muted)]">
                      Deliverable
                    </label>
                    <select
                      form="jira-issue-form"
                      value={formDeliverable}
                      onChange={(e) => setFormDeliverable(e.target.value)}
                      className="mt-1 flex h-8 w-full rounded-[2px] border border-[var(--border)] bg-[var(--bg)] px-2 text-xs"
                    >
                      <option value="">None</option>
                      {deliverables.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.title}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-[var(--fg-muted)]">
                    GitHub Issue / PR URL
                  </label>
                  <Input
                    form="jira-issue-form"
                    type="url"
                    value={formGithubUrl}
                    onChange={(e) => setFormGithubUrl(e.target.value)}
                    placeholder="https://github.com/owner/repo/issues/1"
                    className="mt-1 h-8 text-xs"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      );
    })()}
  </div>
);
}
