-- =============================================================================
-- Jadikan user sebagai admin. Jalankan di Supabase SQL Editor SETELAH user
-- dibuat di Authentication > Users. Ganti email di bawah.
-- =============================================================================
insert into public.admin_users (user_id)
select id from auth.users where email = 'admin@mnta.id'
on conflict (user_id) do nothing;

-- Cek hasil:
-- select u.email, a.created_at from public.admin_users a join auth.users u on u.id = a.user_id;
