# Supabase Implementation Checklist — MNTA Web

Ordered implementation plan across 5 phases with dependencies, priority, and acceptance criteria.

---

## Phase 1 — Project Configuration

| # | Task | Priority | Dependencies | Acceptance Criteria |
|---|---|---|---|---|
| 1.1 | Create Supabase project (`ap-southeast-1` Singapore) | P0 | None | Project is active; Project Ref, URL, Publishable key, and Secret key recorded. |
| 1.2 | Create `.env.local` from `.env.example` | P0 | 1.1 | All 5 env vars set locally (`CONTACT_IP_SALT` is 64-char random hex). |
| 1.3 | Link Supabase CLI (`pnpm dlx supabase link --project-ref <REF>`) | P1 | 1.1 | `supabase status` / `pnpm db:push` targets the linked project. |
| 1.4 | Configure Vercel production env vars | P1 | 1.1 | All 5 env vars set in Vercel with `NEXT_PUBLIC_SITE_URL=https://mnta.studio`. |

---

## Phase 2 — Database

| # | Task | Priority | Dependencies | Acceptance Criteria |
|---|---|---|---|---|
| 2.1 | Push all 4 migrations (`pnpm db:push` or manual SQL Editor) | P0 | 1.1, 1.3 | All 15 tables, 4 enums, and 2 RPC functions (`is_admin`, `contact_recent_count`) exist in `public`. |
| 2.2 | Run `supabase/seed.sql` in SQL Editor | P0 | 2.1 | `site_settings` (5 keys), `services` (8), `team_members` (8), `projects` (6), and `funding_programs` (1) populated. |
| 2.3 | Review & apply `docs/supabase/20261221040000_audit_recommendations.sql` | P1 | 2.1 | `funding_programs` date check, `updated_at` triggers, and tightened child RLS policies active. |
| 2.4 | Regenerate TypeScript types (`pnpm db:types`) | P1 | 2.1, 1.3 | `types/database.types.ts` includes `funding_milestone_status` in `Constants.public.Enums`; `pnpm typecheck` passes. |

---

## Phase 3 — Security & Authentication

| # | Task | Priority | Dependencies | Acceptance Criteria |
|---|---|---|---|---|
| 3.1 | Disable public signups in Supabase Auth Dashboard | P0 | 1.1 | New users cannot self-register via `/auth/v1/signup`. |
| 3.2 | Configure Auth Site URL & Redirect URLs | P0 | 1.1 | `Site URL` and `/auth/callback` redirect URLs configured for local + prod (`https://mnta.studio/auth/callback`). |
| 3.3 | Create admin user(s) & run `supabase/snippets/make-admin.sql` | P0 | 2.1, 3.1 | Admin user exists in `auth.users` (confirmed) and `public.admin_users`. |
| 3.4 | Verify RLS across all 15 tables | P0 | 2.1, 2.3 | `anon` cannot read `contact_messages`, `admin_users`, unpublished `projects`, inactive `team_members`, or private `funding_*`. |
| 3.5 | Verify non-admin authenticated user cannot access `/admin` | P1 | 3.3 | `rpc("is_admin")` returns `false`; `requireAdmin()` redirects to `/admin/login`. |

---

## Phase 4 — Storage & Backend Fixes

| # | Task | Priority | Dependencies | Acceptance Criteria |
|---|---|---|---|---|
| 4.1 | Verify all 4 Storage buckets (`team-photos`, `project-media`, `site-media`, `funding-docs`) | P0 | 2.1 | All 4 buckets exist, are public-read, have correct size/MIME limits, and admin-only write RLS. |
| 4.2 | Fix `serverActions.bodySizeLimit` vs 20 MB PDF limit (`next.config.ts:33`) | P1 | 4.1 | Either raise `bodySizeLimit` to `"21mb"` or align `funding-docs` max size to `10mb` (or use signed upload). |
| 4.3 | Add Storage object cleanup on delete/replace in `app/admin/actions.ts` | P2 | 4.1 | Replacing/deleting team photos, project media, site images, or funding docs removes old files from Storage. |
| 4.4 | Harden `app/actions/contact.ts` rate limiting & `README.md` manual SQL docs | P2 | 2.1 | Fail-closed or logged RPC error handling; `README.md` lists all 4 migrations. |

---

## Phase 5 — Integration & End-to-End Testing

| # | Task | Priority | Dependencies | Acceptance Criteria |
|---|---|---|---|---|
| 5.1 | Test public pages (`/`, `/project/[slug]`, `/team/[slug]`, `/funding`) | P0 | 1.2, 2.2 | All pages render live Supabase data with zero console/server errors. |
| 5.2 | Test Contact Form & rate limiting | P0 | 2.1, 1.2 | 1st–3rd submissions succeed and appear in `/admin/pesan`; 4th within 10 min is rate-limited. |
| 5.3 | Test Admin Password & Magic Link login (`/admin/login`, `/auth/callback`) | P0 | 3.2, 3.3 | Both flows establish session and redirect to `/admin`. |
| 5.4 | Test Admin CRUD & image/PDF uploads across all `/admin/*` tabs | P1 | 4.1, 5.3 | Create/update/delete works and public cache (`updateTag` / `revalidatePath`) updates immediately. |
| 5.5 | Replace placeholder team, projects, and `/funding` figures before launch | P0 | 5.4 | All seed placeholders replaced with real MNTA content and photography. |
