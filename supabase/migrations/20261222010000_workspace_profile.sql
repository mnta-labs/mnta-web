-- =============================================================================
-- Migration: Self-service Workspace Profile (avatar_path + secure RPC)
-- =============================================================================

alter table public.workspace_users
  add column if not exists avatar_path text;

-- Backfill full_name and avatar_path from linked team_members if empty
update public.workspace_users w
set
  full_name = case when coalesce(w.full_name, '') = '' then t.name else w.full_name end,
  avatar_path = coalesce(w.avatar_path, t.photo_path)
from public.team_members t
where w.team_member_id = t.id;

-- Secure RPC so any workspace member can update ONLY their own name & avatar_path
-- without being able to escalate role or is_active.
create or replace function public.update_my_workspace_profile(
  p_full_name text,
  p_avatar_path text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (select public.is_workspace_member()) then
    raise exception 'Unauthorized';
  end if;

  update public.workspace_users
  set
    full_name = trim(p_full_name),
    avatar_path = coalesce(p_avatar_path, avatar_path)
  where user_id = (select auth.uid());
end;
$$;

revoke all on function public.update_my_workspace_profile(text, text) from public;
grant execute on function public.update_my_workspace_profile(text, text) to authenticated;

-- Allow workspace members to upload their own avatar under avatars/<uid>-* in team-photos
drop policy if exists "storage: member upload own avatar" on storage.objects;
create policy "storage: member upload own avatar"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'team-photos'
    and (select public.is_workspace_member())
    and name like ('avatars/' || (select auth.uid())::text || '-%')
  );
