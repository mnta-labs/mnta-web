"use client";

import { useMemo, useState, useTransition } from "react";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  Kanban,
  List,
  Megaphone,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  deleteContentItemAction,
  rescheduleContentDateAction,
  updateContentStatusAction,
  upsertContentItemAction,
} from "@/app/admin/content-calendar-actions";
import { cn, formatDateEn, safeHref } from "@/lib/utils";
import type {
  ContentCalendarItemRow,
  WorkspaceRole,
  WorkspaceUserRow,
} from "@/types/content";

interface ContentCalendarProps {
  initialItems: ContentCalendarItemRow[];
  projects: { id: string; title: string; slug: string }[];
  workspaceUsers: WorkspaceUserRow[];
  currentUser: { id: string; role: WorkspaceRole; fullName: string };
}

type CalendarViewMode = "calendar" | "pipeline" | "list";
type ContentStatus = "idea" | "scripting" | "designing" | "in_review" | "scheduled" | "published";

const PLATFORMS = [
  { id: "instagram", label: "Instagram", badge: "border-pink-500/50 bg-pink-500/10 text-pink-600 dark:text-pink-400" },
  { id: "tiktok", label: "TikTok", badge: "border-cyan-500/50 bg-cyan-500/10 text-cyan-600 dark:text-cyan-400" },
  { id: "youtube", label: "YouTube", badge: "border-red-500/50 bg-red-500/10 text-red-600 dark:text-red-400" },
  { id: "linkedin", label: "LinkedIn", badge: "border-blue-500/50 bg-blue-500/10 text-blue-600 dark:text-blue-400" },
  { id: "x", label: "X / Twitter", badge: "border-[var(--border)] bg-[var(--surface)] text-[var(--fg)]" },
  { id: "threads", label: "Threads", badge: "border-[var(--border)] bg-[var(--surface)] text-[var(--fg-muted)]" },
  { id: "discord", label: "Discord", badge: "border-indigo-500/50 bg-indigo-500/10 text-indigo-600 dark:text-indigo-400" },
  { id: "blog", label: "Blog / Press", badge: "border-emerald-500/50 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" },
] as const;

const FORMATS = [
  { id: "reel", label: "Reel / Vertical Video" },
  { id: "carousel", label: "Carousel" },
  { id: "post", label: "Single Post / Graphic" },
  { id: "story", label: "Story" },
  { id: "short", label: "YouTube Short" },
  { id: "video", label: "Long-form Video / Devlog" },
  { id: "article", label: "Article / Press Release" },
  { id: "thread", label: "Thread / Announcement" },
] as const;

const STATUS_COLUMNS: { id: ContentStatus; label: string }[] = [
  { id: "idea", label: "Idea" },
  { id: "scripting", label: "Scripting / Copy" },
  { id: "designing", label: "Designing / Edit" },
  { id: "in_review", label: "In Review" },
  { id: "scheduled", label: "Scheduled" },
  { id: "published", label: "Published" },
];

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function getPlatformBadge(platformId: string): string {
  return (
    PLATFORMS.find((p) => p.id === platformId)?.badge ??
    "border-[var(--border)] text-[var(--fg-muted)]"
  );
}

