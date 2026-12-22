"use client";

import { useState, useTransition } from "react";
import { Check, Copy, Package, Plus, Settings2, Trash2, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  deleteProjectReleaseAction,
  updateProjectBoardConfigAction,
  upsertProjectReleaseAction,
} from "@/app/admin/jira-actions";
import { formatDateEn } from "@/lib/utils";
import type {
  BoardAutomationRule,
  IssueState,
  ProjectBoardConfig,
  ProjectIssueRow,
  ProjectReleaseRow,
} from "@/types/content";

interface ProjectReleasesViewProps {
  projectId: string;
  projectSlug: string;
  projectKey: string;
  issues: ProjectIssueRow[];
  releases: ProjectReleaseRow[];
  boardConfig: ProjectBoardConfig;
  isPmOrAdmin: boolean;
  onFeedback: (fb: { ok: boolean; text: string }) => void;
}

const DEFAULT_AUTOMATIONS: BoardAutomationRule[] = [
  {
    id: "auto_complete_parent",
    name: "Auto-complete Parent/Epic when all sub-tasks are Done",
    enabled: false,
    trigger: "subtasks_all_done",
    action: "complete_parent",
  },
  {
    id: "auto_move_todo",
    name: "Move Backlog issue to Todo when assigned",
    enabled: false,
    trigger: "issue_assigned",
    action: "move_to_todo",
  },
];

const WORKFLOW_STATES: { id: IssueState; defaultLabel: string }[] = [
  { id: "backlog", defaultLabel: "Backlog" },
  { id: "todo", defaultLabel: "Todo" },
  { id: "in_progress", defaultLabel: "In Progress" },
  { id: "in_review", defaultLabel: "In Review" },
  { id: "done", defaultLabel: "Done" },
  { id: "cancelled", defaultLabel: "Cancelled" },
];

