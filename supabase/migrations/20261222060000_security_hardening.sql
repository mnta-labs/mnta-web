-- =============================================================================
-- Migration: Security hardening (output of the security audit)
-- Safe to run more than once.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. contact_messages: no more direct public INSERT.
--    The server action now inserts with the service role after rate limiting, so
--    the REST API can no longer be used to flood the table or skip the limiter.
-- -----------------------------------------------------------------------------
drop policy if exists "contact_messages: publik kirim" on public.contact_messages;

revoke execute on function public.contact_recent_count(text, integer) from anon, authenticated;
grant execute on function public.contact_recent_count(text, integer) to service_role;

-- -----------------------------------------------------------------------------
-- 2. Storage: stop anonymous enumeration of bucket contents.
--    Public buckets still serve files through /object/public/... without any
--    SELECT policy, so the website keeps working. Listing is limited to members.
-- -----------------------------------------------------------------------------
drop policy if exists "storage: publik baca foto" on storage.objects;
drop policy if exists "storage: public read site-media" on storage.objects;
drop policy if exists "storage: public read funding-docs" on storage.objects;

drop policy if exists "storage: workspace list media" on storage.objects;
create policy "storage: workspace list media"
  on storage.objects for select
  to authenticated
  using (
    bucket_id in ('team-photos', 'project-media', 'site-media', 'funding-docs')
    and (select public.is_workspace_member())
  );

-- -----------------------------------------------------------------------------
-- 3. workspace_notifications: no spoofing / phishing links.
-- -----------------------------------------------------------------------------
update public.workspace_notifications
set link_url = '/admin/workspace'
where link_url !~ '^/admin[A-Za-z0-9/_?=&.%-]*$';

alter table public.workspace_notifications
  drop constraint if exists workspace_notifications_link_check;
alter table public.workspace_notifications
  add constraint workspace_notifications_link_check
  check (link_url ~ '^/admin[A-Za-z0-9/_?=&.%-]*$');

alter table public.workspace_notifications
  drop constraint if exists workspace_notifications_length_check;
alter table public.workspace_notifications
  add constraint workspace_notifications_length_check
  check (char_length(title) <= 400 and char_length(body) <= 800) not valid;

drop policy if exists "workspace_notifications: workspace insert" on public.workspace_notifications;
create policy "workspace_notifications: workspace insert"
  on public.workspace_notifications for insert
  to authenticated
  with check (
    (select public.is_workspace_member())
    and actor_id = (select auth.uid())
  );

-- -----------------------------------------------------------------------------
-- 4. project_documents: block javascript:/data: links (stored XSS) and spoofing.
-- -----------------------------------------------------------------------------
alter table public.project_documents
  drop constraint if exists project_documents_url_check;
alter table public.project_documents
  add constraint project_documents_url_check
  check (
    (storage_provider = 'external_link' and url ~* '^https?://')
    or (
      storage_provider = 'r2'
      and url ~ ('^projects/' || project_id::text || '/[A-Za-z0-9._-]{1,200}$')
    )
  ) not valid;

alter table public.project_documents
  drop constraint if exists project_documents_category_check;
alter table public.project_documents
  add constraint project_documents_category_check
  check (category in ('gdd', 'design', 'build', 'legal_funding', 'reference', 'general')) not valid;

alter table public.project_documents
  drop constraint if exists project_documents_notes_len_check;
alter table public.project_documents
  add constraint project_documents_notes_len_check
  check (char_length(notes) <= 1000) not valid;

drop policy if exists "project_documents: workspace insert" on public.project_documents;
create policy "project_documents: workspace insert"
  on public.project_documents for insert
  to authenticated
  with check (
    (select public.is_workspace_member())
    and uploaded_by = (select auth.uid())
  );

-- -----------------------------------------------------------------------------
-- 5. funding_deliverables.url is rendered publicly: only http(s) or site paths.
-- -----------------------------------------------------------------------------
alter table public.funding_deliverables
  drop constraint if exists funding_deliverables_url_check;
