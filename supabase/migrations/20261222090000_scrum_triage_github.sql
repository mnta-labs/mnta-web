-- =============================================================================
-- Migration: Scrum Sprints, Issue Types (Top-level Planning, Incident Response,
-- Development Request, Bug Tracking), and GitHub Repo Linking.
-- =============================================================================

-- 1. Sprints table
create table if not exists public.project_sprints (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  goal text not null default '',
  start_date date not null,
  end_date date not null,
  status text not null default 'planned' check (status in ('planned', 'active', 'completed')),
  created_at timestamptz not null default now(),
  check (end_date >= start_date)
);

create index if not exists project_sprints_project_idx
  on public.project_sprints (project_id, start_date desc);

alter table public.project_sprints enable row level security;

drop policy if exists "project_sprints: workspace read" on public.project_sprints;
create policy "project_sprints: workspace read"
  on public.project_sprints for select
  to authenticated
  using ((select public.is_workspace_member()));

drop policy if exists "project_sprints: workspace write" on public.project_sprints;
create policy "project_sprints: workspace write"
  on public.project_sprints for all
  to authenticated
  using ((select public.is_pm_or_admin()))
  with check ((select public.is_pm_or_admin()));

-- 2. GitHub repo column on projects
alter table public.projects
  add column if not exists github_repo text;

-- 3. Issue Type, Severity, Story Points, Sprint, and GitHub Issue URL on project_issues
alter table public.project_issues
  add column if not exists issue_type text not null default 'task',
  add column if not exists severity text,
  add column if not exists story_points integer not null default 0,
  add column if not exists sprint_id uuid references public.project_sprints (id) on delete set null,
  add column if not exists github_issue_url text;

alter table public.project_issues
  drop constraint if exists project_issues_type_check;
alter table public.project_issues
  add constraint project_issues_type_check
  check (issue_type in ('task', 'epic', 'incident', 'dev_request', 'bug'));

alter table public.project_issues
  drop constraint if exists project_issues_severity_check;
alter table public.project_issues
  add constraint project_issues_severity_check
  check (severity is null or severity in ('sev1', 'sev2', 'sev3', 'sev4'));

alter table public.project_issues
  drop constraint if exists project_issues_points_check;
alter table public.project_issues
  add constraint project_issues_points_check
  check (story_points >= 0 and story_points <= 100);

create index if not exists project_issues_sprint_idx on public.project_issues (sprint_id);
create index if not exists project_issues_type_idx on public.project_issues (project_id, issue_type);
