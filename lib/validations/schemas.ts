import { z } from "zod";

const slugSchema = z
  .string()
  .trim()
  .min(2, "Slug must be at least 2 characters.")
  .max(120, "Slug must be at most 120 characters.")
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Slug may only contain lowercase letters, numbers, and hyphens.");

const optionalUrlSchema = z
  .string()
  .trim()
  .refine(
    (val) => val === "" || /^https?:\/\/.+/.test(val),
    "URL must start with http:// or https://",
  )
  .transform((val) => (val === "" ? null : val));

export const contactFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters.")
    .max(120, "Name must be at most 120 characters."),
  email: z
    .string()
    .trim()
    .email("Enter a valid email address.")
    .max(200, "Email must be at most 200 characters."),
  message: z
    .string()
    .trim()
    .min(10, "Message must be at least 10 characters.")
    .max(4000, "Message must be at most 4000 characters."),
  // Honeypot: must remain empty
  website: z.string().max(0, "Request rejected.").optional().default(""),
});

export type ContactFormInput = z.infer<typeof contactFormSchema>;

export const teamMemberSchema = z.object({
  id: z.string().uuid().optional(),
  slug: slugSchema,
  name: z.string().trim().min(1, "Name is required.").max(120),
  role: z.string().trim().min(1, "Role is required.").max(120),
  bio: z.string().trim().max(3000).optional().default(""),
  photo_path: z.string().trim().optional().nullable(),
  linkedin_url: optionalUrlSchema.optional().default(""),
  github_url: optionalUrlSchema.optional().default(""),
  instagram_url: optionalUrlSchema.optional().default(""),
  sort_order: z.coerce.number().int().min(0).max(9999).default(0),
  is_active: z.boolean().default(true),
});

export const projectLinkSchema = z.object({
  label: z.string().trim().min(1, "Link label is required.").max(60),
  url: z.string().trim().url("Invalid link URL."),
});

export const projectSchema = z.object({
  id: z.string().uuid().optional(),
  slug: slugSchema,
  title: z.string().trim().min(1, "Title is required.").max(160),
  category: z.enum(["game", "software"]),
  status: z.enum(["ongoing", "completed"]),
  year: z.coerce.number().int().min(2000).max(2100),
  summary: z.string().trim().min(1, "Summary is required.").max(400),
  description: z.string().trim().max(12000).default(""),
  progress: z.coerce.number().int().min(0).max(100),
  thumbnail_path: z.string().trim().optional().nullable(),
  links: z.array(projectLinkSchema).max(10).default([]),
  tech_labels: z.array(z.string().trim().min(1).max(60)).max(20).default([]),
  member_ids: z.array(z.string().uuid()).max(30).default([]),
  is_published: z.boolean().default(false),
  sort_order: z.coerce.number().int().min(0).max(9999).default(0),
});

export const serviceSchema = z.object({
  id: z.string().uuid().optional(),
  group: z.enum(["game", "software"]),
  title: z.string().trim().min(1, "Service title is required.").max(120),
  description: z.string().trim().max(600).default(""),
  sort_order: z.coerce.number().int().min(0).max(9999).default(0),
});

export const siteSettingsHeroSchema = z.object({
  headline: z.string().trim().min(3).max(120),
  description: z.string().trim().min(5).max(320),
});

export const siteSettingsAboutSchema = z.object({
  founded_year: z.coerce.number().int().min(2000).max(2100),
  paragraphs: z.array(z.string().trim().min(10).max(1200)).min(1).max(5),
});

export const siteSettingsContactSchema = z.object({
  email: z.string().trim().email("Invalid email address."),
  phone: z.string().trim().max(40).default(""),
  location: z.string().trim().min(2).max(120),
  address: z.string().trim().max(300).default(""),
  maps_url: optionalUrlSchema.optional().default(""),
  response_time: z.string().trim().max(160).default(""),
});

export const siteSettingsSocialSchema = z.object({
  instagram: optionalUrlSchema.optional().default(""),
  linkedin: optionalUrlSchema.optional().default(""),
  github: optionalUrlSchema.optional().default(""),
  itch: optionalUrlSchema.optional().default(""),
  youtube: optionalUrlSchema.optional().default(""),
});

