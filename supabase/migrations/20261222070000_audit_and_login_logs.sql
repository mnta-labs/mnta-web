-- =============================================================================
-- Migration: Admin Security — Login Device/Location History & System Audit Logs
-- =============================================================================

-- 1. Login History (Devices, IP, Vercel Geo Location)
create table if not exists public.workspace_login_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.workspace_users (user_id) on delete cascade,
  email text not null,
  role text not null default 'member',
  login_method text not null default 'password',
  ip_address text not null default 'unknown',
  location text not null default 'Unknown',
  device text not null default 'Unknown device',
  user_agent text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists workspace_login_logs_created_idx
  on public.workspace_login_logs (created_at desc);
create index if not exists workspace_login_logs_user_idx
  on public.workspace_login_logs (user_id, created_at desc);

alter table public.workspace_login_logs enable row level security;

drop policy if exists "workspace_login_logs: admin read" on public.workspace_login_logs;
create policy "workspace_login_logs: admin read"
  on public.workspace_login_logs for select
  to authenticated
  using ((select public.is_admin()));

drop policy if exists "workspace_login_logs: self insert" on public.workspace_login_logs;
create policy "workspace_login_logs: self insert"
  on public.workspace_login_logs for insert
  to authenticated
  with check ((select public.is_workspace_member()) and user_id = (select auth.uid()));

-- 2. System-Wide Audit Logs
create table if not exists public.workspace_audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.workspace_users (user_id) on delete set null,
  actor_email text not null default '',
  actor_name text not null default '',
  actor_role text not null default '',
  action text not null,
  entity_type text not null,
  entity_id text,
  summary text not null,
  metadata jsonb not null default '{}'::jsonb,
  ip_address text not null default 'unknown',
  created_at timestamptz not null default now()
);

create index if not exists workspace_audit_logs_created_idx
  on public.workspace_audit_logs (created_at desc);
create index if not exists workspace_audit_logs_entity_idx
  on public.workspace_audit_logs (entity_type, created_at desc);

alter table public.workspace_audit_logs enable row level security;

drop policy if exists "workspace_audit_logs: admin read" on public.workspace_audit_logs;
create policy "workspace_audit_logs: admin read"
  on public.workspace_audit_logs for select
  to authenticated
  using ((select public.is_admin()));

drop policy if exists "workspace_audit_logs: member insert" on public.workspace_audit_logs;
create policy "workspace_audit_logs: member insert"
  on public.workspace_audit_logs for insert
  to authenticated
  with check ((select public.is_workspace_member()) and (actor_id is null or actor_id = (select auth.uid())));
