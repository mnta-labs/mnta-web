# Comprehensive Supabase Integration Audit — MNTA Web

**Audit Date:** December 21, 2026  
**Repository:** `mnta-web` (Next.js `16.5.3` App Router, Turbopack, `cacheComponents: true`, TypeScript `~6.0.0`, Tailwind CSS v4)  
**Supabase Packages:** `@supabase/ssr` (`^0.12.7`), `@supabase/supabase-js` (`^2.120.1`), `supabase` CLI (`^3.7.0`)

---

## 1. Executive Summary & Current State

`mnta-web` is a company profile, portfolio, government funding transparency portal, and internal CMS for **MNTA** (Surabaya). Unlike a greenfield frontend-only app, **this repository already contains a substantial Supabase architecture** across `lib/supabase/`, `supabase/migrations/`, `supabase/seed.sql`, `app/actions/`, and `app/admin/`.

However, **no live Supabase project is connected locally yet** (only `.env.example` exists; no `.env.local` is present), and several **confirmed bugs, security/integrity gaps, and documentation inconsistencies** were identified during this audit.

### Summary of Findings
- **Implemented in Codebase:**
  - 3 Supabase client factories (`createBrowserSupabaseClient`, `createServerSupabaseClient`, `createPublicSupabaseClient`) plus an unused `createServiceSupabaseClient` (`lib/supabase/server.ts`).
  - Next.js 16 `proxy.ts` + `lib/supabase/proxy.ts` session refresh and `/admin` route protection using `supabase.auth.getClaims()`.
  - 4 SQL migrations defining 15 tables, 4 enums, 2 `SECURITY DEFINER` RPC functions, 4 public Storage buckets, and RLS policies.
  - Full admin CMS (`/admin/*`) using Server Actions (`app/admin/actions.ts`) with Zod validation (`lib/validations/schemas.ts`) and `requireAdmin()` (`lib/auth.ts`).
  - Public cached data layer (`lib/data/public.ts`) using `"use cache"` + `cacheTag` + `cacheLife("hours")` and `createPublicSupabaseClient()`.
- **Confirmed Gaps / Bugs:**
  1. **No `.env.local` configured** — public pages fall back to hardcoded `DEFAULT_SETTINGS` or empty arrays; `/admin` Server Actions throw if env vars are missing.
  2. **20 MB PDF upload blocked by Next.js `bodySizeLimit`** — `next.config.ts:33` sets `serverActions.bodySizeLimit: "10mb"`, while `upsertFundingDocumentAction` (`app/admin/actions.ts:818`) and `funding-docs` bucket (`20261221030000_funding_transparency.sql:181`) allow **20 MB** PDFs.
  3. **Orphaned Storage files** — `app/admin/actions.ts` never calls `supabase.storage.from(...).remove(...)` when replacing or deleting images/PDFs.
  4. **Funding child-table RLS does not check parent `funding_programs.is_public`** — if a program is marked private (`is_public = false`), child rows with `is_public = true` remain readable via the public REST API.
  5. **`types/database.types.ts` out of sync** — `Constants.public.Enums` (`types/database.types.ts:650-655`) is missing `funding_milestone_status`.
  6. **`README.md` manual SQL instructions are incomplete** — `README.md:22-24` omits migrations `010000`, `020000`, and `030000`.
  7. **Seed data is placeholder** — `supabase/seed.sql` explicitly marks team members and `/funding` figures as placeholders to be replaced via `/admin`.

---

## 2. Codebase Architecture & Supabase Touchpoints

