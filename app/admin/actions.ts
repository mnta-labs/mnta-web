"use server";

import { cookies } from "next/headers";
import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdmin, requirePmOrAdmin, requireWorkspaceUser } from "@/lib/auth";
import { logAuditEvent } from "@/lib/audit";
import { CACHE_TAGS } from "@/lib/data/public";
import { SESSION_GUARD_COOKIE } from "@/lib/security-crypto";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  fundingBudgetItemSchema,
  fundingDeliverableSchema,
  fundingDocumentSchema,
  fundingMilestoneSchema,
  fundingProgramSchema,
  fundingUpdateSchema,
  projectSchema,
  serviceSchema,
  siteSettingsAboutSchema,
  siteSettingsContactSchema,
  siteSettingsHeroSchema,
  siteSettingsImagesSchema,
  siteSettingsSocialSchema,
  teamMemberSchema,
} from "@/lib/validations/schemas";

export interface ActionResult {
  ok: boolean;
  message: string;
}

const IMAGE_EXT_BY_MIME: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
};

async function auditCms(
  action: string,
  entityType: string,
  entityId: string | null,
  summary: string,
) {
  try {
    const session = await requireWorkspaceUser();
    await logAuditEvent({
      actorId: session.user.id,
      actorEmail: session.email,
      actorName: session.fullName,
      actorRole: session.role,
      action,
      entityType,
      entityId,
      summary,
    });
  } catch {
    // Non-blocking
  }
}

function revalidatePublic(extraPaths: string[] = []) {
  updateTag(CACHE_TAGS.settings);
  updateTag(CACHE_TAGS.services);
  updateTag(CACHE_TAGS.projects);
  updateTag(CACHE_TAGS.team);
  revalidatePath("/");
  for (const p of extraPaths) {
    revalidatePath(p);
  }
}

export async function logoutAction() {
  const supabase = await createServerSupabaseClient();
  await supabase.auth.signOut();
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_GUARD_COOKIE);
  redirect("/admin/login");
}

// -----------------------------------------------------------------------------
// TEAM MEMBERS
// -----------------------------------------------------------------------------
export async function upsertTeamMemberAction(formData: FormData): Promise<ActionResult> {
  await requireAdmin();
  const supabase = await createServerSupabaseClient();

  const id = String(formData.get("id") ?? "").trim() || undefined;
  let photoPath = String(formData.get("existing_photo_path") ?? "").trim() || null;

  const photoFile = formData.get("photo");
  if (photoFile instanceof File && photoFile.size > 0) {
    if (photoFile.size > 5 * 1024 * 1024) {
      return { ok: false, message: "Photo must be 5 MB or smaller." };
    }
    const ext = IMAGE_EXT_BY_MIME[photoFile.type];
    if (!ext) {
      return { ok: false, message: "Photo must be a JPG, PNG, WebP, or AVIF image." };
    }
    const fileName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const { error: uploadErr } = await supabase.storage
      .from("team-photos")
      .upload(fileName, photoFile, { contentType: photoFile.type, upsert: false });

    if (uploadErr) {
      return { ok: false, message: `Photo upload failed: ${uploadErr.message}` };
    }
    photoPath = fileName;
  }

  const parsed = teamMemberSchema.safeParse({
    id,
    slug: String(formData.get("slug") ?? ""),
    name: String(formData.get("name") ?? ""),
    role: String(formData.get("role") ?? ""),
    bio: String(formData.get("bio") ?? ""),
    photo_path: photoPath,
    linkedin_url: String(formData.get("linkedin_url") ?? ""),
    github_url: String(formData.get("github_url") ?? ""),
    instagram_url: String(formData.get("instagram_url") ?? ""),
    sort_order: formData.get("sort_order") ?? 0,
    is_active: formData.get("is_active") === "true" || formData.get("is_active") === "on",
  });

  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Invalid team member data." };
  }

  const payload = {
    slug: parsed.data.slug,
    name: parsed.data.name,
    role: parsed.data.role,
    bio: parsed.data.bio || null,
    photo_path: parsed.data.photo_path ?? null,
    linkedin_url: parsed.data.linkedin_url,
    github_url: parsed.data.github_url,
    instagram_url: parsed.data.instagram_url,
    sort_order: parsed.data.sort_order,
    is_active: parsed.data.is_active,
  };

  if (parsed.data.id) {
    const { error } = await supabase.from("team_members").update(payload).eq("id", parsed.data.id);
    if (error) return { ok: false, message: error.message };
  } else {
    const { error } = await supabase.from("team_members").insert(payload);
    if (error) return { ok: false, message: error.message };
  }

  updateTag(`team-${parsed.data.slug}`);
  revalidatePublic([`/team/${parsed.data.slug}`, `/tim/${parsed.data.slug}`, "/admin/tim"]);
  await auditCms(
    parsed.data.id ? "team.updated" : "team.created",
    "team_member",
    parsed.data.id ?? parsed.data.slug,
    `${parsed.data.id ? "Updated" : "Created"} team member "${parsed.data.name}"`,
  );
  return { ok: true, message: "Team member saved." };
}

