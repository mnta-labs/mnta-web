-- =============================================================================
-- MNTA seed data (English). Replace placeholders via /admin before launch.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- site_settings
-- -----------------------------------------------------------------------------
insert into public.site_settings (key, value) values
(
  'hero',
  jsonb_build_object(
    'headline', 'Games and software built in Surabaya.',
    'description', 'A small studio shipping PC games, web applications, and internal tools from first sketch to release.'
  )
),
(
  'about',
  jsonb_build_object(
    'founded_year', 2025,
    'paragraphs', jsonb_build_array(
      'MNTA started in 2025 in Surabaya as a small group of developers and artists building games for competitions. Today we split our time between original games and client software.',
      'We take on problems with clear local context: Indonesian folklore on PC, offline-first point-of-sale tools for corner shops, and queue systems for community clinics.',
      'We prototype fast, test with real users, clean up the rough edges, and ship. Clients get the full source code and assets with zero vendor lock-in.'
    )
  )
),
(
  'contact',
  jsonb_build_object(
    'email', 'masukkannamatimanda@gmail.com',
    'phone', '+62 896-1678-0159',
    'location', 'Surabaya, Indonesia',
    'address', 'Simo Gunung Kramat Timur, Surabaya 60255',
    'maps_url', 'https://maps.google.com/?q=Simo+Gunung+Kramat+Timur%2C+Surabaya+60255',
    'response_time', 'We usually reply within 48 hours.'
  )
),
(
  'social',
  jsonb_build_object(
    'instagram', 'https://www.instagram.com/mnta_echoesofnusantara',
    'linkedin', 'https://www.linkedin.com/company/mnta/',
    'github', null,
    'itch', null,
    'youtube', null
  )
),
(
  'images',
  jsonb_build_object(
    'hero_path', null,
    'hero_alt', 'MNTA studio team working in Surabaya',
    'about_primary_path', null,
    'about_primary_alt', 'MNTA studio workspace and team collaboration',
    'about_secondary_path', null,
    'about_secondary_alt', 'Close-up of hardware and development desk at MNTA',
    'services_game_path', null,
    'services_game_alt', 'Game development production at MNTA',
    'services_software_path', null,
    'services_software_alt', 'Software engineering and interface work at MNTA',
    'footer_band_path', null,
    'footer_band_alt', 'MNTA team in Surabaya'
  )
)
on conflict (key) do update set value = excluded.value;

-- -----------------------------------------------------------------------------
-- services
-- -----------------------------------------------------------------------------
insert into public.services ("group", title, description, sort_order) values
('game', 'Prototyping & Game Design', 'From a one-page concept to a playable vertical slice in 4-6 weeks for pitching, grants, or early playtesting.', 1),
('game', 'PC & Mobile Production', 'Full production in Unity or Godot: gameplay systems, UI, audio integration, and release builds for Steam, itch.io, and mobile stores.', 2),
('game', '3D Art & Environments', 'Character and environment modeling, PBR texturing, and lighting with deep reference to Nusantara architecture and craft.', 3),
('game', 'Optimization & Porting', 'Frame-rate tuning for mid-range hardware and porting existing builds across desktop and mobile targets.', 4),
('software', 'Web Applications', 'Company sites, client portals, and full-stack web apps built with Next.js, TypeScript, and PostgreSQL.', 1),
('software', 'Mobile Applications', 'Cross-platform Android and iOS apps in Flutter, including offline-first storage and background sync.', 2),
('software', 'Internal Tools & Dashboards', 'Point-of-sale, inventory, and queue systems that replace manual paper logs and brittle spreadsheets.', 3),
('software', 'Ongoing Maintenance', 'Monthly security updates, bug fixes, and small feature iterations for systems already in production.', 4);

-- -----------------------------------------------------------------------------
-- team_members (8 placeholder members — replace via /admin/tim)
-- -----------------------------------------------------------------------------
insert into public.team_members (slug, name, role, bio, linkedin_url, github_url, instagram_url, sort_order) values
('raka-pradipta', 'Raka Pradipta', 'Founder, Creative Director',
 'Leads creative direction and narrative systems. Background in traditional Javanese puppetry, now writing game design documents.',
 null, null, null, 1),
