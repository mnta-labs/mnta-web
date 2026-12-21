# MNTA Web — Image Requirements Checklist

This checklist documents every image slot in `mnta-web`, where it renders, where to upload it in `/admin`, exact dimensions, file formats, photography briefs, fallback behavior, and alt-text suggestions.

---

## Shooting & Preparation Guide

- **Grayscale-first contrast:** Public site photos render in grayscale (`contrast-105`) by default and transition to full color on hover. Shoot with clear tonal separation between subject and background so images still read sharply in monochrome.
- **Avoid busy backgrounds:** Keep walls, desks, and environments uncluttered. Plain concrete, matte plaster, wood, or clean studio lighting works best.
- **Team portrait consistency:** Use the same neutral backdrop, soft directional key light, and head-and-shoulders / chest-up framing (`4:5` vertical) across all 8 team members so the 4-column grid feels cohesive.
- **Screenshots & UI captures:** Capture game scenes and software UI at native resolution (`1600 × 1000` or higher) with no device/browser mockup frames, drop shadows, or tilted perspective.
- **File format & size:** Export photos as **WebP** or **JPG** (quality 82–88, sRGB). Keep every image under **10 MB** (target **300 KB – 1.5 MB** for fast loading).

---

## 1. Home Page (`/`) & Global Slots

### 1.1 Hero Centerpiece
- **Appears on:** Home (`/`) — Hero section (full-bleed background)
- **Admin upload:** `/admin/images` → **Hero centerpiece** (`site-media` bucket)
- **Size & Aspect:** `2400 × 1350 px` (`16:9`)
- **Format & Max Size:** WebP or JPG, max `10 MB`
- **Photo brief:** Wide horizontal shot of the MNTA team working together at the Surabaya studio, or a dramatic wide in-engine frame from *Echoes of Nusantara*. Leave slightly darker negative space on the lower-left where the white headline and CTA sit.
- **Required / Fallback:** **Required for launch.** If missing, renders a dark `#1a1a1a` placeholder box with dimension label.
- **Alt text suggestion:** `MNTA studio team working in Surabaya`

### 1.2 About — Primary
- **Appears on:** Home (`/`) — About section (left tall photo)
- **Admin upload:** `/admin/images` → **About — Primary** (`site-media` bucket)
- **Size & Aspect:** `1600 × 2000 px` (`4:5`)
- **Format & Max Size:** WebP or JPG, max `10 MB`
- **Photo brief:** Vertical portrait-oriented documentary shot of two or three teammates collaborating around a monitor, whiteboard, or game build review. Natural or soft overhead studio lighting.
- **Required / Fallback:** **Required for launch.** If missing, renders a placeholder frame.
- **Alt text suggestion:** `MNTA studio workspace and team collaboration`

### 1.3 About — Secondary
- **Appears on:** Home (`/`) — About section (secondary detail photo)
- **Admin upload:** `/admin/images` → **About — Secondary** (`site-media` bucket)
- **Size & Aspect:** `1200 × 1500 px` (`4:5`)
- **Format & Max Size:** WebP or JPG, max `10 MB`
- **Photo brief:** Vertical close-up detail shot: mechanical keyboard, sketchbook/storyboard notes, ESP32/hardware prototype on a clean desk, or gamelan/audio gear.
- **Required / Fallback:** **Optional** (recommended). If missing, renders a placeholder frame.
- **Alt text suggestion:** `Close-up of hardware and development desk at MNTA`

### 1.4 Services — Game Development
- **Appears on:** Home (`/`) — Services section (Game Development column)
- **Admin upload:** `/admin/images` → **Services — Game Development** (`site-media` bucket)
- **Size & Aspect:** `1600 × 1000 px` (`16:10`)
- **Format & Max Size:** WebP or JPG, max `10 MB`
- **Photo brief:** Horizontal shot of Unity/Godot editor, a 3D character/environment sculpt in Blender, or a playtest session with a controller.
- **Required / Fallback:** **Required for launch.** If missing, renders a placeholder frame.
- **Alt text suggestion:** `Game development production at MNTA`

