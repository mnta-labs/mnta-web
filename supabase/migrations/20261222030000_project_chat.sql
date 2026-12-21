-- =============================================================================
-- Migration: Team-only Project Chat (no private DMs)
-- =============================================================================

create table if not exists public.project_messages (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  author_id uuid not null references public.workspace_users (user_id) on delete cascade,
  body text not null check (char_length(body) between 1 and 4000),
  created_at timestamptz not null default now()
);

create index if not exists project_messages_project_idx
  on public.project_messages (project_id, created_at asc);

alter table public.project_messages enable row level security;

drop policy if exists "project_messages: workspace read" on public.project_messages;
create policy "project_messages: workspace read"
  on public.project_messages for select
  to authenticated
  using ((select public.is_workspace_member()));

drop policy if exists "project_messages: workspace insert" on public.project_messages;
create policy "project_messages: workspace insert"
  on public.project_messages for insert
  to authenticated
  with check ((select public.is_workspace_member()) and author_id = (select auth.uid()));

drop policy if exists "project_messages: author or pm/admin delete" on public.project_messages;
create policy "project_messages: author or pm/admin delete"
  on public.project_messages for delete
  to authenticated
  using (author_id = (select auth.uid()) or (select public.is_pm_or_admin()));

do $$
begin
  alter publication supabase_realtime add table public.project_messages;
exception
  when duplicate_object then null;
end $$;