alter table public.funding_deliverables
  add constraint funding_deliverables_url_check
  check (url is null or url ~* '^https?://' or url ~ '^/[^/\\]') not valid;

-- -----------------------------------------------------------------------------
-- 6. project_issues: members cannot forge the reporter; bounded description.
-- -----------------------------------------------------------------------------
drop policy if exists "project_issues: workspace insert" on public.project_issues;
create policy "project_issues: workspace insert"
  on public.project_issues for insert
  to authenticated
  with check (
    (select public.is_workspace_member())
    and (reporter_id is null or reporter_id = (select auth.uid()))
  );

alter table public.project_issues
  drop constraint if exists project_issues_description_len;
alter table public.project_issues
  add constraint project_issues_description_len
  check (char_length(description) <= 12000) not valid;

-- -----------------------------------------------------------------------------
-- 7. Whiteboard: cap stored size (DoS guard).
-- -----------------------------------------------------------------------------
alter table public.project_whiteboards
  drop constraint if exists project_whiteboards_size_check;
alter table public.project_whiteboards
  add constraint project_whiteboards_size_check
  check (pg_column_size(snapshot_data) <= 4000000) not valid;

-- -----------------------------------------------------------------------------
-- 8. Self-service profile RPC: validate name and avatar path.
--    An absolute URL as avatar_path would be rendered on the public team page.
-- -----------------------------------------------------------------------------
create or replace function public.update_my_workspace_profile(
  p_full_name text,
  p_avatar_path text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := trim(coalesce(p_full_name, ''));
begin
  if not (select public.is_workspace_member()) then
    raise exception 'Unauthorized';
  end if;

  if char_length(v_name) < 2 or char_length(v_name) > 120 then
    raise exception 'Full name must be between 2 and 120 characters';
  end if;

  if p_avatar_path is not null and (
    p_avatar_path !~ '^[A-Za-z0-9][A-Za-z0-9._/-]{0,199}$'
    or p_avatar_path like '%..%'
  ) then
    raise exception 'Invalid avatar path';
  end if;

  update public.workspace_users
  set
    full_name = v_name,
    avatar_path = coalesce(p_avatar_path, avatar_path)
  where user_id = (select auth.uid());
end;
$$;

revoke all on function public.update_my_workspace_profile(text, text) from public;
grant execute on function public.update_my_workspace_profile(text, text) to authenticated;

-- -----------------------------------------------------------------------------
-- 9. Funding child tables: public SELECT requires parent funding_programs.is_public = true
-- -----------------------------------------------------------------------------
drop policy if exists "funding_budget_items: publik baca" on public.funding_budget_items;
create policy "funding_budget_items: publik baca"
  on public.funding_budget_items for select
  to anon, authenticated
  using (
    is_public = true
    and exists (
      select 1 from public.funding_programs p
      where p.id = program_id and p.is_public = true
    )
  );

drop policy if exists "funding_milestones: publik baca" on public.funding_milestones;
create policy "funding_milestones: publik baca"
  on public.funding_milestones for select
  to anon, authenticated
  using (
    is_public = true
    and exists (
      select 1 from public.funding_programs p
      where p.id = program_id and p.is_public = true
    )
  );

drop policy if exists "funding_deliverables: publik baca" on public.funding_deliverables;
create policy "funding_deliverables: publik baca"
  on public.funding_deliverables for select
  to anon, authenticated
  using (
    is_public = true
    and exists (
      select 1 from public.funding_programs p
      where p.id = program_id and p.is_public = true
    )
  );

drop policy if exists "funding_updates: publik baca" on public.funding_updates;
create policy "funding_updates: publik baca"
  on public.funding_updates for select
  to anon, authenticated
  using (
    is_public = true
    and exists (
      select 1 from public.funding_programs p
      where p.id = program_id and p.is_public = true
    )
  );

drop policy if exists "funding_documents: publik baca" on public.funding_documents;
create policy "funding_documents: publik baca"
  on public.funding_documents for select
  to anon, authenticated
  using (
    is_public = true
    and exists (
      select 1 from public.funding_programs p
      where p.id = program_id and p.is_public = true
    )
  );