export async function deleteTeamMemberAction(id: string): Promise<ActionResult> {
  await requireAdmin();
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.from("team_members").delete().eq("id", id);
  if (error) return { ok: false, message: error.message };
  revalidatePublic(["/admin/tim"]);
  await auditCms("team.deleted", "team_member", id, `Deleted team member ${id}`);
  return { ok: true, message: "Team member deleted." };
}

// -----------------------------------------------------------------------------
// PROJECTS
// -----------------------------------------------------------------------------
export async function upsertProjectAction(formData: FormData): Promise<ActionResult> {
  await requireAdmin();
  const supabase = await createServerSupabaseClient();

  const id = String(formData.get("id") ?? "").trim() || undefined;
  let thumbnailPath = String(formData.get("existing_thumbnail_path") ?? "").trim() || null;

  const thumbFile = formData.get("thumbnail");
  if (thumbFile instanceof File && thumbFile.size > 0) {
    if (thumbFile.size > 8 * 1024 * 1024) {
      return { ok: false, message: "Thumbnail must be 8 MB or smaller." };
    }
    const ext = IMAGE_EXT_BY_MIME[thumbFile.type];
    if (!ext) {
      return { ok: false, message: "Thumbnail must be a JPG, PNG, WebP, or AVIF image." };
    }
    const fileName = `thumb-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const { error: uploadErr } = await supabase.storage
      .from("project-media")
      .upload(fileName, thumbFile, { contentType: thumbFile.type, upsert: false });

    if (uploadErr) {
      return { ok: false, message: `Thumbnail upload failed: ${uploadErr.message}` };
    }
    thumbnailPath = fileName;
  }

  let parsedLinks: unknown = [];
  try {
    const rawLinks = String(formData.get("links_json") ?? "[]").trim();
    parsedLinks = rawLinks ? JSON.parse(rawLinks) : [];
  } catch {
    return { ok: false, message: "Related links must be a valid JSON array." };
  }

  const techLabels = String(formData.get("tech_labels") ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const memberIds = formData
    .getAll("member_ids")
    .map((v) => String(v))
    .filter(Boolean);

  const parsed = projectSchema.safeParse({
    id,
    slug: String(formData.get("slug") ?? ""),
    title: String(formData.get("title") ?? ""),
    category: String(formData.get("category") ?? "software"),
    status: String(formData.get("status") ?? "ongoing"),
    year: formData.get("year") ?? new Date().getFullYear(),
    summary: String(formData.get("summary") ?? ""),
    description: String(formData.get("description") ?? ""),
    progress: formData.get("progress") ?? 0,
    thumbnail_path: thumbnailPath,
    links: parsedLinks,
    tech_labels: techLabels,
    member_ids: memberIds,
    is_published: formData.get("is_published") === "true" || formData.get("is_published") === "on",
    sort_order: formData.get("sort_order") ?? 0,
  });

  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Invalid project data." };
  }

  const basePayload = {
    slug: parsed.data.slug,
    title: parsed.data.title,
    category: parsed.data.category,
    status: parsed.data.status,
    year: parsed.data.year,
    summary: parsed.data.summary,
    description: parsed.data.description,
    progress: parsed.data.status === "completed" ? 100 : parsed.data.progress,
    thumbnail_path: parsed.data.thumbnail_path ?? null,
    links: parsed.data.links,
    is_published: parsed.data.is_published,
    sort_order: parsed.data.sort_order,
  };

  let projectId = parsed.data.id;

  if (projectId) {
    const { error } = await supabase.from("projects").update(basePayload).eq("id", projectId);
    if (error) return { ok: false, message: error.message };
  } else {
    const { data, error } = await supabase.from("projects").insert(basePayload).select("id").single();
    if (error || !data) return { ok: false, message: error?.message ?? "Failed to save project." };
    projectId = data.id;
  }

  await supabase.from("project_tech").delete().eq("project_id", projectId);
  if (parsed.data.tech_labels.length > 0) {
    await supabase.from("project_tech").insert(
      parsed.data.tech_labels.map((label) => ({ project_id: projectId, label })),
    );
  }

  await supabase.from("project_members").delete().eq("project_id", projectId);
  if (parsed.data.member_ids.length > 0) {
    await supabase.from("project_members").insert(
      parsed.data.member_ids.map((member_id) => ({ project_id: projectId, member_id })),
    );
  }

  updateTag(`project-${parsed.data.slug}`);
  revalidatePublic([`/project/${parsed.data.slug}`, "/admin/project"]);
  await auditCms(
    parsed.data.id ? "project.updated" : "project.created",
    "project",
    projectId,
    `${parsed.data.id ? "Updated" : "Created"} project "${parsed.data.title}"`,
  );
  return { ok: true, message: "Project saved." };
}

export async function updateProjectProgressAction(
  id: string,
  slug: string,
  progress: number,
  status: "ongoing" | "completed",
): Promise<ActionResult> {
  await requirePmOrAdmin();
  const safeProgress = Math.max(0, Math.min(100, Math.round(progress)));
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase
    .from("projects")
    .update({ progress: status === "completed" ? 100 : safeProgress, status })
    .eq("id", id);

  if (error) return { ok: false, message: error.message };

  updateTag(`project-${slug}`);
  revalidatePublic([`/project/${slug}`, "/admin/project"]);
  return { ok: true, message: "Progress updated." };
}

export async function addProjectMediaAction(formData: FormData): Promise<ActionResult> {
  await requireAdmin();
  const projectId = String(formData.get("project_id") ?? "");
  const slug = String(formData.get("project_slug") ?? "");
  const caption = String(formData.get("caption") ?? "").trim() || null;
  const sortOrder = Number(formData.get("sort_order") ?? 0) || 0;
  const file = formData.get("file");

  if (!projectId || !(file instanceof File) || file.size === 0) {
    return { ok: false, message: "Select an image file first." };
  }
  if (file.size > 8 * 1024 * 1024) {
    return { ok: false, message: "Image must be 8 MB or smaller." };
  }

  const ext = IMAGE_EXT_BY_MIME[file.type];
  if (!ext) {
    return { ok: false, message: "Image must be a JPG, PNG, WebP, or AVIF file." };
  }
  const supabase = await createServerSupabaseClient();
  const fileName = `gallery-${projectId}-${Date.now()}.${ext}`;

  const { error: uploadErr } = await supabase.storage
    .from("project-media")
    .upload(fileName, file, { contentType: file.type, upsert: false });

  if (uploadErr) return { ok: false, message: uploadErr.message };

  const { error } = await supabase.from("project_media").insert({
    project_id: projectId,
    path: fileName,
    caption,
    sort_order: sortOrder,
  });

  if (error) return { ok: false, message: error.message };

  updateTag(`project-${slug}`);
  revalidatePublic([`/project/${slug}`, "/admin/project"]);
  return { ok: true, message: "Gallery image added." };
}

export async function deleteProjectMediaAction(id: string, slug: string): Promise<ActionResult> {
  await requireAdmin();
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.from("project_media").delete().eq("id", id);
  if (error) return { ok: false, message: error.message };

  updateTag(`project-${slug}`);
  revalidatePublic([`/project/${slug}`, "/admin/project"]);
  return { ok: true, message: "Image removed." };
}

export async function deleteProjectAction(id: string): Promise<ActionResult> {
  await requireAdmin();
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.from("projects").delete().eq("id", id);
  if (error) return { ok: false, message: error.message };
  revalidatePublic(["/admin/project"]);
  await auditCms("project.deleted", "project", id, `Deleted project ${id}`);
  return { ok: true, message: "Project deleted." };
}

// -----------------------------------------------------------------------------
// SERVICES
// -----------------------------------------------------------------------------
export async function upsertServiceAction(formData: FormData): Promise<ActionResult> {
  await requireAdmin();
  const parsed = serviceSchema.safeParse({
    id: String(formData.get("id") ?? "").trim() || undefined,
    group: String(formData.get("group") ?? "software"),
    title: String(formData.get("title") ?? ""),
    description: String(formData.get("description") ?? ""),
    sort_order: formData.get("sort_order") ?? 0,
  });

  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Invalid service data." };
  }

  const supabase = await createServerSupabaseClient();
  const payload = {
    group: parsed.data.group,
    title: parsed.data.title,
    description: parsed.data.description,
    sort_order: parsed.data.sort_order,
  };

  if (parsed.data.id) {
    const { error } = await supabase.from("services").update(payload).eq("id", parsed.data.id);
    if (error) return { ok: false, message: error.message };
  } else {
    const { error } = await supabase.from("services").insert(payload);
    if (error) return { ok: false, message: error.message };
  }

  revalidatePublic(["/admin/layanan"]);
  return { ok: true, message: "Service saved." };
}

export async function deleteServiceAction(id: string): Promise<ActionResult> {
  await requireAdmin();
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.from("services").delete().eq("id", id);
  if (error) return { ok: false, message: error.message };
  revalidatePublic(["/admin/layanan"]);
  return { ok: true, message: "Service deleted." };
}

// -----------------------------------------------------------------------------
// SITE SETTINGS
// -----------------------------------------------------------------------------
export async function updateSiteSettingAction(
  key: "hero" | "about" | "contact" | "social",
  value: unknown,
): Promise<ActionResult> {
  await requireAdmin();

  const schemaMap = {
    hero: siteSettingsHeroSchema,
    about: siteSettingsAboutSchema,
    contact: siteSettingsContactSchema,
    social: siteSettingsSocialSchema,
  };

  // `key` comes from the client at runtime, so never trust the TypeScript type alone.
  if (!Object.prototype.hasOwnProperty.call(schemaMap, key)) {
    return { ok: false, message: "Invalid settings key." };
  }

  const parsed = schemaMap[key].safeParse(value);
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Invalid settings." };
  }

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase
    .from("site_settings")
    .upsert({ key, value: parsed.data }, { onConflict: "key" });

  if (error) return { ok: false, message: error.message };

  revalidatePublic(["/admin/pengaturan"]);
  await auditCms("settings.updated", "site_settings", key, `Updated site settings "${key}"`);
  return { ok: true, message: `${key} settings saved.` };
}

const partnerItemSchema = z.object({
  id: z.string().trim().min(1).max(60),
  name: z.string().trim().min(1, "Partner name is required.").max(120),
  logo_url: z
    .string()
    .trim()
    .refine(
      (v) => !v || v.startsWith("/") || /^https?:\/\//i.test(v),
      "Logo URL must start with /, http://, or https://",
    )
    .nullable(),
});

export async function upsertPartnersAction(
  partners: Array<{ id: string; name: string; logo_url: string | null }>,
): Promise<ActionResult> {
  await requireAdmin();
  const parsed = z.array(partnerItemSchema).max(40).safeParse(partners);
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Invalid partners list." };
  }

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase
    .from("site_settings")
    .upsert({ key: "partners", value: parsed.data }, { onConflict: "key" });

  if (error) return { ok: false, message: error.message };

  revalidatePublic(["/", "/admin/pengaturan"]);
  await auditCms(
    "settings.partners_updated",
    "site_settings",
    "partners",
    `Updated partners list (${parsed.data.length} items)`,
  );
  return { ok: true, message: "Partners list saved." };
}

export async function uploadPartnerLogoAction(
  formData: FormData,
): Promise<{ ok: boolean; url?: string; message: string }> {
  await requireAdmin();
  const file = formData.get("file") as File | null;
  if (!file || file.size === 0) {
    return { ok: false, message: "Select a logo file first." };
  }
  if (file.size > 2 * 1024 * 1024) {
    return { ok: false, message: "Logo file must be 2MB or smaller." };
  }

  const extByMime: Record<string, string> = {
    ...IMAGE_EXT_BY_MIME,
    "image/svg+xml": "svg",
  };
  const ext = extByMime[file.type];
  if (!ext) {
    return { ok: false, message: "Allowed formats: PNG, JPG, WebP, AVIF, or SVG." };
  }

  const supabase = await createServerSupabaseClient();
  const path = `partners/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const { error: uploadError } = await supabase.storage
    .from("site-media")
    .upload(path, file, { contentType: file.type, upsert: false });

  if (uploadError) {
    return { ok: false, message: uploadError.message };
  }

  const { data } = supabase.storage.from("site-media").getPublicUrl(path);
  return { ok: true, url: data.publicUrl, message: "Logo uploaded." };
}

// -----------------------------------------------------------------------------
// SITE IMAGES (site-media bucket + site_settings.images)
// -----------------------------------------------------------------------------
type SiteImageSlot =
  | "hero"
  | "about_primary"
  | "about_secondary"
  | "services_game"
  | "services_software"
  | "footer_band";

export async function updateSiteImageSlotAction(formData: FormData): Promise<ActionResult> {
  await requireAdmin();
  const slot = String(formData.get("slot") ?? "") as SiteImageSlot;
  const altText = String(formData.get("alt") ?? "").trim();
  const clearImage = formData.get("clear") === "true";
  const file = formData.get("file");

  const validSlots: SiteImageSlot[] = [
    "hero",
    "about_primary",
    "about_secondary",
    "services_game",
    "services_software",
    "footer_band",
  ];
  if (!validSlots.includes(slot)) {
    return { ok: false, message: "Invalid image slot." };
  }

  const supabase = await createServerSupabaseClient();
  const { data: currentRow } = await supabase
    .from("site_settings")
    .select("value")
    .eq("key", "images")
    .maybeSingle();

  const currentImages = (currentRow?.value as Record<string, unknown> | null) ?? {};
  const pathKey = `${slot}_path`;
  const altKey = `${slot}_alt`;
  let nextPath = (currentImages[pathKey] as string | null | undefined) ?? null;

  if (clearImage) {
    nextPath = null;
  } else if (file instanceof File && file.size > 0) {
    if (file.size > 10 * 1024 * 1024) {
      return { ok: false, message: "Image must be 10 MB or smaller." };
    }
    const ext = IMAGE_EXT_BY_MIME[file.type];
    if (!ext) {
      return { ok: false, message: "Image must be a JPG, PNG, WebP, or AVIF file." };
    }
    const fileName = `${slot}-${Date.now()}.${ext}`;
    const { error: uploadErr } = await supabase.storage
      .from("site-media")
      .upload(fileName, file, { contentType: file.type, upsert: false });

    if (uploadErr) {
      return { ok: false, message: `Upload failed: ${uploadErr.message}` };
    }
    nextPath = fileName;
  }

  const merged = {
    ...currentImages,
    [pathKey]: nextPath,
    [altKey]: altText,
  };

  const parsed = siteSettingsImagesSchema.safeParse(merged);
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Invalid image settings." };
  }

  const { error } = await supabase
    .from("site_settings")
    .upsert({ key: "images", value: parsed.data }, { onConflict: "key" });

  if (error) return { ok: false, message: error.message };

  revalidatePublic(["/admin/images"]);
  await auditCms("images.updated", "site_settings", slot, `Updated site image slot "${slot}"`);
  return { ok: true, message: "Site image updated." };
}