export const siteSettingsImagesSchema = z.object({
  hero_path: z.string().trim().nullable().default(null),
  hero_alt: z.string().trim().max(240).default(""),
  about_primary_path: z.string().trim().nullable().default(null),
  about_primary_alt: z.string().trim().max(240).default(""),
  about_secondary_path: z.string().trim().nullable().default(null),
  about_secondary_alt: z.string().trim().max(240).default(""),
  services_game_path: z.string().trim().nullable().default(null),
  services_game_alt: z.string().trim().max(240).default(""),
  services_software_path: z.string().trim().nullable().default(null),
  services_software_alt: z.string().trim().max(240).default(""),
  footer_band_path: z.string().trim().nullable().default(null),
  footer_band_alt: z.string().trim().max(240).default(""),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Invalid email format."),
  password: z.string().min(6, "Password must be at least 6 characters.").optional(),
});

const optionalLinkSchema = z
  .string()
  .trim()
  .refine(
    (val) => val === "" || /^https?:\/\/.+/.test(val) || val.startsWith("/"),
    "URL must start with http://, https://, or /",
  )
  .transform((val) => (val === "" ? null : val));

export const fundingProgramSchema = z.object({
  id: z.string().uuid().optional(),
  funder_name: z.string().trim().min(2, "Funder name is required.").max(200),
  program_name: z.string().trim().min(2, "Program name is required.").max(200),
  project_name: z.string().trim().min(2, "Project name is required.").max(200),
  start_date: z.string().trim().min(4, "Start date is required."),
  end_date: z.string().trim().min(4, "End date is required."),
  total_budget_idr: z.coerce.number().int().min(0),
  summary: z.string().trim().max(1500).default(""),
  hero_image_path: z.string().trim().nullable().optional().default(null),
  hero_image_alt: z.string().trim().max(240).default("MNTA studio team working on funded project"),
  is_public: z.boolean().default(true),
});

export const fundingBudgetItemSchema = z.object({
  id: z.string().uuid().optional(),
  program_id: z.string().uuid(),
  category: z.string().trim().min(2, "Category is required.").max(120),
  planned_idr: z.coerce.number().int().min(0),
  used_idr: z.coerce.number().int().min(0),
  sort_order: z.coerce.number().int().min(0).max(999).default(0),
  is_public: z.boolean().default(true),
});

export const fundingMilestoneSchema = z.object({
  id: z.string().uuid().optional(),
  program_id: z.string().uuid(),
  title: z.string().trim().min(2, "Title is required.").max(160),
  description: z.string().trim().max(600).default(""),
  target_date: z.string().trim().min(4, "Target date is required."),
  status: z.enum(["planned", "in_progress", "completed"]),
  progress: z.coerce.number().int().min(0).max(100),
  sort_order: z.coerce.number().int().min(0).max(999).default(0),
  is_public: z.boolean().default(true),
});

export const fundingDeliverableSchema = z.object({
  id: z.string().uuid().optional(),
  program_id: z.string().uuid(),
  title: z.string().trim().min(2, "Title is required.").max(200),
  status: z.string().trim().min(1, "Status is required.").max(60),
  url: optionalLinkSchema.optional().default(""),
  sort_order: z.coerce.number().int().min(0).max(999).default(0),
  is_public: z.boolean().default(true),
});

export const fundingUpdateSchema = z.object({
  id: z.string().uuid().optional(),
  program_id: z.string().uuid(),
  title: z.string().trim().min(2, "Title is required.").max(200),
  body: z.string().trim().min(5, "Update text is required.").max(3000),
  published_at: z.string().trim().min(4, "Date is required."),
  photo_paths: z.array(z.string().trim()).default([]),
  is_public: z.boolean().default(true),
});

export const fundingDocumentSchema = z.object({
  id: z.string().uuid().optional(),
  program_id: z.string().uuid(),
  title: z.string().trim().min(2, "Title is required.").max(200),
  file_path: z.string().trim().min(1, "File path is required."),
  file_size_bytes: z.coerce.number().int().min(0).default(0),
  published_at: z.string().trim().min(4, "Date is required."),
  is_public: z.boolean().default(true),
});
