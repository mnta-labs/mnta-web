"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { deleteServiceAction, upsertServiceAction } from "@/app/admin/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { ServiceRow } from "@/types/content";

export function ServicesManager({ initialServices }: { initialServices: ServiceRow[] }) {
  const router = useRouter();
  const [editing, setEditing] = useState<ServiceRow | null>(null);
  const [creating, setCreating] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    startTransition(async () => {
      const res = await upsertServiceAction(formData);
      setFeedback(res.message);
      if (res.ok) {
        setEditing(null);
        setCreating(false);
        router.refresh();
      }
    });
  }

  function handleDelete(id: string) {
    if (!window.confirm("Delete this service?")) return;
    startTransition(async () => {
      const res = await deleteServiceAction(id);
      setFeedback(res.message);
      if (res.ok) router.refresh();
    });
  }

  const showForm = creating || editing !== null;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Services</h1>
          <p className="mt-1 text-sm text-[var(--fg-muted)]">
            Numbered service items under Game Development and Software Development.
          </p>
        </div>
        <Button
          size="sm"
          onClick={() => {
            setEditing(null);
            setCreating(true);
            setFeedback(null);
          }}
        >
          Add Service
        </Button>
      </div>

      {feedback && <p role="status" className="border-l-2 border-[var(--fg)] pl-3 text-sm">{feedback}</p>}

      {showForm && (
        <form
          key={editing?.id ?? "new"}
          onSubmit={handleSubmit}
          className="space-y-4 rounded-[2px] border border-[var(--border)] bg-[var(--surface)] p-5"
        >
          {editing && <input type="hidden" name="id" value={editing.id} />}
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium">Group</label>
              <select
                name="group"
                defaultValue={editing?.group ?? "software"}
                className="mt-1 flex h-10 w-full rounded-[2px] border border-[var(--border)] bg-[var(--surface)] px-3 text-sm"
              >
                <option value="game">Game Development</option>
                <option value="software">Software Development</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium">Service Title</label>
              <Input name="title" required defaultValue={editing?.title ?? ""} className="mt-1" />
            </div>
            <div>
              <label className="block text-xs font-medium">Order</label>
              <Input
                name="sort_order"
                type="number"
                defaultValue={editing?.sort_order ?? 1}
                className="mt-1 font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium">Description</label>
            <Textarea name="description" defaultValue={editing?.description ?? ""} className="mt-1" />
          </div>

          <div className="flex gap-2">
            <Button type="submit" size="sm" disabled={isPending}>
              {isPending ? "Saving..." : "Save"}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                setEditing(null);
                setCreating(false);
              }}
            >
              Cancel
            </Button>
          </div>
        </form>
      )}

      <div className="overflow-x-auto rounded-[2px] border border-[var(--border)]">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-[var(--border)] bg-[var(--bg-subtle)] font-mono text-xs text-[var(--fg-muted)]">
            <tr>
              <th className="px-4 py-3 font-normal">Group</th>
              <th className="px-4 py-3 font-normal">Order</th>
              <th className="px-4 py-3 font-normal">Title</th>
              <th className="px-4 py-3 font-normal text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border)]">
            {initialServices.map((s) => (
              <tr key={s.id}>
                <td className="px-4 py-3 font-mono text-xs capitalize">{s.group}</td>
                <td className="px-4 py-3 font-mono text-xs">{s.sort_order}</td>
                <td className="px-4 py-3">
                  <p className="font-medium">{s.title}</p>
                  <p className="text-xs text-[var(--fg-muted)]">{s.description}</p>
                </td>
                <td className="px-4 py-3 text-right">
                  <div className="inline-flex gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setCreating(false);
                        setEditing(s);
                      }}
                    >
                      Edit
                    </Button>
                    <Button size="sm" variant="danger" onClick={() => handleDelete(s.id)}>
                      Delete
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
