# Supabase Setup Guide — MNTA Web

This guide provides exact, step-by-step instructions to provision and configure a new Supabase project for `mnta-web` without guessing.

---

## Step 1: Create the Supabase Project

1. Go to [Supabase Dashboard](https://supabase.com/dashboard) and click **New Project**.
2. Select your Organization and enter:
   - **Name:** `mnta-web` (or `mnta-web-prod`)
   - **Database Password:** Generate a strong password and store it in your password manager.
   - **Region:** `Southeast Asia (Singapore)` (`ap-southeast-1`) — lowest latency for Surabaya.
3. Wait for the project to finish provisioning (~1–2 minutes).

---

## Step 2: Collect API Keys & Project Ref

1. In the Supabase Dashboard, go to **Project Settings → General** and copy the **Reference ID** (`<PROJECT_REF>`).
2. Go to **Project Settings → API** (or **API Keys**) and copy:
   - **Project URL** → `NEXT_PUBLIC_SUPABASE_URL`
   - **Publishable key** (`sb_publishable_...`) or legacy `anon` public key → `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   - **Secret key** (`sb_secret_...`) or legacy `service_role` key → `SUPABASE_SERVICE_ROLE_KEY` *(keep strictly server-side)*

---

## Step 3: Configure Authentication Settings

1. Go to **Authentication → Providers → Email**:
   - Ensure **Email** provider is **Enabled**.
   - **Confirm email:** Enabled (or keep default; admin users created via Dashboard can be auto-confirmed).
2. Go to **Authentication → Sign In / Providers** (or **Settings**):
   - **Allow new users to sign up:** **OFF** (disabled). Matches `supabase/config.toml` (`enable_signup = false`). Only manually created admins should exist.
3. Go to **Authentication → URL Configuration**:
   - **Site URL:**
     - Local dev: `http://localhost:3000`
     - Production: `https://mnta.studio`
   - **Redirect URLs** (add all that apply):
     - `http://localhost:3000/auth/callback`
     - `https://mnta.studio/auth/callback`
     - `https://*.vercel.app/auth/callback` (if using Vercel preview deployments)

---

## Step 4: Run Database Migrations & Seed Data

Choose **Option A (Supabase CLI — Recommended)** or **Option B (Manual SQL Editor)**.

### Option A: Supabase CLI
From `mnta-web/`:
```bash
pnpm dlx supabase login
pnpm dlx supabase link --project-ref <PROJECT_REF>
pnpm db:push
```
This applies all 4 migrations in `supabase/migrations/` in order:
1. `20261221000000_init.sql` (enums, core tables, `is_admin()`, `contact_recent_count()`, RLS, `team-photos` & `project-media` buckets)
2. `20261221010000_site_media.sql` (`site-media` bucket + RLS)
3. `20261221020000_real_contact_data.sql` (contact/social `site_settings` update)
4. `20261221030000_funding_transparency.sql` (`funding_*` tables, RLS, `funding-docs` bucket)

Then open **Supabase Dashboard → SQL Editor**, paste the contents of `supabase/seed.sql`, and click **Run**.

*(Optional)* Apply the recommended audit hardening script `docs/supabase/20261221040000_audit_recommendations.sql` in SQL Editor after reviewing it.

### Option B: Manual via SQL Editor
In **Supabase Dashboard → SQL Editor**, run each file in a new query tab in this **exact order**:
1. `supabase/migrations/20261221000000_init.sql`
2. `supabase/migrations/20261221010000_site_media.sql`
3. `supabase/migrations/20261221020000_real_contact_data.sql`
4. `supabase/migrations/20261221030000_funding_transparency.sql`
5. `supabase/seed.sql`
6. *(Optional)* `docs/supabase/20261221040000_audit_recommendations.sql`

---

## Step 5: Verify Storage Buckets

In **Supabase Dashboard → Storage**, confirm all 4 buckets exist and are marked **Public**:

| Bucket | Public | File Size Limit | Allowed MIME Types |
|---|---|---|---|
| `team-photos` | Yes | 5 MB (`5242880`) | `image/jpeg`, `image/png`, `image/webp`, `image/avif` |
| `project-media` | Yes | 8 MB (`8388608`) | `image/jpeg`, `image/png`, `image/webp`, `image/avif` |
| `site-media` | Yes | 10 MB (`10485760`) | `image/jpeg`, `image/png`, `image/webp`, `image/avif` |
| `funding-docs` | Yes | 20 MB (`20971520`) | `application/pdf`, `image/jpeg`, `image/png`, `image/webp`, `image/avif` |

Each bucket should have 4 RLS policies on `storage.objects`: `SELECT` for `anon, authenticated`, and `INSERT` / `UPDATE` / `DELETE` for `authenticated` with `public.is_admin()`.

---

## Step 6: Create the First Admin User

1. Go to **Authentication → Users → Add user → Create new user**.
2. Enter the admin email (e.g., `admin@mnta.studio`) and a strong password.
3. Check **Auto Confirm User** and click **Create user**.
4. Go to **SQL Editor** and run `supabase/snippets/make-admin.sql` (replace the email with your admin email):
   ```sql
   insert into public.admin_users (user_id)
   select id from auth.users where email = 'admin@mnta.studio'
   on conflict (user_id) do nothing;
   ```
5. Verify the insert:
   ```sql
   select u.email, a.created_at
   from public.admin_users a
   join auth.users u on u.id = a.user_id;
   ```

---

## Step 7: Configure Environment Variables

### Local Development (`.env.local`)
Copy `.env.example` to `.env.local` in `mnta-web/` and fill in your values:
```env
NEXT_PUBLIC_SUPABASE_URL=https://<PROJECT_REF>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
SUPABASE_SERVICE_ROLE_KEY=sb_secret_...
NEXT_PUBLIC_SITE_URL=http://localhost:3000
CONTACT_IP_SALT=<64-char-random-hex>
```
Generate `CONTACT_IP_SALT` with:
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### Vercel Production
In **Vercel → Project Settings → Environment Variables**, add the same 5 variables, setting `NEXT_PUBLIC_SITE_URL=https://mnta.studio`.

---

## Step 8: Regenerate Types & Verify Locally

```bash
cd mnta-web
pnpm db:types
pnpm typecheck
pnpm dev
```

1. Open `http://localhost:3000` — verify Hero, About, Services, Projects (6 seeded), Team (8 seeded), and Contact info load from Supabase.
2. Open `http://localhost:3000/funding` — verify seeded funding program, budget items, milestones, deliverables, and updates load.
3. Submit a test message in the Contact form — verify it succeeds and appears in `/admin/pesan`.
4. Open `http://localhost:3000/admin` — verify redirect to `/admin/login`. Sign in with your admin credentials (and optionally test Magic Link).
5. Upload a test image in `/admin/images` or `/admin/tim` — verify it uploads to Storage and renders on the public site.
6. Replace all placeholder team members and `/funding` figures via `/admin` before launch.
