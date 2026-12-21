"use client";

import { useEffect, useId, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Bell, CheckCheck } from "lucide-react";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import {
  markAllNotificationsReadAction,
  markNotificationReadAction,
} from "@/app/admin/workspace-actions";
import { cn, formatDateEn } from "@/lib/utils";
import type { WorkspaceNotificationRow } from "@/types/content";

interface NotificationBellProps {
  userId: string;
  initialNotifications: WorkspaceNotificationRow[];
  align?: "left" | "right";
}

export function NotificationBell({
  userId,
  initialNotifications,
  align = "left",
}: NotificationBellProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [realtimeItems, setRealtimeItems] = useState<WorkspaceNotificationRow[]>([]);
  const [readIds, setReadIds] = useState<string[]>([]);
  const [isPending, startTransition] = useTransition();
  const containerRef = useRef<HTMLDivElement>(null);
  const instanceId = useId();

  const notifications = useMemo(() => {
    const readSet = new Set(readIds);
    const map = new Map<string, WorkspaceNotificationRow>();
    for (const n of initialNotifications) {
      map.set(n.id, readSet.has(n.id) ? { ...n, is_read: true } : n);
    }
    for (const n of realtimeItems) {
      map.set(n.id, readSet.has(n.id) ? { ...n, is_read: true } : n);
    }
    return Array.from(map.values()).sort((a, b) => b.created_at.localeCompare(a.created_at));
  }, [initialNotifications, realtimeItems, readIds]);

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  useEffect(() => {
    const supabase = createBrowserSupabaseClient();
    const channel = supabase
      .channel(`notifications-${userId}-${instanceId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "workspace_notifications",
          filter: `recipient_id=eq.${userId}`,
        },
        (payload) => {
          const incoming = payload.new as WorkspaceNotificationRow;
          setRealtimeItems((prev) =>
            prev.some((n) => n.id === incoming.id) ? prev : [incoming, ...prev],
          );
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId, instanceId]);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    if (open) {
      document.addEventListener("mousedown", handleOutside);
    }
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [open]);

  function handleClickItem(item: WorkspaceNotificationRow) {
    if (!item.is_read) {
      setReadIds((prev) => (prev.includes(item.id) ? prev : [...prev, item.id]));
      startTransition(async () => {
        await markNotificationReadAction(item.id);
      });
    }
    setOpen(false);
    router.push(item.link_url);
  }

  function handleMarkAllRead() {
    const unread = notifications.filter((n) => !n.is_read).map((n) => n.id);
    if (unread.length === 0) return;
    setReadIds((prev) => Array.from(new Set([...prev, ...unread])));
    startTransition(async () => {
      await markAllNotificationsReadAction();
    });
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label="Notifications"
        className="relative inline-flex items-center justify-center rounded-[2px] border border-[var(--border)] bg-[var(--surface)] p-1.5 text-[var(--fg-muted)] hover:border-[var(--brand-mark)] hover:text-[var(--fg)] cursor-pointer"
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute -right-1.5 -top-1.5 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[var(--brand-mark)] px-1 font-mono text-[9px] font-bold text-white">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          className={cn(
            "fixed z-50 mt-2 w-80 max-w-[90vw] rounded-[2px] border border-[var(--border)] bg-[var(--bg)] shadow-lg",
            align === "right" ? "right-4 top-12" : "left-3 top-12 lg:left-64 lg:top-3",
          )}
        >
          <div className="flex items-center justify-between border-b border-[var(--border)] bg-[var(--bg-subtle)] px-3.5 py-2.5">
            <span className="text-xs font-semibold">
              Notifications {unreadCount > 0 ? `(${unreadCount})` : ""}
            </span>
            <button
              type="button"
              disabled={isPending || unreadCount === 0}
              onClick={handleMarkAllRead}
              className="inline-flex items-center gap-1 font-mono text-[10px] text-[var(--fg-muted)] hover:text-[var(--fg)] disabled:opacity-40 cursor-pointer"
            >
              <CheckCheck className="h-3 w-3" />
              Mark all read
            </button>
          </div>

          <div className="max-h-96 divide-y divide-[var(--border)] overflow-y-auto">
            {notifications.length === 0 ? (
              <p className="p-6 text-center text-xs text-[var(--fg-muted)]">
                No notifications yet.
              </p>
            ) : (
              notifications.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleClickItem(item)}
                  className={cn(
                    "block w-full px-3.5 py-2.5 text-left transition-colors hover:bg-[var(--bg-subtle)] cursor-pointer",
                    !item.is_read && "bg-[var(--surface)]",
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-medium leading-snug text-[var(--fg)]">
                      {!item.is_read && (
                        <span className="mr-1.5 inline-block h-1.5 w-1.5 rounded-full bg-[var(--brand-mark)] align-middle" />
                      )}
                      {item.title}
                    </span>
                  </div>
                  {item.body && (
                    <p className="mt-0.5 line-clamp-2 text-[11px] text-[var(--fg-muted)]">
                      {item.body}
                    </p>
                  )}
                  <p className="mt-1 font-mono text-[10px] text-[var(--fg-muted)]">
                    {formatDateEn(item.created_at)}
                  </p>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