| Layer | File(s) | Purpose |
|---|---|---|
| Environment | `.env.example`, `lib/env.ts` | Defines `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (or `ANON_KEY`), `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_SITE_URL`, `CONTACT_IP_SALT`. |
| Browser Client | `lib/supabase/client.ts` | `createBrowserSupabaseClient()` via `@supabase/ssr`. Used only in `app/admin/login/login-form.tsx`. |
| Server Clients | `lib/supabase/server.ts` | `createServerSupabaseClient()` (cookie-bound), `createPublicSupabaseClient()` (cookie-less for `"use cache"` & public contact), `createServiceSupabaseClient()` (unused). |
| Proxy / Middleware | `proxy.ts`, `lib/supabase/proxy.ts` | Refreshes auth cookies via `getClaims()`, redirects unauthenticated `/admin/*` to `/admin/login`, redirects authenticated admins away from `/admin/login`. |
| Auth Guard | `lib/auth.ts`, `app/auth/callback/route.ts` | `getAdminUser()` & `requireAdmin()` verify `auth.getUser()` + `rpc("is_admin")`. `/auth/callback` handles PKCE code exchange for Magic Link. |
| Public Data Layer | `lib/data/public.ts` | Cached queries (`"use cache"`) for `site_settings`, `services`, `projects`, `project_tech`, `project_media`, `project_members`, `team_members`, `funding_*`. |
| Public Mutations | `app/actions/contact.ts` | `submitContactMessage()` validates honeypot + Zod, hashes IP with `CONTACT_IP_SALT`, calls `rpc("contact_recent_count")`, inserts into `contact_messages`. |
| Admin Mutations | `app/admin/actions.ts` | Server Actions for all CRUD and Storage uploads across Team, Projects, Services, Site Settings, Site Images, Contact Messages, and Funding Transparency. |
| Validations | `lib/validations/schemas.ts` | Zod schemas for all forms and settings JSONB payloads. |
| Storage URLs | `lib/utils.ts:18-30` | `getPublicStorageUrl(bucket, path)` builds `${NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${bucket}/${cleanPath}`. |
| Image Config | `next.config.ts:3-13,26-29` | Configures `next/image` `remotePatterns` for `/storage/v1/object/public/**` on `NEXT_PUBLIC_SUPABASE_URL`. |

---

## 3. Detailed Supabase Requirements

### A. Database Schema (`public` schema)

#### Custom Enums
1. `public.project_category`: `'game' | 'software'` (`20261221000000_init.sql:10`)
2. `public.project_status`: `'ongoing' | 'completed'` (`20261221000000_init.sql:11`)
3. `public.service_group`: `'game' | 'software'` (`20261221000000_init.sql:12`)
4. `public.funding_milestone_status`: `'planned' | 'in_progress' | 'completed'` (`20261221030000_funding_transparency.sql:8`)

#### Tables Inventory (15 Tables)

| Table | Purpose & Feature | Operations | Access Roles | Key Columns, Constraints & Indexes |
|---|---|---|---|---|
| `admin_users` | Allowlist of Supabase Auth UIDs granted CMS admin access. | `SELECT` (auth check), manual `INSERT`/`DELETE` in SQL Editor | `authenticated` (admin only) | `user_id uuid PK FK -> auth.users(id) ON DELETE CASCADE`, `created_at timestamptz NOT NULL DEFAULT now()`. |
| `team_members` | Studio team profiles (`/`, `/team/[slug]`, `/admin/tim`). | Public `SELECT` (active); Admin `SELECT/INSERT/UPDATE/DELETE` | `anon`, `authenticated` (read active); Admin (all) | `id uuid PK`, `slug text UNIQUE CHECK (^[a-z0-9]+(-[a-z0-9]+)*$)`, `name text (1..120)`, `role text (1..120)`, `bio text`, `photo_path text`, `linkedin_url`, `github_url`, `instagram_url`, `sort_order int DEFAULT 0`, `is_active bool DEFAULT true`, `created_at timestamptz`. Index: `(is_active, sort_order)`. |
| `projects` | Portfolio games & software (`/`, `/project/[slug]`, `/admin/project`). | Public `SELECT` (published); Admin `SELECT/INSERT/UPDATE/DELETE` | `anon`, `authenticated` (read published); Admin (all) | `id uuid PK`, `slug text UNIQUE CHECK`, `title text (1..160)`, `category project_category`, `status project_status DEFAULT 'ongoing'`, `year int (2000..2100)`, `summary text`, `description text`, `progress int (0..100)`, `thumbnail_path text`, `links jsonb DEFAULT '[]' CHECK (array)`, `is_published bool DEFAULT false`, `sort_order int DEFAULT 0`, `created_at timestamptz`. Index: `(is_published, sort_order)`. |
| `project_tech` | Tech stack tags per project (`/`, `/project/[slug]`, `/admin/project`). | Public `SELECT` (if parent published); Admin `SELECT/INSERT/DELETE` | `anon`, `authenticated` (read); Admin (all) | `id uuid PK`, `project_id uuid FK -> projects(id) ON DELETE CASCADE`, `label text (1..60)`. Index: `(project_id)`. |
| `project_members` | M:N join between `projects` and `team_members`. | Public `SELECT` (if project published & member active); Admin `SELECT/INSERT/DELETE` | `anon`, `authenticated` (read); Admin (all) | `project_id uuid FK -> projects(id) ON DELETE CASCADE`, `member_id uuid FK -> team_members(id) ON DELETE CASCADE`, `PK (project_id, member_id)`. Index: `(member_id)`. |
| `project_media` | Project gallery images (`/project/[slug]`, `/admin/project`). | Public `SELECT` (if parent published); Admin `SELECT/INSERT/DELETE` | `anon`, `authenticated` (read); Admin (all) | `id uuid PK`, `project_id uuid FK -> projects(id) ON DELETE CASCADE`, `path text NOT NULL`, `caption text`, `sort_order int DEFAULT 0`. Index: `(project_id, sort_order)`. |
| `services` | Game & Software service offerings (`/`, `/admin/layanan`). | Public `SELECT`; Admin `SELECT/INSERT/UPDATE/DELETE` | `anon`, `authenticated` (read all); Admin (all) | `id uuid PK`, `"group" service_group`, `title text (1..120)`, `description text`, `sort_order int DEFAULT 0`. Index: `("group", sort_order)`. |
| `site_settings` | Key/value JSONB store for `hero`, `about`, `contact`, `social`, `images` (`/`, `/admin/pengaturan`, `/admin/images`). | Public `SELECT`; Admin `SELECT/INSERT/UPDATE` (`UPSERT`) | `anon`, `authenticated` (read all); Admin (all) | `key text PK CHECK (^[a-z_]+$)`, `value jsonb NOT NULL DEFAULT '{}'`. |
| `contact_messages` | Inbound contact form submissions (`/`, `/admin/pesan`, `/admin`). | Public `INSERT` (`is_read = false`); Admin `SELECT/UPDATE/DELETE` | `anon`, `authenticated` (insert only); Admin (read/update/delete) | `id uuid PK`, `name text (2..120)`, `email text (5..200)`, `message text (10..4000)`, `ip_hash text`, `created_at timestamptz`, `is_read bool DEFAULT false`. Indexes: `(created_at desc)`, `(ip_hash, created_at desc)`. |
| `funding_programs` | Grant/funding program metadata (`/funding`, `/admin/funding`). | Public `SELECT` (`is_public = true`); Admin `SELECT/INSERT/UPDATE/DELETE` | `anon`, `authenticated` (read public); Admin (all) | `id uuid PK`, `funder_name`, `program_name`, `project_name`, `start_date date`, `end_date date`, `total_budget_idr bigint >= 0`, `summary`, `hero_image_path`, `hero_image_alt`, `is_public bool DEFAULT true`, `updated_at timestamptz`. |
| `funding_budget_items` | Grant budget line items (`/funding`, `/admin/funding`). | Public `SELECT` (`is_public = true`); Admin `SELECT/INSERT/UPDATE/DELETE` | `anon`, `authenticated` (read public); Admin (all) | `id uuid PK`, `program_id uuid FK -> funding_programs(id) ON DELETE CASCADE`, `category text`, `planned_idr bigint >= 0`, `used_idr bigint >= 0`, `sort_order int`, `is_public bool DEFAULT true`. Index: `(program_id, sort_order)`. |
| `funding_milestones` | Grant milestones & progress (`/funding`, `/admin/funding`). | Public `SELECT` (`is_public = true`); Admin `SELECT/INSERT/UPDATE/DELETE` | `anon`, `authenticated` (read public); Admin (all) | `id uuid PK`, `program_id uuid FK -> funding_programs(id) ON DELETE CASCADE`, `title`, `description`, `target_date date`, `status funding_milestone_status`, `progress int (0..100)`, `sort_order int`, `is_public bool DEFAULT true`. Index: `(program_id, sort_order)`. |
| `funding_deliverables` | Grant deliverables & links (`/funding`, `/admin/funding`). | Public `SELECT` (`is_public = true`); Admin `SELECT/INSERT/UPDATE/DELETE` | `anon`, `authenticated` (read public); Admin (all) | `id uuid PK`, `program_id uuid FK -> funding_programs(id) ON DELETE CASCADE`, `title`, `status text`, `url text`, `sort_order int`, `is_public bool DEFAULT true`. Index: `(program_id, sort_order)`. |
| `funding_updates` | Periodic progress logs with photo arrays (`/funding`, `/admin/funding`). | Public `SELECT` (`is_public = true`); Admin `SELECT/INSERT/UPDATE/DELETE` | `anon`, `authenticated` (read public); Admin (all) | `id uuid PK`, `program_id uuid FK -> funding_programs(id) ON DELETE CASCADE`, `title`, `body`, `published_at date`, `photo_paths text[] DEFAULT '{}'`, `is_public bool DEFAULT true`. Index: `(program_id, published_at desc)`. |
| `funding_documents` | Downloadable PDF reports (`/funding`, `/admin/funding`). | Public `SELECT` (`is_public = true`); Admin `SELECT/INSERT/UPDATE/DELETE` | `anon`, `authenticated` (read public); Admin (all) | `id uuid PK`, `program_id uuid FK -> funding_programs(id) ON DELETE CASCADE`, `title`, `file_path`, `file_size_bytes bigint >= 0`, `published_at date`, `is_public bool DEFAULT true`. Index: `(program_id, published_at desc)`. |

#### Database Functions & Triggers
- **Existing Functions:**
  - `public.is_admin()` (`SECURITY DEFINER`, `SET search_path = ''`, `STABLE`) — checks `exists (select 1 from public.admin_users a where a.user_id = (select auth.uid()))`. Granted to `anon, authenticated`.
  - `public.contact_recent_count(p_ip_hash text, p_minutes integer default 10)` (`SECURITY DEFINER`, `SET search_path = ''`, `STABLE`) — counts `contact_messages` for `p_ip_hash` within `1..1440` minutes without exposing `SELECT` on `contact_messages` to `anon`.
- **Recommended Additions (in proposed SQL):**
  - `CHECK (end_date >= start_date)` on `funding_programs`.
  - Trigger function `public.touch_funding_program_updated_at()` on `funding_programs` (and optionally child tables) so `updated_at` stays accurate on any direct or child update.
  - Tighten `funding_*` child table `SELECT` policies to also require parent `funding_programs.is_public = true`.

---

### B. Authentication & Authorization

- **Required:** Yes, exclusively for the `/admin` CMS (`app/admin/**`). Public routes (`/`, `/project/[slug]`, `/team/[slug]`, `/funding`) require no authentication.
- **Supported Methods (`app/admin/login/login-form.tsx`):**
  1. Email + Password (`supabase.auth.signInWithPassword`)
  2. Passwordless Magic Link (`supabase.auth.signInWithOtp` with `shouldCreateUser: false` and `emailRedirectTo: ${origin}/auth/callback?next=/admin`)
- **Registration:** Disabled (`supabase/config.toml` sets `enable_signup = false`). Must also disable public signups in Supabase Dashboard (**Authentication → Providers → Email** or **User Signups**). Admins are provisioned manually in Supabase Dashboard and granted access via `supabase/snippets/make-admin.sql`.
- **Password Reset:** No dedicated `/admin/forgot-password` UI exists in the codebase. Admins can either use the **Magic Link** tab on `/admin/login` or receive a password recovery email sent from Supabase Dashboard.
- **Session Management:**
  - Cookie-based SSR sessions via `@supabase/ssr`.
  - `proxy.ts` → `lib/supabase/proxy.ts` calls `supabase.auth.getClaims()` on every matched request to validate JWTs and refresh cookies.
- **RBAC & Identity Separation:**
  - **Supabase Auth (`auth.users`):** Holds credentials/email/UID for CMS administrators.
  - **Admin Allowlist (`public.admin_users`):** Maps `auth.users.id` to admin privileges. Never uses user-editable `user_metadata` for authorization.
  - **Application Profiles (`public.team_members`):** Public-facing studio team roster; completely decoupled from `auth.users` (team members do not log in).

---

### C. Storage

All 4 buckets are **public-read** (assets are rendered on public pages via `getPublicStorageUrl()` and `next/image`) and **admin-only write/update/delete** via `public.is_admin()`.

| Bucket | Purpose | Access | Allowed MIME Types | Max Size | Used In |
|---|---|---|---|---|---|
| `team-photos` | Team member portraits (`4:5`) | Public read; Admin write/update/delete | `image/jpeg`, `image/png`, `image/webp`, `image/avif` | 5 MiB (`5242880`) | `app/admin/actions.ts`, `/admin/tim`, `/team/[slug]` |
| `project-media` | Project thumbnails & gallery images | Public read; Admin write/update/delete | `image/jpeg`, `image/png`, `image/webp`, `image/avif` | 8 MiB (`8388608`) | `app/admin/actions.ts`, `/admin/project`, `/project/[slug]` |
| `site-media` | Global site photography (`hero`, `about_*`, `services_*`, `footer_band`) | Public read; Admin write/update/delete | `image/jpeg`, `image/png`, `image/webp`, `image/avif` | 10 MiB (`10485760`) | `app/admin/actions.ts`, `/admin/images`, `/`, `/funding` |
| `funding-docs` | Grant hero photo, progress update photos, downloadable PDF reports | Public read; Admin write/update/delete | `application/pdf`, `image/jpeg`, `image/png`, `image/webp`, `image/avif` | 20 MiB (`20971520`) | `app/admin/actions.ts`, `/admin/funding`, `/funding` |

> **Important Conflict:** `next.config.ts:33` sets `serverActions.bodySizeLimit: "10mb"`. Any PDF upload to `funding-docs` between 10 MB and 20 MB via `upsertFundingDocumentAction` will fail at the Next.js layer unless `bodySizeLimit` is raised or direct signed/client upload is used.

---

### D. Row Level Security (RLS)

RLS is **enabled on all 15 tables** in `public` and on `storage.objects`:
- **Publicly Readable Tables (`USING (true)`):** `services` and `site_settings` — intentionally public CMS content; writes restricted to `is_admin()`.
- **Filtered Public Tables:**
  - `team_members`: `is_active OR is_admin()`
  - `projects`: `is_published OR is_admin()`
  - `project_tech`, `project_media`: `exists (select 1 from projects p where p.id = project_id and (p.is_published or is_admin()))`
  - `project_members`: `is_admin() OR (project.is_published AND member.is_active)`
  - `funding_programs`: `is_public = true` for `anon, authenticated`; `is_admin()` via `FOR ALL` policy.
  - `funding_budget_items`, `funding_milestones`, `funding_deliverables`, `funding_updates`, `funding_documents`: currently `is_public = true` without checking parent `funding_programs.is_public = true` (**recommended fix in proposed SQL**).
- **Write-Only Public / Admin Read:**
  - `contact_messages`: `anon, authenticated` may `INSERT` only with `WITH CHECK (is_read = false)`; `SELECT`, `UPDATE`, `DELETE` restricted to `is_admin()`.
- **Admin-Only:**
  - `admin_users`: `SELECT` restricted to `is_admin()`; no public `INSERT`/`UPDATE`/`DELETE` policies (managed via SQL Editor / service role).

---

### E. Edge Functions & Backend Logic

- **Existing Edge Functions:** None (`supabase/functions/` does not exist).
- **Current Backend Logic:** All server-side logic runs in Next.js Server Actions (`app/actions/contact.ts`, `app/admin/actions.ts`) and Route Handlers (`app/auth/callback/route.ts`).
- **Assessment:** Edge Functions are **not required** for current features. However, two optional future candidates exist:
  1. **Storage Orphan Cleanup:** Could be handled either in `app/admin/actions.ts` (simplest) or via a scheduled Edge Function / pg_cron job.
  2. **Contact Form Email Notification:** `contact_messages` currently only stores messages in Postgres for viewing in `/admin/pesan`. If email notifications (e.g., via Resend) are desired later, a Supabase Database Webhook → Edge Function (or Next.js Server Action) would handle it without blocking the form.

---

### F. Environment Variables & Configuration

| Variable | Visibility | Used In | Required |
|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Public (browser & server) | `lib/env.ts`, `next.config.ts`, `lib/utils.ts`, `lib/data/public.ts`, `lib/supabase/proxy.ts` | Yes |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Public (browser & server) | `lib/env.ts`, `lib/data/public.ts`, `lib/supabase/proxy.ts` (falls back to `NEXT_PUBLIC_SUPABASE_ANON_KEY`) | Yes |
| `SUPABASE_SERVICE_ROLE_KEY` | Private (server only) | `lib/supabase/server.ts` (`createServiceSupabaseClient`, currently unused) | Optional / Reserved |
| `NEXT_PUBLIC_SITE_URL` | Public | `lib/env.ts`, `app/page.tsx`, `app/sitemap.ts` | Yes (prod) |
| `CONTACT_IP_SALT` | Private (server only) | `app/actions/contact.ts` | Yes (prod) |

```env
# .env.example (placeholders only)
NEXT_PUBLIC_SUPABASE_URL=https://xxxxxxxxxxxxxxxxxxxx.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_xxxxxxxxxxxxxxxxxxxxxxxx
SUPABASE_SERVICE_ROLE_KEY=sb_secret_xxxxxxxxxxxxxxxxxxxxxxxx
NEXT_PUBLIC_SITE_URL=https://mnta.studio
CONTACT_IP_SALT=replace-with-64-char-random-hex-string
```

---

## 4. Feature-to-Supabase Mapping

| Application Feature | Database | Auth | Storage | Edge Function |
|---|---|---|---|---|
| **Home Page (`/`)** (Hero, About, Services, Projects, Team, Footer) | `site_settings`, `services`, `projects`, `project_tech`, `team_members` | Not required | `site-media`, `project-media`, `team-photos` (public URLs) | Not required |
| **Project Detail (`/project/[slug]`)** | `projects`, `project_tech`, `project_media`, `project_members`, `team_members` | Not required | `project-media` (public URLs) | Not required |
| **Team Member Detail (`/team/[slug]`)** | `team_members`, `project_members`, `projects` | Not required | `team-photos` (public URLs) | Not required |
| **Funding Transparency (`/funding`)** | `funding_programs`, `funding_budget_items`, `funding_milestones`, `funding_deliverables`, `funding_updates`, `funding_documents`, `site_settings` | Not required | `funding-docs`, `site-media` (public URLs) | Not required |
| **Contact Form (`contact-section.tsx`)** | `contact_messages`, RPC `contact_recent_count` | Not required (`anon` INSERT) | Not required | Not required |
| **Admin Auth & Guard (`/admin/login`, `proxy.ts`, `/auth/callback`)** | `admin_users`, RPC `is_admin` | Required (Password & Magic Link PKCE) | Not required | Not required |
| **Admin CMS (`/admin/*`)** | All 15 tables | Required (`requireAdmin()`) | All 4 buckets (upload) | Not required |

---

## 5. Detected Problems & Risk Classification

### Confirmed Problems
1. **No `.env.local` or linked Supabase project** — App runs in fallback mode (empty projects/team/services/funding; admin unusable).
2. **`next.config.ts` `bodySizeLimit` (`10mb`) vs 20 MB PDF limit** — `upsertFundingDocumentAction` allows 20 MB (`app/admin/actions.ts:818`), matching `funding-docs` bucket (`20971520` bytes), but Next.js rejects Server Action bodies > 10 MB (`next.config.ts:33`).
3. **Orphaned Storage objects** — Deleting or replacing files in `app/admin/actions.ts` never removes old objects from `team-photos`, `project-media`, `site-media`, or `funding-docs`.
4. **`types/database.types.ts` missing `funding_milestone_status` in `Constants.public.Enums`** (`types/database.types.ts:650-655`).
5. **`README.md` manual SQL setup omits 3 of 4 migrations** (`README.md:22-24`).
6. **Placeholder seed data** — `supabase/seed.sql` contains placeholder team members and placeholder `/funding` grant figures.

### Potential Risks
1. **Funding child-table RLS bypass when parent program is private** — `funding_budget_items`, `funding_milestones`, `funding_deliverables`, `funding_updates`, `funding_documents` only check `is_public = true`, not parent `funding_programs.is_public = true` (`20261221030000_funding_transparency.sql:124-170`).
2. **Contact rate-limit edge cases (`app/actions/contact.ts`)** — Missing `CONTACT_IP_SALT` falls back to `"mnta-default-salt"`; missing IP headers collapse all requests to `"unknown"`; RPC error silently skips rate limiting.
3. **Server-side MIME validation** — `app/admin/actions.ts` relies on Supabase Storage bucket `allowed_mime_types` rather than validating `file.type` before upload.
4. **No `end_date >= start_date` check or `updated_at` trigger on `funding_programs`**.
5. **Unused `createServiceSupabaseClient()`** — `SUPABASE_SERVICE_ROLE_KEY` is documented as used for contact rate limiting in `.env.example:7`, which is inaccurate (`app/actions/contact.ts` uses `createPublicSupabaseClient()`).
