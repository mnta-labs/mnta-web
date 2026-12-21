-- =============================================================================
-- Migration: Government Funding Transparency (/funding)
-- Tables: funding_programs, funding_budget_items, funding_milestones,
--         funding_deliverables, funding_updates, funding_documents
-- Storage bucket: funding-docs (public read, admin-only write)
-- =============================================================================

create type public.funding_milestone_status as enum ('planned', 'in_progress', 'completed');

-- -----------------------------------------------------------------------------
-- 1. funding_programs
-- -----------------------------------------------------------------------------
create table public.funding_programs (
  id uuid primary key default gen_random_uuid(),
  funder_name text not null,
  program_name text not null,
  project_name text not null,
  start_date date not null,
  end_date date not null,
  total_budget_idr bigint not null default 0 check (total_budget_idr >= 0),
  summary text not null default '',
  hero_image_path text,
  hero_image_alt text not null default 'MNTA studio team working on funded project',
  is_public boolean not null default true,
  updated_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- 2. funding_budget_items
-- -----------------------------------------------------------------------------
create table public.funding_budget_items (
  id uuid primary key default gen_random_uuid(),
  program_id uuid not null references public.funding_programs(id) on delete cascade,
  category text not null,
  planned_idr bigint not null default 0 check (planned_idr >= 0),
  used_idr bigint not null default 0 check (used_idr >= 0),
  sort_order integer not null default 0,
  is_public boolean not null default true
);

create index funding_budget_items_program_idx on public.funding_budget_items (program_id, sort_order);

-- -----------------------------------------------------------------------------
-- 3. funding_milestones
-- -----------------------------------------------------------------------------
create table public.funding_milestones (
  id uuid primary key default gen_random_uuid(),
  program_id uuid not null references public.funding_programs(id) on delete cascade,
  title text not null,
  description text not null default '',
  target_date date not null,
  status public.funding_milestone_status not null default 'planned',
  progress integer not null default 0 check (progress between 0 and 100),
  sort_order integer not null default 0,
  is_public boolean not null default true
);

create index funding_milestones_program_idx on public.funding_milestones (program_id, sort_order);

-- -----------------------------------------------------------------------------
-- 4. funding_deliverables
-- -----------------------------------------------------------------------------
create table public.funding_deliverables (
  id uuid primary key default gen_random_uuid(),
  program_id uuid not null references public.funding_programs(id) on delete cascade,
  title text not null,
  status text not null default 'Planned',
  url text,
  sort_order integer not null default 0,
  is_public boolean not null default true
);

create index funding_deliverables_program_idx on public.funding_deliverables (program_id, sort_order);

-- -----------------------------------------------------------------------------
-- 5. funding_updates
-- -----------------------------------------------------------------------------
create table public.funding_updates (
  id uuid primary key default gen_random_uuid(),
  program_id uuid not null references public.funding_programs(id) on delete cascade,
  title text not null,
  body text not null,
  published_at date not null default current_date,
  photo_paths text[] not null default '{}',
  is_public boolean not null default true
);

create index funding_updates_program_idx on public.funding_updates (program_id, published_at desc);

-- -----------------------------------------------------------------------------
-- 6. funding_documents
-- -----------------------------------------------------------------------------
create table public.funding_documents (
  id uuid primary key default gen_random_uuid(),
  program_id uuid not null references public.funding_programs(id) on delete cascade,
  title text not null,
  file_path text not null,
  file_size_bytes bigint not null default 0 check (file_size_bytes >= 0),
  published_at date not null default current_date,
  is_public boolean not null default true
);

create index funding_documents_program_idx on public.funding_documents (program_id, published_at desc);

-- -----------------------------------------------------------------------------
-- RLS
-- -----------------------------------------------------------------------------
alter table public.funding_programs enable row level security;
alter table public.funding_budget_items enable row level security;
alter table public.funding_milestones enable row level security;
alter table public.funding_deliverables enable row level security;
alter table public.funding_updates enable row level security;
alter table public.funding_documents enable row level security;

-- Public SELECT only where is_public = true
create policy "funding_programs: publik baca"
  on public.funding_programs for select
  to anon, authenticated
  using (is_public = true);

create policy "funding_programs: admin semua"
  on public.funding_programs for all
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

create policy "funding_budget_items: publik baca"
  on public.funding_budget_items for select
  to anon, authenticated
  using (is_public = true);

create policy "funding_budget_items: admin semua"
  on public.funding_budget_items for all
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

create policy "funding_milestones: publik baca"
  on public.funding_milestones for select
  to anon, authenticated
  using (is_public = true);

create policy "funding_milestones: admin semua"
  on public.funding_milestones for all
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

create policy "funding_deliverables: publik baca"
  on public.funding_deliverables for select
  to anon, authenticated
  using (is_public = true);

create policy "funding_deliverables: admin semua"
  on public.funding_deliverables for all
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

create policy "funding_updates: publik baca"
  on public.funding_updates for select
  to anon, authenticated
  using (is_public = true);

create policy "funding_updates: admin semua"
  on public.funding_updates for all
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

create policy "funding_documents: publik baca"
  on public.funding_documents for select
  to anon, authenticated
  using (is_public = true);

create policy "funding_documents: admin semua"
  on public.funding_documents for all
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

-- -----------------------------------------------------------------------------
-- Storage bucket: funding-docs (public read, admin-only write)
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'funding-docs',
  'funding-docs',
  true,
  20971520,
  array['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/avif']
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy "storage: public read funding-docs"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'funding-docs');

create policy "storage: admin upload funding-docs"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'funding-docs' and (select public.is_admin()));

create policy "storage: admin update funding-docs"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'funding-docs' and (select public.is_admin()))
  with check (bucket_id = 'funding-docs' and (select public.is_admin()));

create policy "storage: admin delete funding-docs"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'funding-docs' and (select public.is_admin()));
