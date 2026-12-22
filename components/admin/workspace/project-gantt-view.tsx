"use client";

import { useMemo, useState } from "react";
import { Milestone } from "lucide-react";
import { cn, formatDateEn } from "@/lib/utils";
import type { FundingMilestoneRow, ProjectIssueRow } from "@/types/content";

interface ProjectGanttViewProps {
  projectKey: string;
  issues: ProjectIssueRow[];
  milestones: FundingMilestoneRow[];
  onOpenIssue: (issue: ProjectIssueRow) => void;
}

function toDayMs(iso: string): number {
  return new Date(iso.slice(0, 10) + "T00:00:00Z").getTime();
}

const DAY_MS = 24 * 60 * 60 * 1000;

export function ProjectGanttView({
  projectKey,
  issues,
  milestones,
  onOpenIssue,
}: ProjectGanttViewProps) {
  const [todayIso] = useState(() => new Date().toISOString().slice(0, 10));

  const { startMs, totalDays, columns, todayPct } = useMemo(() => {
    const nowMs = toDayMs(todayIso);
    const allDates: number[] = [nowMs];
    for (const m of milestones) {
      allDates.push(toDayMs(m.target_date));
    }
    for (const i of issues) {
      allDates.push(toDayMs(i.created_at));
      if (i.due_date) allDates.push(toDayMs(i.due_date));
    }

    const minMs = Math.min(...allDates) - 7 * DAY_MS;
    const maxMs = Math.max(...allDates) + 14 * DAY_MS;
    const spanDays = Math.max(28, Math.ceil((maxMs - minMs) / DAY_MS));
    const stepDays = spanDays > 90 ? 14 : 7;

    const cols: { label: string; leftPct: number }[] = [];
    for (let d = 0; d <= spanDays - stepDays / 2; d += stepDays) {
      const dt = new Date(minMs + d * DAY_MS);
      const label = new Intl.DateTimeFormat("en-US", {
        month: "short",
        day: "numeric",
      }).format(dt);
      cols.push({ label, leftPct: (d / spanDays) * 100 });
    }

    const tPct = Math.max(0, Math.min(100, ((nowMs - minMs) / (spanDays * DAY_MS)) * 100));

    return { startMs: minMs, totalDays: spanDays, columns: cols, todayPct: tPct };
  }, [issues, milestones, todayIso]);

  const containerMinWidthPx = Math.max(960, 256 + totalDays * 10);

  function getRangeStyle(startIso: string, endIso: string) {
    const s = toDayMs(startIso);
    const e = Math.max(s + DAY_MS, toDayMs(endIso));
    const totalMs = totalDays * DAY_MS;
    const left = Math.max(0, Math.min(98, ((s - startMs) / totalMs) * 100));
    const width = Math.max(1.5, Math.min(100 - left, ((e - s) / totalMs) * 100));
    return { left: `${left}%`, width: `${width}%` };
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--fg-muted)]">
        <span>ClickUp-style Timeline · Milestones &amp; Issues</span>
        <div className="flex items-center gap-4 font-mono text-[10px]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-[1px] bg-[var(--brand-mark)]" />
            Milestone
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-[1px] bg-amber-500" />
            In Progress
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-[1px] bg-emerald-500" />
            Done
          </span>
        </div>
      </div>

      <div className="overflow-x-auto rounded-[2px] border border-[var(--border)] bg-[var(--surface)]">
        <div style={{ minWidth: `${containerMinWidthPx}px` }}>
          {/* Timeline Header */}
          <div className="flex border-b border-[var(--border)] bg-[var(--bg-subtle)]">
            <div className="sticky left-0 z-10 w-64 shrink-0 border-r border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-2 font-mono text-[10px] uppercase tracking-wider text-[var(--fg-muted)]">
              Milestone / Task
            </div>
            <div className="relative h-8 flex-1 overflow-hidden">
              {columns.map((c) => (
                <span
                  key={c.label + c.leftPct}
                  style={{ left: `${c.leftPct}%` }}
                  className="absolute top-2 whitespace-nowrap border-l border-[var(--border)] pl-1.5 font-mono text-[10px] text-[var(--fg-muted)]"
                >
                  {c.label}
                </span>
              ))}
            </div>
          </div>

          {/* Milestones Rows */}
          {milestones.map((m) => {
            const targetMs = toDayMs(m.target_date);
            const estStartIso = new Date(targetMs - 21 * DAY_MS).toISOString();
            const barStyle = getRangeStyle(estStartIso, m.target_date);

            return (
              <div
                key={m.id}
                className="flex border-b border-[var(--border)] bg-[var(--bg-subtle)]/40"
              >
                <div className="sticky left-0 z-10 flex w-64 shrink-0 items-center gap-2 border-r border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-xs">
                  <Milestone className="h-3.5 w-3.5 shrink-0 text-[var(--brand-mark)]" />
                  <span className="truncate font-medium">{m.title}</span>
                </div>
                <div className="relative flex-1 py-2.5">
                  <div
                    style={{ left: `${todayPct}%` }}
                    className="absolute inset-y-0 w-px bg-[var(--brand-mark)]/50"
                  />
                  <div
                    style={barStyle}
                    title={`${m.title} · Target: ${formatDateEn(m.target_date)} (${m.progress}%)`}
                    className="absolute top-1/2 h-5 -translate-y-1/2 overflow-hidden rounded-[2px] border border-[var(--brand-mark)] bg-[var(--brand-mark)]/15"
                  >
                    <div
                      className="h-full bg-[var(--brand-mark)]/60"
                      style={{ width: `${m.progress}%` }}
                    />
                    <span className="absolute inset-0 flex items-center px-2 font-mono text-[10px] font-medium text-[var(--fg)]">
                      {m.progress}%
                    </span>
                  </div>
                </div>
              </div>
            );
          })}

          {/* Issue Rows */}
          {issues.length === 0 ? (
            <p className="p-6 text-center text-xs text-[var(--fg-muted)]">
              No issues to plot on the Gantt timeline yet.
            </p>
          ) : (
            issues.map((issue) => {
              const endIso = issue.due_date || issue.created_at;
              const barStyle = getRangeStyle(issue.created_at, endIso);
              const barColor =
                issue.state === "done"
                  ? "bg-emerald-500/80 border-emerald-600"
                  : issue.state === "in_progress" || issue.state === "in_review"
                    ? "bg-amber-500/80 border-amber-600"
                    : "bg-[var(--fg-muted)]/40 border-[var(--border)]";

              return (
                <div
                  key={issue.id}
                  className="flex border-b border-[var(--border)] last:border-b-0 hover:bg-[var(--bg-subtle)]/50"
                >
                  <button
                    type="button"
                    onClick={() => onOpenIssue(issue)}
                    className="sticky left-0 z-10 flex w-64 shrink-0 items-center gap-2 border-r border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-left text-xs hover:underline cursor-pointer"
                  >
                    <span className="shrink-0 font-mono text-[10px] text-[var(--fg-muted)]">
                      {projectKey}-{issue.sequence_id}
                    </span>
                    <span className="truncate">{issue.title}</span>
                  </button>
                  <div className="relative flex-1 py-2">
                    <div
                      style={{ left: `${todayPct}%` }}
                      className="absolute inset-y-0 w-px bg-[var(--brand-mark)]/50"
                    />
                    <button
                      type="button"
                      onClick={() => onOpenIssue(issue)}
                      style={barStyle}
                      title={`${issue.title}${issue.due_date ? ` (Due ${issue.due_date})` : ""}`}
                      className={cn(
                        "absolute top-1/2 h-4 -translate-y-1/2 rounded-[2px] border cursor-pointer",
                        barColor,
                      )}
                    />
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
