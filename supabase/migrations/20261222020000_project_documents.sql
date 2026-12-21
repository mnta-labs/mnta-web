-- =============================================================================
-- Migration: Project Documents & Files Vault (External Links + Cloudflare R2)
-- Keeps only lightweight metadata in Postgres so large studio files live in
-- Google Drive / Figma / GitHub / Cloudflare R2 instead of Supabase Storage.
-- =============================================================================

create table if not exists public.project_documents (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  category text not null default 'general',
  storage_provider text not null default 'external_link',
  url text not null check (char_length(url) between 1 and 2000),
  file_size_label text,
  notes text not null default '',
  uploaded_by uuid references public.workspace_users (user_id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists project_documents_project_idx
  on public.project_documents (project_id, created_at desc);

alter table public.project_documents enable row level security;

drop policy if exists "project_documents: workspace read" on public.project_documents;
create policy "project_documents: workspace read"
  on public.project_documents for select
  to authenticated
  using ((select public.is_workspace_member()));

drop policy if exists "project_documents: workspace insert" on public.project_documents;
create policy "project_documents: workspace insert"
  on public.project_documents for insert
  to authenticated
  with check ((select public.is_workspace_member()));

drop policy if exists "project_documents: workspace update" on public.project_documents;
create policy "project_documents: workspace update"
  on public.project_documents for update
  to authenticated
  using ((select public.is_workspace_member()))
  with check ((select public.is_workspace_member()));

drop policy if exists "project_documents: pm/admin or uploader delete" on public.project_documents;
create policy "project_documents: pm/admin or uploader delete"
  on public.project_documents for delete
  to authenticated
  using ((select public.is_pm_or_admin()) or uploaded_by = (select auth.uid()));
