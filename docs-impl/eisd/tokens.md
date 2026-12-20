# EISD Practicum — Tabel Token Visual (`tokens.md`)

> **Arsip referensi mentah EISD (17 Des 2026) — jangan disalin langsung.** Nilai warna indigo, `border` pada kartu kaca, dan tabel tipografi di bawah ini adalah hasil pengukuran situs referensi EISD, **bukan** token aktif RESORA. Acuan RESORA: `docs/design-system.md` (nilai di `packages/ui/src/styles/tokens.css` dan `globals.css`).

Sumber: Observasi langsung `https://eisdpracticum.pages.dev` (sesi login asisten, read-only, Light & Dark mode, 375×812 & 1280×800, stylesheet `index-B2GsbYmC.css`), `rencana-redesain-resora/02-Reference-Design-Analysis.md`, `05-Visual-Design-Specification.md §10`, dan `referensi-eisd/README.md`.
Penanda wajib tiap nilai: **`[terukur]`** = CSS komputasi / diamati langsung (`[O]`), **`[dari kode]`** = dibaca dari stylesheet/bundle (`[C]`), **`[dugaan]`** = inferensi / belum diukur langsung (`[I]`).

---

## 1. Warna (Mode Terang Utama, lalu Gelap)

### Brand & Aksen
| Token EISD | Mode Terang (utama) | Mode Gelap (pembanding) | Pemakaian | Tanda |
|---|---|---|---|---|
| `--brand` | `#494CA0` | `#494CA0` | Tombol primer, nav aktif, FAB | `[terukur]` |
| `--brand-strong` | `#3B3E8A` | `#5A5EB8` | Hover/pressed primer, akhir gradien hero | `[terukur]` |
| `--brand-ink` | `#494CA0` | `#A9ACF5` | Teks/ikon brand di atas permukaan | `[terukur]` |
| `--brand-tint` | `#EEEFF9` | `#15152A` | Latar chip, segmented track, ikon tile | `[terukur]` |
| `--brand-tint-2` | `#E1E2F4` | `#1D1E3B` | Ring fokus, hover baris, cincin item Menu cepat | `[terukur]` |
| `--accent` | `#00D97A` | `#00D97A` | Titik judul halaman, progres, penanda sukses | `[terukur]` |
| `--accent-ink` | `#007A45` | `#00D97A` | Teks/ikon hijau terbaca | `[terukur]` |
| `--accent-tint` | `#E2F9EE` | `#0A2A1C` | Latar kartu hasil / positif | `[terukur]` |
| `--hero` | `linear-gradient(135deg,#494CA0,#3B3E8A)` | `linear-gradient(135deg,#2C2E6E,#494CA0)` | Latar kartu hero Beranda | `[terukur]` |

### Netral, Permukaan & Status
| Token EISD | Mode Terang | Mode Gelap | Pemakaian | Tanda |
|---|---|---|---|---|
| `--page` | `#F6F6FA` | `#000000` | Latar dasar halaman | `[terukur]` |
| Kanvas ambient (`body::before`) | 5 lapis: `radial-gradient(64% 48% at 8% -6%, rgba(73,76,160,.27), transparent 62%)`, `radial-gradient(50% 42% at 62% 24%, rgba(255,255,255,.75), transparent 65%)`, `radial-gradient(62% 52% at 100% 100%, rgba(0,217,122,.24), transparent 60%)`, `radial-gradient(40% 34% at 0% 100%, rgba(0,217,122,.10), transparent 60%)`, `linear-gradient(155deg,#dedbf4 0%,#e9e8f6 48%,#dbf2e6 100%)` | 2 radial di atas `#000`: `rgba(73,76,160,.30)` kiri-atas + `rgba(0,217,122,.11)` kanan-bawah | Latar ambient tetap di belakang seluruh shell | `[terukur]` |
| `--glass-bg` / `-strong` / `-thick` | `rgba(255,255,255,.5)` / `rgba(255,255,255,.78)` / `rgba(255,255,255,.94)` | `rgba(26,26,38,.5)` / `rgba(20,20,30,.86)` / `rgba(18,18,27,.94)` | 3 tingkat kekeruhan kaca: kartu/rail, topbar/dock/flyout, sheet/dialog | `[terukur]` |
| `--glass-edge` / `--glass-highlight` | `rgba(255,255,255,.85)` / `inset 0 1px 0 rgba(255,255,255,.95)` | `rgba(255,255,255,.11)` / `inset 0 1px 0 rgba(255,255,255,.08)` | Pinggiran dan sorotan atas kaca | `[terukur]` |
| Mode ringan (`html.lite`) | `#F5F4FB` (kanvas), `#FBFBFE` (kartu/panel), `#FFFFFF` (nav/sheet), `backdrop-filter: none` | `#090910` (kanvas), `#12121B` (kartu), `#161622` (sheet), `backdrop-filter: none` | Fallback padat tanpa blur | `[terukur]` |
| `--surface` | `#FFFFFF` | `#0C0C12` | Kartu, sheet, segmen aktif | `[terukur]` |
| `--surface-2` | `#F3F3F8` | `#14141C` | Permukaan sekunder | `[terukur]` |
| `--field` | `#FFFFFF` | `#0A0A0F` | Latar field input | `[terukur]` |
| `--ink` | `#0B0B12` | `#FFFFFF` | Teks utama | `[terukur]` |
| `--muted` | `#5A5A6E` | `#A7A7BA` | Teks sekunder | `[terukur]` |
| `--line` | `#E6E6EF` | `#24242F` | Border 1px, divider | `[terukur]` |
| Status `success` | teks `#007A45` / latar `#E2F9EE` | teks `#00D97A` / latar `#0A2A1C` | Selesai, terhubung | `[terukur]` |
| Status `danger` | teks `#B42318` / latar `#FDECEA` | teks `#FF9B93` / latar `#2A1212` | Hapus, keluar, bahaya | `[terukur]` |
| Status `warning` | teks `#7A4F00` / latar `#FFF4DB` | teks `#FFD27A` / latar `#261D0A` | Menunggu, pengingat | `[terukur]` |
| Segmented terpilih (gelap) | `#FFFFFF` | `rgba(255,255,255,.14)` | Indikator segmen aktif | `[terukur]` |

