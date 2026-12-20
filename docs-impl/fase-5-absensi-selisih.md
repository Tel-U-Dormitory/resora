# Perbandingan Visual Fase 5 (Absensi & Scan QR) vs `referensi-eisd/terang/`

> **Catatan historis:** bagian "Kesesuaian Utama" di bawah direkam sebelum migrasi palet **Soft Coral**, kaca 50% tanpa `border`, skala tipografi `.rs-text-*`, layar fokus `/scan` + kode 6 digit berputar (`qr.ts`), dan kategori manual (`manualExcuse`). Untuk standar visual & komponen aktif saat ini, lihat `rencana-redesain-resora/05-Visual-Design-Specification.md` dan `packages/ui/src/styles/tokens.css`.

Tangkapan layar dibandingkan (mode terang):
- HP 375×812: `apps/web/e2e-screenshots/fase-5-absensi-scan-hp-375.png` vs `rencana-redesain-resora/referensi-eisd/terang/hp/02-absensi-asisten.jpg`
- Desktop 1280×800: `apps/web/e2e-screenshots/fase-5-absensi-scan-desktop-1280.png` vs `rencana-redesain-resora/referensi-eisd/terang/desktop/05-absensi-asisten.jpg`

## Kesesuaian Utama (Pasca-Penyelarasan 1:1 EISD)
- Kanvas ambient 5 lapis terang (`#dedbf4 → #e9e8f6 → #dbf2e6` + 4 radial indigo/putih/mint) & 2 radial gelap (`#000`), judul display + titik aksen hijau mint (`Scan.`), kartu kaca 3 tingkat (`--rs-glass-bg` + radial wash `brand`/`mint`/`blue`) di dalam panel halaman kaca desktop (`radius 28px`, tanpa panel luar di Beranda), segmented pill, tombol primer indigo pill, floating glass bottom nav 4 tab dengan `.glass-pill` meluncur + kartu kaca indigo Menu cepat menyatu (HP 375), dan floating glass rail `104px` + flyout + breadcrumb pill + account pill (Desktop 1280) sesuai dengan observasi langsung `https://eisdpracticum.pages.dev` dan `docs-impl/eisd/`.

## Selisih Disengaja (Sesuai Rencana 03, 05, 06, 11 & Backlog)
| Aspek | Referensi EISD | Implementasi RESORA | Alasan |
|---|---|---|---|
| **Input kode 5 karakter** | Kotak 5 digit langsung di bawah tombol Scan QR | Tab **Kode manual** menerima token QR penuh + catatan `B-8` belum tersedia di backend | `docs-impl/backlog.md` (`B-8`): backend `attendance.checkIn` belum punya kode pendek 5 karakter berputar. |
| **Stepper 4 tahap & Segmen mode** | Tidak ada stepper; 1 kartu aksi + 1 kartu Riwayat saya | Stepper 4 tahap (`QR → Lokasi → Periksa → Hadir`, grid 2×2 rapi di HP 375 & 1 baris di `sm+`) + segmented `Kamera · Kode manual · Peserta luar` + sheet `Panduan izin` | `fitur-absensi-scan-qr.md` & `ideate-absensi-scan-qr.md` (`ABS-01`..`ABS-04`, `ABS-13`): RESORA membutuhkan validasi GPS ≤40 m, pemulihan 1 klik, diagnosis teknis, dan jalur peserta luar. |
| **Ukuran label bottom nav** | 10px (9,5px di ≤380px) | 11px (`--rs-text-caption`) | `05 §10.7` & `11 F-3` (minimum legibility HIG 11pt). |
| **Kontras & Mode ringan** | Kaca aktif default; `html.lite` padat | Kontras teks ≥4,5:1 di terang & gelap + `html.lite` mengganti seluruh blur/kaca ke permukaan padat & animasi `0ms` | `05 §1.1–1.4` & WCAG AA (`axe` 0 pelanggaran). |

## Selisih Tidak Disengaja yang Sudah Dibereskan
1. **Stepper di HP 375** — diubah menjadi grid 2×2 seimbang pada `<640px` dan 1 baris penuh pada `sm+`.
2. **Judul "Scan" ganda di HP 375** — top bar HP kini menampilkan ubin logo squircle putih di kiri seperti EISD, menyisakan satu judul display `<h1>Scan.</h1>`.
3. **Kartu Riwayat cepat kanan di Desktop 1280** — `/scan` kini memakai grid 2 kolom (`1.25fr : 0.9fr`) dengan kartu kaca `Riwayat terbaru` (3 catatan terakhir live dari `trpc.attendance.ownHistory` + tautan `Lihat semua`) dan `Syarat hadir` di kolom kanan.
