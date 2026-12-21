"use client";

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Milestone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn, formatDateEn } from "@/lib/utils";
import type { FundingMilestoneRow, ProjectIssueRow } from "@/types/content";

interface ProjectCalendarViewProps {
  projectKey: string;
  issues: ProjectIssueRow[];
  milestones: FundingMilestoneRow[];
  onOpenIssue: (issue: ProjectIssueRow) => void;
}

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export function ProjectCalendarView({
  projectKey,
  issues,
  milestones,
  onOpenIssue,
}: ProjectCalendarViewProps) {
  const [cursor, setCursor] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });

  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const todayIso = new Date().toISOString().slice(0, 10);

  const nearestMilestone = useMemo(() => {
    return (
      [...milestones]
        .filter((m) => m.status !== "completed" && m.target_date >= todayIso)
        .sort((a, b) => a.target_date.localeCompare(b.target_date))[0] ?? null
    );
  }, [milestones, todayIso]);

  const calendarDays = useMemo(() => {
    const firstDayOfMonth = new Date(year, month, 1);
    const lastDayOfMonth = new Date(year, month + 1, 0);
    // Convert Sunday=0..Saturday=6 to Monday=0..Sunday=6
    const startOffset = (firstDayOfMonth.getDay() + 6) % 7;
    const totalDays = lastDayOfMonth.getDate();

    const cells: { dateIso: string | null; dayNum: number | null }[] = [];
    for (let i = 0; i < startOffset; i++) {
      cells.push({ dateIso: null, dayNum: null });
    }
    for (let d = 1; d <= totalDays; d++) {
      const mm = String(month + 1).padStart(2, "0");
      const dd = String(d).padStart(2, "0");
      cells.push({ dateIso: `${year}-${mm}-${dd}`, dayNum: d });
    }
    while (cells.length % 7 !== 0) {
      cells.push({ dateIso: null, dayNum: null });
    }
    return cells;
  }, [year, month]);

  const monthLabel = new Intl.DateTimeFormat("en-US", {
    month: "long",
    year: "numeric",
  }).format(cursor);

  return (
    <div className="space-y-4">
      {/* Nearest Milestone Deadline Banner */}
      {nearestMilestone && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[2px] border border-[var(--brand-mark)]/40 bg-[var(--surface)] px-4 py-3 text-xs">
          <div className="flex items-center gap-2">
            <Milestone className="h-4 w-4 text-[var(--brand-mark)]" />
            <span>
              <strong>Nearest Milestone Deadline:</strong> {nearestMilestone.title}
            </span>
          </div>
          <span className="font-mono text-[11px] text-[var(--brand-mark)]">
            {formatDateEn(nearestMilestone.target_date)} · {nearestMilestone.progress}% complete
          </span>
        </div>
      )}

      {/* Calendar Controls */}
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold tracking-tight">{monthLabel}</h2>
        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setCursor(new Date(year, month - 1, 1))}
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              const now = new Date();
              setCursor(new Date(now.getFullYear(), now.getMonth(), 1));
            }}
          >
            Today
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setCursor(new Date(year, month + 1, 1))}
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      {/* Calendar Grid */}
      <div className="overflow-x-auto rounded-[2px] border border-[var(--border)] bg-[var(--surface)]">
        <div className="min-w-[720px]">
          <div className="grid grid-cols-7 border-b border-[var(--border)] bg-[var(--bg-subtle)]">
            {WEEKDAYS.map((day) => (
              <div
                key={day}
                className="px-2.5 py-2 font-mono text-[10px] uppercase tracking-wider text-[var(--fg-muted)]"
              >
                {day}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 divide-x divide-y divide-[var(--border)]">
            {calendarDays.map((cell, idx) => {
              if (!cell.dateIso || !cell.dayNum) {
                return <div key={idx} className="min-h-[104px] bg-[var(--bg-subtle)]/40" />;
              }

              const dayMilestones = milestones.filter((m) => m.target_date === cell.dateIso);
              const dayIssues = issues.filter((i) => i.due_date === cell.dateIso);
              const isToday = cell.dateIso === todayIso;

              return (
                <div key={cell.dateIso} className="min-h-[104px] p-2 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span
                      className={cn(
                        "inline-flex h-5 w-5 items-center justify-center rounded-full font-mono text-[11px]",
                        isToday
                          ? "bg-[var(--brand-mark)] font-semibold text-white"
                          : "text-[var(--fg-muted)]",
                      )}
                    >
                      {cell.dayNum}
                    </span>
                  </div>

                  <div className="space-y-1">
                    {dayMilestones.map((m) => (
                      <div
                        key={m.id}
                        title={`Milestone: ${m.title} (${m.progress}%)`}
                        className="truncate rounded-[2px] border border-[var(--brand-mark)]/50 bg-[var(--brand-mark)]/10 px-1.5 py-0.5 font-mono text-[10px] text-[var(--brand-mark)]"
                      >
                        ◆ {m.title}
                      </div>
                    ))}

                    {dayIssues.map((issue) => (
                      <button
                        key={issue.id}
                        type="button"
                        onClick={() => onOpenIssue(issue)}
                        className={cn(
                          "block w-full truncate rounded-[2px] border px-1.5 py-0.5 text-left text-[10px] hover:border-[var(--brand-mark)] cursor-pointer",
                          issue.state === "done"
                            ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 line-through"
                            : "border-[var(--border)] bg-[var(--bg)] text-[var(--fg)]",
                        )}
                      >
                        <span className="font-mono opacity-70">{projectKey}-{issue.sequence_id}</span>{" "}
                        {issue.title}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
