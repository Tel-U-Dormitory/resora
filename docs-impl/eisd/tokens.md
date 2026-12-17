# EISD Practicum — Tabel Token Visual (`tokens.md`)

Sumber: `rencana-redesain-resora/02-Reference-Design-Analysis.md` (observasi 17 Des 2026 + REA), `05-Visual-Design-Specification.md §10` (CSS komputasi 375×812 terang), dan `referensi-eisd/README.md`.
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
| `--band` | `linear-gradient(120deg,#EEEFF9 0%,#F5F5FB 55%,#E7F8EF 100%)` | `linear-gradient(120deg,#17173A 0%,#0C0C12 58%,#062519 100%)` | Kanvas gradien belakang konten | `[terukur]` |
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
| **Kartu kaca** (`bd-card`) | padding `22px` | `24px` | `rgba(255,255,255,.5)` + radial brand tint 12% kiri atas; `blur(28px) saturate(1.75)`; border `0.8px rgba(255,255,255,.85)` | `inset 0 1px 0 rgba(255,255,255,.95), 0 1px 2px rgba(41,43,110,.05), 0 18px 40px -18px rgba(41,43,110,.28)` | `[terukur]` |
| **Bottom nav pill** (HP) | tinggi `62px`, pad `0 5px`, `bottom: 12px + safe-area`, inset `14px` (`12px` di `≤370`), tab `52px` × `48–70px` pad `0 7px`, ikon `20px` | `999px` | `rgba(255,255,255,.82)`, `blur(28px) saturate(175%)`, border `1px rgba(255,255,255,.85)` | `inset 0 1px rgba(255,255,255,.95), 0 2px 6px rgba(41,43,110,.06), 0 32px 70px -26px rgba(41,43,110,.42)` | `[terukur]` |
| **Pill tab aktif** (`.glass-pill`) | di belakang tombol tab aktif | `999px` | `#FFFFFF` (terang) | `0 1px 2px rgba(16,16,40,.08), 0 4px 12px -4px rgba(41,43,110,.22)` | `[terukur]` |
| **Tombol bulat Menu cepat** | `56px` (`52px` `≤380`, `48px` `≤359`), gap `10px` dari pill, ikon `24px` | `999px` | `linear-gradient(150deg,#7C80E6 0%,var(--brand) 55%,var(--brand-strong) 100%)` | `inset 0 1px rgba(255,255,255,.35), 0 0 0 4px brand/14%` (`40%` bila di halaman item), `0 16px 30px -14px rgba(41,43,110,.75)` | `[terukur]` |
| **Popup Menu cepat** | tirai `z:48`, tumpuk vertikal `60px` (`-76`, `-136`, `-192px`); pil label pad `8×13px`; lingkaran ikon `48px` (ikon `23px`); "Atur menu" `36px` (ikon `16px`) | `999px` | tirai `--page` 74% + `blur(6px)`; pil `#FFFFFF` + ring `1px --line`; lingkaran `--surface` + ring `--brand-tint-2` | ikut `--shadow` | `[terukur]` |
| **Tombol primer / Input** | tinggi `48px` | `999px` (form data `~12px`) | `--brand` / `--field` | `--shadow`: `0 1px 2px rgba(16,16,40,.04), 0 8px 24px -10px rgba(16,16,40,.1)` | `[terukur]` · `[dugaan]` form `~12px` |
| **Segmented control** | opsi `39px` (kompak `34px`), pad track `3–5px` | `999px` | track `--brand-tint`, aktif `--surface` | bayangan lembut (terang) | `[terukur]` |
| **Baris daftar** | ikon tile `40px` bulat, tinggi baris `≥51px` | `999px` (tile) | divider `1px --line` | tanpa bayangan | `[terukur]` |
| **Sheet samping / Bottom sheet** | desktop `480px` (kompak `380px`); HP handle `40×5px`, opsi `78px` (badge `54px`) | desktop `28px`, HP atas `28–30px` | `--surface` / kaca | `--shadow-strong`: `0 2px 4px rgba(16,16,40,.05), 0 18px 40px -14px rgba(16,16,40,.16)` | `[dari kode]` |
| **Lensa kaca 2D** (`glass-lens`) | kanvas 2D di atas kaca CSS | mengikuti host | `magnify .12`, `dispersion .12`, `shadow .12`, `shadowSoftness 34`, `shadowOffset 22` | dirender pada kanvas | `[dari kode]` |

---

## 4. Hal yang Tidak Bisa / Belum Diukur

- **CSS komputasi langsung di mode gelap untuk bottom nav & Menu cepat** (termasuk warna `.glass-pill`, cincin tombol bulat, dan tirai gelap) — hanya tercatat untuk mode terang 375×812 (`05 §10.8`).
- **Tangkapan resolusi penuh layar `#home`, `#grading`, `#checkin`, `#settings` pada mode terang** — tangkapan di `referensi-eisd/terang/` beresolusi rendah (tidak bisa dipakai mengukur piksel baru tanpa sesi login baru).
- **Layar yang belum tertangkap di `referensi-eisd/`**: Login, dialog "Tentang pembaruan", popup Menu cepat terbuka, panel Notifikasi, daftar kelas terisi.
- **Konflik nilai latar kaca pada dokumen rencana** (dilaporkan, tidak diubah): `bd-card` di `02 §6` = `rgba(255,255,255,.5)`, bottom nav pill di `05 §10.2` = `rgba(255,255,255,.82)`, token `--rs-glass-bg` di `05 §1.4` = `rgba(255,255,255,.55)`.
