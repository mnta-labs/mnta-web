-- =============================================================================
-- Migration: Studio Drive (Google Drive-style general file & folder manager)
-- Accessible to all workspace roles (admin, pm, member). Max 75 MB per upload.
-- =============================================================================

create table if not exists public.drive_items (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid references public.drive_items (id) on delete cascade,
  item_type text not null check (item_type in ('folder', 'file', 'link')),
  name text not null check (char_length(name) between 1 and 240),
  storage_provider text not null default 'r2' check (storage_provider in ('folder', 'r2', 'external_link')),
  storage_path text,
  mime_type text,
  size_bytes bigint not null default 0 check (size_bytes >= 0 and size_bytes <= 78643200),
  is_starred boolean not null default false,
  owner_id uuid references public.workspace_users (user_id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists drive_items_parent_idx
  on public.drive_items (parent_id, item_type, name);
create index if not exists drive_items_owner_idx
  on public.drive_items (owner_id, created_at desc);

alter table public.drive_items enable row level security;

drop policy if exists "drive_items: workspace read" on public.drive_items;
create policy "drive_items: workspace read"
  on public.drive_items for select
  to authenticated
  using ((select public.is_workspace_member()));

drop policy if exists "drive_items: workspace insert" on public.drive_items;
create policy "drive_items: workspace insert"
  on public.drive_items for insert
  to authenticated
  with check (
    (select public.is_workspace_member())
    and (owner_id is null or owner_id = (select auth.uid()))
  );

drop policy if exists "drive_items: workspace update" on public.drive_items;
create policy "drive_items: workspace update"
  on public.drive_items for update
  to authenticated
  using ((select public.is_workspace_member()))
  with check ((select public.is_workspace_member()));

drop policy if exists "drive_items: owner or pm/admin delete" on public.drive_items;
create policy "drive_items: owner or pm/admin delete"
  on public.drive_items for delete
  to authenticated
  using (owner_id = (select auth.uid()) or (select public.is_pm_or_admin()));