// -----------------------------------------------------------------------------
// CONTACT MESSAGES
// -----------------------------------------------------------------------------
export async function toggleMessageReadAction(id: string, nextRead: boolean): Promise<ActionResult> {
  await requireAdmin();
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase
    .from("contact_messages")
    .update({ is_read: nextRead })
    .eq("id", id);

  if (error) return { ok: false, message: error.message };
  revalidatePath("/admin/pesan");
  revalidatePath("/admin");
  return { ok: true, message: nextRead ? "Marked as read." : "Marked as unread." };
}

export async function deleteMessageAction(id: string): Promise<ActionResult> {
  await requireAdmin();
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.from("contact_messages").delete().eq("id", id);
  if (error) return { ok: false, message: error.message };
  revalidatePath("/admin/pesan");
  revalidatePath("/admin");
  return { ok: true, message: "Message deleted." };
}

// -----------------------------------------------------------------------------
// FUNDING TRANSPARENCY
// -----------------------------------------------------------------------------
function revalidateFunding() {
  updateTag(CACHE_TAGS.funding);
  revalidatePath("/funding");
  revalidatePath("/sitemap.xml");
  revalidatePath("/admin/funding");
}

export async function upsertFundingProgramAction(formData: FormData): Promise<ActionResult> {
  await requireAdmin();
  const supabase = await createServerSupabaseClient();

  const id = String(formData.get("id") ?? "").trim() || undefined;
  let heroImagePath = String(formData.get("existing_hero_image_path") ?? "").trim() || null;
  const clearHero = formData.get("clear_hero_image") === "on";
  const heroFile = formData.get("hero_image");

  if (clearHero) {
    heroImagePath = null;
  } else if (heroFile instanceof File && heroFile.size > 0) {
    if (heroFile.size > 10 * 1024 * 1024) {
      return { ok: false, message: "Hero image must be 10 MB or smaller." };
    }
    const ext = IMAGE_EXT_BY_MIME[heroFile.type];
    if (!ext) {
      return { ok: false, message: "Hero image must be a JPG, PNG, WebP, or AVIF file." };
    }
    const fileName = `hero-${Date.now()}.${ext}`;
    const { error: uploadErr } = await supabase.storage
      .from("funding-docs")
      .upload(fileName, heroFile, { contentType: heroFile.type, upsert: false });
    if (uploadErr) {
      return { ok: false, message: `Upload failed: ${uploadErr.message}` };
    }
    heroImagePath = fileName;
  }

  const parsed = fundingProgramSchema.safeParse({
    id,
    funder_name: String(formData.get("funder_name") ?? ""),
    program_name: String(formData.get("program_name") ?? ""),
    project_name: String(formData.get("project_name") ?? ""),
    start_date: String(formData.get("start_date") ?? ""),
    end_date: String(formData.get("end_date") ?? ""),
    total_budget_idr: formData.get("total_budget_idr"),
    summary: String(formData.get("summary") ?? ""),
    hero_image_path: heroImagePath,
    hero_image_alt: String(formData.get("hero_image_alt") ?? ""),
    is_public: formData.get("is_public") === "on",
  });

  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Invalid program data." };
  }

  const payload = {
    funder_name: parsed.data.funder_name,
    program_name: parsed.data.program_name,
    project_name: parsed.data.project_name,
    start_date: parsed.data.start_date,
    end_date: parsed.data.end_date,
    total_budget_idr: parsed.data.total_budget_idr,
    summary: parsed.data.summary,
    hero_image_path: parsed.data.hero_image_path,
    hero_image_alt: parsed.data.hero_image_alt,
    is_public: parsed.data.is_public,
    updated_at: new Date().toISOString(),
  };

  if (id) {
    const { error } = await supabase.from("funding_programs").update(payload).eq("id", id);
    if (error) return { ok: false, message: error.message };
  } else {
    const { error } = await supabase.from("funding_programs").insert(payload);
    if (error) return { ok: false, message: error.message };
  }

  revalidateFunding();
  await auditCms(
    id ? "funding.program_updated" : "funding.program_created",
    "funding_program",
    id ?? null,
    `${id ? "Updated" : "Created"} funding program "${parsed.data.program_name}"`,
  );
  return { ok: true, message: "Funding program saved." };
}

