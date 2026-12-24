"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { logAuditEvent } from "@/lib/audit";
import { requirePmOrAdmin, requireWorkspaceUser } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/app/admin/actions";
import type { IssuePriority, IssueState, ProjectBoardConfig } from "@/types/content";
import type { Database, Json } from "@/types/database.types";

export async function recordIssueHistoryEntries(
  entries: Array<{
    issue_id: string;
    project_id: string;
    actor_id: string;
    actor_name: string;
    field_name: string;
    old_value: string | null;
    new_value: string | null;
  }>,
): Promise<void> {
  if (entries.length === 0) return;
  try {
    const supabase = await createServerSupabaseClient();
    await supabase.from("issue_history").insert(entries);
  } catch {
    // Non-blocking history logging
  }
}

export async function runBoardAutomations(params: {
  projectId: string;
  projectSlug: string;
  issueId: string;
  actorId: string;
  actorName: string;
  newState?: IssueState;
  parentId?: string | null;
  assignedCount?: number;
}): Promise<void> {
  try {
    const supabase = await createServerSupabaseClient();
    const { data: project } = await supabase
      .from("projects")
      .select("board_config")
      .eq("id", params.projectId)
      .maybeSingle();

    const config = (project?.board_config ?? {}) as ProjectBoardConfig;
    const rules = (config.automations ?? []).filter((r) => r.enabled);
    if (rules.length === 0) return;

    for (const rule of rules) {
      if (
        rule.trigger === "subtasks_all_done" &&
        rule.action === "complete_parent" &&
        params.newState === "done" &&
        params.parentId
      ) {
        const { data: siblings } = await supabase
          .from("project_issues")
          .select("id, state")
          .eq("parent_id", params.parentId);

        if (
          siblings &&
          siblings.length > 0 &&
          siblings.every((s) => s.state === "done" || s.state === "cancelled")
        ) {
          const { data: parentIssue } = await supabase
            .from("project_issues")
            .select("state")
            .eq("id", params.parentId)
            .maybeSingle();

          if (parentIssue && parentIssue.state !== "done") {
            await supabase
              .from("project_issues")
              .update({ state: "done" })
              .eq("id", params.parentId);

            await recordIssueHistoryEntries([
              {
                issue_id: params.parentId,
                project_id: params.projectId,
                actor_id: params.actorId,
                actor_name: `${params.actorName} (Automation)`,
                field_name: "state",
                old_value: parentIssue.state,
                new_value: "done",
              },
            ]);
          }
        }
      }

      if (
        rule.trigger === "issue_assigned" &&
        rule.action === "move_to_todo" &&
        (params.assignedCount ?? 0) > 0
      ) {
        const { data: current } = await supabase
          .from("project_issues")
          .select("state")
          .eq("id", params.issueId)
          .maybeSingle();

        if (current && current.state === "backlog") {
          await supabase
            .from("project_issues")
            .update({ state: "todo" })
            .eq("id", params.issueId);

          await recordIssueHistoryEntries([
            {
              issue_id: params.issueId,
              project_id: params.projectId,
              actor_id: params.actorId,
              actor_name: `${params.actorName} (Automation)`,
              field_name: "state",
              old_value: "backlog",
              new_value: "todo",
            },
          ]);
        }
      }
    }
  } catch {
    // Non-blocking automation
  }
}

// -----------------------------------------------------------------------------
// ISSUE LINKS / DEPENDENCIES
// -----------------------------------------------------------------------------
const issueLinkSchema = z.object({
  projectId: z.string().uuid(),
  projectSlug: z.string().min(1),
  sourceIssueId: z.string().uuid(),
  targetIssueId: z.string().uuid(),
  linkType: z.enum(["blocks", "duplicates", "relates_to"]),
});

export async function createIssueLinkAction(input: {
  projectId: string;
  projectSlug: string;
  sourceIssueId: string;
  targetIssueId: string;
  linkType: "blocks" | "duplicates" | "relates_to";
}): Promise<ActionResult> {
  const session = await requireWorkspaceUser();
  const parsed = issueLinkSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: "Invalid issue link." };
  }
  if (parsed.data.sourceIssueId === parsed.data.targetIssueId) {
    return { ok: false, message: "Cannot link an issue to itself." };
  }

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.from("issue_links").insert({
    project_id: parsed.data.projectId,
    source_issue_id: parsed.data.sourceIssueId,
    target_issue_id: parsed.data.targetIssueId,
    link_type: parsed.data.linkType,
    created_by: session.user.id,
  });

  if (error) return { ok: false, message: error.message };

  await recordIssueHistoryEntries([
    {
      issue_id: parsed.data.sourceIssueId,
      project_id: parsed.data.projectId,
      actor_id: session.user.id,
      actor_name: session.fullName,
      field_name: "dependency",
      old_value: null,
      new_value: `${parsed.data.linkType} ${parsed.data.targetIssueId.slice(0, 8)}`,
    },
  ]);

  revalidatePath(`/admin/workspace/${parsed.data.projectSlug}`);
  return { ok: true, message: "Dependency linked." };
}

