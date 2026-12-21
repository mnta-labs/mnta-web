-- =============================================================================
-- Migration: add public-read / admin-write "site-media" bucket for hero,
-- about, services, and footer-band photography managed via /admin/images.
-- =============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'site-media',
  'site-media',
  true,
  10485760,
  array['image/jpeg', 'image/png', 'image/webp', 'image/avif']
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy "storage: public read site-media"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'site-media');

create policy "storage: admin upload site-media"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'site-media' and (select public.is_admin()));

create policy "storage: admin update site-media"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'site-media' and (select public.is_admin()))
  with check (bucket_id = 'site-media' and (select public.is_admin()));

create policy "storage: admin delete site-media"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'site-media' and (select public.is_admin()));
