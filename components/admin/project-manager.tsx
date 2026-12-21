"use client";

import { useState, useTransition } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  addProjectMediaAction,
  deleteProjectAction,
  deleteProjectMediaAction,
  updateProjectProgressAction,
  upsertProjectAction,
} from "@/app/admin/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { getPublicStorageUrl, slugify } from "@/lib/utils";
import type { ProjectMediaRow, ProjectRow } from "@/types/content";

export interface AdminProjectItem extends ProjectRow {
  tech: string[];
  memberIds: string[];
  media: ProjectMediaRow[];
}

interface ProjectManagerProps {
  initialProjects: AdminProjectItem[];
  teamMembers: { id: string; name: string; role: string }[];
}

export function ProjectManager({ initialProjects, teamMembers }: ProjectManagerProps) {
  const router = useRouter();
  const [editing, setEditing] = useState<AdminProjectItem | null>(null);
  const [creating, setCreating] = useState(false);
  const [titleInput, setTitleInput] = useState("");
  const [slugInput, setSlugInput] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function openCreate() {
    setEditing(null);
    setCreating(true);
    setTitleInput("");
    setSlugInput("");
    setFeedback(null);
  }

  function openEdit(project: AdminProjectItem) {
    setCreating(false);
    setEditing(project);
    setTitleInput(project.title);
    setSlugInput(project.slug);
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
      const res = await upsertProjectAction(formData);
      setFeedback(res.message);
      if (res.ok) {
        closeForm();
        router.refresh();
      }
    });
  }

  function handleQuickProgress(project: AdminProjectItem, nextProgress: number) {
    startTransition(async () => {
      const res = await updateProjectProgressAction(
        project.id,
        project.slug,
        nextProgress,
        project.status,
      );
      setFeedback(res.message);
      if (res.ok) router.refresh();
    });
  }

  function handleAddMedia(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const formData = new FormData(form);
    startTransition(async () => {
      const res = await addProjectMediaAction(formData);
      setFeedback(res.message);
      if (res.ok) {
        form.reset();
        router.refresh();
      }
    });
  }

  function handleDeleteMedia(mediaId: string, slug: string) {
    startTransition(async () => {
      const res = await deleteProjectMediaAction(mediaId, slug);
      setFeedback(res.message);
      if (res.ok) router.refresh();
    });
  }

  function handleDeleteProject(id: string, title: string) {
    if (!window.confirm(`Delete project "${title}"?`)) return;
    startTransition(async () => {
      const res = await deleteProjectAction(id);
      setFeedback(res.message);
      if (res.ok) router.refresh();
    });
  }

  const showForm = creating || editing !== null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Projects</h1>
          <p className="mt-1 text-sm text-[var(--fg-muted)]">
            Manage projects, completion progress, tech stack, assigned team, and galleries.
          </p>
        </div>
        <Button size="sm" onClick={openCreate}>
          Add Project
        </Button>
      </div>

      {feedback && <p role="status" className="border-l-2 border-[var(--fg)] pl-3 text-sm">{feedback}</p>}

      {showForm && (
        <div className="space-y-6 rounded-[2px] border border-[var(--border)] bg-[var(--surface)] p-5">
          <form key={editing?.id ?? "new"} onSubmit={handleSubmit} className="space-y-4">
            <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
              <h2 className="text-sm font-medium">
                {editing ? `Edit: ${editing.title}` : "New Project"}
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
            <input type="hidden" name="existing_thumbnail_path" value={editing?.thumbnail_path ?? ""} />

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium">Project Title</label>
                <Input
                  name="title"
                  required
                  value={titleInput}
                  onChange={(e) => {
                    setTitleInput(e.target.value);
                    if (!editing) setSlugInput(slugify(e.target.value));
                  }}
                  className="mt-1"
                />
              </div>
              <div>
                <label className="block text-xs font-medium">URL Slug (/project/...)</label>
                <Input
                  name="slug"
                  required
                  value={slugInput}
                  onChange={(e) => setSlugInput(e.target.value)}
                  className="mt-1 font-mono"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-5">
              <div>
                <label className="block text-xs font-medium">Category</label>
                <select
                  name="category"
                  defaultValue={editing?.category ?? "software"}
                  className="mt-1 flex h-10 w-full rounded-[2px] border border-[var(--border)] bg-[var(--surface)] px-3 text-sm"
                >
                  <option value="game">Game</option>
                  <option value="software">Software</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium">Status</label>
                <select
                  name="status"
                  defaultValue={editing?.status ?? "ongoing"}
                  className="mt-1 flex h-10 w-full rounded-[2px] border border-[var(--border)] bg-[var(--surface)] px-3 text-sm"
                >
                  <option value="ongoing">Ongoing</option>
                  <option value="completed">Completed</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium">Year</label>
                <Input
                  name="year"
                  type="number"
                  required
                  defaultValue={editing?.year ?? new Date().getFullYear()}
                  className="mt-1 font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium">Progress (0-100%)</label>
                <Input
                  name="progress"
                  type="number"
                  min={0}
                  max={100}
                  defaultValue={editing?.progress ?? 0}
                  className="mt-1 font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium">Order</label>
                <Input
                  name="sort_order"
                  type="number"
                  defaultValue={editing?.sort_order ?? initialProjects.length + 1}
                  className="mt-1 font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium">Short Summary (shown on cards)</label>
              <Textarea name="summary" required defaultValue={editing?.summary ?? ""} className="mt-1 min-h-[70px]" />
            </div>

            <div>
              <label className="block text-xs font-medium">Full Description (separate paragraphs with a blank line)</label>
              <Textarea name="description" defaultValue={editing?.description ?? ""} className="mt-1 min-h-[140px]" />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium">Tech Stack (comma-separated)</label>
                <Input
                  name="tech_labels"
                  defaultValue={editing?.tech.join(", ") ?? ""}
                  placeholder="Next.js, Supabase, Tailwind CSS"
                  className="mt-1"
                />
              </div>
              <div>
                <label className="block text-xs font-medium">Related Links (JSON array)</label>
                <Input
                  name="links_json"
                  defaultValue={JSON.stringify(editing?.links ?? [])}
                  placeholder='[{"label":"Demo","url":"https://..."}]'
                  className="mt-1 font-mono text-xs"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium">Assigned Team Members</label>
              <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                {teamMembers.map((m) => (
                  <label
                    key={m.id}
                    className="flex items-center gap-2 rounded-[2px] border border-[var(--border)] px-3 py-2 text-xs"
                  >
                    <input
                      type="checkbox"
                      name="member_ids"
                      value={m.id}
                      defaultChecked={editing?.memberIds.includes(m.id) ?? false}
                    />
                    <span className="truncate">{m.name}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 sm:items-end">
              <div>
                <label className="block text-xs font-medium">Thumbnail (16:10 ratio, max 8 MB)</label>
                <input
                  name="thumbnail"
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/avif"
                  className="mt-1.5 block w-full text-xs file:mr-3 file:rounded-[2px] file:border file:border-[var(--border)] file:bg-transparent file:px-3 file:py-1.5 file:text-xs"
                />
              </div>
              <label className="flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  name="is_published"
                  value="true"
                  defaultChecked={editing ? editing.is_published : true}
                />
                Published on public site
              </label>
            </div>

            <div className="flex gap-2 pt-2">
              <Button type="submit" size="sm" disabled={isPending}>
                {isPending ? "Saving..." : "Save Project"}
              </Button>
              <Button type="button" size="sm" variant="outline" onClick={closeForm}>
                Cancel
              </Button>
            </div>
          </form>

          {editing && (
            <div className="border-t border-[var(--border)] pt-5">
              <h3 className="text-xs font-medium">Gallery Images ({editing.media.length})</h3>
              {editing.media.length > 0 && (
                <div className="mt-3 grid gap-3 sm:grid-cols-3">
                  {editing.media.map((m) => {
                    const url = getPublicStorageUrl("project-media", m.path);
                    return (
                      <div key={m.id} className="rounded-[2px] border border-[var(--border)] p-2">
                        {url && (
                          <div className="relative aspect-[16/10] w-full overflow-hidden bg-[var(--bg-subtle)]">
                            <Image src={url} alt={m.caption || editing.title} fill sizes="240px" className="object-cover grayscale" />
                          </div>
                        )}
                        <div className="mt-2 flex items-center justify-between gap-2">
                          <span className="truncate font-mono text-[11px] text-[var(--fg-muted)]">
                            {m.caption || m.path}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleDeleteMedia(m.id, editing.slug)}
                            className="font-mono text-[11px] text-[var(--brand-mark)] cursor-pointer"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <form onSubmit={handleAddMedia} className="mt-4 flex flex-wrap items-end gap-3">
                <input type="hidden" name="project_id" value={editing.id} />
                <input type="hidden" name="project_slug" value={editing.slug} />
                <div>
                  <label className="block text-[11px] text-[var(--fg-muted)]">Add Gallery Image</label>
                  <input
                    name="file"
                    type="file"
                    required
                    accept="image/jpeg,image/png,image/webp,image/avif"
                    className="mt-1 block text-xs"
                  />
                </div>
                <Input name="caption" placeholder="Optional caption" className="w-56" />
                <Button type="submit" size="sm" variant="outline" disabled={isPending}>
                  Upload Image
                </Button>
              </form>
            </div>
          )}
        </div>
      )}

      <div className="overflow-x-auto rounded-[2px] border border-[var(--border)]">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-[var(--border)] bg-[var(--bg-subtle)] font-mono text-xs text-[var(--fg-muted)]">
            <tr>
              <th className="px-4 py-3 font-normal">Project</th>
              <th className="px-4 py-3 font-normal">Category</th>
              <th className="px-4 py-3 font-normal">Status</th>
              <th className="px-4 py-3 font-normal">Progress</th>
              <th className="px-4 py-3 font-normal">Published</th>
              <th className="px-4 py-3 font-normal text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border)]">
            {initialProjects.map((p) => (
              <tr key={p.id}>
                <td className="px-4 py-3">
                  <p className="font-medium">{p.title}</p>
                  <p className="font-mono text-[11px] text-[var(--fg-muted)]">
                    /project/{p.slug} &middot; {p.year}
                  </p>
                </td>
                <td className="px-4 py-3 font-mono text-xs capitalize">
                  {p.category}
                </td>
                <td className="px-4 py-3 font-mono text-xs capitalize">
                  {p.status}
                </td>
                <td className="px-4 py-3">
                  {p.status === "ongoing" ? (
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min={0}
                        max={100}
                        defaultValue={p.progress}
                        aria-label={`${p.title} progress`}
                        onBlur={(e) => {
                          const val = Number(e.target.value);
                          if (!Number.isNaN(val) && val !== p.progress) {
                            handleQuickProgress(p, val);
                          }
                        }}
                        className="h-8 w-16 rounded-[2px] border border-[var(--border)] bg-transparent px-2 font-mono text-xs"
                      />
                      <span className="font-mono text-xs text-[var(--fg-muted)]">%</span>
                    </div>
                  ) : (
                    <span className="font-mono text-xs">100%</span>
                  )}
                </td>
                <td className="px-4 py-3 font-mono text-xs">
                  {p.is_published ? "Yes" : "Draft"}
                </td>
                <td className="px-4 py-3 text-right">
                  <div className="inline-flex gap-2">
                    <Button size="sm" variant="outline" onClick={() => openEdit(p)}>
                      Edit
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      disabled={isPending}
                      onClick={() => handleDeleteProject(p.id, p.title)}
                    >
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