export async function deleteIssueLinkAction(
  linkId: string,
  projectSlug: string,
): Promise<ActionResult> {
  await requireWorkspaceUser();
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.from("issue_links").delete().eq("id", linkId);
  if (error) return { ok: false, message: error.message };
  revalidatePath(`/admin/workspace/${projectSlug}`);
  return { ok: true, message: "Dependency removed." };
}

// -----------------------------------------------------------------------------
// TIME TRACKING & WORKLOGS
// -----------------------------------------------------------------------------
const worklogSchema = z.object({
  issueId: z.string().uuid(),
  projectId: z.string().uuid(),
  projectSlug: z.string().min(1),
  minutesSpent: z.coerce.number().int().min(1).max(1440),
  note: z.string().trim().max(500).default(""),
  loggedDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export async function addIssueWorklogAction(input: {
  issueId: string;
  projectId: string;
  projectSlug: string;
  minutesSpent: number;
  note?: string;
  loggedDate: string;
}): Promise<ActionResult> {
  const session = await requireWorkspaceUser();
  const parsed = worklogSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Invalid worklog." };
  }

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.from("issue_worklogs").insert({
    issue_id: parsed.data.issueId,
    project_id: parsed.data.projectId,
    user_id: session.user.id,
    minutes_spent: parsed.data.minutesSpent,
    note: parsed.data.note,
    logged_date: parsed.data.loggedDate,
  });

  if (error) return { ok: false, message: error.message };

  await recordIssueHistoryEntries([
    {
      issue_id: parsed.data.issueId,
      project_id: parsed.data.projectId,
      actor_id: session.user.id,
      actor_name: session.fullName,
      field_name: "worklog",
      old_value: null,
      new_value: `+${parsed.data.minutesSpent}m${parsed.data.note ? ` (${parsed.data.note})` : ""}`,
    },
  ]);

  revalidatePath(`/admin/workspace/${parsed.data.projectSlug}`);
  return { ok: true, message: `Logged ${parsed.data.minutesSpent}m.` };
}

export async function deleteIssueWorklogAction(
  worklogId: string,
  projectSlug: string,
): Promise<ActionResult> {
  await requireWorkspaceUser();
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.from("issue_worklogs").delete().eq("id", worklogId);
  if (error) return { ok: false, message: error.message };
  revalidatePath(`/admin/workspace/${projectSlug}`);
  return { ok: true, message: "Worklog deleted." };
}

// -----------------------------------------------------------------------------
// ISSUE ATTACHMENTS
// -----------------------------------------------------------------------------
export async function createIssueAttachmentAction(input: {
  issueId: string;
  projectId: string;
  projectSlug: string;
  fileName: string;
  fileSizeBytes: number;
  mimeType: string | null;
  storagePath: string;
}): Promise<ActionResult> {
  const session = await requireWorkspaceUser();
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.from("issue_attachments").insert({
    issue_id: input.issueId,
    project_id: input.projectId,
    file_name: input.fileName.trim().slice(0, 200),
    file_size_bytes: Math.max(0, input.fileSizeBytes),
    mime_type: input.mimeType,
    storage_path: input.storagePath,
    uploaded_by: session.user.id,
  });

  if (error) return { ok: false, message: error.message };

  await recordIssueHistoryEntries([
    {
      issue_id: input.issueId,
      project_id: input.projectId,
      actor_id: session.user.id,
      actor_name: session.fullName,
      field_name: "attachment",
      old_value: null,
      new_value: input.fileName,
    },
  ]);

  revalidatePath(`/admin/workspace/${input.projectSlug}`);
  return { ok: true, message: "Attachment added." };
}

export async function deleteIssueAttachmentAction(
  attachmentId: string,
  projectSlug: string,
): Promise<ActionResult> {
  await requireWorkspaceUser();
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.from("issue_attachments").delete().eq("id", attachmentId);
  if (error) return { ok: false, message: error.message };
  revalidatePath(`/admin/workspace/${projectSlug}`);
  return { ok: true, message: "Attachment removed." };
}

// -----------------------------------------------------------------------------
// PROJECT RELEASES / FIX VERSIONS
// -----------------------------------------------------------------------------
const releaseSchema = z.object({
  id: z.string().uuid().optional(),
  projectId: z.string().uuid(),
  projectSlug: z.string().min(1),
  name: z.string().trim().min(1, "Version name is required.").max(80),
  description: z.string().trim().max(2000).default(""),
  status: z.enum(["unreleased", "released", "archived"]).default("unreleased"),
  releaseDate: z.string().trim().nullable().optional(),
});

export async function upsertProjectReleaseAction(input: {
  id?: string;
  projectId: string;
  projectSlug: string;
  name: string;
  description?: string;
  status?: "unreleased" | "released" | "archived";
  releaseDate?: string | null;
}): Promise<ActionResult> {
  const session = await requirePmOrAdmin();
  const parsed = releaseSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Invalid release." };
  }

  const supabase = await createServerSupabaseClient();
  const payload = {
    project_id: parsed.data.projectId,
    name: parsed.data.name,
    description: parsed.data.description,
    status: parsed.data.status,
    release_date: parsed.data.releaseDate || null,
  };

  if (parsed.data.id) {
    const { error } = await supabase
      .from("project_releases")
      .update(payload)
      .eq("id", parsed.data.id);
    if (error) return { ok: false, message: error.message };
  } else {
    const { error } = await supabase
      .from("project_releases")
      .insert({ ...payload, created_by: session.user.id });
    if (error) return { ok: false, message: error.message };
  }

  await logAuditEvent({
    actorId: session.user.id,
    actorEmail: session.email,
    actorName: session.fullName,
    actorRole: session.role,
    action: parsed.data.id ? "release.updated" : "release.created",
    entityType: "project_release",
    entityId: parsed.data.id ?? parsed.data.projectId,
    summary: `${parsed.data.id ? "Updated" : "Created"} release ${parsed.data.name} (${parsed.data.status})`,
  });

  revalidatePath(`/admin/workspace/${parsed.data.projectSlug}`);
  return { ok: true, message: parsed.data.id ? "Release updated." : "Release created." };
}