('nadia-kusumawardani', 'Nadia Kusumawardani', 'Lead UI/UX Designer',
 'Designs interfaces for games and web tools. Prefers clear labels and predictable states over decorative motion.',
 null, null, null, 2),
('bagas-adinegoro', 'Bagas Adinegoro', 'Game Programmer',
 'Builds core gameplay and editor tooling in Unity and C#. Focuses on clean state machines and frame-time budgets.',
 null, null, null, 3),
('tirta-mahendra', 'Tirta Mahendra', '3D Artist',
 'Models characters and environments. Specializes in stylized Javanese architecture and PBR material pipelines.',
 null, null, null, 4),
('salsabila-putri', 'Salsabila Putri', 'Product Designer',
 'Runs field interviews, usability tests, and Figma prototypes for client software and game HUDs.',
 null, null, null, 5),
('dimas-wicaksono', 'Dimas Wicaksono', 'Full-stack Developer',
 'Builds web applications with Next.js, Supabase, and Postgres. Cares about readable migrations and strict types.',
 null, null, null, 6),
('anisa-larasati', 'Anisa Larasati', 'Mobile Developer',
 'Ships Flutter apps built for unreliable connections. Once tested a warung POS app offline for a full week.',
 null, null, null, 7),
('fajar-setiawan', 'Fajar Setiawan', 'Sound Designer',
 'Records and mixes adaptive audio for games, from live gamelan ensembles to spatial foley.',
 null, null, null, 8);

-- -----------------------------------------------------------------------------
-- projects (3 ongoing, 3 completed)
-- -----------------------------------------------------------------------------
insert into public.projects (slug, title, category, status, year, summary, description, progress, links, is_published, sort_order) values
(
  'echoes-of-nusantara', 'Echoes of Nusantara', 'game', 'ongoing', 2025,
  'A 3D supernatural adventure for PC. Players cross between the physical and spiritual worlds of Java via the Dwi Loka system.',
  E'You play as Sari Dewi, an anthropology student who returns to Desa Bayang in Central Java to restore spiritual balance.\n\nInstead of combat, the game uses ritual gestures, negotiation, and environmental puzzles to communicate with figures from Javanese folklore. Spoken dialogue is recorded in Javanese with English subtitles and an in-game glossary.\n\nWe are currently finishing the Grandmother House vertical slice and refining the shader transition between worlds.',
  45,
  '[]'::jsonb,
  true, 1
),
(
  'radar-ai', 'Radar AI', 'software', 'ongoing', 2026,
  'A research prototype assisting review of brain CT scans. Not for clinical use and does not replace a qualified clinician.',
  E'Radar AI is a research interface that highlights regions of interest on brain CT studies for secondary review.\n\nOur work focuses on how model outputs are presented so reviewers can inspect slices quickly and dismiss false positives without friction. Strictly a research prototype, not a medical device.',
  30,
  '[]'::jsonb,
  true, 2
),
(
  'project-sky', 'Project Sky', 'software', 'ongoing', 2026,
  'Telemetry firmware and ground-station software for mini rockets. Altitude, velocity, and orientation stream live during launch.',
  E'Project Sky began after our test rockets kept landing out of sight with zero flight data. We built ESP32 telemetry firmware and a browser-based ground station that plots flight curves in real time.\n\nEvery launch is logged for post-flight review. The next milestone adds LoRa GPS recovery tracking.',
  60,
  '[]'::jsonb,
  true, 3
),
(
  'lapak-pos', 'Lapak POS', 'software', 'completed', 2025,
  'Offline-first point-of-sale app for neighborhood grocery shops. Keeps running without signal and syncs when back online.',
  E'Built for 14 neighborhood shops in Sidoarjo dealing with unstable mobile data. Cashiers record sales, print Bluetooth receipts, and check stock entirely offline.\n\nShop owners view daily summaries from their phones once records sync automatically in the background.',
  100,
  '[]'::jsonb,
  true, 4
),
(
  'pasar-malam-rush', 'Pasar Malam Rush', 'game', 'completed', 2025,
  'Casual mobile game about running a night-market food stall. Serve orders, manage queues, and keep the grill steady.',
  E'Shipped to Android in 10 weeks by a four-person team. Players manage a street-food stall from dusk until midnight with dishes and regulars inspired by Surabaya night markets.\n\nBuilt to run smoothly at 60 fps on entry-level Android devices.',
  100,
  '[]'::jsonb,
  true, 5
),
(
  'antre-puskesmas', 'Antre', 'software', 'completed', 2025,
  'Digital queue system for community health clinics. Patients take numbers on their phone; staff call them from one dashboard.',
  E'Replaced paper ticket books and manual shout-outs at two local clinics. Includes mobile ticket issue, a waiting-room display view, and per-department nurse controls.\n\nPiloted for three months before full daily adoption.',
  100,
  '[]'::jsonb,
  true, 6
);