### 1.5 Services — Software Development
- **Appears on:** Home (`/`) — Services section (Software Development column)
- **Admin upload:** `/admin/images` → **Services — Software Development** (`site-media` bucket)
- **Size & Aspect:** `1600 × 1000 px` (`16:10`)
- **Format & Max Size:** WebP or JPG, max `10 MB`
- **Photo brief:** Horizontal shot of engineers pairing at a workstation, clean code/terminal on screen, or testing a mobile/POS app on real hardware.
- **Required / Fallback:** **Required for launch.** If missing, renders a placeholder frame.
- **Alt text suggestion:** `Software engineering and interface work at MNTA`

### 1.6 Footer Wide Photo Band
- **Appears on:** All public pages (`/`, `/funding`, `/project/[slug]`, `/team/[slug]`) — Wide band above footer
- **Admin upload:** `/admin/images` → **Footer wide band** (`site-media` bucket)
- **Size & Aspect:** `2400 × 900 px` (`21:9` / `8:3`)
- **Format & Max Size:** WebP or JPG, max `10 MB`
- **Photo brief:** Ultra-wide environmental shot of the full Surabaya studio room or the whole team together, shot from a distance with generous headroom/footroom so the `21:9` crop doesn't cut heads.
- **Required / Fallback:** **Optional** (recommended). If missing, renders a dark `#1a1a1a` placeholder band.
- **Alt text suggestion:** `MNTA team in Surabaya`

---

## 2. Projects (`/`, `/project/[slug]`)

Upload in **`/admin/project`** (`project-media` bucket).
- **Thumbnail:** `1600 × 1000 px` (`16:10`), WebP or JPG, max `10 MB`. Also used as the full-bleed header on `/project/[slug]` and Open Graph image for that project.
- **Gallery images (optional, per project):** `2100 × 1000 px` (`21:10` wide) or `1600 × 1000 px` (`16:10` standard), WebP or JPG, max `10 MB`.

| Project | Slug | Thumbnail Brief (Required) | Gallery Brief (Optional) | Alt Text Suggestion |
| --- | --- | --- | --- | --- |
| **Echoes of Nusantara** | `echoes-of-nusantara` | Atmospheric in-game screenshot of Sari Dewi or the Dwi Loka realm transition in Central Java. | 2–4 shots: Grandmother House interior, spiritual realm shader, Javanese folklore character, dialogue UI. | `Echoes of Nusantara PC game screenshot` |
| **Radar AI** | `radar-ai` | Clean native screenshot of the brain CT slice review interface highlighting regions of interest. | 1–2 shots: slice comparison view, clinician review controls. | `Radar AI brain CT review interface` |
| **Project Sky** | `project-sky` | Ground-station live telemetry graph alongside the ESP32 rocket avionics board on a clean bench. | 1–3 shots: launch pad setup, PCB close-up, post-flight altitude curve. | `Project Sky rocket telemetry hardware and ground station` |
| **Lapak POS** | `lapak-pos` | Android tablet/phone running Lapak POS checkout screen next to a thermal receipt printer. | 1–2 shots: offline sync status screen, daily summary view. | `Lapak POS offline point-of-sale app` |
| **Pasar Malam Rush** | `pasar-malam-rush` | Crisp gameplay screenshot of the night-market stall during a busy evening wave. | 1–2 shots: dish preparation UI, Surabaya night-market character art. | `Pasar Malam Rush mobile game gameplay` |
| **Antre** | `antre-puskesmas` | Split view or clean capture of the clinic waiting-room queue display and mobile ticket screen. | 1–2 shots: nurse department dashboard, mobile queue number. | `Antre digital clinic queue system` |

*Fallback if missing:* Projects render a dark placeholder card with the project title and dimensions.

---

## 3. Team (`/`, `/team/[slug]`)

Upload in **`/admin/tim`** (`team-photos` bucket).
- **Size & Aspect:** `1200 × 1500 px` (`4:5` vertical), WebP or JPG, max `10 MB`.
- **Shooting brief:** Head-and-shoulders or chest-up portrait against a plain neutral wall. Consistent soft key light from 45°, subject centered with comfortable headroom above the hair. Natural, calm expression (no exaggerated poses).
- **Required / Fallback:** **Required for launch** (for active members). If missing, renders a placeholder frame with member name and `1200 × 1500`.

