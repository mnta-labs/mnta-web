"use client";

import { useState, useTransition } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { deleteTeamMemberAction, upsertTeamMemberAction } from "@/app/admin/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { getPublicStorageUrl, slugify } from "@/lib/utils";
import type { TeamMemberRow } from "@/types/content";

interface TeamManagerProps {
  initialMembers: TeamMemberRow[];
}

export function TeamManager({ initialMembers }: TeamManagerProps) {
  const router = useRouter();
  const [editing, setEditing] = useState<TeamMemberRow | null>(null);
  const [creating, setCreating] = useState(false);
  const [nameInput, setNameInput] = useState("");
  const [slugInput, setSlugInput] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function openCreate() {
    setEditing(null);
    setCreating(true);
    setNameInput("");
    setSlugInput("");
    setFeedback(null);
  }

  function openEdit(member: TeamMemberRow) {
    setCreating(false);
    setEditing(member);
    setNameInput(member.name);
    setSlugInput(member.slug);
    setFeedback(null);
  }

  function closeForm() {
    setCreating(false);
    setEditing(null);
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    startTransition(async () => {
      const res = await upsertTeamMemberAction(formData);
      setFeedback(res.message);
      if (res.ok) {
        closeForm();
        router.refresh();
      }
    });
  }

  function handleDelete(id: string, name: string) {
    if (!window.confirm(`Remove ${name} from the team?`)) return;
    startTransition(async () => {
      const res = await deleteTeamMemberAction(id);
      setFeedback(res.message);
      if (res.ok) router.refresh();
    });
  }

  const showForm = creating || editing !== null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Team</h1>
          <p className="mt-1 text-sm text-[var(--fg-muted)]">
            Add members, upload portraits to Storage, or reorder display.
          </p>
        </div>
        <Button onClick={openCreate} size="sm">
          Add Member
        </Button>
      </div>

      {feedback && (
        <p role="status" className="border-l-2 border-[var(--fg)] pl-3 text-sm">
          {feedback}
        </p>
      )}

      {showForm && (
        <form
          key={editing?.id ?? "new"}
          onSubmit={handleSubmit}
          className="space-y-4 rounded-[2px] border border-[var(--border)] bg-[var(--surface)] p-5"
        >
          <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
            <h2 className="text-sm font-medium">
              {editing ? `Edit: ${editing.name}` : "New Member"}
            </h2>
            <button
              type="button"
              onClick={closeForm}
              className="text-xs text-[var(--fg-muted)] hover:text-[var(--fg)] cursor-pointer"
            >
              Close
            </button>
          </div>

          {editing && <input type="hidden" name="id" value={editing.id} />}
          <input type="hidden" name="existing_photo_path" value={editing?.photo_path ?? ""} />

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium">Name</label>
              <Input
                name="name"
                required
                value={nameInput}
                onChange={(e) => {
                  setNameInput(e.target.value);
                  if (!editing) setSlugInput(slugify(e.target.value));
                }}
                className="mt-1"
              />
            </div>
            <div>
              <label className="block text-xs font-medium">URL Slug (/team/...)</label>
              <Input
                name="slug"
                required
                value={slugInput}
                onChange={(e) => setSlugInput(e.target.value)}
                className="mt-1 font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium">Role</label>
              <Input name="role" required defaultValue={editing?.role ?? ""} className="mt-1" />
            </div>
            <div>
              <label className="block text-xs font-medium">Sort Order</label>
              <Input
                name="sort_order"
                type="number"
                defaultValue={editing?.sort_order ?? initialMembers.length + 1}
                className="mt-1 font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium">Short Bio</label>
            <Textarea name="bio" defaultValue={editing?.bio ?? ""} className="mt-1" />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium">LinkedIn URL</label>
              <Input name="linkedin_url" defaultValue={editing?.linkedin_url ?? ""} className="mt-1" />
            </div>
            <div>
              <label className="block text-xs font-medium">GitHub URL</label>
              <Input name="github_url" defaultValue={editing?.github_url ?? ""} className="mt-1" />
            </div>
            <div>
              <label className="block text-xs font-medium">Instagram URL</label>
              <Input name="instagram_url" defaultValue={editing?.instagram_url ?? ""} className="mt-1" />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 sm:items-end">
            <div>
              <label className="block text-xs font-medium">Portrait (4:5 ratio, max 5 MB)</label>
              <input
                name="photo"
                type="file"
                accept="image/jpeg,image/png,image/webp,image/avif"
                className="mt-1.5 block w-full text-xs file:mr-3 file:rounded-[2px] file:border file:border-[var(--border)] file:bg-transparent file:px-3 file:py-1.5 file:text-xs"
              />
            </div>
            <label className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                name="is_active"
                value="true"
                defaultChecked={editing ? editing.is_active : true}
              />
              Visible on public site (active)
            </label>
          </div>

          <div className="flex gap-2 pt-2">
            <Button type="submit" disabled={isPending} size="sm">
              {isPending ? "Saving..." : "Save"}
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={closeForm}>
              Cancel
            </Button>
          </div>
        </form>
      )}

      <div className="overflow-x-auto rounded-[2px] border border-[var(--border)]">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-[var(--border)] bg-[var(--bg-subtle)] font-mono text-xs text-[var(--fg-muted)]">
            <tr>
              <th className="px-4 py-3 font-normal">Photo</th>
              <th className="px-4 py-3 font-normal">Name</th>
              <th className="px-4 py-3 font-normal">Role</th>
              <th className="px-4 py-3 font-normal">Order</th>
              <th className="px-4 py-3 font-normal">Status</th>
              <th className="px-4 py-3 font-normal text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border)]">
            {initialMembers.map((m) => {
              const photoUrl = getPublicStorageUrl("team-photos", m.photo_path);
              return (
                <tr key={m.id}>
                  <td className="px-4 py-3">
                    <div className="relative h-10 w-8 overflow-hidden border border-[var(--border)] bg-[var(--bg-subtle)]">
                      {photoUrl && (
                        <Image src={photoUrl} alt={m.name} fill sizes="32px" className="object-cover grayscale" />
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 font-medium">{m.name}</td>
                  <td className="px-4 py-3 text-[var(--fg-muted)]">{m.role}</td>
                  <td className="px-4 py-3 font-mono text-xs">{m.sort_order}</td>
                  <td className="px-4 py-3 font-mono text-xs">
                    {m.is_active ? "Active" : "Inactive"}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex gap-2">
                      <Button size="sm" variant="outline" onClick={() => openEdit(m)}>
                        Edit
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        disabled={isPending}
                        onClick={() => handleDelete(m.id, m.name)}
                      >
                        Delete
                      </Button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