---

## 2. Tipografi (Plus Jakarta Sans Variable, 200–800)

| Peran | Ukuran / Line-height | Berat | Letter-spacing | Tanda |
|---|---|---|---|---|
| Display (login) | `32.8px / 35.4px` | `800` | `-1.15px` | `[terukur]` |
| Judul halaman ("Praktikan.") | `36px` | `800` | rapat (`-1px` s.d. `-1.2px` estimasi) | `[terukur]` ukuran/berat · `[dugaan]` tracking |
| Hero Beranda | `30px` (desktop 1280) · `~26px` (HP 375) | `700` | rapat | `[terukur]` desktop · `[dugaan]` HP `~26px` |
| Judul kartu (`h2`) | `17px` | `700` | `normal` | `[terukur]` |
| Judul baris daftar | `15px` | `700` | `normal` | `[terukur]` |
| Body | `14px / 21px` | `400` | `normal` | `[terukur]` |
| Input | `14px` | `600` | `normal` | `[terukur]` |
| Teks sekunder | `13px / 20.8px` | `400` | `normal` | `[terukur]` |
| Pil label Menu cepat / tombol baris | `13px` | `700` | `normal` | `[terukur]` |
| Label kontrol / segmented / chip | `12px / 18px` | `700` aktif · `650` pasif | `normal` | `[terukur]` |
| Toast | `12px` | `600` (estimasi) | `normal` | `[dari kode]` ukuran · `[dugaan]` berat |
| Label nav bawah (HP) | `10px` (`9.5px` di `≤380px`) | `600` (`550–600`) | `normal` | `[terukur]` |
| Eyebrow | `9–11px` | `700`, `UPPERCASE` | `1.2px` | `[terukur]` |

---

## 3. Jarak, Ukuran, Radius, Bayangan & Blur per Komponen & Layar

### Grid & Tata Letak (HP 375 vs Desktop 1280)
| Elemen | HP 375 | Desktop 1280 | Tanda |
|---|---|---|---|
| Skala jarak praktis | `4 · 6 · 8 · 10 · 12 · 14 · 16 · 18 · 22 · 24 · 28 · 32 · 38 px` | sama | `[terukur]` |
| Margin konten / gap kartu | margin `16px`, 1 kolom | mulai `x=144px` (rail `104px` + inset `16px` + gap `24px`), gap kartu `~24px` | `[terukur]` · `[dugaan]` gap `~24px` |
| Top bar tinggi | `~84px` (termasuk padding), logo tile `56px` r `16px` | `76px`, transparan | `[terukur]` desktop · `[dugaan]` HP `~84px` |
| Rail navigasi | tidak ada (ganti bottom nav di `<768px`) | lebar `104px`, inset `16px`, tinggi `100vh - 32px`, pill aktif `88×60px` r `20px` | `[terukur]` |
| Hero Beranda tinggi | `~330px` | `352px` | `[terukur]` desktop · `[dugaan]` HP |
| Breakpoint utama | `<768px` (bottom nav + FAB), `≤380px`, `≤370px`, `≤359px` | `≥768px` (rail), `≥1100px` (grid desktop penuh), `≥1500px` (3 kolom) | `[terukur]` |

