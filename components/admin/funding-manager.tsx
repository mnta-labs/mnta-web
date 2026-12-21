"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  deleteFundingBudgetItemAction,
  deleteFundingDeliverableAction,
  deleteFundingDocumentAction,
  deleteFundingMilestoneAction,
  deleteFundingUpdateAction,
  upsertFundingBudgetItemAction,
  upsertFundingDeliverableAction,
  upsertFundingDocumentAction,
  upsertFundingMilestoneAction,
  upsertFundingProgramAction,
  upsertFundingUpdateAction,
} from "@/app/admin/actions";
import { Button } from "@/components/ui/button";
import { FileInput } from "@/components/ui/file-input";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { formatFileSize, formatIdr } from "@/lib/utils";
import type {
  FundingBudgetItemRow,
  FundingDeliverableRow,
  FundingDocumentRow,
  FundingMilestoneRow,
  FundingProgramRow,
  FundingUpdateRow,
} from "@/types/content";

interface FundingManagerProps {
  program: FundingProgramRow | null;
  budgetItems: FundingBudgetItemRow[];
  milestones: FundingMilestoneRow[];
  deliverables: FundingDeliverableRow[];
  updates: FundingUpdateRow[];
  documents: FundingDocumentRow[];
}

export function FundingManager({
  program,
  budgetItems,
  milestones,
  deliverables,
  updates,
  documents,
}: FundingManagerProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const [editingBudget, setEditingBudget] = useState<FundingBudgetItemRow | null>(null);
  const [editingMilestone, setEditingMilestone] = useState<FundingMilestoneRow | null>(null);
  const [editingDeliverable, setEditingDeliverable] = useState<FundingDeliverableRow | null>(null);
  const [editingUpdate, setEditingUpdate] = useState<FundingUpdateRow | null>(null);
  const [editingDoc, setEditingDoc] = useState<FundingDocumentRow | null>(null);

  function runAction(fn: () => Promise<{ ok: boolean; message: string }>, onOk?: () => void) {
    setFeedback(null);
    startTransition(async () => {
      const res = await fn();
      setFeedback({ ok: res.ok, text: res.message });
      if (res.ok) {
        onOk?.();
        router.refresh();
      }
    });
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Funding Transparency</h1>
          <p className="mt-1 text-sm text-[var(--fg-muted)]">
            Manage public grant details, budget allocation, milestones, deliverables, updates, and reports.
          </p>
        </div>
        <Link
          href="/funding"
          target="_blank"
          className="rounded-[2px] border border-[var(--border)] px-3 py-1.5 font-mono text-xs uppercase tracking-wider hover:border-[var(--brand-mark)]"
        >
          Preview /funding
        </Link>
      </div>

      {feedback && (
        <p
          role="status"
          className={`border-l-2 pl-3 text-sm ${
            feedback.ok ? "border-[var(--fg)]" : "border-[var(--brand-mark)]"
          }`}
        >
          {feedback.text}
        </p>
      )}

      {/* 1. Program Details */}
      <section className="space-y-4 rounded-[2px] border border-[var(--border)] bg-[var(--surface)] p-5">
        <h2 className="text-sm font-medium">Program Overview</h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            runAction(() => upsertFundingProgramAction(fd));
          }}
          className="grid gap-4 sm:grid-cols-2"
        >
          {program?.id && <input type="hidden" name="id" value={program.id} />}
          <input
            type="hidden"
            name="existing_hero_image_path"
            value={program?.hero_image_path ?? ""}
          />

          <div className="sm:col-span-2">
            <label className="block text-xs font-medium">Funder Name(s)</label>
            <Input
              name="funder_name"
              required
              defaultValue={
                program?.funder_name ??
                "Ministry of Culture (Kemenbud) & Ministry of Finance (Kemenkeu) via LPDP"
              }
              className="mt-1"
            />
          </div>

          <div>
            <label className="block text-xs font-medium">Program Name</label>
            <Input
              name="program_name"
              required
              defaultValue={program?.program_name ?? ""}
              className="mt-1"
            />
          </div>

          <div>
            <label className="block text-xs font-medium">Funded Project</label>
            <Input
              name="project_name"
              required
              defaultValue={program?.project_name ?? "Echoes of Nusantara"}
              className="mt-1"
            />
          </div>

          <div>
            <label className="block text-xs font-medium">Start Date</label>
            <Input
              name="start_date"
              type="date"
              required
              defaultValue={program?.start_date ?? "2025-10-01"}
              className="mt-1"
            />
          </div>

          <div>
            <label className="block text-xs font-medium">End Date</label>
            <Input
              name="end_date"
              type="date"
              required
              defaultValue={program?.end_date ?? "2026-09-30"}
              className="mt-1"
            />
          </div>

          <div>
            <label className="block text-xs font-medium">Total Budget (IDR)</label>
            <Input
              name="total_budget_idr"
              type="number"
              min={0}
              required
              defaultValue={program?.total_budget_idr ?? 150000000}
              className="mt-1"
            />
          </div>

          <div>
            <label className="block text-xs font-medium">Hero Photo (optional, 2400 × 1350)</label>
            <FileInput name="hero_image" accept="image/*" maxSizeMb={10} className="mt-1" />
            {program?.hero_image_path && (
              <label className="mt-1.5 flex items-center gap-2 text-xs text-[var(--fg-muted)]">
                <input type="checkbox" name="clear_hero_image" />
                Remove current hero photo ({program.hero_image_path})
              </label>
            )}
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-medium">Hero Photo Alt Text</label>
            <Input
              name="hero_image_alt"
              defaultValue={program?.hero_image_alt ?? "MNTA team working on funded project"}
              className="mt-1"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-medium">Intro Summary</label>
            <Textarea
              name="summary"
              rows={3}
              defaultValue={program?.summary ?? ""}
              className="mt-1"
            />
          </div>

          <div className="sm:col-span-2 flex items-center justify-between pt-2">
            <label className="flex items-center gap-2 text-xs font-medium">
              <input
                type="checkbox"
                name="is_public"
                defaultChecked={program?.is_public ?? true}
              />
              Publicly visible on /funding
            </label>
            <Button type="submit" size="sm" disabled={isPending}>
              Save Program
            </Button>
          </div>
        </form>
      </section>

      {!program ? (
        <p className="text-sm text-[var(--fg-muted)]">
          Save the Program Overview first before adding budget items, milestones, deliverables, updates, or documents.
        </p>
      ) : (
        <>
          {/* 2. Budget Allocation */}
          <section className="space-y-4 rounded-[2px] border border-[var(--border)] bg-[var(--surface)] p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-medium">Budget Allocation</h2>
              {editingBudget && (
                <button
                  type="button"
                  onClick={() => setEditingBudget(null)}
                  className="text-xs text-[var(--fg-muted)] underline cursor-pointer"
                >
                  Cancel edit
                </button>
              )}
            </div>

            <form
              key={editingBudget?.id ?? "new-budget"}
              onSubmit={(e) => {
                e.preventDefault();
                const fd = new FormData(e.currentTarget);
                runAction(
                  () => upsertFundingBudgetItemAction(fd),
                  () => setEditingBudget(null),
                );
              }}
              className="grid gap-3 border-b border-[var(--border)] pb-4 sm:grid-cols-6"
            >
              {editingBudget && <input type="hidden" name="id" value={editingBudget.id} />}
              <input type="hidden" name="program_id" value={program.id} />
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium">Category</label>
                <Input
                  name="category"
                  required
                  defaultValue={editingBudget?.category ?? ""}
                  placeholder="Game Development"
                  className="mt-1"
                />
              </div>
              <div>
                <label className="block text-xs font-medium">Planned (IDR)</label>
                <Input
                  name="planned_idr"
                  type="number"
                  min={0}
                  required
                  defaultValue={editingBudget?.planned_idr ?? 0}
                  className="mt-1"
                />
              </div>
              <div>
                <label className="block text-xs font-medium">Used (IDR)</label>
                <Input
                  name="used_idr"
                  type="number"
                  min={0}
                  required
                  defaultValue={editingBudget?.used_idr ?? 0}
                  className="mt-1"
                />
              </div>
              <div>
                <label className="block text-xs font-medium">Order</label>
                <Input
                  name="sort_order"
                  type="number"
                  min={0}
                  defaultValue={editingBudget?.sort_order ?? budgetItems.length + 1}
                  className="mt-1"
                />
              </div>
              <div className="flex flex-col justify-end gap-2">
                <label className="flex items-center gap-1.5 text-xs">
                  <input
                    type="checkbox"
                    name="is_public"
                    defaultChecked={editingBudget?.is_public ?? true}
                  />
                  Public
                </label>
                <Button type="submit" size="sm" disabled={isPending}>
                  {editingBudget ? "Update" : "Add"}
                </Button>
              </div>
            </form>

            <div className="divide-y divide-[var(--border)] text-sm">
              {budgetItems.map((item) => (
                <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
                  <div>
                    <span className="font-medium">{item.category}</span>
                    {!item.is_public && (
                      <span className="ml-2 font-mono text-[10px] uppercase text-[var(--brand-mark)]">
                        Hidden
                      </span>
                    )}
                    <p className="font-mono text-xs text-[var(--fg-muted)]">
                      Used {formatIdr(item.used_idr)} / Planned {formatIdr(item.planned_idr)}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setEditingBudget(item)}
                    >
                      Edit
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={isPending}
                      onClick={() => runAction(() => deleteFundingBudgetItemAction(item.id))}
                    >
                      Delete
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* 3. Milestones */}
          <section className="space-y-4 rounded-[2px] border border-[var(--border)] bg-[var(--surface)] p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-medium">Milestones</h2>
              {editingMilestone && (
                <button
                  type="button"
                  onClick={() => setEditingMilestone(null)}
                  className="text-xs text-[var(--fg-muted)] underline cursor-pointer"
                >
                  Cancel edit
                </button>
              )}
            </div>

            <form
              key={editingMilestone?.id ?? "new-milestone"}
              onSubmit={(e) => {
                e.preventDefault();
                const fd = new FormData(e.currentTarget);
                runAction(
                  () => upsertFundingMilestoneAction(fd),
                  () => setEditingMilestone(null),
                );
              }}
              className="grid gap-3 border-b border-[var(--border)] pb-4 sm:grid-cols-6"
            >
              {editingMilestone && <input type="hidden" name="id" value={editingMilestone.id} />}
              <input type="hidden" name="program_id" value={program.id} />
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium">Title</label>
                <Input
                  name="title"
                  required
                  defaultValue={editingMilestone?.title ?? ""}
                  className="mt-1"
                />
              </div>
              <div>
                <label className="block text-xs font-medium">Target Date</label>
                <Input
                  name="target_date"
                  type="date"
                  required
                  defaultValue={editingMilestone?.target_date ?? "2026-06-01"}
                  className="mt-1"
                />
              </div>
              <div>
                <label className="block text-xs font-medium">Status</label>
                <select
                  name="status"
                  defaultValue={editingMilestone?.status ?? "planned"}
                  className="mt-1 h-9 w-full rounded-[2px] border border-[var(--border)] bg-[var(--bg)] px-2 text-xs"
                >
                  <option value="planned">Planned</option>
                  <option value="in_progress">In progress</option>
                  <option value="completed">Completed</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium">Progress (%)</label>
                <Input
                  name="progress"
                  type="number"
                  min={0}
                  max={100}
                  required
                  defaultValue={editingMilestone?.progress ?? 0}
                  className="mt-1"
                />
              </div>
              <div>
                <label className="block text-xs font-medium">Order</label>
                <Input
                  name="sort_order"
                  type="number"
                  min={0}
                  defaultValue={editingMilestone?.sort_order ?? milestones.length + 1}
                  className="mt-1"
                />
              </div>
              <div className="sm:col-span-5">
                <label className="block text-xs font-medium">Short Description</label>
                <Input
                  name="description"
                  defaultValue={editingMilestone?.description ?? ""}
                  className="mt-1"
                />
              </div>
              <div className="flex flex-col justify-end gap-2">
                <label className="flex items-center gap-1.5 text-xs">
                  <input
                    type="checkbox"
                    name="is_public"
                    defaultChecked={editingMilestone?.is_public ?? true}
                  />
                  Public
                </label>
                <Button type="submit" size="sm" disabled={isPending}>
                  {editingMilestone ? "Update" : "Add"}
                </Button>
              </div>
            </form>

            <div className="divide-y divide-[var(--border)] text-sm">
              {milestones.map((m) => (
                <div key={m.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
                  <div>
                    <span className="font-medium">{m.title}</span>
                    {!m.is_public && (
                      <span className="ml-2 font-mono text-[10px] uppercase text-[var(--brand-mark)]">
                        Hidden
                      </span>
                    )}
                    <p className="font-mono text-xs text-[var(--fg-muted)]">
                      {m.status} · {m.progress}% · {m.target_date}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setEditingMilestone(m)}
                    >
                      Edit
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={isPending}
                      onClick={() => runAction(() => deleteFundingMilestoneAction(m.id))}
                    >
                      Delete
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* 4. Deliverables */}
          <section className="space-y-4 rounded-[2px] border border-[var(--border)] bg-[var(--surface)] p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-medium">Deliverables</h2>
              {editingDeliverable && (
                <button
                  type="button"
                  onClick={() => setEditingDeliverable(null)}
                  className="text-xs text-[var(--fg-muted)] underline cursor-pointer"
                >
                  Cancel edit
                </button>
              )}
            </div>

            <form
              key={editingDeliverable?.id ?? "new-deliverable"}
              onSubmit={(e) => {
                e.preventDefault();
                const fd = new FormData(e.currentTarget);
                runAction(
                  () => upsertFundingDeliverableAction(fd),
                  () => setEditingDeliverable(null),
                );
              }}
              className="grid gap-3 border-b border-[var(--border)] pb-4 sm:grid-cols-6"
            >
              {editingDeliverable && (
                <input type="hidden" name="id" value={editingDeliverable.id} />
              )}
              <input type="hidden" name="program_id" value={program.id} />
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium">Title</label>
                <Input
                  name="title"
                  required
                  defaultValue={editingDeliverable?.title ?? ""}
                  className="mt-1"
                />
              </div>
              <div>
                <label className="block text-xs font-medium">Status</label>
                <Input
                  name="status"
                  required
                  defaultValue={editingDeliverable?.status ?? "Planned"}
                  className="mt-1"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium">Link (optional)</label>
                <Input
                  name="url"
                  defaultValue={editingDeliverable?.url ?? ""}
                  placeholder="https://... or /project/..."
                  className="mt-1"
                />
              </div>
              <div className="flex flex-col justify-end gap-2">
                <input
                  type="hidden"
                  name="sort_order"
                  value={editingDeliverable?.sort_order ?? deliverables.length + 1}
                />
                <label className="flex items-center gap-1.5 text-xs">
                  <input
                    type="checkbox"
                    name="is_public"
                    defaultChecked={editingDeliverable?.is_public ?? true}
                  />
                  Public
                </label>
                <Button type="submit" size="sm" disabled={isPending}>
                  {editingDeliverable ? "Update" : "Add"}
                </Button>
              </div>
            </form>

            <div className="divide-y divide-[var(--border)] text-sm">
              {deliverables.map((d) => (
                <div key={d.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
                  <div>
                    <span className="font-medium">{d.title}</span>
                    {!d.is_public && (
                      <span className="ml-2 font-mono text-[10px] uppercase text-[var(--brand-mark)]">
                        Hidden
                      </span>
                    )}
                    <p className="font-mono text-xs text-[var(--fg-muted)]">
                      {d.status}
                      {d.url ? ` · ${d.url}` : ""}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setEditingDeliverable(d)}
                    >
                      Edit
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={isPending}
                      onClick={() => runAction(() => deleteFundingDeliverableAction(d.id))}
                    >
                      Delete
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* 5. Progress Updates */}
          <section className="space-y-4 rounded-[2px] border border-[var(--border)] bg-[var(--surface)] p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-medium">Progress Updates</h2>
              {editingUpdate && (
                <button
                  type="button"
                  onClick={() => setEditingUpdate(null)}
                  className="text-xs text-[var(--fg-muted)] underline cursor-pointer"
                >
                  Cancel edit
                </button>
              )}
            </div>

            <form
              key={editingUpdate?.id ?? "new-update"}
              onSubmit={(e) => {
                e.preventDefault();
                const fd = new FormData(e.currentTarget);
                runAction(
                  () => upsertFundingUpdateAction(fd),
                  () => setEditingUpdate(null),
                );
              }}
              className="grid gap-3 border-b border-[var(--border)] pb-4 sm:grid-cols-2"
            >
              {editingUpdate && <input type="hidden" name="id" value={editingUpdate.id} />}
              <input type="hidden" name="program_id" value={program.id} />
              <input
                type="hidden"
                name="existing_photo_paths"
                value={(editingUpdate?.photo_paths ?? []).join(",")}
              />
              <div>
                <label className="block text-xs font-medium">Title</label>
                <Input
                  name="title"
                  required
                  defaultValue={editingUpdate?.title ?? ""}
                  className="mt-1"
                />
              </div>
              <div>
                <label className="block text-xs font-medium">Published Date</label>
                <Input
                  name="published_at"
                  type="date"
                  required
                  defaultValue={editingUpdate?.published_at ?? new Date().toISOString().slice(0, 10)}
                  className="mt-1"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium">Update Text</label>
                <Textarea
                  name="body"
                  required
                  rows={3}
                  defaultValue={editingUpdate?.body ?? ""}
                  className="mt-1"
                />
              </div>
              <div>
                <label className="block text-xs font-medium">Add Photos (optional)</label>
                <FileInput name="photos" accept="image/*" multiple maxSizeMb={10} className="mt-1" />
              </div>
              <div className="flex items-end justify-between">
                <label className="flex items-center gap-1.5 text-xs">
                  <input
                    type="checkbox"
                    name="is_public"
                    defaultChecked={editingUpdate?.is_public ?? true}
                  />
                  Public
                </label>
                <Button type="submit" size="sm" disabled={isPending}>
                  {editingUpdate ? "Update" : "Add Update"}
                </Button>
              </div>
            </form>

            <div className="divide-y divide-[var(--border)] text-sm">
              {updates.map((u) => (
                <div key={u.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
                  <div>
                    <span className="font-medium">{u.title}</span>
                    {!u.is_public && (
                      <span className="ml-2 font-mono text-[10px] uppercase text-[var(--brand-mark)]">
                        Hidden
                      </span>
                    )}
                    <p className="font-mono text-xs text-[var(--fg-muted)]">
                      {u.published_at} · {(u.photo_paths ?? []).length} photo(s)
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setEditingUpdate(u)}
                    >
                      Edit
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={isPending}
                      onClick={() => runAction(() => deleteFundingUpdateAction(u.id))}
                    >
                      Delete
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* 6. Documents (PDF) */}
          <section className="space-y-4 rounded-[2px] border border-[var(--border)] bg-[var(--surface)] p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-medium">Documents (PDF)</h2>
              {editingDoc && (
                <button
                  type="button"
                  onClick={() => setEditingDoc(null)}
                  className="text-xs text-[var(--fg-muted)] underline cursor-pointer"
                >
                  Cancel edit
                </button>
              )}
            </div>

            <form
              key={editingDoc?.id ?? "new-doc"}
              onSubmit={(e) => {
                e.preventDefault();
                const fd = new FormData(e.currentTarget);
                runAction(
                  () => upsertFundingDocumentAction(fd),
                  () => setEditingDoc(null),
                );
              }}
              className="grid gap-3 border-b border-[var(--border)] pb-4 sm:grid-cols-5"
            >
              {editingDoc && <input type="hidden" name="id" value={editingDoc.id} />}
              <input type="hidden" name="program_id" value={program.id} />
              <input type="hidden" name="existing_file_path" value={editingDoc?.file_path ?? ""} />
              <input
                type="hidden"
                name="existing_file_size_bytes"
                value={editingDoc?.file_size_bytes ?? 0}
              />

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium">Document Title</label>
                <Input
                  name="title"
                  required
                  defaultValue={editingDoc?.title ?? ""}
                  className="mt-1"
                />
              </div>
              <div>
                <label className="block text-xs font-medium">Published Date</label>
                <Input
                  name="published_at"
                  type="date"
                  required
                  defaultValue={editingDoc?.published_at ?? new Date().toISOString().slice(0, 10)}
                  className="mt-1"
                />
              </div>
              <div>
                <label className="block text-xs font-medium">PDF File (max 20 MB)</label>
                <FileInput
                  name="file"
                  accept="application/pdf"
                  required={!editingDoc}
                  maxSizeMb={20}
                  className="mt-1"
                />
              </div>
              <div className="flex flex-col justify-end gap-2">
                <label className="flex items-center gap-1.5 text-xs">
                  <input
                    type="checkbox"
                    name="is_public"
                    defaultChecked={editingDoc?.is_public ?? true}
                  />
                  Public
                </label>
                <Button type="submit" size="sm" disabled={isPending}>
                  {editingDoc ? "Update" : "Upload"}
                </Button>
              </div>
            </form>

            <div className="divide-y divide-[var(--border)] text-sm">
              {documents.map((doc) => (
                <div key={doc.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
                  <div>
                    <span className="font-medium">{doc.title}</span>
                    {!doc.is_public && (
                      <span className="ml-2 font-mono text-[10px] uppercase text-[var(--brand-mark)]">
                        Hidden
                      </span>
                    )}
                    <p className="font-mono text-xs text-[var(--fg-muted)]">
                      {doc.published_at} · {formatFileSize(doc.file_size_bytes)}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setEditingDoc(doc)}
                    >
                      Edit
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={isPending}
                      onClick={() => runAction(() => deleteFundingDocumentAction(doc.id))}
                    >
                      Delete
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
