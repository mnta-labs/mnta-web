"use client";

import { useMemo, useState } from "react";
import { BarChart3, Clock, TrendingDown } from "lucide-react";
import type {
  IssueWorklogRow,
  ProjectIssueRow,
  ProjectSprintRow,
  WorkspaceUserRow,
} from "@/types/content";

interface ProjectReportsViewProps {
  issues: ProjectIssueRow[];
  sprints: ProjectSprintRow[];
  worklogs: IssueWorklogRow[];
  workspaceUsers: WorkspaceUserRow[];
}

function formatMinutes(mins: number): string {
  if (mins <= 0) return "0m";
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

export function ProjectReportsView({
  issues,
  sprints,
  worklogs,
  workspaceUsers,
}: ProjectReportsViewProps) {
  const defaultSprint = sprints.find((s) => s.status === "active") ?? sprints[0] ?? null;
  const [selectedSprintId, setSelectedSprintId] = useState<string>(defaultSprint?.id ?? "");

  const selectedSprint = sprints.find((s) => s.id === selectedSprintId) ?? defaultSprint;

  const burndownData = useMemo(() => {
    if (!selectedSprint) return null;
    const sprintIssues = issues.filter((i) => i.sprint_id === selectedSprint.id);
    const totalPoints = sprintIssues.reduce((acc, i) => acc + (i.story_points || 0), 0);
    const completedPoints = sprintIssues
      .filter((i) => i.state === "done")
      .reduce((acc, i) => acc + (i.story_points || 0), 0);
    const remainingPoints = Math.max(0, totalPoints - completedPoints);

    const start = new Date(selectedSprint.start_date);
    const end = new Date(selectedSprint.end_date);
    const totalDays = Math.max(
      1,
      Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)),
    );
    const elapsedDays = Math.min(
      totalDays,
      Math.max(0, Math.round((Date.now() - start.getTime()) / (1000 * 60 * 60 * 24))),
    );

    const idealAtElapsed = Math.max(
      0,
      Math.round(totalPoints * (1 - elapsedDays / totalDays)),
    );

    return {
      totalPoints,
      completedPoints,
      remainingPoints,
      totalDays,
      elapsedDays,
      idealAtElapsed,
      issueCount: sprintIssues.length,
    };
  }, [selectedSprint, issues]);

  const velocityRows = useMemo(() => {
    return sprints.slice(0, 6).map((s) => {
      const sprintIssues = issues.filter((i) => i.sprint_id === s.id);
      const committed = sprintIssues.reduce((acc, i) => acc + (i.story_points || 0), 0);
      const completed = sprintIssues
        .filter((i) => i.state === "done")
        .reduce((acc, i) => acc + (i.story_points || 0), 0);
      return {
        id: s.id,
        name: s.name,
        status: s.status,
        committed,
        completed,
      };
    });
  }, [sprints, issues]);

  const maxVelocity = Math.max(
    10,
    ...velocityRows.map((v) => Math.max(v.committed, v.completed)),
  );

  const totalEstimateMins = issues.reduce((acc, i) => acc + (i.estimate_minutes || 0), 0);
  const totalLoggedMins = worklogs.reduce((acc, w) => acc + (w.minutes_spent || 0), 0);

  const userById = useMemo(() => {
    const map = new Map<string, WorkspaceUserRow>();
    for (const u of workspaceUsers) map.set(u.user_id, u);
    return map;
  }, [workspaceUsers]);

  const loggedByMember = useMemo(() => {
    const map = new Map<string, number>();
    for (const w of worklogs) {
      map.set(w.user_id, (map.get(w.user_id) ?? 0) + w.minutes_spent);
    }
    return Array.from(map.entries())
      .map(([userId, mins]) => ({
        userId,
        name: userById.get(userId)?.full_name || userById.get(userId)?.email || "Member",
        mins,
      }))
      .sort((a, b) => b.mins - a.mins);
  }, [worklogs, userById]);

  return (
    <div className="space-y-6">
      {/* Burndown + Velocity */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-[2px] border border-[var(--border)] bg-[var(--surface)] p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="flex items-center gap-2 text-sm font-semibold">
                <TrendingDown className="h-4 w-4 text-[var(--brand-mark)]" />
                Sprint Burndown
              </h3>
              <p className="text-xs text-[var(--fg-muted)]">
                Ideal vs remaining story points in sprint.
              </p>
            </div>
            {sprints.length > 0 && (
              <select
                value={selectedSprint?.id ?? ""}
                onChange={(e) => setSelectedSprintId(e.target.value)}
                className="rounded-[2px] border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1 text-xs"
              >
                {sprints.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.status})
                  </option>
                ))}
              </select>
            )}
          </div>

          {!burndownData || !selectedSprint ? (
            <p className="mt-6 text-xs text-[var(--fg-muted)]">
              Create a sprint in the Scrum tab to view Burndown analytics.
            </p>
          ) : (
            <div className="mt-4 space-y-4">
              <div className="grid grid-cols-3 gap-2 font-mono text-xs">
                <div className="rounded-[2px] border border-[var(--border)] bg-[var(--bg)] p-2.5">
                  <p className="text-[10px] text-[var(--fg-muted)]">TOTAL POINTS</p>
                  <p className="mt-1 text-lg font-semibold">{burndownData.totalPoints}</p>
                </div>
                <div className="rounded-[2px] border border-[var(--border)] bg-[var(--bg)] p-2.5">
                  <p className="text-[10px] text-[var(--fg-muted)]">REMAINING</p>
                  <p className="mt-1 text-lg font-semibold text-amber-500">
                    {burndownData.remainingPoints}
                  </p>
                </div>
                <div className="rounded-[2px] border border-[var(--border)] bg-[var(--bg)] p-2.5">
                  <p className="text-[10px] text-[var(--fg-muted)]">IDEAL TODAY</p>
                  <p className="mt-1 text-lg font-semibold text-emerald-500">
                    {burndownData.idealAtElapsed}
                  </p>
                </div>
              </div>

              <svg
                viewBox="0 0 360 150"
                className="w-full rounded-[2px] border border-[var(--border)] bg-[var(--bg)] p-2"
                aria-label="Sprint Burndown Chart"
              >
                {/* Grid lines */}
                <line x1="30" y1="20" x2="340" y2="20" stroke="var(--border)" strokeDasharray="3 3" />
                <line x1="30" y1="70" x2="340" y2="70" stroke="var(--border)" strokeDasharray="3 3" />
                <line x1="30" y1="120" x2="340" y2="120" stroke="var(--border)" />
                {/* Ideal line */}
                <line
                  x1="30"
                  y1="20"
                  x2="340"
                  y2="120"
                  stroke="var(--fg-muted)"
                  strokeWidth="1.5"
                  strokeDasharray="4 4"
                />
                {/* Actual progress line */}
                {burndownData.totalPoints > 0 && (
                  <>
                    <line
                      x1="30"
                      y1="20"
                      x2={
                        30 +
                        (310 * burndownData.elapsedDays) / Math.max(1, burndownData.totalDays)
                      }
                      y2={
                        20 +
                        100 *
                          (1 - burndownData.remainingPoints / Math.max(1, burndownData.totalPoints))
                      }
                      stroke="var(--brand-mark)"
                      strokeWidth="2.5"
                    />
                    <circle
                      cx={
                        30 +
                        (310 * burndownData.elapsedDays) / Math.max(1, burndownData.totalDays)
                      }
                      cy={
                        20 +
                        100 *
                          (1 - burndownData.remainingPoints / Math.max(1, burndownData.totalPoints))
                      }
                      r="4"
                      fill="var(--brand-mark)"
                    />
                  </>
                )}
                <text x="30" y="138" fontSize="9" fill="var(--fg-muted)">
                  Day 0
                </text>
                <text x="305" y="138" fontSize="9" fill="var(--fg-muted)">
                  Day {burndownData.totalDays}
                </text>
              </svg>
            </div>
          )}
        </div>

        {/* Velocity Chart */}
        <div className="rounded-[2px] border border-[var(--border)] bg-[var(--surface)] p-5">
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <BarChart3 className="h-4 w-4 text-emerald-500" />
            Sprint Velocity
          </h3>
          <p className="text-xs text-[var(--fg-muted)]">
            Committed vs completed story points across sprints.
          </p>

          {velocityRows.length === 0 ? (
            <p className="mt-6 text-xs text-[var(--fg-muted)]">No sprints recorded yet.</p>
          ) : (
            <div className="mt-4 space-y-3">
              {velocityRows.map((v) => (
                <div key={v.id} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="truncate font-medium">{v.name}</span>
                    <span className="font-mono text-[11px] text-[var(--fg-muted)]">
                      {v.completed} / {v.committed} pts
                    </span>
                  </div>
                  <div className="space-y-1">
                    <div className="h-2 overflow-hidden rounded-[2px] bg-[var(--border)]">
                      <div
                        className="h-full bg-[var(--fg-muted)]/50"
                        style={{ width: `${(v.committed / maxVelocity) * 100}%` }}
                        title={`Committed: ${v.committed} pts`}
                      />
                    </div>
                    <div className="h-2 overflow-hidden rounded-[2px] bg-[var(--border)]">
                      <div
                        className="h-full bg-emerald-500"
                        style={{ width: `${(v.completed / maxVelocity) * 100}%` }}
                        title={`Completed: ${v.completed} pts`}
                      />
                    </div>
                  </div>
                </div>
              ))}
              <div className="flex items-center gap-4 pt-1 font-mono text-[10px] text-[var(--fg-muted)]">
                <span className="flex items-center gap-1.5">
                  <span className="inline-block h-2 w-2 bg-[var(--fg-muted)]/50" /> Committed
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="inline-block h-2 w-2 bg-emerald-500" /> Completed
                </span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Time Tracking Report */}
      <div className="rounded-[2px] border border-[var(--border)] bg-[var(--surface)] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-semibold">
              <Clock className="h-4 w-4 text-sky-500" />
              Time Tracking &amp; Worklogs
            </h3>
            <p className="text-xs text-[var(--fg-muted)]">
              Original estimates vs actual time logged by team members.
            </p>
          </div>
          <div className="flex gap-4 font-mono text-xs">
            <span>
              Estimated: <strong>{formatMinutes(totalEstimateMins)}</strong>
            </span>
            <span>
              Logged: <strong className="text-sky-500">{formatMinutes(totalLoggedMins)}</strong>
            </span>
          </div>
        </div>

        {loggedByMember.length === 0 ? (
          <p className="mt-4 text-xs text-[var(--fg-muted)]">
            No worklogs recorded yet. Open any issue and log time in the Worklogs section.
          </p>
        ) : (
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {loggedByMember.map((m) => (
              <div
                key={m.userId}
                className="flex items-center justify-between rounded-[2px] border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-xs"
              >
                <span className="truncate font-medium">{m.name}</span>
                <span className="font-mono text-sky-500">{formatMinutes(m.mins)}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
