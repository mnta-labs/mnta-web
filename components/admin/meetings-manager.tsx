"use client";

import { useState, useTransition } from "react";
import {
  Calendar,
  Clock,
  ExternalLink,
  Mail,
  Megaphone,
  Send,
  Trash2,
  Users,
  Video,
} from "lucide-react";
import {
  createMeetingAnnouncementAction,
  deleteMeetingAnnouncementAction,
} from "@/app/admin/meeting-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn, formatDateEn, safeHref } from "@/lib/utils";
import type {
  ProjectRow,
  WorkspaceMeetingRow,
  WorkspaceRole,
  WorkspaceUserRow,
} from "@/types/content";

interface MeetingsManagerProps {
  initialMeetings: WorkspaceMeetingRow[];
  workspaceUsers: WorkspaceUserRow[];
  projects: Pick<ProjectRow, "id" | "title" | "project_key">[];
  currentUser: { id: string; role: WorkspaceRole; fullName: string };
}

export function MeetingsManager({
  initialMeetings,
  workspaceUsers,
  projects,
  currentUser,
}: MeetingsManagerProps) {
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const today = new Date().toISOString().slice(0, 10);
  const [category, setCategory] = useState<"meeting" | "announcement">("meeting");
  const [title, setTitle] = useState("");
  const [meetingDate, setMeetingDate] = useState(today);
  const [startTime, setStartTime] = useState("19:30");
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [discordChannel, setDiscordChannel] = useState("Studio Voice Lounge");
  const [discordLink, setDiscordLink] = useState("");
  const [projectId, setProjectId] = useState("");
  const [agenda, setAgenda] = useState("");
  const [attendeeIds, setAttendeeIds] = useState<string[]>(() =>
    workspaceUsers.map((u) => u.user_id),
  );
  const [sendEmail, setSendEmail] = useState(true);

  const isPmOrAdmin = currentUser.role === "admin" || currentUser.role === "pm";
  const userById = new Map(workspaceUsers.map((u) => [u.user_id, u]));
  const projectById = new Map(projects.map((p) => [p.id, p]));

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    startTransition(async () => {
      const res = await createMeetingAnnouncementAction({
        title,
        category,
        agenda,
        meetingDate,
        startTime,
        durationMinutes,
        discordChannel,
        discordLink: discordLink || null,
        projectId: projectId || null,
        attendeeIds,
        sendEmail,
      });
      setFeedback({ ok: res.ok, text: res.message });
      if (res.ok) {
        setTitle("");
        setAgenda("");
      }
    });
  }

  function handleDelete(id: string) {
    startTransition(async () => {
      const res = await deleteMeetingAnnouncementAction(id);
      setFeedback({ ok: res.ok, text: res.message });
    });
  }

  const upcoming = initialMeetings.filter((m) => m.meeting_date >= today);
  const past = initialMeetings.filter((m) => m.meeting_date < today);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border)] pb-5">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-widest text-[var(--fg-muted)]">
            General · Studio-wide
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">
            Meetings &amp; Announcements
          </h1>
          <p className="mt-1 text-sm text-[var(--fg-muted)]">
            Schedule Discord meetings or studio announcements and dispatch full email invites to selected members.
          </p>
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

      {/* Compose Meeting / Announcement (PM & Admin) */}
      {isPmOrAdmin && (
        <form
          onSubmit={handleSubmit}
          className="rounded-[2px] border border-[var(--border)] bg-[var(--surface)] p-5 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-3">
            <div className="flex gap-1">
              <button
                type="button"
                onClick={() => setCategory("meeting")}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-[2px] border px-3 py-1.5 text-xs font-medium cursor-pointer",
                  category === "meeting"
                    ? "border-[var(--fg)] bg-[var(--fg)] text-[var(--bg)]"
                    : "border-[var(--border)] bg-[var(--bg)] text-[var(--fg-muted)]",
                )}
              >
                <Video className="h-3.5 w-3.5" />
                Discord Meeting
              </button>
              <button
                type="button"
                onClick={() => setCategory("announcement")}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-[2px] border px-3 py-1.5 text-xs font-medium cursor-pointer",
                  category === "announcement"
                    ? "border-[var(--fg)] bg-[var(--fg)] text-[var(--bg)]"
                    : "border-[var(--border)] bg-[var(--bg)] text-[var(--fg-muted)]",
                )}
              >
                <Megaphone className="h-3.5 w-3.5" />
                Studio Announcement
              </button>
            </div>
            <span className="font-mono text-[10px] uppercase text-[var(--fg-muted)]">
              Discord + Email + In-App Bell
            </span>
          </div>

          <div className="grid gap-4 sm:grid-cols-12">
            <div className="sm:col-span-6">
              <label className="block text-xs font-medium">Title</label>
              <Input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={
                  category === "meeting"
                    ? "e.g. Weekly Studio Sync & Sprint Review"
                    : "e.g. Studio Holiday Schedule & Deadline Update"
                }
                className="mt-1.5"
              />
            </div>

            <div className="sm:col-span-3">
              <label className="block text-xs font-medium">Scope / Project</label>
              <select
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
                className="mt-1.5 flex h-9 w-full rounded-[2px] border border-[var(--border)] bg-[var(--bg)] px-2.5 text-xs"
              >
                <option value="">General (All Studio)</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.project_key ? `[${p.project_key}] ` : ""}
                    {p.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-3">
              <label className="block text-xs font-medium">Date</label>
              <Input
                type="date"
                required
                value={meetingDate}
                onChange={(e) => setMeetingDate(e.target.value)}
                className="mt-1.5 h-9 text-xs"
              />
            </div>

            <div className="sm:col-span-3">
              <label className="block text-xs font-medium">Time (WIB)</label>
              <Input
                type="time"
                required
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="mt-1.5 h-9 text-xs"
              />
            </div>

            <div className="sm:col-span-3">
              <label className="block text-xs font-medium">Duration (mins)</label>
              <Input
                type="number"
                min={5}
                max={480}
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value) || 60)}
                className="mt-1.5 h-9 text-xs"
              />
            </div>

            <div className="sm:col-span-3">
              <label className="block text-xs font-medium">Discord Channel</label>
              <Input
                value={discordChannel}
                onChange={(e) => setDiscordChannel(e.target.value)}
                placeholder="e.g. #voice-studio-sync"
                className="mt-1.5 h-9 text-xs"
              />
            </div>

            <div className="sm:col-span-3">
              <label className="block text-xs font-medium">Discord Link (optional)</label>
              <Input
                type="url"
                value={discordLink}
                onChange={(e) => setDiscordLink(e.target.value)}
                placeholder="https://discord.com/channels/..."
                className="mt-1.5 h-9 text-xs"
              />
            </div>

            <div className="sm:col-span-12">
              <label className="block text-xs font-medium">Agenda / Full Announcement Details</label>
              <Textarea
                rows={4}
                required
                value={agenda}
                onChange={(e) => setAgenda(e.target.value)}
                placeholder="Write complete meeting agenda, talking points, prep materials, or announcement details..."
                className="mt-1.5 text-xs"
              />
            </div>

            {/* Invite Members */}
            <div className="sm:col-span-12 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-medium">
                  Invite &amp; Notify Members ({attendeeIds.length}/{workspaceUsers.length})
                </label>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => setAttendeeIds(workspaceUsers.map((u) => u.user_id))}
                    className="rounded-[2px] border border-[var(--border)] px-2 py-0.5 font-mono text-[10px] text-[var(--fg-muted)] hover:text-[var(--fg)] cursor-pointer"
                  >
                    Select All
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setAttendeeIds(
                        workspaceUsers
                          .filter((u) => u.role === "admin" || u.role === "pm")
                          .map((u) => u.user_id),
                      )
                    }
                    className="rounded-[2px] border border-[var(--border)] px-2 py-0.5 font-mono text-[10px] text-[var(--fg-muted)] hover:text-[var(--fg)] cursor-pointer"
                  >
                    PM &amp; Admin Only
                  </button>
                  <button
                    type="button"
                    onClick={() => setAttendeeIds([])}
                    className="rounded-[2px] border border-[var(--border)] px-2 py-0.5 font-mono text-[10px] text-[var(--fg-muted)] hover:text-[var(--fg)] cursor-pointer"
                  >
                    Clear
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5 rounded-[2px] border border-[var(--border)] bg-[var(--bg)] p-2.5">
                {workspaceUsers.map((u) => {
                  const active = attendeeIds.includes(u.user_id);
                  return (
                    <button
                      key={u.user_id}
                      type="button"
                      onClick={() =>
                        setAttendeeIds((prev) =>
                          active
                            ? prev.filter((id) => id !== u.user_id)
                            : [...prev, u.user_id],
                        )
                      }
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-[2px] border px-2.5 py-1 text-xs cursor-pointer transition-colors",
                        active
                          ? "border-[var(--fg)] bg-[var(--fg)] text-[var(--bg)]"
                          : "border-[var(--border)] bg-[var(--surface)] text-[var(--fg-muted)] hover:border-[var(--fg)]/40",
                      )}
                    >
                      <span>{u.full_name || u.email}</span>
                      <span className="font-mono text-[9px] uppercase opacity-70">{u.role}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-4">
            <label className="flex items-center gap-2 text-xs text-[var(--fg-muted)] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={sendEmail}
                onChange={(e) => setSendEmail(e.target.checked)}
                className="h-3.5 w-3.5 accent-[var(--brand-mark)]"
              />
              <span>Send complete email invite via Resend to selected members</span>
            </label>

            <Button type="submit" disabled={isPending || attendeeIds.length === 0}>
              <Send className="mr-1.5 h-3.5 w-3.5" />
              {isPending
                ? "Dispatching..."
                : category === "meeting"
                  ? "Publish Meeting & Notify"
                  : "Send Announcement"}
            </Button>
          </div>
        </form>
      )}

      {/* Upcoming List */}
      <div className="space-y-4">
        <h2 className="font-mono text-xs uppercase tracking-widest text-[var(--fg-muted)]">
          Upcoming ({upcoming.length})
        </h2>

        {upcoming.length === 0 ? (
          <div className="rounded-[2px] border border-dashed border-[var(--border)] p-8 text-center text-xs text-[var(--fg-muted)]">
            No upcoming meetings or announcements scheduled.
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {upcoming.map((m) => {
              const proj = m.project_id ? projectById.get(m.project_id) : null;
              const discordHref = safeHref(m.discord_link);
              const invitedNames = m.attendee_ids
                .map((id) => userById.get(id))
                .filter((u): u is WorkspaceUserRow => Boolean(u))
                .map((u) => u.full_name || u.email);

              return (
                <div
                  key={m.id}
                  className="rounded-[2px] border border-[var(--border)] bg-[var(--surface)] p-5 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px] uppercase">
                        <span className="rounded-[2px] border border-[var(--fg)]/40 px-1.5 py-0.5 text-[var(--fg)]">
                          {m.category}
                        </span>
                        <span className="rounded-[2px] border border-[var(--border)] px-1.5 py-0.5 text-[var(--fg-muted)]">
                          {proj ? proj.title : "General · All Studio"}
                        </span>
                      </div>
                      <h3 className="text-base font-semibold tracking-tight">{m.title}</h3>
                    </div>

                    {isPmOrAdmin && (
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => handleDelete(m.id)}
                        className="p-1 text-[var(--fg-muted)] hover:text-red-500 cursor-pointer"
                        title="Delete"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] text-[var(--fg-muted)]">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3 w-3" />
                      {formatDateEn(m.meeting_date)}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {m.start_time} WIB ({m.duration_minutes}m)
                    </span>
                    <span className="inline-flex items-center gap-1 text-[var(--fg)]">
                      <Video className="h-3 w-3" />
                      Discord: {m.discord_channel || "Studio Voice"}
                    </span>
                  </div>

                  {m.agenda && (
                    <p className="whitespace-pre-line rounded-[2px] border border-[var(--border)] bg-[var(--bg)] p-3 text-xs leading-relaxed text-[var(--fg-muted)]">
                      {m.agenda}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] text-[var(--fg-muted)]">
                      <span className="inline-flex items-center gap-1" title={invitedNames.join(", ")}>
                        <Users className="h-3 w-3" />
                        {m.attendee_ids.length} invited
                      </span>
                      {m.email_sent_count > 0 && (
                        <span className="inline-flex items-center gap-1">
                          <Mail className="h-3 w-3" />
                          {m.email_sent_count} emails sent
                        </span>
                      )}
                    </div>

                    {discordHref && (
                      <a
                        href={discordHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-[2px] border border-[var(--fg)] bg-[var(--fg)] px-2.5 py-1 text-xs font-medium text-[var(--bg)] hover:opacity-90"
                      >
                        Join Discord
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Past Meetings */}
      {past.length > 0 && (
        <div className="space-y-3">
          <h2 className="font-mono text-xs uppercase tracking-widest text-[var(--fg-muted)]">
            Past ({past.length})
          </h2>
          <div className="divide-y divide-[var(--border)] rounded-[2px] border border-[var(--border)] bg-[var(--surface)]">
            {past.map((m) => (
              <div key={m.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs">
                <div className="min-w-0">
                  <span className="font-medium">{m.title}</span>
                  <span className="ml-2 font-mono text-[10px] text-[var(--fg-muted)]">
                    {formatDateEn(m.meeting_date)} · {m.start_time} WIB · {m.discord_channel}
                  </span>
                </div>
                {isPmOrAdmin && (
                  <button
                    type="button"
                    onClick={() => handleDelete(m.id)}
                    className="p-1 text-[var(--fg-muted)] hover:text-red-500 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