export function ContentCalendar({
  initialItems,
  projects,
  workspaceUsers,
  currentUser,
}: ContentCalendarProps) {
  const [view, setView] = useState<CalendarViewMode>("calendar");
  const [cursor, setCursor] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [todayIso] = useState(() => new Date().toISOString().slice(0, 10));

  // Filters
  const [search, setSearch] = useState("");
  const [platformFilter, setPlatformFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [projectFilter, setProjectFilter] = useState<string>("all");

  // Drag & Drop optimistic state
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverDate, setDragOverDate] = useState<string | null>(null);
  const [dragOverStatus, setDragOverStatus] = useState<ContentStatus | null>(null);

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ContentCalendarItemRow | null>(null);
  const [formTitle, setFormTitle] = useState("");
  const [formProjectId, setFormProjectId] = useState("");
  const [formPlatforms, setFormPlatforms] = useState<string[]>(["instagram"]);
  const [formFormat, setFormFormat] = useState("reel");
  const [formStatus, setFormStatus] = useState<ContentStatus>("idea");
  const [formDate, setFormDate] = useState(todayIso);
  const [formTime, setFormTime] = useState("19:00");
  const [formCampaign, setFormCampaign] = useState("");
  const [formCaption, setFormCaption] = useState("");
  const [formHashtags, setFormHashtags] = useState("");
  const [formAssetUrl, setFormAssetUrl] = useState("");
  const [formCtaLink, setFormCtaLink] = useState("");
  const [formPicId, setFormPicId] = useState("");

  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const isPmOrAdmin = currentUser.role === "admin" || currentUser.role === "pm";

  const userMap = useMemo(
    () => new Map(workspaceUsers.map((u) => [u.user_id, u])),
    [workspaceUsers],
  );
  const projectMap = useMemo(
    () => new Map(projects.map((p) => [p.id, p])),
    [projects],
  );

  const filteredItems = useMemo(() => {
    return initialItems.filter((item) => {
      if (platformFilter !== "all" && item.platform !== platformFilter) return false;
      if (statusFilter !== "all" && item.status !== statusFilter) return false;
      if (projectFilter !== "all" && item.project_id !== projectFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        if (
          !item.title.toLowerCase().includes(q) &&
          !item.campaign_name.toLowerCase().includes(q) &&
          !item.hook_or_caption.toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [initialItems, platformFilter, statusFilter, projectFilter, search]);

  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const monthPrefix = `${year}-${String(month + 1).padStart(2, "0")}`;

  const monthItems = useMemo(
    () => filteredItems.filter((i) => i.scheduled_date.startsWith(monthPrefix)),
    [filteredItems, monthPrefix],
  );

  const calendarCells = useMemo(() => {
    const first = new Date(year, month, 1);
    const last = new Date(year, month + 1, 0);
    const startOffset = (first.getDay() + 6) % 7;
    const totalDays = last.getDate();

    const cells: { dateIso: string | null; dayNum: number | null }[] = [];
    for (let i = 0; i < startOffset; i++) cells.push({ dateIso: null, dayNum: null });
    for (let d = 1; d <= totalDays; d++) {
      const mm = String(month + 1).padStart(2, "0");
      const dd = String(d).padStart(2, "0");
      cells.push({ dateIso: `${year}-${mm}-${dd}`, dayNum: d });
    }
    while (cells.length % 7 !== 0) cells.push({ dateIso: null, dayNum: null });
    return cells;
  }, [year, month]);

  const monthLabel = new Intl.DateTimeFormat("en-US", {
    month: "long",
    year: "numeric",
  }).format(cursor);

  function openNewModal(defaultDate = todayIso, defaultStatus: ContentStatus = "idea") {
    setEditing(null);
    setFormTitle("");
    setFormProjectId("");
    setFormPlatforms(["instagram"]);
    setFormFormat("reel");
    setFormStatus(defaultStatus);
    setFormDate(defaultDate);
    setFormTime("19:00");
    setFormCampaign("");
    setFormCaption("");
    setFormHashtags("");
    setFormAssetUrl("");
    setFormCtaLink("");
    setFormPicId(currentUser.id);
    setModalOpen(true);
  }

  function openEditModal(item: ContentCalendarItemRow) {
    setEditing(item);
    setFormTitle(item.title);
    setFormProjectId(item.project_id ?? "");
    setFormPlatforms([item.platform]);
    setFormFormat(item.content_format);
    setFormStatus(item.status as ContentStatus);
    setFormDate(item.scheduled_date);
    setFormTime(item.scheduled_time ?? "");
    setFormCampaign(item.campaign_name);
    setFormCaption(item.hook_or_caption);
    setFormHashtags(item.hashtags);
    setFormAssetUrl(item.asset_url ?? "");
    setFormCtaLink(item.cta_link ?? "");
    setFormPicId(item.pic_id ?? "");
    setModalOpen(true);
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    if (formPlatforms.length === 0) {
      setFeedback({ ok: false, text: "Select at least one platform." });
      return;
    }
    startTransition(async () => {
      const res = await upsertContentItemAction({
        id: editing?.id,
        project_id: formProjectId || null,
        title: formTitle,
        platform: formPlatforms[0]!,
        platforms: formPlatforms,
        content_format: formFormat,
        status: formStatus,
        scheduled_date: formDate,
        scheduled_time: formTime || null,
        campaign_name: formCampaign,
        hook_or_caption: formCaption,
        hashtags: formHashtags,
        cta_link: formCtaLink || null,
        asset_url: formAssetUrl || null,
        pic_id: formPicId || null,
      });
      setFeedback({ ok: res.ok, text: res.message });
      if (res.ok) setModalOpen(false);
    });
  }

  function handleCopyCaption() {
    const full = [formCaption.trim(), formHashtags.trim()].filter(Boolean).join("\n\n");
    if (!full) return;
    navigator.clipboard?.writeText(full);
    setFeedback({ ok: true, text: "Caption & hashtags copied to clipboard." });
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Megaphone className="h-5 w-5 text-[var(--brand-mark)]" />
            <h1 className="text-2xl font-semibold tracking-tight">Marketing Content Calendar</h1>
          </div>
          <p className="mt-1 text-sm text-[var(--fg-muted)]">
            Plan campaigns, draft captions, track production status, and schedule posts across all
            channels in one place.
          </p>
        </div>

        <Button type="button" onClick={() => openNewModal(todayIso)}>
          <Plus className="mr-1.5 h-4 w-4" />
          New Content
        </Button>
      </div>

      {/* KPI Strip */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-[2px] border border-[var(--border)] bg-[var(--surface)] p-4">
          <p className="font-mono text-[10px] uppercase text-[var(--fg-muted)]">
            {monthLabel} Total
          </p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums">{monthItems.length}</p>
        </div>
        <div className="rounded-[2px] border border-[var(--border)] bg-[var(--surface)] p-4">
          <p className="font-mono text-[10px] uppercase text-[var(--fg-muted)]">In Production</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums">
            {
              monthItems.filter((i) =>
                ["idea", "scripting", "designing", "in_review"].includes(i.status),
              ).length
            }
          </p>
        </div>
        <div className="rounded-[2px] border border-[var(--border)] bg-[var(--surface)] p-4">
          <p className="font-mono text-[10px] uppercase text-[var(--fg-muted)]">Scheduled</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums">
            {monthItems.filter((i) => i.status === "scheduled").length}
          </p>
        </div>
        <div className="rounded-[2px] border border-[var(--border)] bg-[var(--surface)] p-4">
          <p className="font-mono text-[10px] uppercase text-[var(--fg-muted)]">Published</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
            {monthItems.filter((i) => i.status === "published").length}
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

      {/* Toolbar: Views + Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-3">
        <div className="flex items-center gap-1">
          {[
            { id: "calendar" as const, label: "Calendar", icon: CalendarDays },
            { id: "pipeline" as const, label: "Pipeline", icon: Kanban },
            { id: "list" as const, label: "Campaign Table", icon: List },
          ].map((v) => {
            const Icon = v.icon;
            return (
              <button
                key={v.id}
                type="button"
                onClick={() => setView(v.id)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-[2px] border px-3 py-1.5 text-xs font-medium cursor-pointer",
                  view === v.id
                    ? "border-[var(--fg)] bg-[var(--fg)] text-[var(--bg)]"
                    : "border-[var(--border)] bg-[var(--surface)] text-[var(--fg-muted)] hover:text-[var(--fg)]",
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                {v.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search content, campaign..."
            className="h-8 w-44 text-xs"
          />
          <select
            value={platformFilter}
            onChange={(e) => setPlatformFilter(e.target.value)}
            className="h-8 rounded-[2px] border border-[var(--border)] bg-[var(--surface)] px-2 text-xs"
          >
            <option value="all">All Platforms</option>
            {PLATFORMS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-8 rounded-[2px] border border-[var(--border)] bg-[var(--surface)] px-2 text-xs"
          >
            <option value="all">All Statuses</option>
            {STATUS_COLUMNS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
          <select
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            className="h-8 rounded-[2px] border border-[var(--border)] bg-[var(--surface)] px-2 text-xs"
          >
            <option value="all">All Projects</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* VIEW 1: MONTHLY CALENDAR (DRAG & DROP RESCHEDULE) */}
      {view === "calendar" && (
        <div className="space-y-3">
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

          <div className="overflow-x-auto rounded-[2px] border border-[var(--border)] bg-[var(--surface)]">
            <div className="min-w-[820px]">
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
                {calendarCells.map((cell, idx) => {
                  if (!cell.dateIso || !cell.dayNum) {
                    return <div key={idx} className="min-h-[120px] bg-[var(--bg-subtle)]/40" />;
                  }

                  const dayItems = filteredItems.filter((i) => i.scheduled_date === cell.dateIso);
                  const isToday = cell.dateIso === todayIso;
                  const isDropTarget = dragOverDate === cell.dateIso;

                  return (
                    <div
                      key={cell.dateIso}
                      onDragOver={(e) => {
                        e.preventDefault();
                        if (dragOverDate !== cell.dateIso) setDragOverDate(cell.dateIso);
                      }}
                      onDragLeave={() => {
                        if (dragOverDate === cell.dateIso) setDragOverDate(null);
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        setDragOverDate(null);
                        const id = e.dataTransfer.getData("text/plain") || draggedId;
                        setDraggedId(null);
                        if (!id || !cell.dateIso) return;
                        startTransition(async () => {
                          const res = await rescheduleContentDateAction(id, cell.dateIso!);
                          setFeedback({ ok: res.ok, text: res.message });
                        });
                      }}
                      className={cn(
                        "group min-h-[120px] p-2 space-y-1.5 transition-colors",
                        isDropTarget && "bg-[var(--brand-mark)]/10",
                      )}
                    >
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
                        <button
                          type="button"
                          onClick={() => openNewModal(cell.dateIso!)}
                          title={`Schedule on ${cell.dateIso}`}
                          className="rounded-[2px] p-0.5 text-[var(--fg-muted)] opacity-0 group-hover:opacity-100 hover:bg-[var(--bg-subtle)] hover:text-[var(--fg)] cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <div className="space-y-1">
                        {dayItems.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            draggable
                            onDragStart={(e) => {
                              setDraggedId(item.id);
                              e.dataTransfer.setData("text/plain", item.id);
                            }}
                            onDragEnd={() => {
                              setDraggedId(null);
                              setDragOverDate(null);
                            }}
                            onClick={() => openEditModal(item)}
                            className={cn(
                              "block w-full truncate rounded-[2px] border px-1.5 py-1 text-left text-[10px] cursor-grab active:cursor-grabbing hover:opacity-90",
                              getPlatformBadge(item.platform),
                              item.status === "published" && "opacity-75",
                            )}
                          >
                            <span className="font-mono uppercase">
                              {item.scheduled_time ? `${item.scheduled_time} ` : ""}
                              [{item.platform.slice(0, 2)}]
                            </span>{" "}
                            <span className="font-medium">{item.title}</span>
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
      )}

      {/* VIEW 2: CONTENT PIPELINE (DRAG & DROP) */}
      {view === "pipeline" && (
        <div className="flex gap-4 overflow-x-auto pb-4">
          {STATUS_COLUMNS.map((col) => {
            const colItems = filteredItems.filter((i) => i.status === col.id);
            const isDropTarget = dragOverStatus === col.id;
            return (
              <div
                key={col.id}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (dragOverStatus !== col.id) setDragOverStatus(col.id);
                }}
                onDragLeave={() => {
                  if (dragOverStatus === col.id) setDragOverStatus(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOverStatus(null);
                  const id = e.dataTransfer.getData("text/plain") || draggedId;
                  setDraggedId(null);
                  if (!id) return;
                  startTransition(async () => {
                    const res = await updateContentStatusAction(id, col.id);
                    if (!res.ok) setFeedback({ ok: false, text: res.message });
                  });
                }}
                className={cn(
                  "flex w-72 shrink-0 flex-col rounded-[2px] border transition-colors",
                  isDropTarget
                    ? "border-[var(--brand-mark)] bg-[var(--brand-mark)]/5"
                    : "border-[var(--border)] bg-[var(--bg-subtle)]",
                )}
              >
                <div className="flex items-center justify-between border-b border-[var(--border)] px-3 py-2.5">
                  <span className="text-xs font-semibold">
                    {col.label}{" "}
                    <span className="font-mono text-[var(--fg-muted)]">({colItems.length})</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => openNewModal(todayIso, col.id)}
                    className="rounded-[2px] p-1 text-[var(--fg-muted)] hover:text-[var(--fg)] cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="flex-1 space-y-2.5 p-2.5">
                  {colItems.map((item) => {
                    const pic = item.pic_id ? userMap.get(item.pic_id) : null;
                    return (
                      <div
                        key={item.id}
                        draggable
                        onDragStart={(e) => {
                          setDraggedId(item.id);
                          e.dataTransfer.setData("text/plain", item.id);
                        }}
                        onDragEnd={() => {
                          setDraggedId(null);
                          setDragOverStatus(null);
                        }}
                        onClick={() => openEditModal(item)}
                        className="rounded-[2px] border border-[var(--border)] bg-[var(--surface)] p-3 space-y-2 cursor-grab active:cursor-grabbing hover:border-[var(--brand-mark)]"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={cn(
                              "rounded-[2px] border px-1.5 py-0.5 font-mono text-[9px] uppercase",
                              getPlatformBadge(item.platform),
                            )}
                          >
                            {item.platform} · {item.content_format}
                          </span>
                          <span className="font-mono text-[10px] text-[var(--fg-muted)]">
                            {formatDateEn(item.scheduled_date)}
                          </span>
                        </div>
                        <p className="text-xs font-medium leading-snug">{item.title}</p>
                        {item.campaign_name && (
                          <p className="font-mono text-[10px] text-[var(--fg-muted)]">
                            Campaign: {item.campaign_name}
                          </p>
                        )}
                        {pic && (
                          <p className="text-[10px] text-[var(--fg-muted)]">
                            PIC: {pic.full_name || pic.email}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* VIEW 3: CAMPAIGN TABLE */}
      {view === "list" && (
        <div className="overflow-x-auto rounded-[2px] border border-[var(--border)] bg-[var(--surface)]">
          <table className="w-full min-w-[820px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--border)] bg-[var(--bg-subtle)] font-mono text-[10px] uppercase tracking-wider text-[var(--fg-muted)]">
                <th className="px-3 py-2.5">Schedule</th>
                <th className="px-3 py-2.5">Platform / Format</th>
                <th className="px-3 py-2.5">Title &amp; Campaign</th>
                <th className="px-3 py-2.5">Project</th>
                <th className="px-3 py-2.5">PIC</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-3 py-2.5">Asset</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-[var(--fg-muted)]">
                    No content scheduled yet. Click &ldquo;+ New Content&rdquo; to start planning.
                  </td>
                </tr>
              ) : (
                filteredItems.map((item) => {
                  const pic = item.pic_id ? userMap.get(item.pic_id) : null;
                  const proj = item.project_id ? projectMap.get(item.project_id) : null;
                  const safeAsset = safeHref(item.asset_url);

                  return (
                    <tr key={item.id} className="hover:bg-[var(--bg-subtle)]/50">
                      <td className="px-3 py-2.5 font-mono text-[11px] whitespace-nowrap">
                        {formatDateEn(item.scheduled_date)}
                        {item.scheduled_time ? ` · ${item.scheduled_time}` : ""}
                      </td>
                      <td className="px-3 py-2.5">
                        <span
                          className={cn(
                            "rounded-[2px] border px-1.5 py-0.5 font-mono text-[10px] uppercase",
                            getPlatformBadge(item.platform),
                          )}
                        >
                          {item.platform} · {item.content_format}
                        </span>
                      </td>
                      <td className="px-3 py-2.5">
                        <button
                          type="button"
                          onClick={() => openEditModal(item)}
                          className="font-medium text-left hover:underline cursor-pointer"
                        >
                          {item.title}
                        </button>
                        {item.campaign_name && (
                          <p className="text-[11px] text-[var(--fg-muted)]">{item.campaign_name}</p>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-[var(--fg-muted)]">
                        {proj?.title ?? "General Studio"}
                      </td>
                      <td className="px-3 py-2.5 text-[var(--fg-muted)]">
                        {pic?.full_name || pic?.email || "—"}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-[10px] uppercase">
                        {item.status.replace("_", " ")}
                      </td>
                      <td className="px-3 py-2.5">
                        {safeAsset ? (
                          <a
                            href={safeAsset}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[var(--fg)] underline"
                          >
                            Asset <ExternalLink className="h-3 w-3" />
                          </a>
                        ) : (
                          "—"
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* MODAL: CREATE / EDIT CONTENT */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-[2px] border border-[var(--border)] bg-[var(--bg)] p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
              <span className="font-mono text-xs uppercase tracking-wider text-[var(--fg-muted)]">
                {editing ? "Edit Content" : "Schedule New Content"}
              </span>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-[2px] p-1 text-[var(--fg-muted)] hover:text-[var(--fg)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium">Content Title</label>
                  <Input
                    required
                    value={formTitle}
                    onChange={(e) => setFormTitle(e.target.value)}
                    placeholder="e.g. Echoes of Nusantara — Dwi Loka Shader Teaser"
                    className="mt-1.5"
                  />
                </div>

                <div className="sm:col-span-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="block text-xs font-medium">
                      Platforms ({formPlatforms.length} selected)
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setFormPlatforms(["instagram", "tiktok", "youtube"]);
                          setFormFormat("reel");
                        }}
                        className="rounded-[2px] border border-[var(--border)] px-2 py-0.5 font-mono text-[10px] text-[var(--fg-muted)] hover:border-[var(--brand-mark)] hover:text-[var(--fg)] cursor-pointer"
                      >
                        IG + TikTok + YT Short
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setFormPlatforms(["x", "threads"]);
                          setFormFormat("thread");
                        }}
                        className="rounded-[2px] border border-[var(--border)] px-2 py-0.5 font-mono text-[10px] text-[var(--fg-muted)] hover:border-[var(--brand-mark)] hover:text-[var(--fg)] cursor-pointer"
                      >
                        X + Threads
                      </button>
                    </div>
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1.5 rounded-[2px] border border-[var(--border)] bg-[var(--surface)] p-2">
                    {PLATFORMS.map((p) => {
                      const active = formPlatforms.includes(p.id);
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() =>
                            setFormPlatforms((prev) =>
                              active
                                ? prev.length > 1
                                  ? prev.filter((id) => id !== p.id)
                                  : prev
                                : [...prev, p.id],
                            )
                          }
                          className={cn(
                            "inline-flex items-center gap-1.5 rounded-[2px] border px-2.5 py-1 text-xs transition-colors cursor-pointer",
                            active
                              ? "border-[var(--fg)] bg-[var(--fg)] text-[var(--bg)] font-medium"
                              : "border-[var(--border)] bg-[var(--bg)] text-[var(--fg-muted)] hover:border-[var(--brand-mark)]",
                          )}
                        >
                          {p.label}
                        </button>
                      );
                    })}
                  </div>
                  <p className="mt-1 font-mono text-[10px] text-[var(--fg-muted)]">
                    Select multiple platforms to schedule/cross-post the same content simultaneously.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-medium">Format</label>
                  <select
                    value={formFormat}
                    onChange={(e) => setFormFormat(e.target.value)}
                    className="mt-1.5 flex h-9 w-full rounded-[2px] border border-[var(--border)] bg-[var(--surface)] px-2.5 text-xs"
                  >
                    {FORMATS.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium">Status</label>
                  <select
                    value={formStatus}
                    onChange={(e) => setFormStatus(e.target.value as ContentStatus)}
                    className="mt-1.5 flex h-9 w-full rounded-[2px] border border-[var(--border)] bg-[var(--surface)] px-2.5 text-xs"
                  >
                    {STATUS_COLUMNS.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium">PIC / Owner</label>
                  <select
                    value={formPicId}
                    onChange={(e) => setFormPicId(e.target.value)}
                    className="mt-1.5 flex h-9 w-full rounded-[2px] border border-[var(--border)] bg-[var(--surface)] px-2.5 text-xs"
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
                  <label className="block text-xs font-medium">Scheduled Date</label>
                  <Input
                    type="date"
                    required
                    value={formDate}
                    onChange={(e) => setFormDate(e.target.value)}
                    className="mt-1.5 h-9 text-xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium">Publish Time (WIB)</label>
                  <Input
                    type="time"
                    value={formTime}
                    onChange={(e) => setFormTime(e.target.value)}
                    className="mt-1.5 h-9 text-xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium">Campaign Name</label>
                  <Input
                    value={formCampaign}
                    onChange={(e) => setFormCampaign(e.target.value)}
                    placeholder="e.g. Pre-Launch Hype, Devlog #4"
                    className="mt-1.5 h-9 text-xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium">Related Project (optional)</label>
                  <select
                    value={formProjectId}
                    onChange={(e) => setFormProjectId(e.target.value)}
                    className="mt-1.5 flex h-9 w-full rounded-[2px] border border-[var(--border)] bg-[var(--surface)] px-2.5 text-xs"
                  >
                    <option value="">General Studio (MNTA)</option>
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-medium">
                    Hook / Script / Caption ({formCaption.length} chars)
                  </label>
                  <button
                    type="button"
                    onClick={handleCopyCaption}
                    className="inline-flex items-center gap-1 font-mono text-[10px] text-[var(--fg-muted)] hover:text-[var(--fg)] cursor-pointer"
                  >
                    <Copy className="h-3 w-3" />
                    Copy Caption + Hashtags
                  </button>
                </div>
                <Textarea
                  value={formCaption}
                  onChange={(e) => setFormCaption(e.target.value)}
                  placeholder="Write the opening hook, visual cues, and post caption..."
                  className="mt-1.5"
                />
              </div>

              <div>
                <label className="block text-xs font-medium">Hashtags</label>
                <Input
                  value={formHashtags}
                  onChange={(e) => setFormHashtags(e.target.value)}
                  placeholder="#indiegame #echoesofnusantara #gamedevindonesia"
                  className="mt-1.5 h-9 text-xs"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium">Asset URL (Drive / Figma / R2)</label>
                  <Input
                    type="url"
                    value={formAssetUrl}
                    onChange={(e) => setFormAssetUrl(e.target.value)}
                    placeholder="https://drive.google.com/..."
                    className="mt-1.5 h-9 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium">CTA / Target Link</label>
                  <Input
                    type="url"
                    value={formCtaLink}
                    onChange={(e) => setFormCtaLink(e.target.value)}
                    placeholder="https://mnta.studio/..."
                    className="mt-1.5 h-9 text-xs"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between pt-2">
                {editing && (isPmOrAdmin || editing.created_by === currentUser.id) ? (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={isPending}
                    onClick={() =>
                      startTransition(async () => {
                        const res = await deleteContentItemAction(editing.id);
                        setFeedback({ ok: res.ok, text: res.message });
                        if (res.ok) setModalOpen(false);
                      })
                    }
                  >
                    <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                    Delete
                  </Button>
                ) : (
                  <div />
                )}
                <Button type="submit" disabled={isPending}>
                  {isPending ? "Saving..." : editing ? "Save Content" : "Schedule Content"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
