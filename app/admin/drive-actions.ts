"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { logAuditEvent } from "@/lib/audit";
import { requireWorkspaceUser } from "@/lib/auth";
import { createR2PresignedUrl, isR2Configured } from "@/lib/r2";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/app/admin/actions";

const MAX_DRIVE_UPLOAD_BYTES = 75 * 1024 * 1024; // 75 MB
const DRIVE_R2_KEY_RE = /^drive\/[0-9a-f-]{36}\/[A-Za-z0-9._-]{1,200}$/i;

export async function createDriveFolderAction(
  parentId: string | null,
  name: string,
): Promise<ActionResult> {
  const session = await requireWorkspaceUser();
  const cleanName = name.trim();
  if (cleanName.length < 1 || cleanName.length > 240) {
    return { ok: false, message: "Folder name must be between 1 and 240 characters." };
  }

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.from("drive_items").insert({
    parent_id: parentId,
    item_type: "folder",
    name: cleanName,
    storage_provider: "folder",
    storage_path: null,
    mime_type: null,
    size_bytes: 0,
    owner_id: session.user.id,
  });

  if (error) return { ok: false, message: error.message };

  await logAuditEvent({
    actorId: session.user.id,
    actorEmail: session.email,
    actorName: session.fullName,
    actorRole: session.role,
    action: "drive.folder_created",
    entityType: "drive_item",
    summary: `Created Drive folder "${cleanName}"`,
  });

  revalidatePath("/admin/drive");
  return { ok: true, message: `Folder "${cleanName}" created.` };
}

export async function getDriveUploadUrlAction(
  fileName: string,
  fileSizeBytes: number,
): Promise<{ ok: boolean; uploadUrl?: string; objectKey?: string; message?: string }> {
  const session = await requireWorkspaceUser();
  if (!isR2Configured()) {
    return { ok: false, message: "Cloudflare R2 is not configured." };
  }
  if (
    !Number.isFinite(fileSizeBytes) ||
    fileSizeBytes <= 0 ||
    fileSizeBytes > MAX_DRIVE_UPLOAD_BYTES
  ) {
    return { ok: false, message: "File must be between 1 byte and 75 MB." };
  }

  const safeName = fileName
    .replace(/[^a-zA-Z0-9._-]/g, "-")
    .replace(/\.{2,}/g, ".")
    .slice(-120);
  const objectKey = `drive/${session.user.id}/${Date.now()}-${safeName}`;
  const uploadUrl = createR2PresignedUrl("PUT", objectKey, 900, Math.floor(fileSizeBytes));

  if (!uploadUrl) {
    return { ok: false, message: "Failed to generate R2 upload URL." };
  }
  return { ok: true, uploadUrl, objectKey };
}

const driveRecordSchema = z.object({
  parent_id: z.string().uuid().nullable(),
  item_type: z.enum(["file", "link"]),
  name: z.string().trim().min(1).max(240),
  storage_provider: z.enum(["r2", "external_link"]),
  storage_path: z.string().trim().min(1).max(2000),
  mime_type: z.string().trim().max(200).nullable().optional(),
  size_bytes: z.number().int().min(0).max(MAX_DRIVE_UPLOAD_BYTES),
});

export async function createDriveFileRecordAction(payload: {
  parent_id: string | null;
  item_type: "file" | "link";
  name: string;
  storage_provider: "r2" | "external_link";
  storage_path: string;
  mime_type?: string | null;
  size_bytes: number;
}): Promise<ActionResult> {
  const session = await requireWorkspaceUser();
  const parsed = driveRecordSchema.safeParse(payload);
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Invalid Drive item." };
  }

  if (
    parsed.data.storage_provider === "external_link" &&
    !/^https?:\/\/.+/i.test(parsed.data.storage_path)
  ) {
    return { ok: false, message: "Link must start with http:// or https://" };
  }

  if (
    parsed.data.storage_provider === "r2" &&
    !DRIVE_R2_KEY_RE.test(parsed.data.storage_path)
  ) {
    return { ok: false, message: "Invalid storage key." };
  }

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.from("drive_items").insert({
    parent_id: parsed.data.parent_id,
    item_type: parsed.data.item_type,
    name: parsed.data.name,
    storage_provider: parsed.data.storage_provider,
    storage_path: parsed.data.storage_path,
    mime_type: parsed.data.mime_type ?? null,
    size_bytes: parsed.data.size_bytes,
    owner_id: session.user.id,
  });

  if (error) return { ok: false, message: error.message };

  await logAuditEvent({
    actorId: session.user.id,
    actorEmail: session.email,
    actorName: session.fullName,
    actorRole: session.role,
    action: "drive.item_added",
    entityType: "drive_item",
    summary: `Added ${parsed.data.item_type} "${parsed.data.name}" to Studio Drive`,
  });

  revalidatePath("/admin/drive");
  return { ok: true, message: `"${parsed.data.name}" saved to Drive.` };
}

