# Perbandingan Visual Fase 5 (Absensi & Scan QR) vs `referensi-eisd/terang/`

Tangkapan layar dibandingkan (mode terang):
- HP 375×812: `apps/web/e2e-screenshots/fase-5-absensi-scan-hp-375.png` vs `rencana-redesain-resora/referensi-eisd/terang/hp/02-absensi-asisten.jpg`
- Desktop 1280×800: `apps/web/e2e-screenshots/fase-5-absensi-scan-desktop-1280.png` vs `rencana-redesain-resora/referensi-eisd/terang/desktop/05-absensi-asisten.jpg`

## Kesesuaian Utama
- Kanvas gradien pastel lavender → mint (`--rs-band`), judul display + titik aksen hijau mint (`Scan.`), kartu membulat 24px, segmented pill, tombol primer indigo pill, floating glass bottom nav 4 tab + tombol bulat Menu cepat (HP 375), dan floating glass rail + breadcrumb pill + account pill (Desktop 1280) sesuai dengan `05` dan `docs-impl/eisd/tokens.md`.

## Selisih Disengaja (Sesuai Rencana 03, 05, 06, 11 & Backlog)
| Aspek | Referensi EISD | Implementasi RESORA | Alasan |
|---|---|---|---|
| **Permukaan kartu konten** | Kartu kaca semi-transparan di dalam panel besar | Kartu putih opak (`--rs-surface`) di atas kanvas `--rs-band` | `05 §1.4` & `02 §15`: kaca dibatasi untuk lapisan fungsional (nav, rail, top bar, sheet); kartu konten memakai permukaan opak demi kontras & performa. |
| **Input kode 5 karakter** | Kotak 5 digit langsung di bawah tombol Scan QR | Tab **Kode manual** menerima token QR penuh + catatan `B-8` belum tersedia di backend | `docs-impl/backlog.md` (`B-8`): backend `attendance.checkIn` belum punya kode pendek 5 karakter berputar. |
| **Stepper 4 tahap & Segmen mode** | Tidak ada stepper; 1 kartu aksi + 1 kartu Riwayat saya | Stepper 4 tahap (`QR → Lokasi → Periksa → Hadir`) + segmented `Kamera · Kode manual · Peserta luar` + sheet `Panduan izin` | `fitur-absensi-scan-qr.md` & `ideate-absensi-scan-qr.md` (`ABS-01`..`ABS-04`, `ABS-13`): RESORA membutuhkan validasi GPS ≤40 m, pemulihan 1 klik, diagnosis teknis, dan jalur peserta luar. |
| **Riwayat saya** | Di bawah kartu Scan di layar yang sama | Di `/kegiatan?segmen=riwayat` (`ABS-06`) dengan tautan langsung pasca-scan | `Architecture-Information.md §8.2` & `ideate-absensi-scan-qr.md:84`. |
| **Ukuran label bottom nav** | 10px (9,5px di ≤380px) | 11px (`--rs-text-caption`) | `05 §10.7` & `11 F-3` (minimum legibility HIG 11pt). |

## Selisih Tidak Disengaja / Catatan Perbaikan Kecil
1. **Stepper di HP 375 membungkus baris ke-2** (`4 Hadir` turun ke baris kedua pada lebar 375px): perlu dipadatkan (mis. tata letak 4 kolom kompak tanpa wrap) pada polish Fase 7.
2. **Judul "Scan" ganda di HP 375**: tampil di top bar kiri sekaligus display `Scan.` di bawahnya; pada EISD top bar HP hanya menampilkan tile logo di kiri, bukan teks judul yang sama.
3. **Kartu Riwayat cepat belum ditampilkan di kanan layar desktop 1280** (di EISD desktop memakai grid 2 kolom: kiri kartu Scan, kanan kartu Riwayat saya; saat ini `/scan` RESORA memakai 1 kolom terpusat `max-w-2xl`).
