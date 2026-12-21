-- =============================================================================
-- Migration: Plane-style Project Management Workspace, RBAC (admin/pm/member),
-- First-Login Password Change, and Funding Transparency Integration.
-- =============================================================================

-- 1. Roles enum
do $$
begin
  if not exists (select 1 from pg_type where typname = 'workspace_role') then
    create type public.workspace_role as enum ('admin', 'pm', 'member');
  end if;
  if not exists (select 1 from pg_type where typname = 'issue_state') then
    create type public.issue_state as enum ('backlog', 'todo', 'in_progress', 'in_review', 'done', 'cancelled');
  end if;
  if not exists (select 1 from pg_type where typname = 'issue_priority') then
    create type public.issue_priority as enum ('urgent', 'high', 'medium', 'low', 'none');
  end if;
end $$;

-- 2. Workspace Users (RBAC + forced password change flag)
create table if not exists public.workspace_users (
  user_id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  full_name text not null default '',
  role public.workspace_role not null default 'member',
  team_member_id uuid references public.team_members (id) on delete set null,
  must_change_password boolean not null default true,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists workspace_users_role_idx on public.workspace_users (role, is_active);

-- Backfill existing admin_users into workspace_users
insert into public.workspace_users (user_id, email, full_name, role, must_change_password, is_active)
select
  a.user_id,
  coalesce(u.email, 'admin@mnta.studio'),
  coalesce(u.raw_user_meta_data->>'full_name', split_part(coalesce(u.email, 'admin'), '@', 1)),
  'admin'::public.workspace_role,
  false,
  true
from public.admin_users a
join auth.users u on u.id = a.user_id
on conflict (user_id) do update
  set role = 'admin'::public.workspace_role,
      is_active = true;

-- 3. Role helper functions (security definer)
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.workspace_users w
    where w.user_id = (select auth.uid())
      and w.role = 'admin'
      and w.is_active = true
  )
  or exists (
    select 1 from public.admin_users a
    where a.user_id = (select auth.uid())
      and not exists (select 1 from public.workspace_users w2 where w2.user_id = a.user_id)
  );
$$;

create or replace function public.is_workspace_member()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.workspace_users w
    where w.user_id = (select auth.uid())
      and w.is_active = true
  )
  or (select public.is_admin());
$$;

create or replace function public.is_pm_or_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.workspace_users w
    where w.user_id = (select auth.uid())
      and w.role in ('admin', 'pm')
      and w.is_active = true
  )
  or (select public.is_admin());
$$;

create or replace function public.get_my_workspace_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select w.role::text from public.workspace_users w where w.user_id = (select auth.uid()) and w.is_active = true),
    case when (select public.is_admin()) then 'admin' else null end
  );
$$;

revoke all on function public.is_workspace_member() from public;
grant execute on function public.is_workspace_member() to authenticated;

revoke all on function public.is_pm_or_admin() from public;
grant execute on function public.is_pm_or_admin() to authenticated;

revoke all on function public.get_my_workspace_role() from public;
grant execute on function public.get_my_workspace_role() to authenticated;

-- Allow a logged-in user to clear their own must_change_password flag after changing password
create or replace function public.complete_initial_password_change()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.workspace_users
  set must_change_password = false
  where user_id = (select auth.uid());
end;
$$;

revoke all on function public.complete_initial_password_change() from public;
grant execute on function public.complete_initial_password_change() to authenticated;

-- RLS on workspace_users
alter table public.workspace_users enable row level security;

drop policy if exists "workspace_users: member read" on public.workspace_users;
create policy "workspace_users: member read"
  on public.workspace_users for select
  to authenticated
  using ((select public.is_workspace_member()));

drop policy if exists "workspace_users: admin write" on public.workspace_users;
create policy "workspace_users: admin write"
  on public.workspace_users for all
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

-- 4. Extend projects & funding_programs to link cleanly
alter table public.projects
  add column if not exists project_key text;

update public.projects
set project_key = upper(regexp_replace(left(slug, 4), '[^a-zA-Z0-9]', '', 'g'))
where project_key is null;

alter table public.funding_programs
  add column if not exists project_id uuid references public.projects (id) on delete set null;

create index if not exists funding_programs_project_idx on public.funding_programs (project_id);

-- Auto-link Echoes of Nusantara if both exist
update public.funding_programs fp
set project_id = p.id
from public.projects p
where fp.project_id is null
  and (p.slug = 'echoes-of-nusantara' or lower(fp.project_name) = lower(p.title));

-- 5. Plane-style Project Issues
create table if not exists public.project_issues (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  sequence_id integer not null default 1,
  title text not null check (char_length(title) between 1 and 240),
  description text not null default '',
  state public.issue_state not null default 'backlog',
  priority public.issue_priority not null default 'none',
  assignee_id uuid references public.workspace_users (user_id) on delete set null,
  reporter_id uuid references public.workspace_users (user_id) on delete set null,
  milestone_id uuid references public.funding_milestones (id) on delete set null,
  deliverable_id uuid references public.funding_deliverables (id) on delete set null,
  labels text[] not null default '{}',
  due_date date,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (project_id, sequence_id)
);

create index if not exists project_issues_project_state_idx on public.project_issues (project_id, state, sort_order);
create index if not exists project_issues_assignee_idx on public.project_issues (assignee_id, state);
create index if not exists project_issues_milestone_idx on public.project_issues (milestone_id);

