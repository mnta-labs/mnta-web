"use client";

import { useState, useTransition } from "react";
import {
  Bug,
  Flame,
  GitPullRequest,
  Layers,
  Play,
  Plus,
  Rocket,
  Trash2,
  CheckCircle2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  deleteProjectSprintAction,
  upsertProjectSprintAction,
} from "@/app/admin/scrum-github-actions";
import { cn, formatDateEn } from "@/lib/utils";
import type { IssueType, ProjectIssueRow, ProjectSprintRow } from "@/types/content";

interface ProjectScrumViewProps {
  projectId: string;
  projectSlug: string;
  projectKey: string;
  issues: ProjectIssueRow[];
  sprints: ProjectSprintRow[];
  isPmOrAdmin: boolean;
  onOpenIssue: (issue: ProjectIssueRow) => void;
  onCreateTypedIssue: (type: IssueType, sprintId?: string | null) => void;
  onFeedback: (fb: { ok: boolean; text: string }) => void;
}

export function ProjectScrumView({
  projectId,
  projectSlug,
  projectKey,
  issues,
  sprints,
  isPmOrAdmin,
  onOpenIssue,
  onCreateTypedIssue,
  onFeedback,
}: ProjectScrumViewProps) {
  const [isPending, startTransition] = useTransition();
  const [sprintName, setSprintName] = useState("");
  const [sprintGoal, setSprintGoal] = useState("");
  const [startDate, setStartDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 14);
    return d.toISOString().slice(0, 10);
  });

  const activeSprint = sprints.find((s) => s.status === "active") ?? null;

  const epics = issues.filter((i) => i.issue_type === "epic");
  const incidents = issues.filter((i) => i.issue_type === "incident");
  const devRequests = issues.filter((i) => i.issue_type === "dev_request");
  const bugs = issues.filter((i) => i.issue_type === "bug");

  function handleCreateSprint(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await upsertProjectSprintAction({
        project_id: projectId,
        project_slug: projectSlug,
        name: sprintName,
        goal: sprintGoal,
        start_date: startDate,
        end_date: endDate,
        status: "planned",
      });
      onFeedback({ ok: res.ok, text: res.message });
      if (res.ok) {
        setSprintName("");
        setSprintGoal("");
      }
    });
  }

  function handleSprintStatus(sprint: ProjectSprintRow, nextStatus: "active" | "completed") {
    startTransition(async () => {
      const res = await upsertProjectSprintAction({
        id: sprint.id,
        project_id: projectId,
        project_slug: projectSlug,
        name: sprint.name,
        goal: sprint.goal,
        start_date: sprint.start_date,
        end_date: sprint.end_date,
        status: nextStatus,
      });
      onFeedback({ ok: res.ok, text: res.message });
    });
  }

  function renderBucketCard(
    title: string,
    subtitle: string,
    icon: React.ReactNode,
    type: IssueType,
    items: ProjectIssueRow[],
    accentClass: string,
  ) {
    const openItems = items.filter((i) => i.state !== "done" && i.state !== "cancelled");
    return (
      <div className="rounded-[2px] border border-[var(--border)] bg-[var(--surface)] p-4 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className={cn("rounded-[2px] border p-1.5", accentClass)}>{icon}</span>
            <div>
              <h3 className="text-sm font-semibold">
                {title} ({openItems.length} open / {items.length})
              </h3>
              <p className="text-[11px] text-[var(--fg-muted)]">{subtitle}</p>
            </div>
          </div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => onCreateTypedIssue(type, type === "epic" ? null : (activeSprint?.id ?? null))}
          >
            <Plus className="mr-1 h-3 w-3" />
            {type === "epic" ? "New Epic" : "New"}
          </Button>
        </div>

        <div className="divide-y divide-[var(--border)] max-h-56 overflow-y-auto">
          {items.length === 0 ? (
            <p className="py-4 text-center text-xs text-[var(--fg-muted)]">No items yet.</p>
          ) : (
            items.map((item) => {
              const children =
                type === "epic" ? issues.filter((c) => c.parent_id === item.id) : [];
              const doneChildren = children.filter((c) => c.state === "done").length;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onOpenIssue(item)}
                  className="flex w-full items-center justify-between gap-2 py-2 text-left text-xs hover:underline cursor-pointer"
                >
                  <span className="truncate">
                    <span className="mr-1.5 font-mono text-[10px] text-[var(--fg-muted)]">
                      {projectKey}-{item.sequence_id}
                    </span>
                    {item.severity && (
                      <span className="mr-1.5 rounded-[2px] border border-red-500/60 bg-red-500/10 px-1 py-0.2 font-mono text-[9px] uppercase text-red-600 dark:text-red-400">
                        {item.severity}
                      </span>
                    )}
                    {item.title}
                  </span>
                  <span className="shrink-0 font-mono text-[10px] uppercase text-[var(--fg-muted)]">
                    {type === "epic" && children.length > 0
                      ? `${doneChildren}/${children.length} · `
                      : ""}
                    {item.state.replace("_", " ")}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* 1. Scrum Sprints */}
      <div className="rounded-[2px] border border-[var(--border)] bg-[var(--surface)] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Rocket className="h-4 w-4 text-[var(--brand-mark)]" />
            <div>
              <h2 className="text-sm font-semibold">Scrum Sprints ({sprints.length})</h2>
              <p className="text-xs text-[var(--fg-muted)]">
                Organize sprints, track story points, and link tasks/bugs to active iterations.
              </p>
            </div>
          </div>
        </div>

        {/* Active Sprint Highlight */}
        {activeSprint && (
          <div className="rounded-[2px] border border-emerald-500/40 bg-emerald-500/5 p-4 space-y-2">
            {(() => {
              const sprintIssues = issues.filter((i) => i.sprint_id === activeSprint.id);
              const totalPts = sprintIssues.reduce((s, i) => s + (i.story_points || 0), 0);
              const donePts = sprintIssues
                .filter((i) => i.state === "done")
                .reduce((s, i) => s + (i.story_points || 0), 0);
              const pct = totalPts > 0 ? Math.round((donePts / totalPts) * 100) : 0;

              return (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="rounded-[2px] border border-emerald-500/60 px-1.5 py-0.5 font-mono text-[10px] uppercase text-emerald-700 dark:text-emerald-400">
                        Active Sprint
                      </span>
                      <span className="text-sm font-semibold">{activeSprint.name}</span>
                    </div>
                    <span className="font-mono text-xs text-[var(--fg-muted)]">
                      {formatDateEn(activeSprint.start_date)} – {formatDateEn(activeSprint.end_date)} ·{" "}
                      {donePts}/{totalPts} pts ({pct}%)
                    </span>
                  </div>
                  {activeSprint.goal && (
                    <p className="text-xs text-[var(--fg-muted)]">Goal: {activeSprint.goal}</p>
                  )}
                </>
              );
            })()}
          </div>
        )}

        {/* Sprint List */}
        <div className="divide-y divide-[var(--border)]">
          {sprints.map((sp) => {
            const spIssues = issues.filter((i) => i.sprint_id === sp.id);
            const spPts = spIssues.reduce((s, i) => s + (i.story_points || 0), 0);
            return (
              <div
                key={sp.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs"
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold">{sp.name}</span>
                    <span className="rounded-[2px] border border-[var(--border)] px-1.5 py-0.5 font-mono text-[10px] uppercase text-[var(--fg-muted)]">
                      {sp.status}
                    </span>
                  </div>
                  <p className="font-mono text-[11px] text-[var(--fg-muted)]">
                    {formatDateEn(sp.start_date)} → {formatDateEn(sp.end_date)} · {spIssues.length}{" "}
                    issues · {spPts} pts
                  </p>
                </div>

                {isPmOrAdmin && (
                  <div className="flex items-center gap-1.5">
                    {sp.status === "planned" && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={isPending}
                        onClick={() => handleSprintStatus(sp, "active")}
                      >
                        <Play className="mr-1 h-3 w-3" />
                        Start
                      </Button>
                    )}
                    {sp.status === "active" && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={isPending}
                        onClick={() => handleSprintStatus(sp, "completed")}
                      >
                        <CheckCircle2 className="mr-1 h-3 w-3" />
                        Complete
                      </Button>
                    )}
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={isPending}
                      onClick={() =>
                        startTransition(async () => {
                          const res = await deleteProjectSprintAction(sp.id, projectSlug);
                          onFeedback({ ok: res.ok, text: res.message });
                        })
                      }
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Create Sprint Form */}
        {isPmOrAdmin && (
          <form
            onSubmit={handleCreateSprint}
            className="grid gap-3 border-t border-[var(--border)] pt-4 sm:grid-cols-5"
          >
            <Input
              required
              value={sprintName}
              onChange={(e) => setSprintName(e.target.value)}
              placeholder="Sprint name (e.g. Sprint 1)"
            />
            <Input
              value={sprintGoal}
              onChange={(e) => setSprintGoal(e.target.value)}
              placeholder="Sprint goal (optional)"
            />
            <Input
              type="date"
              required
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
            <Input
              type="date"
              required
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
            />
            <Button type="submit" disabled={isPending}>
              Create Sprint
            </Button>
          </form>
        )}
      </div>

      {/* 2. Top-level Planning, Incident Response, Dev Requests, Bug Tracking */}
      <div className="grid gap-4 lg:grid-cols-2">
        {renderBucketCard(
          "Top-level Planning (Epics)",
          "High-level initiatives, architecture & major features",
          <Layers className="h-4 w-4 text-violet-500" />,
          "epic",
          epics,
          "border-violet-500/40 bg-violet-500/10",
        )}
        {renderBucketCard(
          "Incident Response",
          "Production outages, hotfixes & SEV1–SEV4 alerts",
          <Flame className="h-4 w-4 text-red-500" />,
          "incident",
          incidents,
          "border-red-500/40 bg-red-500/10",
        )}
        {renderBucketCard(
          "Development Requests",
          "Feature requests, client asks & scope proposals",
          <GitPullRequest className="h-4 w-4 text-sky-500" />,
          "dev_request",
          devRequests,
          "border-sky-500/40 bg-sky-500/10",
        )}
        {renderBucketCard(
          "Bug Tracking",
          "QA defects, regressions & gameplay/UI bugs",
          <Bug className="h-4 w-4 text-amber-500" />,
          "bug",
          bugs,
          "border-amber-500/40 bg-amber-500/10",
        )}
      </div>
    </div>
  );
}
