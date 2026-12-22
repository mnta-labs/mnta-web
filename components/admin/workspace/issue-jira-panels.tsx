"use client";

import { useState, useTransition } from "react";
import {
  Clock,
  Download,
  GitBranch,
  History,
  Link2,
  Paperclip,
  Plus,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { FileInput } from "@/components/ui/file-input";
import { Input } from "@/components/ui/input";
import {
  addIssueWorklogAction,
  createIssueAttachmentAction,
  createIssueLinkAction,
  deleteIssueAttachmentAction,
  deleteIssueLinkAction,
  deleteIssueWorklogAction,
} from "@/app/admin/jira-actions";
import { getR2DownloadUrlAction, getR2UploadUrlAction } from "@/app/admin/workspace-actions";
import { formatDateEn } from "@/lib/utils";
import type {
  IssueAttachmentRow,
  IssueHistoryRow,
  IssueLinkRow,
  IssueWorklogRow,
  ProjectIssueRow,
  WorkspaceUserRow,
} from "@/types/content";

interface IssueJiraPanelsProps {
  issue: ProjectIssueRow;
  projectId: string;
  projectSlug: string;
  projectKey: string;
  allIssues: ProjectIssueRow[];
  issueLinks: IssueLinkRow[];
  worklogs: IssueWorklogRow[];
  history: IssueHistoryRow[];
  attachments: IssueAttachmentRow[];
  workspaceUsers: WorkspaceUserRow[];
  r2Enabled: boolean;
  onOpenIssue: (issue: ProjectIssueRow) => void;
  onAddSubtask: (parentId: string) => void;
  onFeedback: (fb: { ok: boolean; text: string }) => void;
}

function formatMins(mins: number): string {
  if (mins <= 0) return "0m";
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

export function IssueJiraPanels({
  issue,
  projectId,
  projectSlug,
  projectKey,
  allIssues,
  issueLinks,
  worklogs,
  history,
  attachments,
  workspaceUsers,
  r2Enabled,
  onOpenIssue,
  onAddSubtask,
  onFeedback,
}: IssueJiraPanelsProps) {
  const [isPending, startTransition] = useTransition();
  const [activeSubTab, setActiveSubTab] = useState<
    "subtasks" | "links" | "worklogs" | "attachments" | "history"
  >("subtasks");

  const [linkTargetId, setLinkTargetId] = useState("");
  const [linkType, setLinkType] = useState<"blocks" | "duplicates" | "relates_to">("blocks");

  const [minutesSpent, setMinutesSpent] = useState("30");
  const [worklogNote, setWorklogNote] = useState("");
  const [loggedDate, setLoggedDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [uploading, setUploading] = useState(false);

  const subtasks = allIssues.filter((i) => i.parent_id === issue.id);
  const doneSubtasks = subtasks.filter((s) => s.state === "done").length;

  const relatedLinks = issueLinks.filter(
    (l) => l.source_issue_id === issue.id || l.target_issue_id === issue.id,
  );
  const issueWorklogs = worklogs.filter((w) => w.issue_id === issue.id);
  const totalLogged = issueWorklogs.reduce((acc, w) => acc + w.minutes_spent, 0);
  const issueAttachments = attachments.filter((a) => a.issue_id === issue.id);
  const issueHistory = history.filter((h) => h.issue_id === issue.id);

  const issueById = new Map(allIssues.map((i) => [i.id, i]));
  const userById = new Map(workspaceUsers.map((u) => [u.user_id, u]));

  function handleAddLink() {
    if (!linkTargetId) return;
    startTransition(async () => {
      const res = await createIssueLinkAction({
        projectId,
        projectSlug,
        sourceIssueId: issue.id,
        targetIssueId: linkTargetId,
        linkType,
      });
      onFeedback({ ok: res.ok, text: res.message });
      if (res.ok) setLinkTargetId("");
    });
  }

  function handleLogWork() {
    startTransition(async () => {
      const res = await addIssueWorklogAction({
        issueId: issue.id,
        projectId,
        projectSlug,
        minutesSpent: Number(minutesSpent) || 0,
        note: worklogNote,
        loggedDate,
      });
      onFeedback({ ok: res.ok, text: res.message });
      if (res.ok) setWorklogNote("");
    });
  }

  async function handleAttachmentUpload(file: File | null) {
    if (!file) return;
    if (file.size > 25 * 1024 * 1024) {
      onFeedback({ ok: false, text: "Max attachment size is 25MB." });
      return;
    }
    setUploading(true);
    try {
      const presign = await getR2UploadUrlAction(projectId, file.name, file.size);
      if (!presign.ok || !presign.uploadUrl || !presign.objectKey) {
        onFeedback({ ok: false, text: presign.message ?? "Could not start upload." });
        return;
      }
      const putRes = await fetch(presign.uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": file.type || "application/octet-stream" },
        body: file,
      });
      if (!putRes.ok) {
        onFeedback({ ok: false, text: "Upload to R2 failed." });
        return;
      }
      const saveRes = await createIssueAttachmentAction({
        issueId: issue.id,
        projectId,
        projectSlug,
        fileName: file.name,
        fileSizeBytes: file.size,
        mimeType: file.type || null,
        storagePath: presign.objectKey,
      });
      onFeedback({ ok: saveRes.ok, text: saveRes.message });
    } finally {
      setUploading(false);
    }
  }

  async function handleDownload(att: IssueAttachmentRow) {
    const res = await getR2DownloadUrlAction(att.storage_path);
    if (res.ok && res.downloadUrl) {
      window.open(res.downloadUrl, "_blank", "noopener,noreferrer");
    } else {
      onFeedback({ ok: false, text: res.message ?? "Could not generate download link." });
    }
  }

  const tabs = [
    { id: "subtasks" as const, label: `Sub-tasks (${subtasks.length})`, icon: GitBranch },
    { id: "links" as const, label: `Links (${relatedLinks.length})`, icon: Link2 },
    { id: "worklogs" as const, label: `Time (${formatMins(totalLogged)})`, icon: Clock },
    { id: "attachments" as const, label: `Files (${issueAttachments.length})`, icon: Paperclip },
    { id: "history" as const, label: `History (${issueHistory.length})`, icon: History },
  ];

  return (
    <div className="mt-5 border-t border-[var(--border)] pt-4 space-y-3">
      <div className="flex flex-wrap gap-1 border-b border-[var(--border)] pb-2">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = activeSubTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveSubTab(t.id)}
              className={`inline-flex items-center gap-1.5 rounded-[2px] px-2.5 py-1 text-[11px] font-medium cursor-pointer ${
                active
                  ? "bg-[var(--fg)] text-[var(--bg)]"
                  : "text-[var(--fg-muted)] hover:bg-[var(--bg)] hover:text-[var(--fg)]"
              }`}
            >
              <Icon className="h-3 w-3" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Sub-tasks */}
      {activeSubTab === "subtasks" && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[11px] text-[var(--fg-muted)]">
              {subtasks.length > 0
                ? `${doneSubtasks}/${subtasks.length} sub-tasks done`
                : "No sub-tasks linked to this issue"}
            </span>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => onAddSubtask(issue.id)}
            >
              <Plus className="mr-1 h-3 w-3" />
              Add Sub-task
            </Button>
          </div>
          {subtasks.length > 0 && (
            <div className="space-y-1.5">
              {subtasks.map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => onOpenIssue(st)}
                  className="flex w-full items-center justify-between rounded-[2px] border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-left text-xs hover:border-[var(--brand-mark)] cursor-pointer"
                >
                  <span className="truncate">
                    <span className="mr-2 font-mono text-[10px] text-[var(--fg-muted)]">
                      {projectKey}-{st.sequence_id}
                    </span>
                    {st.title}
                  </span>
                  <span className="shrink-0 rounded-[2px] border border-[var(--border)] px-1.5 py-0.5 font-mono text-[10px] uppercase text-[var(--fg-muted)]">
                    {st.state}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Dependencies / Links */}
      {activeSubTab === "links" && (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <select
              value={linkType}
              onChange={(e) =>
                setLinkType(e.target.value as "blocks" | "duplicates" | "relates_to")
              }
              className="rounded-[2px] border border-[var(--border)] bg-[var(--bg)] px-2 py-1.5 text-xs"
            >
              <option value="blocks">blocks</option>
              <option value="duplicates">duplicates</option>
              <option value="relates_to">relates to</option>
            </select>
            <select
              value={linkTargetId}
              onChange={(e) => setLinkTargetId(e.target.value)}
              className="min-w-0 flex-1 rounded-[2px] border border-[var(--border)] bg-[var(--bg)] px-2 py-1.5 text-xs"
            >
              <option value="">Select target issue...</option>
              {allIssues
                .filter((i) => i.id !== issue.id)
                .map((i) => (
                  <option key={i.id} value={i.id}>
                    {projectKey}-{i.sequence_id}: {i.title}
                  </option>
                ))}
            </select>
            <Button
              type="button"
              size="sm"
              disabled={!linkTargetId || isPending}
              onClick={handleAddLink}
            >
              Link
            </Button>
          </div>

          {relatedLinks.length === 0 ? (
            <p className="text-xs text-[var(--fg-muted)]">No dependencies linked.</p>
          ) : (
            <div className="space-y-1.5">
              {relatedLinks.map((l) => {
                const isSource = l.source_issue_id === issue.id;
                const other = issueById.get(isSource ? l.target_issue_id : l.source_issue_id);
                const label = isSource
                  ? l.link_type
                  : l.link_type === "blocks"
                    ? "is blocked by"
                    : l.link_type === "duplicates"
                      ? "is duplicated by"
                      : "relates to";
                return (
                  <div
                    key={l.id}
                    className="flex items-center justify-between rounded-[2px] border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs"
                  >
                    <button
                      type="button"
                      onClick={() => other && onOpenIssue(other)}
                      className="truncate text-left hover:underline cursor-pointer"
                    >
                      <span className="mr-2 font-mono text-[10px] uppercase text-[var(--brand-mark)]">
                        {label}
                      </span>
                      {other
                        ? `${projectKey}-${other.sequence_id} · ${other.title}`
                        : "Unknown issue"}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        startTransition(async () => {
                          const res = await deleteIssueLinkAction(l.id, projectSlug);
                          onFeedback({ ok: res.ok, text: res.message });
                        })
                      }
                      className="p-1 text-[var(--fg-muted)] hover:text-red-500 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Time Tracking / Worklogs */}
      {activeSubTab === "worklogs" && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-[var(--fg-muted)]">
            <span>Estimate: {formatMins(issue.estimate_minutes ?? 0)}</span>
            <span>Logged: {formatMins(totalLogged)}</span>
          </div>
          <div className="grid gap-2 sm:grid-cols-12">
            <Input
              type="number"
              min={1}
              max={1440}
              value={minutesSpent}
              onChange={(e) => setMinutesSpent(e.target.value)}
              placeholder="Mins"
              className="sm:col-span-3"
            />
            <Input
              type="date"
              value={loggedDate}
              onChange={(e) => setLoggedDate(e.target.value)}
              className="sm:col-span-3"
            />
            <Input
              value={worklogNote}
              onChange={(e) => setWorklogNote(e.target.value)}
              placeholder="Work note..."
              className="sm:col-span-4"
            />
            <Button
              type="button"
              size="sm"
              disabled={isPending}
              onClick={handleLogWork}
              className="sm:col-span-2"
            >
              Log
            </Button>
          </div>
          {issueWorklogs.length > 0 && (
            <div className="space-y-1.5">
              {issueWorklogs.map((w) => {
                const u = userById.get(w.user_id);
                return (
                  <div
                    key={w.id}
                    className="flex items-center justify-between rounded-[2px] border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 text-xs"
                  >
                    <div className="min-w-0">
                      <span className="font-mono text-sky-500">{formatMins(w.minutes_spent)}</span>
                      <span className="mx-1.5 text-[var(--fg-muted)]">·</span>
                      <span>{u?.full_name || u?.email || "Member"}</span>
                      {w.note && <span className="ml-1.5 text-[var(--fg-muted)]">— {w.note}</span>}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[10px] text-[var(--fg-muted)]">
                        {formatDateEn(w.logged_date)}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          startTransition(async () => {
                            const res = await deleteIssueWorklogAction(w.id, projectSlug);
                            onFeedback({ ok: res.ok, text: res.message });
                          })
                        }
                        className="text-[var(--fg-muted)] hover:text-red-500 cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Attachments */}
      {activeSubTab === "attachments" && (
        <div className="space-y-3">
          {r2Enabled ? (
            <div className="space-y-1.5">
              <FileInput
                maxSizeMb={25}
                onFilesChange={(files) => {
                  void handleAttachmentUpload(files[0] ?? null);
                }}
              />
              {uploading && (
                <p className="font-mono text-[10px] text-[var(--fg-muted)]">Uploading...</p>
              )}
            </div>
          ) : (
            <p className="text-xs text-[var(--fg-muted)]">
              Configure Cloudflare R2 env vars to upload issue attachments.
            </p>
          )}
          {issueAttachments.length > 0 && (
            <div className="space-y-1.5">
              {issueAttachments.map((att) => (
                <div
                  key={att.id}
                  className="flex items-center justify-between rounded-[2px] border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs"
                >
                  <span className="truncate">{att.file_name}</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleDownload(att)}
                      className="text-[var(--fg-muted)] hover:text-[var(--fg)] cursor-pointer"
                      title="Download"
                    >
                      <Download className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        startTransition(async () => {
                          const res = await deleteIssueAttachmentAction(att.id, projectSlug);
                          onFeedback({ ok: res.ok, text: res.message });
                        })
                      }
                      className="text-[var(--fg-muted)] hover:text-red-500 cursor-pointer"
                      title="Delete"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* History / Changelog */}
      {activeSubTab === "history" && (
        <div className="max-h-56 space-y-1.5 overflow-y-auto">
          {issueHistory.length === 0 ? (
            <p className="text-xs text-[var(--fg-muted)]">No changes recorded yet.</p>
          ) : (
            issueHistory.map((h) => (
              <div
                key={h.id}
                className="rounded-[2px] border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-[11px]"
              >
                <span className="font-medium">{h.actor_name || "System"}</span>{" "}
                <span className="text-[var(--fg-muted)]">updated</span>{" "}
                <span className="font-mono text-[var(--fg)]">{h.field_name}</span>
                {h.old_value && (
                  <span className="text-[var(--fg-muted)]"> from &ldquo;{h.old_value}&rdquo;</span>
                )}
                {h.new_value && (
                  <span className="text-[var(--fg-muted)]"> to &ldquo;{h.new_value}&rdquo;</span>
                )}
                <span className="ml-2 font-mono text-[10px] text-[var(--fg-muted)]">
                  {formatDateEn(h.created_at)}
                </span>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
