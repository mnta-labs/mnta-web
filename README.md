# MNTA Web — Company Profile & CMS

Website company profile resmi **MNTA** (Game & Software Development Studio, Surabaya) berbasis **Next.js 16 (App Router, Turbopack, Cache Components)**, **TypeScript strict**, **Tailwind CSS v4**, dan **Supabase** (Postgres, Auth, Storage, RLS).

## 1. Prasyarat
- Node.js `>= 20.9.0`
- `pnpm` (`>= 10`)
- Akun [Supabase](https://supabase.com) dan [Vercel](https://vercel.com)

## 2. Setup Supabase
1. Buat project baru di dashboard Supabase (pilih region Singapore `ap-southeast-1` agar latensi dari Surabaya rendah).
2. Catat **Project Ref**, **Project URL**, **Publishable key** (`sb_publishable_...`), dan **Secret key** (`sb_secret_...` atau `service_role` lama) di **Project Settings → API Keys**.
3. Jalankan migrasi & seed:
   - **Cara A (Supabase CLI, disarankan):**
     ```bash
     cd mnta-web
     pnpm dlx supabase login
     pnpm dlx supabase link --project-ref <PROJECT_REF>
     pnpm db:push
     ```
     Lalu buka **SQL Editor** di dashboard Supabase, tempel isi `supabase/seed.sql`, dan jalankan (**Run**).
   - **Cara B (Manual lewat SQL Editor):**
     1. Buka **SQL Editor** → tempel & jalankan seluruh isi `supabase/migrations/20261221000000_init.sql`.
     2. Buka tab query baru → tempel & jalankan seluruh isi `supabase/seed.sql`.

## 3. Membuat User Admin
1. Di dashboard Supabase, buka **Authentication → Users → Add user → Create new user**.
2. Masukkan email dan password admin (misal `admin@mnta.id`), centang **Auto Confirm User**.
3. Buka **SQL Editor**, jalankan isi `supabase/snippets/make-admin.sql` (sesuaikan emailnya):
   ```sql
   insert into public.admin_users (user_id)
   select id from auth.users where email = 'admin@mnta.id'
   on conflict (user_id) do nothing;
   ```
4. Jika ingin mengaktifkan **Magic Link** ke domain produksi, buka **Authentication → URL Configuration**:
   - **Site URL**: `https://mnta.studio` (atau `http://localhost:3000` saat lokal)
   - **Redirect URLs**: tambahkan `https://mnta.studio/auth/callback`, pola URL preview Vercel (misal `https://*.vercel.app/auth/callback`), dan `http://localhost:3000/auth/callback` untuk lokal.

## 4. Menjalankan Secara Lokal
```bash
cd mnta-web
cp .env.example .env.local
```
Isi `.env.local`:
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `NEXT_PUBLIC_SITE_URL=https://mnta.studio` (atau `http://localhost:3000` saat pengembangan lokal)
- `CONTACT_IP_SALT` (string acak panjang, misal hasil `openssl rand -hex 32`)

Jalankan server development:
```bash
pnpm dev
```
- Situs publik: `http://localhost:3000`
- Panel admin: `http://localhost:3000/admin`

## 5. Regenerasi Tipe Supabase (Opsional setelah ubah skema)
```bash
pnpm db:types
```

## 6. Deploy ke Vercel
1. Push folder `mnta-web` ke repository GitHub/GitLab.
2. Di dashboard Vercel, klik **Add New → Project** dan pilih repo tersebut. Jika repo berisi folder lain di root, set **Root Directory** ke `mnta-web`.
3. Di **Environment Variables**, tambahkan:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `NEXT_PUBLIC_SITE_URL` = `https://mnta.studio`
   - `CONTACT_IP_SALT` = string acak panjang
4. Klik **Deploy**.
5. **Custom Domain**:
   - Di Vercel, buka **Project Settings → Domains**, lalu tambahkan `mnta.studio` dan `www.mnta.studio` (`www.mnta.studio` otomatis diarahkan permanen ke `mnta.studio` oleh `next.config.ts`).
   - Di registrar domain Anda, atur DNS record sesuai nilai yang ditampilkan Vercel: record **`A`** untuk apex domain (`mnta.studio` / `@`) dan record **`CNAME`** untuk `www`.
   - Di Supabase Dashboard (**Authentication → URL Configuration**), set **Site URL** ke `https://mnta.studio` dan tambahkan `https://mnta.studio/auth/callback` serta pola URL preview Vercel (misal `https://*.vercel.app/auth/callback`) ke **Redirect URLs**.

## 7. Image Slots & Recommended Sizes

Upload site-wide photos in **`/admin/images`** (stored in `site-media`), project media in **`/admin/project`** (`project-media`), and team portraits in **`/admin/tim`** (`team-photos`). All images render grayscale with a subtle contrast boost (`1.05`) by default and return to full color on hover.

| Slot | Where to Upload | Recommended Size | Aspect | Subject |
| --- | --- | --- | --- | --- |
| Hero centerpiece | `/admin/images` | `2400 × 1350` | `16:9` | Wide shot of the team at work, studio space, or flagship game frame |
| About — Primary | `/admin/images` | `1600 × 2000` | `4:5` | Vertical studio or team collaboration shot |
| About — Secondary | `/admin/images` | `1200 × 1500` | `4:5` | Close-up detail of desk, hardware, sketches, or whiteboards |
| Services — Game Development | `/admin/images` | `1600 × 1000` | `16:10` | Game engine editor, playtest session, or 3D modeling screen |
| Services — Software Development | `/admin/images` | `1600 × 1000` | `16:10` | Engineers pairing, terminal/code, or product testing on device |
| Footer wide band | `/admin/images` | `2400 × 900` | `21:9` | Wide environmental shot of the Surabaya studio or full team |
| Project thumbnails | `/admin/project` | `1600 × 1000` | `16:10` | Key game screenshot, UI mockup, or hardware prototype |
| Project gallery (wide / standard) | `/admin/project` | `2100 × 1000` / `1600 × 1000` | `21:10` / `16:10` | In-game scenes, architecture diagrams, or field testing photos |
| Team portraits | `/admin/tim` | `1200 × 1500` | `4:5` | Clean head-and-shoulders or environmental portrait per member |

## 8. Government Funding Transparency (`/funding`)
Halaman publik `/funding` menampilkan rincian pendanaan pemerintah secara terbuka: ringkasan program, pemberi dana, progres keseluruhan, alokasi anggaran per kategori, timeline milestone, deliverables, log pembaruan berkala (dengan foto), dan laporan PDF yang dapat diunduh dari bucket Supabase Storage `funding-docs`.

> **Catatan Placeholder:** Seluruh angka anggaran, tanggal, dan item pada `supabase/seed.sql` untuk `/funding` bersifat **placeholder**. Silakan perbarui dengan data resmi melalui panel admin sebelum dipublikasikan.

### Cara Mengedit dari `/admin/funding`
1. Buka `/admin/funding` (atau klik tab **Funding** di navbar admin).
2. Di **Program Overview**, atur nama pemberi dana, nama program, proyek terkait, periode hibah, total anggaran (IDR), foto header, dan ringkasan.
3. Kelola **Budget Allocation**, **Milestones**, **Deliverables**, **Progress Updates** (mendukung upload banyak foto), dan **Documents** (upload file PDF hingga 20 MB).
4. Setiap bagian dan item memiliki checkbox **Public / Publicly visible on /funding** — item yang tidak dicentang disembunyikan dari halaman publik dan tidak ikut dihitung dalam total anggaran maupun progres.
5. Gunakan tombol **Preview /funding** di kanan atas untuk melihat hasil perubahan secara langsung. Setiap penyimpanan otomatis merevalidasi `/funding` dan `/sitemap.xml`.

## 9. Mengganti Favicon & App Icon
Ikon default Next.js telah diganti dengan ikon MNTA (huruf **M** navy `#08122B` di atas latar putih dengan border merah `#BF3045`):
- `app/icon.tsx` (32×32 PNG via `ImageResponse`)
- `app/apple-icon.tsx` (180×180 PNG)
- `public/brand/mnta-icon.svg` (versi SVG)
- `app/manifest.ts` (Web App Manifest untuk `MNTA`)
- `app/opengraph-image.tsx` (menggunakan logo resmi `/brand/mnta-logo-white.png`)

Untuk mengganti ikon dengan logo persegi kustom Anda di kemudian hari:
1. Siapkan file PNG persegi (disarankan minimal `512×512`) dan simpan sebagai `app/icon.png` (hapus `app/icon.tsx` jika Next.js mendeteksi rute ikon ganda).
2. Opsional: tambahkan `app/apple-icon.png` (`180×180`) dan hapus `app/apple-icon.tsx` jika ingin mengganti ikon iOS juga.