export function ProjectReleasesView({
  projectId,
  projectSlug,
  projectKey,
  issues,
  releases,
  boardConfig,
  isPmOrAdmin,
  onFeedback,
}: ProjectReleasesViewProps) {
  const [isPending, startTransition] = useTransition();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [releaseDate, setReleaseDate] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [wipLimits, setWipLimits] = useState<Partial<Record<IssueState, number>>>(
    boardConfig.wipLimits ?? {},
  );
  const [columnLabels, setColumnLabels] = useState<Partial<Record<IssueState, string>>>(
    boardConfig.columnLabels ?? {},
  );
  const [automations, setAutomations] = useState<BoardAutomationRule[]>(() => {
    const existing = boardConfig.automations ?? [];
    return DEFAULT_AUTOMATIONS.map((def) => {
      const match = existing.find((e) => e.id === def.id);
      return match ?? def;
    });
  });

  function handleCreateRelease(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await upsertProjectReleaseAction({
        projectId,
        projectSlug,
        name,
        description,
        status: "unreleased",
        releaseDate: releaseDate || null,
      });
      onFeedback({ ok: res.ok, text: res.message });
      if (res.ok) {
        setName("");
        setDescription("");
        setReleaseDate("");
      }
    });
  }

  function handleReleaseStatus(release: ProjectReleaseRow, status: "unreleased" | "released" | "archived") {
    startTransition(async () => {
      const res = await upsertProjectReleaseAction({
        id: release.id,
        projectId,
        projectSlug,
        name: release.name,
        description: release.description,
        status,
        releaseDate: release.release_date,
      });
      onFeedback({ ok: res.ok, text: res.message });
    });
  }

  function handleCopyNotes(release: ProjectReleaseRow) {
    const linked = issues.filter((i) => i.release_id === release.id);
    const lines = [
      `## ${release.name}${release.release_date ? ` (${release.release_date})` : ""}`,
      release.description ? `\n${release.description}\n` : "",
      ...linked.map(
        (i) => `- [${projectKey}-${i.sequence_id}] (${i.issue_type}) ${i.title} — ${i.state}`,
      ),
    ];
    void navigator.clipboard.writeText(lines.join("\n"));
    setCopiedId(release.id);
    setTimeout(() => setCopiedId(null), 2000);
  }

  function handleSaveBoardConfig() {
    startTransition(async () => {
      const res = await updateProjectBoardConfigAction({
        projectId,
        projectSlug,
        config: {
          ...boardConfig,
          wipLimits,
          columnLabels,
          automations,
        },
      });
      onFeedback({ ok: res.ok, text: res.message });
    });
  }

  return (
    <div className="space-y-8">
      {/* Releases / Fix Versions */}
      <div className="space-y-4">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <Package className="h-4 w-4 text-[var(--brand-mark)]" />
            Releases &amp; Fix Versions
          </h3>
          <p className="text-xs text-[var(--fg-muted)]">
            Group issues into versioned releases and generate instant Markdown release notes.
          </p>
        </div>

        {isPmOrAdmin && (
          <form
            onSubmit={handleCreateRelease}
            className="grid gap-3 rounded-[2px] border border-[var(--border)] bg-[var(--surface)] p-4 sm:grid-cols-4"
          >
            <Input
              required
              placeholder="Version (e.g. v0.4.0-alpha)"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <Input
              type="date"
              value={releaseDate}
              onChange={(e) => setReleaseDate(e.target.value)}
            />
            <Textarea
              rows={1}
              placeholder="Release summary..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="sm:col-span-2"
            />
            <div className="sm:col-span-4 flex justify-end">
              <Button type="submit" size="sm" disabled={isPending}>
                <Plus className="mr-1.5 h-3.5 w-3.5" />
                Create Release
              </Button>
            </div>
          </form>
        )}

        {releases.length === 0 ? (
          <p className="rounded-[2px] border border-dashed border-[var(--border)] p-6 text-center text-xs text-[var(--fg-muted)]">
            No releases created yet.
          </p>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {releases.map((rel) => {
              const linked = issues.filter((i) => i.release_id === rel.id);
              const doneCount = linked.filter((i) => i.state === "done").length;
              const pct = linked.length > 0 ? Math.round((doneCount / linked.length) * 100) : 0;

              return (
                <div
                  key={rel.id}
                  className="rounded-[2px] border border-[var(--border)] bg-[var(--surface)] p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-sm font-semibold">{rel.name}</span>
                        <span className="rounded-[2px] border border-[var(--border)] px-1.5 py-0.5 font-mono text-[10px] uppercase text-[var(--fg-muted)]">
                          {rel.status}
                        </span>
                      </div>
                      {rel.release_date && (
                        <p className="mt-0.5 font-mono text-[10px] text-[var(--fg-muted)]">
                          Target: {formatDateEn(rel.release_date)}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleCopyNotes(rel)}
                        className="inline-flex items-center gap-1 rounded-[2px] border border-[var(--border)] px-2 py-1 font-mono text-[10px] text-[var(--fg-muted)] hover:text-[var(--fg)] cursor-pointer"
                      >
                        {copiedId === rel.id ? (
                          <Check className="h-3 w-3 text-emerald-500" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                        {copiedId === rel.id ? "Copied" : "Notes"}
                      </button>
                      {isPmOrAdmin && rel.status === "unreleased" && (
                        <button
                          type="button"
                          onClick={() => handleReleaseStatus(rel, "released")}
                          disabled={isPending}
                          className="rounded-[2px] border border-emerald-500/40 bg-emerald-500/10 px-2 py-1 font-mono text-[10px] text-emerald-500 hover:bg-emerald-500/20 cursor-pointer"
                        >
                          Ship
                        </button>
                      )}
                      {isPmOrAdmin && (
                        <button
                          type="button"
                          onClick={() =>
                            startTransition(async () => {
                              const res = await deleteProjectReleaseAction(rel.id, projectSlug);
                              onFeedback({ ok: res.ok, text: res.message });
                            })
                          }
                          className="p-1 text-[var(--fg-muted)] hover:text-red-500 cursor-pointer"
                          title="Delete release"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  {rel.description && (
                    <p className="text-xs text-[var(--fg-muted)]">{rel.description}</p>
                  )}
                  <div className="space-y-1">
                    <div className="flex justify-between font-mono text-[10px] text-[var(--fg-muted)]">
                      <span>
                        {doneCount} / {linked.length} issues done
                      </span>
                      <span>{pct}%</span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-[var(--border)]">
                      <div className="h-full bg-emerald-500" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Board Settings: WIP Limits, Custom Column Labels, Automations */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-[2px] border border-[var(--border)] bg-[var(--surface)] p-5 space-y-4">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-semibold">
              <Settings2 className="h-4 w-4 text-sky-500" />
              Workflow Columns &amp; WIP Limits
            </h3>
            <p className="text-xs text-[var(--fg-muted)]">
              Customize column display names and set max Work-In-Progress limits (0 = unlimited).
            </p>
          </div>
          <div className="space-y-2.5">
            {WORKFLOW_STATES.map((st) => (
              <div key={st.id} className="grid grid-cols-12 items-center gap-2 text-xs">
                <span className="col-span-3 font-mono text-[10px] uppercase text-[var(--fg-muted)]">
                  {st.id}
                </span>
                <Input
                  value={columnLabels[st.id] ?? st.defaultLabel}
                  disabled={!isPmOrAdmin}
                  onChange={(e) =>
                    setColumnLabels((prev) => ({ ...prev, [st.id]: e.target.value }))
                  }
                  className="col-span-6 h-8 text-xs"
                />
                <Input
                  type="number"
                  min={0}
                  max={99}
                  disabled={!isPmOrAdmin}
                  placeholder="WIP"
                  value={wipLimits[st.id] ?? 0}
                  onChange={(e) =>
                    setWipLimits((prev) => ({
                      ...prev,
                      [st.id]: Math.max(0, Number(e.target.value) || 0),
                    }))
                  }
                  className="col-span-3 h-8 font-mono text-xs"
                />
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-[2px] border border-[var(--border)] bg-[var(--surface)] p-5 space-y-4">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-semibold">
              <Zap className="h-4 w-4 text-amber-500" />
              Board Automations
            </h3>
            <p className="text-xs text-[var(--fg-muted)]">
              Automatic workflow triggers executed when issues update.
            </p>
          </div>
          <div className="space-y-3">
            {automations.map((rule) => (
              <label
                key={rule.id}
                className="flex items-start gap-2.5 rounded-[2px] border border-[var(--border)] bg-[var(--bg)] p-3 text-xs cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={rule.enabled}
                  disabled={!isPmOrAdmin}
                  onChange={(e) =>
                    setAutomations((prev) =>
                      prev.map((r) => (r.id === rule.id ? { ...r, enabled: e.target.checked } : r)),
                    )
                  }
                  className="mt-0.5 h-3.5 w-3.5 accent-[var(--brand-mark)]"
                />
                <div>
                  <p className="font-medium">{rule.name}</p>
                  <p className="mt-0.5 font-mono text-[10px] text-[var(--fg-muted)]">
                    Trigger: {rule.trigger} → Action: {rule.action}
                  </p>
                </div>
              </label>
            ))}
          </div>

          {isPmOrAdmin && (
            <div className="flex justify-end pt-2">
              <Button size="sm" onClick={handleSaveBoardConfig} disabled={isPending}>
                Save Board Settings
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