| Member | Slug | Alt Text Suggestion |
| --- | --- | --- |
| Raka Pradipta | `raka-pradipta` | `Raka Pradipta, Founder and Creative Director at MNTA` |
| Nadia Kusumawardani | `nadia-kusumawardani` | `Nadia Kusumawardani, Lead UI/UX Designer at MNTA` |
| Bagas Adinegoro | `bagas-adinegoro` | `Bagas Adinegoro, Game Programmer at MNTA` |
| Tirta Mahendra | `tirta-mahendra` | `Tirta Mahendra, 3D Artist at MNTA` |
| Salsabila Putri | `salsabila-putri` | `Salsabila Putri, Product Designer at MNTA` |
| Dimas Wicaksono | `dimas-wicaksono` | `Dimas Wicaksono, Full-stack Developer at MNTA` |
| Anisa Larasati | `anisa-larasati` | `Anisa Larasati, Mobile Developer at MNTA` |
| Fajar Setiawan | `fajar-setiawan` | `Fajar Setiawan, Sound Designer at MNTA` |

---

## 4. Funding Transparency Page (`/funding`)

### 4.1 Funding Hero Photo
- **Appears on:** `/funding` — Full-width top header photo
- **Admin upload:** `/admin/funding` → **Program Overview → Hero Photo** (`funding-docs` bucket)
- **Size & Aspect:** `2400 × 1350 px` (`16:9`)
- **Format & Max Size:** WebP or JPG, max `10 MB`
- **Photo brief:** Documentary horizontal shot of the team actively building *Echoes of Nusantara* (playtesting, 3D modeling, or field research) or a key wide frame from the funded project.
- **Required / Fallback:** **Optional.** If left empty, `/funding` automatically falls back to the Home **Hero centerpiece** image (`site-media`).
- **Alt text suggestion:** `MNTA team working on Echoes of Nusantara in Surabaya`

### 4.2 Funding Progress Update Photos
- **Appears on:** `/funding` — Progress Updates section (1–2 column photo grid per update)
- **Admin upload:** `/admin/funding` → **Progress Updates → Add Photos** (`funding-docs` bucket)
- **Size & Aspect:** `1600 × 1000 px` (`16:10`)
- **Format & Max Size:** WebP or JPG, max `10 MB` per photo
- **Photo brief:** Milestone evidence: field research trip, gamelan recording session, vertical-slice playtest, or engine build screenshot.
- **Required / Fallback:** **Optional.** Updates without photos render cleanly as text-only entries.
- **Alt text suggestion:** Generated automatically from the update title (e.g., `Dwi Loka realm transition locked and tested photo 1`).

---

## 5. Brand, Social & Icons (Static Assets)

| Asset | File Path | Size & Format | Status / Notes |
| --- | --- | --- | --- |
| **Open Graph Image** | `app/opengraph-image.tsx` | `1200 × 630 px` PNG (auto-generated) | **Ready.** Uses `public/brand/mnta-logo-white.png` on `#08122b`. No upload needed. |
| **Browser & App Icons** | `app/icon.png`, `app/apple-icon.png`, `app/favicon.ico`, `public/icon-192.png`, `public/icon-512.png` | `512×512`, `180×180`, `16/32/48` ICO, `192×192` | **Ready.** Generated from `public/brand/mnta-logo-navy.png` via `pnpm icons`. |

---

## 6. Launch Priority Summary

### Minimum Set to Launch (Site Looks Complete)
1. **Hero centerpiece** (`2400 × 1350`, `16:9`) — also serves as `/funding` fallback hero.
2. **About — Primary** (`1600 × 2000`, `4:5`).
3. **Services — Game Development** (`1600 × 1000`, `16:10`).
4. **Services — Software Development** (`1600 × 1000`, `16:10`).
5. **6 Project thumbnails** (`1600 × 1000`, `16:10`, one per seeded project).
6. **8 Team portraits** (`1200 × 1500`, `4:5`, consistent neutral background).

### Nice to Have Later
- **About — Secondary** (`1200 × 1500`, `4:5`).
- **Footer wide photo band** (`2400 × 900`, `21:9`).
- **Dedicated Funding Hero photo** (`2400 × 1350`, `16:9`) if different from main Hero.
- **Project gallery photos** (2–4 per project on `/project/[slug]`).
- **Funding update photos** (`1600 × 1000`, `16:10` per milestone update).
