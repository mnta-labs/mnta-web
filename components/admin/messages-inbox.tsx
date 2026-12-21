"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { deleteMessageAction, toggleMessageReadAction } from "@/app/admin/actions";
import { Button } from "@/components/ui/button";
import { formatDateEn } from "@/lib/utils";
import type { ContactMessageRow } from "@/types/content";

export function MessagesInbox({ initialMessages }: { initialMessages: ContactMessageRow[] }) {
  const router = useRouter();
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleToggle(id: string, currentRead: boolean) {
    startTransition(async () => {
      const res = await toggleMessageReadAction(id, !currentRead);
      setFeedback(res.message);
      if (res.ok) router.refresh();
    });
  }

  function handleDelete(id: string) {
    if (!window.confirm("Delete this message?")) return;
    startTransition(async () => {
      const res = await deleteMessageAction(id);
      setFeedback(res.message);
      if (res.ok) router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Inbox</h1>
        <p className="mt-1 text-sm text-[var(--fg-muted)]">
          Messages submitted through the public contact form.
        </p>
      </div>

      {feedback && <p role="status" className="border-l-2 border-[var(--fg)] pl-3 text-sm">{feedback}</p>}

      {initialMessages.length === 0 ? (
        <p className="rounded-[2px] border border-[var(--border)] p-8 text-sm text-[var(--fg-muted)]">
          No messages yet.
        </p>
      ) : (
        <div className="divide-y divide-[var(--border)] rounded-[2px] border border-[var(--border)]">
          {initialMessages.map((msg) => (
            <div key={msg.id} className="space-y-3 p-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2.5">
                    <span className="text-sm font-medium">{msg.name}</span>
                    {!msg.is_read && (
                      <span className="border border-[var(--brand-mark)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--brand-mark)]">
                        NEW
                      </span>
                    )}
                  </div>
                  <p className="font-mono text-xs text-[var(--fg-muted)]">
                    <a href={`mailto:${msg.email}`} className="whitespace-nowrap [word-break:keep-all] [overflow-wrap:normal] underline underline-offset-4">
                      {msg.email}
                    </a>{" "}
                    &mdash; {formatDateEn(msg.created_at)}
                  </p>
                </div>

                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={isPending}
                    onClick={() => handleToggle(msg.id, msg.is_read)}
                  >
                    {msg.is_read ? "Mark Unread" : "Mark Read"}
                  </Button>
                  <Button
                    size="sm"
                    variant="danger"
                    disabled={isPending}
                    onClick={() => handleDelete(msg.id)}
                  >
                    Delete
                  </Button>
                </div>
              </div>

              <p className="whitespace-pre-line text-sm leading-relaxed text-[var(--fg-muted)]">
                {msg.message}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
