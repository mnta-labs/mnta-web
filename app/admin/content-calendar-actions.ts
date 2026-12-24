"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { logAuditEvent } from "@/lib/audit";
import { requireWorkspaceUser } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/app/admin/actions";

const optionalHttpUrl = z
  .string()
  .trim()
  .refine((v) => !v || /^https?:\/\/.+/i.test(v), "URL must start with http:// or https://")
  .nullable()
  .optional();

const platformEnum = z.enum([
  "instagram",
  "tiktok",
  "youtube",
  "linkedin",
  "x",
  "threads",
  "discord",
  "blog",
]);

const contentItemSchema = z.object({
  id: z.string().uuid().optional(),
  project_id: z.string().uuid().nullable().optional(),
  title: z.string().trim().min(1, "Title is required.").max(200),
  platform: platformEnum,
  platforms: z.array(platformEnum).min(1).max(8).optional(),
  content_format: z.enum([
    "reel",
    "carousel",
    "post",
    "story",
    "short",
    "video",
    "article",
    "thread",
  ]),
  status: z.enum(["idea", "scripting", "designing", "in_review", "scheduled", "published"]),
  scheduled_date: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, "Valid date is required."),
  scheduled_time: z.string().trim().max(10).nullable().optional(),
  campaign_name: z.string().trim().max(120).default(""),
  hook_or_caption: z.string().trim().max(5000).default(""),
  hashtags: z.string().trim().max(1000).default(""),
  cta_link: optionalHttpUrl,
  asset_url: optionalHttpUrl,
  pic_id: z.string().uuid().nullable().optional(),
});

export async function upsertContentItemAction(payload: {
  id?: string;
  project_id?: string | null;
  title: string;
  platform: string;
  platforms?: string[];
  content_format: string;
  status: string;
  scheduled_date: string;
  scheduled_time?: string | null;
  campaign_name?: string;
  hook_or_caption?: string;
  hashtags?: string;
  cta_link?: string | null;
  asset_url?: string | null;
  pic_id?: string | null;
}): Promise<ActionResult> {
  const session = await requireWorkspaceUser();
  const parsed = contentItemSchema.safeParse({
    ...payload,
    project_id: payload.project_id || null,
    scheduled_time: payload.scheduled_time || null,
    cta_link: payload.cta_link || null,
    asset_url: payload.asset_url || null,
    pic_id: payload.pic_id || null,
  });

  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Invalid content data." };
  }

  const supabase = await createServerSupabaseClient();
  const data = {
    project_id: parsed.data.project_id ?? null,
    title: parsed.data.title,
    platform: parsed.data.platform,
    content_format: parsed.data.content_format,
    status: parsed.data.status,
    scheduled_date: parsed.data.scheduled_date,
    scheduled_time: parsed.data.scheduled_time || null,
    campaign_name: parsed.data.campaign_name,
    hook_or_caption: parsed.data.hook_or_caption,
    hashtags: parsed.data.hashtags,
    cta_link: parsed.data.cta_link ?? null,
    asset_url: parsed.data.asset_url ?? null,
    pic_id: parsed.data.pic_id ?? null,
    updated_at: new Date().toISOString(),
  };

  const selectedPlatforms = Array.from(
    new Set(
      parsed.data.platforms && parsed.data.platforms.length > 0
        ? parsed.data.platforms
        : [parsed.data.platform],
    ),
  );

  if (parsed.data.id) {
    const [primaryPlatform, ...extraPlatforms] = selectedPlatforms;
    const { error } = await supabase
      .from("content_calendar_items")
      .update({ ...data, platform: primaryPlatform ?? parsed.data.platform })
      .eq("id", parsed.data.id);
    if (error) return { ok: false, message: error.message };

    if (extraPlatforms.length > 0) {
      const { error: extraErr } = await supabase.from("content_calendar_items").insert(
        extraPlatforms.map((p) => ({
          ...data,
          platform: p,
          created_by: session.user.id,
        })),
      );
      if (extraErr) return { ok: false, message: extraErr.message };
    }
  } else {
    const { error } = await supabase.from("content_calendar_items").insert(
      selectedPlatforms.map((p) => ({
        ...data,
        platform: p,
        created_by: session.user.id,
      })),
    );
    if (error) return { ok: false, message: error.message };
  }

  const platformSummary = selectedPlatforms.join(", ");
  await logAuditEvent({
    actorId: session.user.id,
    actorEmail: session.email,
    actorName: session.fullName,
    actorRole: session.role,
    action: parsed.data.id ? "content.updated" : "content.created",
    entityType: "content_calendar",
    entityId: parsed.data.id ?? null,
    summary: `${parsed.data.id ? "Updated" : "Scheduled"} [${platformSummary}] content "${parsed.data.title}" (${parsed.data.scheduled_date})`,
  });

  revalidatePath("/admin/content-calendar");
  return {
    ok: true,
    message: parsed.data.id
      ? selectedPlatforms.length > 1
        ? `Updated and cross-posted to ${selectedPlatforms.length} platforms.`
        : "Content updated."
      : selectedPlatforms.length > 1
        ? `Scheduled across ${selectedPlatforms.length} platforms (${platformSummary}).`
        : "Content scheduled.",
  };
}

export async function updateContentStatusAction(
  id: string,
  status: "idea" | "scripting" | "designing" | "in_review" | "scheduled" | "published",
): Promise<ActionResult> {
  await requireWorkspaceUser();
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase
    .from("content_calendar_items")
    .update({ status, updated_at: new Date().toISOString() })
    .eq("id", id);

  if (error) return { ok: false, message: error.message };
  revalidatePath("/admin/content-calendar");
  return { ok: true, message: "Status updated." };
}

export async function rescheduleContentDateAction(
  id: string,
  scheduledDate: string,
): Promise<ActionResult> {
  await requireWorkspaceUser();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(scheduledDate)) {
    return { ok: false, message: "Invalid date." };
  }
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase
    .from("content_calendar_items")
    .update({ scheduled_date: scheduledDate, updated_at: new Date().toISOString() })
    .eq("id", id);

  if (error) return { ok: false, message: error.message };
  revalidatePath("/admin/content-calendar");
  return { ok: true, message: `Rescheduled to ${scheduledDate}.` };
}

export async function deleteContentItemAction(id: string): Promise<ActionResult> {
  const session = await requireWorkspaceUser();
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.from("content_calendar_items").delete().eq("id", id);
  if (error) return { ok: false, message: error.message };

  await logAuditEvent({
    actorId: session.user.id,
    actorEmail: session.email,
    actorName: session.fullName,
    actorRole: session.role,
    action: "content.deleted",
    entityType: "content_calendar",
    entityId: id,
    summary: `Deleted content calendar item ${id}`,
  });

  revalidatePath("/admin/content-calendar");
  return { ok: true, message: "Content deleted." };
}
