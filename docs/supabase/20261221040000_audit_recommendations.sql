-- =============================================================================
-- Proposed Audit Hardening Script (DO NOT AUTO-EXECUTE WITHOUT REVIEW)
-- Addresses findings from SUPABASE_AUDIT.md:
--   1. Enforce funding_programs date sanity (end_date >= start_date).
--   2. Automatically bump funding_programs.updated_at on child/parent changes.
--   3. Tighten funding_* child RLS SELECT policies to require parent is_public = true.
-- =============================================================================

-- 1. Date range check on funding_programs
alter table public.funding_programs
  drop constraint if exists funding_programs_dates_check;

alter table public.funding_programs
  add constraint funding_programs_dates_check
  check (end_date >= start_date);

-- 2. Auto-update funding_programs.updated_at
create or replace function public.touch_funding_program_updated_at()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_program_id uuid;
begin
  if tg_table_name = 'funding_programs' then
    new.updated_at := now();
    return new;
  end if;

  v_program_id := coalesce(new.program_id, old.program_id);
  if v_program_id is not null then
    update public.funding_programs
    set updated_at = now()
    where id = v_program_id;
  end if;

  return coalesce(new, old);
end;
$$;

drop trigger if exists trg_funding_programs_updated_at on public.funding_programs;
create trigger trg_funding_programs_updated_at
  before update on public.funding_programs
  for each row execute function public.touch_funding_program_updated_at();

drop trigger if exists trg_funding_budget_items_touch on public.funding_budget_items;
create trigger trg_funding_budget_items_touch
  after insert or update or delete on public.funding_budget_items
  for each row execute function public.touch_funding_program_updated_at();

drop trigger if exists trg_funding_milestones_touch on public.funding_milestones;
create trigger trg_funding_milestones_touch
  after insert or update or delete on public.funding_milestones
  for each row execute function public.touch_funding_program_updated_at();

drop trigger if exists trg_funding_deliverables_touch on public.funding_deliverables;
create trigger trg_funding_deliverables_touch
  after insert or update or delete on public.funding_deliverables
  for each row execute function public.touch_funding_program_updated_at();

drop trigger if exists trg_funding_updates_touch on public.funding_updates;
create trigger trg_funding_updates_touch
  after insert or update or delete on public.funding_updates
  for each row execute function public.touch_funding_program_updated_at();

drop trigger if exists trg_funding_documents_touch on public.funding_documents;
create trigger trg_funding_documents_touch
  after insert or update or delete on public.funding_documents
  for each row execute function public.touch_funding_program_updated_at();

-- 3. Tighten public SELECT RLS on funding child tables so hiding the parent
--    funding_program (is_public = false) also hides all child rows from anon/public.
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
