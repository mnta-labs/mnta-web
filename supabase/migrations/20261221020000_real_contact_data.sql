-- Idempotent update of contact and social site_settings to real MNTA data.
update public.site_settings
set value = jsonb_build_object(
  'email', 'masukkannamatimanda@gmail.com',
  'phone', '+62 896-1678-0159',
  'location', 'Surabaya, Indonesia',
  'address', 'Simo Gunung Kramat Timur, Surabaya 60255',
  'maps_url', 'https://maps.google.com/?q=Simo+Gunung+Kramat+Timur%2C+Surabaya+60255',
  'response_time', 'We usually reply within 48 hours.'
)
where key = 'contact';

update public.site_settings
set value = jsonb_build_object(
  'instagram', 'https://www.instagram.com/mnta_echoesofnusantara',
  'linkedin', 'https://www.linkedin.com/company/mnta/',
  'github', null,
  'itch', null,
  'youtube', null
)
where key = 'social';