export async function upsertFundingBudgetItemAction(formData: FormData): Promise<ActionResult> {
  await requireAdmin();
  const supabase = await createServerSupabaseClient();
  const id = String(formData.get("id") ?? "").trim() || undefined;

  const parsed = fundingBudgetItemSchema.safeParse({
    id,
    program_id: String(formData.get("program_id") ?? ""),
    category: String(formData.get("category") ?? ""),
    planned_idr: formData.get("planned_idr"),
    used_idr: formData.get("used_idr"),
    sort_order: formData.get("sort_order") ?? 0,
    is_public: formData.get("is_public") === "on",
  });

  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Invalid budget item." };
  }

  const payload = {
    program_id: parsed.data.program_id,
    category: parsed.data.category,
    planned_idr: parsed.data.planned_idr,
    used_idr: parsed.data.used_idr,
    sort_order: parsed.data.sort_order,
    is_public: parsed.data.is_public,
  };

  if (id) {
    const { error } = await supabase.from("funding_budget_items").update(payload).eq("id", id);
    if (error) return { ok: false, message: error.message };
  } else {
    const { error } = await supabase.from("funding_budget_items").insert(payload);
    if (error) return { ok: false, message: error.message };
  }

  revalidateFunding();
  await auditCms(
    id ? "funding.budget_updated" : "funding.budget_created",
    "funding_budget_item",
    id ?? null,
    `${id ? "Updated" : "Created"} budget item "${parsed.data.category}"`,
  );
  return { ok: true, message: "Budget item saved." };
}