export async function deleteProjectReleaseAction(
  releaseId: string,
  projectSlug: string,
): Promise<ActionResult> {
  await requirePmOrAdmin();
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.from("project_releases").delete().eq("id", releaseId);
  if (error) return { ok: false, message: error.message };
  revalidatePath(`/admin/workspace/${projectSlug}`);
  return { ok: true, message: "Release deleted." };
}

// -----------------------------------------------------------------------------
// BOARD CONFIG (WIP LIMITS, CUSTOM COLUMN LABELS, SAVED FILTERS, AUTOMATIONS)
// -----------------------------------------------------------------------------
export async function updateProjectBoardConfigAction(input: {
  projectId: string;
  projectSlug: string;
  config: ProjectBoardConfig;
}): Promise<ActionResult> {
  const session = await requirePmOrAdmin();
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase
    .from("projects")
    .update({ board_config: input.config as unknown as Json })
    .eq("id", input.projectId);

  if (error) return { ok: false, message: error.message };

  await logAuditEvent({
    actorId: session.user.id,
    actorEmail: session.email,
    actorName: session.fullName,
    actorRole: session.role,
    action: "project.board_config_updated",
    entityType: "project",
    entityId: input.projectId,
    summary: `Updated board settings, WIP limits, or automations for ${input.projectSlug}`,
  });

  revalidatePath(`/admin/workspace/${input.projectSlug}`);
  return { ok: true, message: "Board settings saved." };
}

// -----------------------------------------------------------------------------
// BULK EDIT ISSUES
// -----------------------------------------------------------------------------
export async function bulkUpdateIssuesAction(input: {
  projectId: string;
  projectSlug: string;
  issueIds: string[];
  state?: IssueState;
  priority?: IssuePriority;
  sprintId?: string | null;
  releaseId?: string | null;
}): Promise<ActionResult> {
  const session = await requireWorkspaceUser();
  if (input.issueIds.length === 0) {
    return { ok: false, message: "Select at least one issue." };
  }

  const updateFields: Database["public"]["Tables"]["project_issues"]["Update"] = {};
  if (input.state !== undefined) updateFields.state = input.state;
  if (input.priority !== undefined) updateFields.priority = input.priority;
  if (input.sprintId !== undefined) updateFields.sprint_id = input.sprintId;
  if (input.releaseId !== undefined) updateFields.release_id = input.releaseId;

  if (Object.keys(updateFields).length === 0) {
    return { ok: false, message: "No changes selected." };
  }

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase
    .from("project_issues")
    .update(updateFields)
    .in("id", input.issueIds)
    .eq("project_id", input.projectId);

  if (error) return { ok: false, message: error.message };

  const summaryField = Object.keys(updateFields).join(", ");
  await recordIssueHistoryEntries(
    input.issueIds.map((id) => ({
      issue_id: id,
      project_id: input.projectId,
      actor_id: session.user.id,
      actor_name: session.fullName,
      field_name: `bulk:${summaryField}`,
      old_value: null,
      new_value: JSON.stringify(updateFields),
    })),
  );

  revalidatePath(`/admin/workspace/${input.projectSlug}`);
  revalidatePath("/admin/workspace");
  return { ok: true, message: `Updated ${input.issueIds.length} issues.` };
}