export async function getDriveDownloadUrlAction(
  itemId: string,
): Promise<{ ok: boolean; downloadUrl?: string; message?: string }> {
  await requireWorkspaceUser();
  const supabase = await createServerSupabaseClient();
  const { data: item } = await supabase
    .from("drive_items")
    .select("storage_provider, storage_path")
    .eq("id", itemId)
    .maybeSingle();

  if (!item || item.storage_provider !== "r2" || !item.storage_path) {
    return { ok: false, message: "File not found." };
  }

  if (!DRIVE_R2_KEY_RE.test(item.storage_path)) {
    return { ok: false, message: "Invalid file reference." };
  }

  const downloadUrl = createR2PresignedUrl("GET", item.storage_path, 300);
  if (!downloadUrl) {
    return { ok: false, message: "Cloudflare R2 is not configured." };
  }
  return { ok: true, downloadUrl };
}

export async function renameDriveItemAction(id: string, nextName: string): Promise<ActionResult> {
  const session = await requireWorkspaceUser();
  const cleanName = nextName.trim();
  if (cleanName.length < 1 || cleanName.length > 240) {
    return { ok: false, message: "Name must be between 1 and 240 characters." };
  }

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase
    .from("drive_items")
    .update({ name: cleanName, updated_at: new Date().toISOString() })
    .eq("id", id);

  if (error) return { ok: false, message: error.message };

  await logAuditEvent({
    actorId: session.user.id,
    actorEmail: session.email,
    actorName: session.fullName,
    actorRole: session.role,
    action: "drive.item_renamed",
    entityType: "drive_item",
    entityId: id,
    summary: `Renamed Drive item to "${cleanName}"`,
  });

  revalidatePath("/admin/drive");
  return { ok: true, message: "Renamed." };
}

export async function toggleDriveStarAction(
  id: string,
  nextStarred: boolean,
): Promise<ActionResult> {
  await requireWorkspaceUser();
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase
    .from("drive_items")
    .update({ is_starred: nextStarred })
    .eq("id", id);

  if (error) return { ok: false, message: error.message };
  revalidatePath("/admin/drive");
  return { ok: true, message: nextStarred ? "Starred." : "Removed star." };
}

export async function moveDriveItemAction(
  id: string,
  targetParentId: string | null,
): Promise<ActionResult> {
  await requireWorkspaceUser();
  if (id === targetParentId) {
    return { ok: false, message: "Cannot move a folder into itself." };
  }
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase
    .from("drive_items")
    .update({ parent_id: targetParentId, updated_at: new Date().toISOString() })
    .eq("id", id);

  if (error) return { ok: false, message: error.message };
  revalidatePath("/admin/drive");
  return { ok: true, message: "Moved." };
}

export async function deleteDriveItemAction(id: string): Promise<ActionResult> {
  const session = await requireWorkspaceUser();
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.from("drive_items").delete().eq("id", id);
  if (error) return { ok: false, message: error.message };

  await logAuditEvent({
    actorId: session.user.id,
    actorEmail: session.email,
    actorName: session.fullName,
    actorRole: session.role,
    action: "drive.item_deleted",
    entityType: "drive_item",
    entityId: id,
    summary: `Deleted Drive item ${id}`,
  });

  revalidatePath("/admin/drive");
  return { ok: true, message: "Deleted." };
}
