-- =============================================================================
-- MNTA company profile: skema awal
-- Tabel konten, relasi, RLS, storage bucket, dan helper admin.
-- =============================================================================

create extension if not exists "pgcrypto";

-- -----------------------------------------------------------------------------
-- Enum
-- -----------------------------------------------------------------------------
create type public.project_category as enum ('game', 'software');
create type public.project_status as enum ('ongoing', 'completed');
create type public.service_group as enum ('game', 'software');

-- -----------------------------------------------------------------------------
-- Admin
-- Daftar user Supabase Auth yang boleh menulis data. Ditambahkan manual
-- lewat SQL editor (lihat README), tidak bisa diisi dari sisi publik.
-- -----------------------------------------------------------------------------
create table public.admin_users (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.admin_users enable row level security;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.admin_users a where a.user_id = (select auth.uid())
  );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

create policy "admin_users: admin baca"
  on public.admin_users for select
  to authenticated
  using ((select public.is_admin()));

-- -----------------------------------------------------------------------------
-- team_members
-- -----------------------------------------------------------------------------
create table public.team_members (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (char_length(name) between 1 and 120),
  role text not null check (char_length(role) between 1 and 120),
  bio text,
  photo_path text,
  linkedin_url text,
  github_url text,
  instagram_url text,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create index team_members_active_sort_idx on public.team_members (is_active, sort_order);

-- -----------------------------------------------------------------------------
-- projects
-- -----------------------------------------------------------------------------
create table public.projects (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text not null check (char_length(title) between 1 and 160),
  category public.project_category not null,
  status public.project_status not null default 'ongoing',
  year integer not null check (year between 2000 and 2100),
  summary text not null default '',
  description text not null default '',
  progress integer not null default 0 check (progress between 0 and 100),
  thumbnail_path text,
  links jsonb not null default '[]'::jsonb check (jsonb_typeof(links) = 'array'),
  is_published boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create index projects_published_sort_idx on public.projects (is_published, sort_order);

-- -----------------------------------------------------------------------------
-- project_tech
-- -----------------------------------------------------------------------------
create table public.project_tech (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  label text not null check (char_length(label) between 1 and 60)
);

create index project_tech_project_idx on public.project_tech (project_id);

-- -----------------------------------------------------------------------------
-- project_members (many-to-many)
-- -----------------------------------------------------------------------------
create table public.project_members (
  project_id uuid not null references public.projects (id) on delete cascade,
  member_id uuid not null references public.team_members (id) on delete cascade,
  primary key (project_id, member_id)
);

create index project_members_member_idx on public.project_members (member_id);

-- -----------------------------------------------------------------------------
-- project_media
-- -----------------------------------------------------------------------------
create table public.project_media (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  path text not null,
  caption text,
  sort_order integer not null default 0
);

create index project_media_project_idx on public.project_media (project_id, sort_order);

-- -----------------------------------------------------------------------------
-- services
-- -----------------------------------------------------------------------------
create table public.services (
  id uuid primary key default gen_random_uuid(),
  "group" public.service_group not null,
  title text not null check (char_length(title) between 1 and 120),
  description text not null default '',
  sort_order integer not null default 0
);

create index services_group_sort_idx on public.services ("group", sort_order);

-- -----------------------------------------------------------------------------
-- site_settings (key/value)
-- Kunci yang dipakai aplikasi: hero, about, contact, social.
-- -----------------------------------------------------------------------------
create table public.site_settings (
  key text primary key check (key ~ '^[a-z_]+$'),
  value jsonb not null default '{}'::jsonb
);

-- -----------------------------------------------------------------------------
-- contact_messages
-- ip_hash: hash SHA-256 dari IP + salt, hanya untuk rate limiting.
-- -----------------------------------------------------------------------------
create table public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 120),
  email text not null check (char_length(email) between 5 and 200),
  message text not null check (char_length(message) between 10 and 4000),
  ip_hash text,
  created_at timestamptz not null default now(),
  is_read boolean not null default false
);

create index contact_messages_created_idx on public.contact_messages (created_at desc);
create index contact_messages_ip_idx on public.contact_messages (ip_hash, created_at desc);