-- -----------------------------------------------------------------------------
-- project_tech
-- -----------------------------------------------------------------------------
insert into public.project_tech (project_id, label)
select p.id, t.label
from (values
  ('echoes-of-nusantara', 'Unity 6'),
  ('echoes-of-nusantara', 'HDRP'),
  ('echoes-of-nusantara', 'C#'),
  ('echoes-of-nusantara', 'Blender'),
  ('echoes-of-nusantara', 'FMOD'),
  ('radar-ai', 'Python'),
  ('radar-ai', 'PyTorch'),
  ('radar-ai', 'FastAPI'),
  ('radar-ai', 'Next.js'),
  ('project-sky', 'C++'),
  ('project-sky', 'ESP32'),
  ('project-sky', 'React'),
  ('project-sky', 'WebSocket'),
  ('lapak-pos', 'Flutter'),
  ('lapak-pos', 'SQLite'),
  ('lapak-pos', 'Supabase'),
  ('pasar-malam-rush', 'Unity'),
  ('pasar-malam-rush', 'C#'),
  ('pasar-malam-rush', 'Android'),
  ('antre-puskesmas', 'Next.js'),
  ('antre-puskesmas', 'PostgreSQL'),
  ('antre-puskesmas', 'Tailwind CSS')
) as t(slug, label)
join public.projects p on p.slug = t.slug;

-- -----------------------------------------------------------------------------
-- project_members
-- -----------------------------------------------------------------------------
insert into public.project_members (project_id, member_id)
select p.id, m.id
from (values
  ('echoes-of-nusantara', 'raka-pradipta'),
  ('echoes-of-nusantara', 'nadia-kusumawardani'),
  ('echoes-of-nusantara', 'bagas-adinegoro'),
  ('echoes-of-nusantara', 'tirta-mahendra'),
  ('echoes-of-nusantara', 'salsabila-putri'),
  ('echoes-of-nusantara', 'fajar-setiawan'),
  ('radar-ai', 'dimas-wicaksono'),
  ('radar-ai', 'salsabila-putri'),
  ('project-sky', 'bagas-adinegoro'),
  ('project-sky', 'dimas-wicaksono'),
  ('lapak-pos', 'anisa-larasati'),
  ('lapak-pos', 'dimas-wicaksono'),
  ('lapak-pos', 'nadia-kusumawardani'),
  ('pasar-malam-rush', 'bagas-adinegoro'),
  ('pasar-malam-rush', 'tirta-mahendra'),
  ('pasar-malam-rush', 'fajar-setiawan'),
  ('pasar-malam-rush', 'raka-pradipta'),
  ('antre-puskesmas', 'dimas-wicaksono'),
  ('antre-puskesmas', 'salsabila-putri'),
  ('antre-puskesmas', 'anisa-larasati')
) as r(project_slug, member_slug)
join public.projects p on p.slug = r.project_slug
join public.team_members m on m.slug = r.member_slug;

