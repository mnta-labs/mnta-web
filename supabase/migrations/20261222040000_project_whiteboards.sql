-- =============================================================================
-- Migration: Project Whiteboard (vector strokes JSONB + Realtime)
-- =============================================================================

create table if not exists public.project_whiteboards (
  project_id uuid primary key references public.projects (id) on delete cascade,
  snapshot_data jsonb not null default '[]'::jsonb,
  updated_by uuid references public.workspace_users (user_id) on delete set null,
  updated_at timestamptz not null default now()
);

alter table public.project_whiteboards enable row level security;

drop policy if exists "project_whiteboards: workspace read" on public.project_whiteboards;
create policy "project_whiteboards: workspace read"
  on public.project_whiteboards for select
  to authenticated
  using ((select public.is_workspace_member()));

drop policy if exists "project_whiteboards: workspace write" on public.project_whiteboards;
create policy "project_whiteboards: workspace write"
  on public.project_whiteboards for all
  to authenticated
  using ((select public.is_workspace_member()))
  with check ((select public.is_workspace_member()));

do $$
begin
  alter publication supabase_realtime add table public.project_whiteboards;
exception
  when duplicate_object then null;
end $$;