export async function deleteFundingBudgetItemAction(id: string): Promise<ActionResult> {
  await requireAdmin();
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.from("funding_budget_items").delete().eq("id", id);
  if (error) return { ok: false, message: error.message };
  revalidateFunding();
  return { ok: true, message: "Budget item deleted." };
}

export async function upsertFundingMilestoneAction(formData: FormData): Promise<ActionResult> {
  await requirePmOrAdmin();
  const supabase = await createServerSupabaseClient();
  const id = String(formData.get("id") ?? "").trim() || undefined;

  const parsed = fundingMilestoneSchema.safeParse({
    id,
    program_id: String(formData.get("program_id") ?? ""),
    title: String(formData.get("title") ?? ""),
    description: String(formData.get("description") ?? ""),
    target_date: String(formData.get("target_date") ?? ""),
    status: String(formData.get("status") ?? "planned"),
    progress: formData.get("progress") ?? 0,
    sort_order: formData.get("sort_order") ?? 0,
    is_public: formData.get("is_public") === "on",
  });

  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Invalid milestone." };
  }

  const payload = {
    program_id: parsed.data.program_id,
    title: parsed.data.title,
    description: parsed.data.description,
    target_date: parsed.data.target_date,
    status: parsed.data.status,
    progress: parsed.data.progress,
    sort_order: parsed.data.sort_order,
    is_public: parsed.data.is_public,
  };

  if (id) {
    const { error } = await supabase.from("funding_milestones").update(payload).eq("id", id);
    if (error) return { ok: false, message: error.message };
  } else {
    const { error } = await supabase.from("funding_milestones").insert(payload);
    if (error) return { ok: false, message: error.message };
  }

  revalidateFunding();
  return { ok: true, message: "Milestone saved." };
}