-- -----------------------------------------------------------------------------
-- funding transparency (PLACEHOLDER FIGURES — edit via /admin/funding)
-- -----------------------------------------------------------------------------
with inserted_program as (
  insert into public.funding_programs (
    id,
    funder_name,
    program_name,
    project_name,
    start_date,
    end_date,
    total_budget_idr,
    summary,
    hero_image_path,
    hero_image_alt,
    is_public,
    updated_at
  ) values (
    '11111111-1111-4111-8111-111111111111',
    'Ministry of Culture (Kemenbud) & Ministry of Finance (Kemenkeu) via LPDP',
    'Dana Indonesiana — Cultural Game Production Grant (Placeholder)',
    'Echoes of Nusantara',
    '2025-10-01',
    '2026-09-30',
    150000000,
    'This page tracks how public grant funds supporting Echoes of Nusantara are allocated, spent, and verified against milestones. All figures below are editable placeholders until confirmed.',
    null,
    'MNTA team working on Echoes of Nusantara in Surabaya',
    true,
    now()
  )
  on conflict (id) do update set
    funder_name = excluded.funder_name,
    program_name = excluded.program_name,
    project_name = excluded.project_name,
    start_date = excluded.start_date,
    end_date = excluded.end_date,
    total_budget_idr = excluded.total_budget_idr,
    summary = excluded.summary,
    updated_at = excluded.updated_at
  returning id
)
select id from inserted_program;

insert into public.funding_budget_items (program_id, category, planned_idr, used_idr, sort_order, is_public) values
  ('11111111-1111-4111-8111-111111111111', 'Game Development', 55000000, 32000000, 1, true),
  ('11111111-1111-4111-8111-111111111111', 'Art and Audio', 40000000, 22500000, 2, true),
  ('11111111-1111-4111-8111-111111111111', 'Research & Cultural Consultation', 20000000, 14000000, 3, true),
  ('11111111-1111-4111-8111-111111111111', 'Equipment & Software Licenses', 20000000, 12500000, 4, true),
  ('11111111-1111-4111-8111-111111111111', 'Operations & Reporting', 15000000, 6000000, 5, true);

insert into public.funding_milestones (program_id, title, description, target_date, status, progress, sort_order, is_public) values
  ('11111111-1111-4111-8111-111111111111', 'Folklore Research & Narrative Bible', 'Field notes from Central Java, Javanese dialogue script, and cultural glossary.', '2025-12-15', 'completed', 100, 1, true),
  ('11111111-1111-4111-8111-111111111111', 'Dwi Loka Prototype & Shader Transition', 'Core mechanic switching between physical and spiritual realms in Unity 6.', '2026-02-28', 'completed', 100, 2, true),
  ('11111111-1111-4111-8111-111111111111', 'Grandmother House Vertical Slice', 'Playable 20-minute build with voiceover, adaptive gamelan audio, and UI.', '2026-05-30', 'in_progress', 65, 3, true),
  ('11111111-1111-4111-8111-111111111111', 'Public Demo & Playtest Report', 'Open PC demo release, community feedback synthesis, and final grant audit.', '2026-09-15', 'planned', 10, 4, true);

insert into public.funding_deliverables (program_id, title, status, url, sort_order, is_public) values
  ('11111111-1111-4111-8111-111111111111', 'Cultural Research & Glossary Dossier', 'Completed', null, 1, true),
  ('11111111-1111-4111-8111-111111111111', 'Grandmother House Vertical Slice Build (PC)', 'In Progress', '/project/echoes-of-nusantara', 2, true),
  ('11111111-1111-4111-8111-111111111111', 'Public Demo & Playtest Summary', 'Planned', null, 3, true),
  ('11111111-1111-4111-8111-111111111111', 'Final Financial & Activity Report (PDF)', 'Planned', null, 4, true);

insert into public.funding_updates (program_id, title, body, published_at, photo_paths, is_public) values
  ('11111111-1111-4111-8111-111111111111', 'Dwi Loka realm transition locked and tested', 'Completed the dual-world lighting and audio crossfade system. Frame times stay under 16ms on mid-range GPUs.', '2026-03-10', '{}', true),
  ('11111111-1111-4111-8111-111111111111', 'Kickoff and cultural research archive published', 'Initial grant disbursement received. Completed interviews and architectural reference gathering in Central Java.', '2025-11-20', '{}', true);
