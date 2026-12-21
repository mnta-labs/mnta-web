-- =============================================================================
-- Migration: Multi-Assignee Issues (assignee_ids uuid[]) & Workspace Notifications
-- =============================================================================

-- 1. Multi-assignee array on project_issues
alter table public.project_issues
  add column if not exists assignee_ids uuid[] not null default '{}';

update public.project_issues
set assignee_ids = array[assignee_id]
where assignee_id is not null
  and (assignee_ids is null or array_length(assignee_ids, 1) is null);

create index if not exists project_issues_assignee_ids_gin_idx
  on public.project_issues using gin (assignee_ids);

-- 2. Workspace Notifications
create table if not exists public.workspace_notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.workspace_users (user_id) on delete cascade,
  actor_id uuid references public.workspace_users (user_id) on delete set null,
  project_id uuid references public.projects (id) on delete cascade,
  type text not null,
  title text not null,
  body text not null default '',
  link_url text not null default '/admin/workspace',
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists workspace_notifications_recipient_idx
  on public.workspace_notifications (recipient_id, is_read, created_at desc);

alter table public.workspace_notifications enable row level security;

drop policy if exists "workspace_notifications: recipient read" on public.workspace_notifications;
create policy "workspace_notifications: recipient read"
  on public.workspace_notifications for select
  to authenticated
  using (recipient_id = (select auth.uid()));

drop policy if exists "workspace_notifications: recipient update" on public.workspace_notifications;
create policy "workspace_notifications: recipient update"
  on public.workspace_notifications for update
  to authenticated
  using (recipient_id = (select auth.uid()))
  with check (recipient_id = (select auth.uid()));

drop policy if exists "workspace_notifications: workspace insert" on public.workspace_notifications;
create policy "workspace_notifications: workspace insert"
  on public.workspace_notifications for insert
  to authenticated
  with check ((select public.is_workspace_member()));

do $$
begin
  alter publication supabase_realtime add table public.workspace_notifications;
exception
  when duplicate_object then null;
end $$;
