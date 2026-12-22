-- =============================================================================
-- Migration: Marketing Content Calendar (/admin/content-calendar)
-- =============================================================================

create table if not exists public.content_calendar_items (
  id uuid primary key default gen_random_uuid(),
  project_id uuid references public.projects (id) on delete set null,
  title text not null check (char_length(title) between 1 and 200),
  platform text not null default 'instagram' check (
    platform in ('instagram', 'tiktok', 'youtube', 'linkedin', 'x', 'threads', 'discord', 'blog')
  ),
  content_format text not null default 'reel' check (
    content_format in ('reel', 'carousel', 'post', 'story', 'short', 'video', 'article', 'thread')
  ),
  status text not null default 'idea' check (
    status in ('idea', 'scripting', 'designing', 'in_review', 'scheduled', 'published')
  ),
  scheduled_date date not null,
  scheduled_time text,
  campaign_name text not null default '',
  hook_or_caption text not null default '',
  hashtags text not null default '',
  cta_link text,
  asset_url text,
  pic_id uuid references public.workspace_users (user_id) on delete set null,
  created_by uuid references public.workspace_users (user_id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists content_calendar_date_idx
  on public.content_calendar_items (scheduled_date asc);
create index if not exists content_calendar_status_idx
  on public.content_calendar_items (status, scheduled_date asc);

alter table public.content_calendar_items enable row level security;

drop policy if exists "content_calendar: workspace read" on public.content_calendar_items;
create policy "content_calendar: workspace read"
  on public.content_calendar_items for select
  to authenticated
  using ((select public.is_workspace_member()));

drop policy if exists "content_calendar: workspace insert" on public.content_calendar_items;
create policy "content_calendar: workspace insert"
  on public.content_calendar_items for insert
  to authenticated
  with check (
    (select public.is_workspace_member())
    and (created_by is null or created_by = (select auth.uid()))
  );

drop policy if exists "content_calendar: workspace update" on public.content_calendar_items;
create policy "content_calendar: workspace update"
  on public.content_calendar_items for update
  to authenticated
  using ((select public.is_workspace_member()))
  with check ((select public.is_workspace_member()));

drop policy if exists "content_calendar: creator or pm/admin delete" on public.content_calendar_items;
create policy "content_calendar: creator or pm/admin delete"
  on public.content_calendar_items for delete
  to authenticated
  using (created_by = (select auth.uid()) or (select public.is_pm_or_admin()));