create or replace function public.project_issues_before_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_next integer;
begin
  select coalesce(max(sequence_id), 0) + 1
  into v_next
  from public.project_issues
  where project_id = new.project_id;

  new.sequence_id := v_next;
  new.updated_at := now();
  return new;
end;
$$;

create or replace function public.project_issues_before_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_project_issues_insert on public.project_issues;
create trigger trg_project_issues_insert
  before insert on public.project_issues
  for each row execute function public.project_issues_before_insert();

drop trigger if exists trg_project_issues_update on public.project_issues;
create trigger trg_project_issues_update
  before update on public.project_issues
  for each row execute function public.project_issues_before_update();

-- 6. Issue Comments
create table if not exists public.issue_comments (
  id uuid primary key default gen_random_uuid(),
  issue_id uuid not null references public.project_issues (id) on delete cascade,
  author_id uuid not null references public.workspace_users (user_id) on delete cascade,
  body text not null check (char_length(body) between 1 and 4000),
  created_at timestamptz not null default now()
);

create index if not exists issue_comments_issue_idx on public.issue_comments (issue_id, created_at asc);

-- RLS for project_issues & issue_comments
alter table public.project_issues enable row level security;
alter table public.issue_comments enable row level security;

drop policy if exists "project_issues: workspace read" on public.project_issues;
create policy "project_issues: workspace read"
  on public.project_issues for select
  to authenticated
  using ((select public.is_workspace_member()));

drop policy if exists "project_issues: workspace insert" on public.project_issues;
create policy "project_issues: workspace insert"
  on public.project_issues for insert
  to authenticated
  with check ((select public.is_workspace_member()));

drop policy if exists "project_issues: workspace update" on public.project_issues;
create policy "project_issues: workspace update"
  on public.project_issues for update
  to authenticated
  using ((select public.is_workspace_member()))
  with check ((select public.is_workspace_member()));

drop policy if exists "project_issues: pm/admin or reporter delete" on public.project_issues;
create policy "project_issues: pm/admin or reporter delete"
  on public.project_issues for delete
  to authenticated
  using ((select public.is_pm_or_admin()) or reporter_id = (select auth.uid()));

drop policy if exists "issue_comments: workspace read" on public.issue_comments;
create policy "issue_comments: workspace read"
  on public.issue_comments for select
  to authenticated
  using ((select public.is_workspace_member()));

drop policy if exists "issue_comments: workspace insert" on public.issue_comments;
create policy "issue_comments: workspace insert"
  on public.issue_comments for insert
  to authenticated
  with check ((select public.is_workspace_member()) and author_id = (select auth.uid()));

drop policy if exists "issue_comments: author or admin delete" on public.issue_comments;
create policy "issue_comments: author or admin delete"
  on public.issue_comments for delete
  to authenticated
  using (author_id = (select auth.uid()) or (select public.is_admin()));

-- 7. Allow PMs to manage projects, milestones, deliverables, and funding updates
drop policy if exists "projects: pm/admin read" on public.projects;
create policy "projects: pm/admin read"
  on public.projects for select
  to authenticated
  using ((select public.is_workspace_member()));

drop policy if exists "projects: pm update" on public.projects;
create policy "projects: pm update"
  on public.projects for update
  to authenticated
  using ((select public.is_pm_or_admin()))
  with check ((select public.is_pm_or_admin()));

drop policy if exists "funding_programs: workspace read" on public.funding_programs;
create policy "funding_programs: workspace read"
  on public.funding_programs for select
  to authenticated
  using ((select public.is_workspace_member()));

drop policy if exists "funding_budget_items: workspace read" on public.funding_budget_items;
create policy "funding_budget_items: workspace read"
  on public.funding_budget_items for select
  to authenticated
  using ((select public.is_workspace_member()));

drop policy if exists "funding_milestones: workspace read" on public.funding_milestones;
create policy "funding_milestones: workspace read"
  on public.funding_milestones for select
  to authenticated
  using ((select public.is_workspace_member()));

drop policy if exists "funding_milestones: pm write" on public.funding_milestones;
create policy "funding_milestones: pm write"
  on public.funding_milestones for all
  to authenticated
  using ((select public.is_pm_or_admin()))
  with check ((select public.is_pm_or_admin()));

drop policy if exists "funding_deliverables: workspace read" on public.funding_deliverables;
create policy "funding_deliverables: workspace read"
  on public.funding_deliverables for select
  to authenticated
  using ((select public.is_workspace_member()));

drop policy if exists "funding_deliverables: pm write" on public.funding_deliverables;
create policy "funding_deliverables: pm write"
  on public.funding_deliverables for all
  to authenticated
  using ((select public.is_pm_or_admin()))
  with check ((select public.is_pm_or_admin()));

drop policy if exists "funding_updates: workspace read" on public.funding_updates;
create policy "funding_updates: workspace read"
  on public.funding_updates for select
  to authenticated
  using ((select public.is_workspace_member()));

drop policy if exists "funding_updates: pm write" on public.funding_updates;
create policy "funding_updates: pm write"
  on public.funding_updates for all
  to authenticated
  using ((select public.is_pm_or_admin()))
  with check ((select public.is_pm_or_admin()));

drop policy if exists "funding_documents: workspace read" on public.funding_documents;
create policy "funding_documents: workspace read"
  on public.funding_documents for select
  to authenticated
  using ((select public.is_workspace_member()));

-- Allow PMs to upload update photos to funding-docs
drop policy if exists "storage: pm upload funding-docs" on storage.objects;
create policy "storage: pm upload funding-docs"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'funding-docs' and (select public.is_pm_or_admin()));