-- Rate limit: hitung pesan dari ip_hash yang sama dalam N menit terakhir.
-- security definer supaya publik bisa memanggilnya tanpa izin SELECT tabel.
create or replace function public.contact_recent_count(p_ip_hash text, p_minutes integer default 10)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer
  from public.contact_messages m
  where m.ip_hash = p_ip_hash
    and m.created_at > now() - make_interval(mins => greatest(1, least(p_minutes, 1440)));
$$;

revoke all on function public.contact_recent_count(text, integer) from public;
grant execute on function public.contact_recent_count(text, integer) to anon, authenticated;

-- -----------------------------------------------------------------------------
-- Row Level Security
-- -----------------------------------------------------------------------------
alter table public.team_members enable row level security;
alter table public.projects enable row level security;
alter table public.project_tech enable row level security;
alter table public.project_members enable row level security;
alter table public.project_media enable row level security;
alter table public.services enable row level security;
alter table public.site_settings enable row level security;
alter table public.contact_messages enable row level security;

-- team_members
create policy "team_members: publik baca yang aktif"
  on public.team_members for select
  to anon, authenticated
  using (is_active or (select public.is_admin()));

create policy "team_members: admin tulis"
  on public.team_members for all
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

-- projects
create policy "projects: publik baca yang terbit"
  on public.projects for select
  to anon, authenticated
  using (is_published or (select public.is_admin()));

create policy "projects: admin tulis"
  on public.projects for all
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

-- project_tech: ikut status terbit project induk
create policy "project_tech: publik baca"
  on public.project_tech for select
  to anon, authenticated
  using (
    exists (
      select 1 from public.projects p
      where p.id = project_id and (p.is_published or (select public.is_admin()))
    )
  );

create policy "project_tech: admin tulis"
  on public.project_tech for all
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

-- project_media
create policy "project_media: publik baca"
  on public.project_media for select
  to anon, authenticated
  using (
    exists (
      select 1 from public.projects p
      where p.id = project_id and (p.is_published or (select public.is_admin()))
    )
  );

create policy "project_media: admin tulis"
  on public.project_media for all
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

-- project_members: hanya relasi project terbit dan anggota aktif
create policy "project_members: publik baca"
  on public.project_members for select
  to anon, authenticated
  using (
    (select public.is_admin())
    or (
      exists (select 1 from public.projects p where p.id = project_id and p.is_published)
      and exists (select 1 from public.team_members t where t.id = member_id and t.is_active)
    )
  );

create policy "project_members: admin tulis"
  on public.project_members for all
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

-- services
create policy "services: publik baca"
  on public.services for select
  to anon, authenticated
  using (true);

create policy "services: admin tulis"
  on public.services for all
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

-- site_settings
create policy "site_settings: publik baca"
  on public.site_settings for select
  to anon, authenticated
  using (true);

create policy "site_settings: admin tulis"
  on public.site_settings for all
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

-- contact_messages: publik hanya INSERT, admin baca/ubah/hapus
create policy "contact_messages: publik kirim"
  on public.contact_messages for insert
  to anon, authenticated
  with check (is_read = false);

create policy "contact_messages: admin baca"
  on public.contact_messages for select
  to authenticated
  using ((select public.is_admin()));

create policy "contact_messages: admin ubah"
  on public.contact_messages for update
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

create policy "contact_messages: admin hapus"
  on public.contact_messages for delete
  to authenticated
  using ((select public.is_admin()));

-- -----------------------------------------------------------------------------
-- Storage
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('team-photos', 'team-photos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/avif']),
  ('project-media', 'project-media', true, 8388608, array['image/jpeg', 'image/png', 'image/webp', 'image/avif'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy "storage: publik baca foto"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id in ('team-photos', 'project-media'));

create policy "storage: admin upload"
  on storage.objects for insert
  to authenticated
  with check (bucket_id in ('team-photos', 'project-media') and (select public.is_admin()));

create policy "storage: admin ubah"
  on storage.objects for update
  to authenticated
  using (bucket_id in ('team-photos', 'project-media') and (select public.is_admin()))
  with check (bucket_id in ('team-photos', 'project-media') and (select public.is_admin()));

create policy "storage: admin hapus"
  on storage.objects for delete
  to authenticated
  using (bucket_id in ('team-photos', 'project-media') and (select public.is_admin()));