export async function deleteFundingMilestoneAction(id: string): Promise<ActionResult> {
  await requirePmOrAdmin();
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.from("funding_milestones").delete().eq("id", id);
  if (error) return { ok: false, message: error.message };
  revalidateFunding();
  return { ok: true, message: "Milestone deleted." };
}

export async function upsertFundingDeliverableAction(formData: FormData): Promise<ActionResult> {
  await requirePmOrAdmin();
  const supabase = await createServerSupabaseClient();
  const id = String(formData.get("id") ?? "").trim() || undefined;

  const parsed = fundingDeliverableSchema.safeParse({
    id,
    program_id: String(formData.get("program_id") ?? ""),
    title: String(formData.get("title") ?? ""),
    status: String(formData.get("status") ?? "Planned"),
    url: String(formData.get("url") ?? ""),
    sort_order: formData.get("sort_order") ?? 0,
    is_public: formData.get("is_public") === "on",
  });

  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Invalid deliverable." };
  }

  const payload = {
    program_id: parsed.data.program_id,
    title: parsed.data.title,
    status: parsed.data.status,
    url: parsed.data.url,
    sort_order: parsed.data.sort_order,
    is_public: parsed.data.is_public,
  };

  if (id) {
    const { error } = await supabase.from("funding_deliverables").update(payload).eq("id", id);
    if (error) return { ok: false, message: error.message };
  } else {
    const { error } = await supabase.from("funding_deliverables").insert(payload);
    if (error) return { ok: false, message: error.message };
  }

  revalidateFunding();
  return { ok: true, message: "Deliverable saved." };
}