### Komponen Utama (Ukuran, Radius, Bayangan, Blur)
| Komponen | Ukuran & Padding | Radius | Latar / Blur / Border | Bayangan (Terang; Gelap tanpa bayangan kuat) | Tanda |
|---|---|---|---|---|---|
| **Kartu kaca** (`bd-card`) | padding `22px` | `24px` | `var(--glass-bg)` (`rgba(255,255,255,.5)` / `rgba(26,26,38,.5)`) + radial wash kiri atas (`amber`/`mint`/`blue`/`brand` 12–15%); `blur(28px) saturate(1.75)`; border `1px var(--glass-edge)` | Terang: `inset 0 1px 0 rgba(255,255,255,.95), 0 1px 2px rgba(41,43,110,.05), 0 18px 40px -18px rgba(41,43,110,.28)` · Gelap: `inset 0 1px 0 rgba(255,255,255,.08), 0 14px 36px -18px rgba(0,0,0,.6)` | `[terukur]` |
| **Panel halaman desktop** (non-Beranda) | padding `30px 40px 48px` | `28px` | `var(--glass-bg-strong)` + `blur(28px) saturate(1.75)` + border `1px var(--glass-edge)` | mengikuti bayangan kaca kuat | `[terukur]` |
| **Bottom nav pill** (HP) | tinggi `62px`, pad `0 5px`, `bottom: 12px + safe-area`, inset `14px` (`12px` di `≤370`), tab `52px` × `48–70px` pad `0 7px`, ikon `20px` | `999px` | `var(--glass-bg-strong)` (`rgba(255,255,255,.78)` terang / `rgba(20,20,30,.86)` gelap), `blur(28px) saturate(175%)`, border `1px var(--glass-edge)` | Terang: `inset 0 1px rgba(255,255,255,.95), 0 2px 6px rgba(41,43,110,.06), 0 32px 70px -26px rgba(41,43,110,.42)` · Gelap: border `rgba(255,255,255,.11)` | `[terukur]` |
| **Pill tab aktif** (`.glass-pill`) | meluncur di belakang tombol tab aktif (`offsetLeft`/`offsetWidth`) | `999px` | `#FFFFFF` (terang) / `rgba(255,255,255,.14)` (gelap) | `0 1px 2px rgba(16,16,40,.08), 0 4px 12px -4px rgba(41,43,110,.22)` | `[terukur]` |
| **Tombol bulat Menu cepat** | `62px` sejajar tinggi dock (`56px` / `52px` di layar sempit), gap `10px` dari pill, ikon `24px` | `999px` | `linear-gradient(150deg,#7C80E6 0%,var(--brand) 55%,var(--brand-strong) 100%)` | `inset 0 1px rgba(255,255,255,.35), 0 0 0 4px brand/14%` (`40%` bila di halaman item), `0 16px 30px -14px rgba(41,43,110,.75)` | `[terukur]` |
| **Popup Menu cepat** | kartu kaca indigo menyatu (`min-width: 240px`, pad `8px`, `bottom: calc(88px + safe-area)`, kanan `14px`), baris item `48px`, pemisah + `Atur menu` | `24px` | `linear-gradient(160deg, rgba(103,107,212,.92), rgba(73,76,160,.94) 55%, rgba(59,62,138,.96))` + `blur(24px) saturate(160%)` + border `1px rgba(255,255,255,.26)`; teks/ikon putih | `0 20px 44px -16px rgba(34,37,100,.62), inset 0 1px 0 rgba(255,255,255,.32)` | `[terukur]` |
| **Tombol primer / Input** | tinggi `48px` | `999px` (form data `~12px`) | `--brand` / `--field` | `--shadow`: `0 1px 2px rgba(16,16,40,.04), 0 8px 24px -10px rgba(16,16,40,.1)` | `[terukur]` · `[dugaan]` form `~12px` |
| **Segmented control** | opsi `39px` (kompak `34px`), pad track `3–5px` | `999px` | track `--brand-tint`, aktif `--surface` | bayangan lembut (terang) | `[terukur]` |
| **Baris daftar** | ikon tile `40px` bulat, tinggi baris `≥51px` | `999px` (tile) | divider `1px --line` | tanpa bayangan | `[terukur]` |
| **Sheet samping / Bottom sheet** | desktop `480px` (kompak `380px`); HP handle `40×5px`, opsi `78px` (badge `54px`) | desktop `28px`, HP atas `28–30px` | `--surface` / kaca | `--shadow-strong`: `0 2px 4px rgba(16,16,40,.05), 0 18px 40px -14px rgba(16,16,40,.16)` | `[dari kode]` |
| **Lensa kaca 2D** (`glass-lens`) | kanvas 2D di atas kaca CSS | mengikuti host | `magnify .12`, `dispersion .12`, `shadow .12`, `shadowSoftness 34`, `shadowOffset 22` | dirender pada kanvas | `[dari kode]` |

---

## 4. Hal yang Tidak Bisa / Belum Diukur

- **Gestur seret sentuh murni** (drag lintas tab bottom nav & drag tutup bottom sheet dengan ambang kecepatan) — perlu perangkat sentuh fisik.
- **Layar autentikasi ulang & dialog pembaruan** — sesi langsung dijalankan pada akun asisten yang sudah login (read-only).
- **Resolusi konflik latar kaca** (diselesaikan dari CSS komputasi langsung): EISD memakai 3 tingkat kaca (`--glass-bg: .5`, `--glass-bg-strong: .78`/`.86`, `--glass-bg-thick: .94`); seluruh token `--rs-glass-*` di `packages/ui/src/styles/tokens.css` kini mengikuti 3 tingkat ini secara seragam.