export async function deleteFundingDeliverableAction(id: string): Promise<ActionResult> {
  await requirePmOrAdmin();
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.from("funding_deliverables").delete().eq("id", id);
  if (error) return { ok: false, message: error.message };
  revalidateFunding();
  return { ok: true, message: "Deliverable deleted." };
}

export async function upsertFundingUpdateAction(formData: FormData): Promise<ActionResult> {
  await requirePmOrAdmin();
  const supabase = await createServerSupabaseClient();
  const id = String(formData.get("id") ?? "").trim() || undefined;

  const existingPhotosRaw = String(formData.get("existing_photo_paths") ?? "").trim();
  const photoPaths = existingPhotosRaw
    ? existingPhotosRaw.split(",").map((s) => s.trim()).filter(Boolean)
    : [];

  const uploadedFiles = formData.getAll("photos");
  for (const entry of uploadedFiles) {
    if (entry instanceof File && entry.size > 0) {
      if (entry.size > 10 * 1024 * 1024) {
        return { ok: false, message: "Each update photo must be 10 MB or smaller." };
      }
      const ext = IMAGE_EXT_BY_MIME[entry.type];
      if (!ext) {
        return { ok: false, message: "Update photos must be JPG, PNG, WebP, or AVIF images." };
      }
      const fileName = `updates/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
      const { error: uploadErr } = await supabase.storage
        .from("funding-docs")
        .upload(fileName, entry, { contentType: entry.type, upsert: false });
      if (uploadErr) {
        return { ok: false, message: `Photo upload failed: ${uploadErr.message}` };
      }
      photoPaths.push(fileName);
    }
  }

  const parsed = fundingUpdateSchema.safeParse({
    id,
    program_id: String(formData.get("program_id") ?? ""),
    title: String(formData.get("title") ?? ""),
    body: String(formData.get("body") ?? ""),
    published_at: String(formData.get("published_at") ?? ""),
    photo_paths: photoPaths,
    is_public: formData.get("is_public") === "on",
  });

  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Invalid update." };
  }

  const payload = {
    program_id: parsed.data.program_id,
    title: parsed.data.title,
    body: parsed.data.body,
    published_at: parsed.data.published_at,
    photo_paths: parsed.data.photo_paths,
    is_public: parsed.data.is_public,
  };

  if (id) {
    const { error } = await supabase.from("funding_updates").update(payload).eq("id", id);
    if (error) return { ok: false, message: error.message };
  } else {
    const { error } = await supabase.from("funding_updates").insert(payload);
    if (error) return { ok: false, message: error.message };
  }

  revalidateFunding();
  await auditCms(
    id ? "funding.update_edited" : "funding.update_published",
    "funding_update",
    id ?? null,
    `${id ? "Edited" : "Published"} funding update "${parsed.data.title}"`,
  );
  return { ok: true, message: "Progress update saved." };
}

export async function deleteFundingUpdateAction(id: string): Promise<ActionResult> {
  await requirePmOrAdmin();
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.from("funding_updates").delete().eq("id", id);
  if (error) return { ok: false, message: error.message };
  revalidateFunding();
  return { ok: true, message: "Progress update deleted." };
}

export async function upsertFundingDocumentAction(formData: FormData): Promise<ActionResult> {
  await requireAdmin();
  const supabase = await createServerSupabaseClient();
  const id = String(formData.get("id") ?? "").trim() || undefined;

  let filePath = String(formData.get("existing_file_path") ?? "").trim();
  let fileSizeBytes = Number(formData.get("existing_file_size_bytes") ?? 0);
  const file = formData.get("file");

  if (file instanceof File && file.size > 0) {
    if (file.size > 20 * 1024 * 1024) {
      return { ok: false, message: "PDF must be 20 MB or smaller." };
    }
    if (file.type && file.type !== "application/pdf") {
      return { ok: false, message: "Document must be a PDF file." };
    }
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "-");
    const targetPath = `reports/${Date.now()}-${safeName}`;
    const { error: uploadErr } = await supabase.storage
      .from("funding-docs")
      .upload(targetPath, file, { contentType: file.type || "application/pdf", upsert: false });
    if (uploadErr) {
      return { ok: false, message: `PDF upload failed: ${uploadErr.message}` };
    }
    filePath = targetPath;
    fileSizeBytes = file.size;
  }

  const parsed = fundingDocumentSchema.safeParse({
    id,
    program_id: String(formData.get("program_id") ?? ""),
    title: String(formData.get("title") ?? ""),
    file_path: filePath,
    file_size_bytes: fileSizeBytes,
    published_at: String(formData.get("published_at") ?? ""),
    is_public: formData.get("is_public") === "on",
  });

  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Invalid document." };
  }

  const payload = {
    program_id: parsed.data.program_id,
    title: parsed.data.title,
    file_path: parsed.data.file_path,
    file_size_bytes: parsed.data.file_size_bytes,
    published_at: parsed.data.published_at,
    is_public: parsed.data.is_public,
  };

  if (id) {
    const { error } = await supabase.from("funding_documents").update(payload).eq("id", id);
    if (error) return { ok: false, message: error.message };
  } else {
    const { error } = await supabase.from("funding_documents").insert(payload);
    if (error) return { ok: false, message: error.message };
  }

  revalidateFunding();
  await auditCms(
    id ? "funding.doc_updated" : "funding.doc_uploaded",
    "funding_document",
    id ?? null,
    `${id ? "Updated" : "Uploaded"} funding document "${parsed.data.title}"`,
  );
  return { ok: true, message: "Document saved." };
}

export async function deleteFundingDocumentAction(id: string): Promise<ActionResult> {
  await requireAdmin();
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.from("funding_documents").delete().eq("id", id);
  if (error) return { ok: false, message: error.message };
  revalidateFunding();
  return { ok: true, message: "Document deleted." };
}
