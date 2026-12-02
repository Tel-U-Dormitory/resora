# PRD — Modul Berita Acara Harian SR (PX-03)

**Baseline sumber diperiksa:** 30 November 2026 (WIB), tab gid 403 pada [FR Modul Sistem](https://docs.google.com/spreadsheets/d/1oDqX5oEaxT7wscJVUJHIsRL_y6rlSXeiVOiDTx2hr2Y/edit?gid=403#gid=403) — FR-LOG-001 s.d. 024, semua *Approved* oleh PM.
**Status:** FR-LOG-001..018, 023, 024 diimplementasikan dan teruji lokal (CLI + browser lokal, data sintetis). FR-LOG-019..022 (versi publik) **belum** — catatan FR menyatakan status kebutuhan tetap *Pending*. Belum UAT, belum migration ke DEV, belum rilis.

## 1. Arah produk

Atas permintaan pengguna (30 Nov 2026), laporan disajikan seperti linimasa media sosial (X/Instagram): setiap laporan adalah *post* dengan avatar penulis, konteks (gedung/departemen/kegiatan), ringkasan sebagai judul, uraian, grid foto, dan status review. Form BA formal tidak dibuat (FR-LOG-003). Gaya visual mengikuti design system yang ada (token MaterialM coral, komponen `native/`); hanya pola tata letak feed yang baru (`styles/daily-log.css`).

## 2. Keputusan desain (30 November 2026)

Beberapa aktor di sheet bertanda "perlu ACC". Seperti PX-02, keputusan diambil berdasarkan best practice dan dicatat di sini; PM dapat mengubahnya. Aturan aktor ada di `packages/api/src/modules/identity/identity-policy.ts` (`canWriteDailyLog`, `dailyLogOversight`).

| # | Topik | Keputusan | Alasan |
| --- | --- | --- | --- |
| D1 | Penulis (001, 008) | SR aktif dengan penugasan sah. **DT belum** (menunggu ACC; menu DT tetap "Segera hadir"). | FR menandai akses DT perlu ACC dan bergantung P2. |
| D2 | Konteks (002) | Gedung = gedung penugasan sendiri; Departemen = departemen sendiri; Kegiatan = event (published/closed, tidak diarsipkan) yang mengundang penulis. Pimpinan SR boleh memilih gedung/departemen mana pun. Judul kegiatan disimpan sebagai snapshot. | "Konteks berdasarkan assignment/tenure yang sah". |
| D3 | Pengawas (010–012, 015–017, 024) | Pimpinan SR (Departemen INTI) dan SUPERADMIN: seluruh laporan. KADEP: laporan berkonteks departemennya atau ditulis anggota departemennya (snapshot saat dibuat). **Kepala gedung belum ada di data organisasi → TBD.** | Memakai jabatan yang sudah ada; tidak membuat peran baru. |
| D4 | Visibilitas (009) | Penulis selalu melihat laporannya (termasuk draf). SR lain melihat laporan terkirim yang **tidak terbatas** dengan konteks gedungnya, departemennya, atau kegiatan (lintas SR). Laporan **terbatas** hanya untuk penulis dan pengawas. Catatan tindak lanjut & riwayat hanya untuk penulis dan pengawas. | "Tidak semua SR otomatis melihat laporan sensitif"; konten sensitif tidak otomatis publik (004). |
| D5 | Koreksi (013, 014) | Draf bebas disunting/dihapus penulis. Laporan terkirim hanya dikoreksi **penulis**, selama status review belum *Selesai*; setiap koreksi menyimpan nilai sebelum/sesudah di riwayat. Koreksi oleh reviewer belum dibuka (perlu ACC) — reviewer memakai catatan tindak lanjut. Laporan terkirim tidak dapat dihapus. | Audit diperlukan karena laporan menjadi sumber organisasi. |
| D6 | Review (015, 016) | `MENUNGGU` saat dikirim → pengawas memilih `DITINJAU`, `PERLU_TINDAK_LANJUT`, atau `SELESAI` (bebas berpindah di antara ketiganya, tidak kembali ke Menunggu). Penulis tidak dapat mereview laporannya sendiri (juga CHECK DB). | "Jangan menganggap laporan internal otomatis disetujui"; SOP review belum ada sehingga status dibuat sederhana. |
| D7 | Catatan tindak lanjut (017) | Hanya pengawas yang mencakup laporan; tampil sebagai utas balasan. BAP formal di luar cakupan. | Sesuai FR. |
| D8 | Bahan publikasi (018) | Penulis atau pengawas menandai "Layak jadi bahan publikasi". Laporan terbatas tidak bisa ditandai, dan membatasi laporan melepas penandanya (CHECK DB). Tidak ada yang tampil di website. | 018 approved; 019–022 masih Pending dan akan memakai alur CMS P1. |
| D9 | Lampiran (006) | Maks. 4 foto JPG/PNG/WebP per laporan, bucket R2 **private**, URL bertanda tangan 60 detik setelah cek visibilitas, validasi byte di server memakai pipeline upload bersama (`packages/api/src/utils/uploaded-image.ts`). Aplikasi memperkecil foto ke ≤1600 px dan meng-encode ulang ke JPEG di perangkat sehingga EXIF/GPS terbuang. Bila R2 tidak dikonfigurasi, form menampilkan "lampiran belum tersedia". | Rencana R2 private di catatan FR. |
| D10 | Ekspor (024) | CSV oleh pengawas sesuai cakupannya, maks. 2.000 baris: tanggal, konteks, jenis, lokasi, ringkasan, penulis, departemen penulis, status, penanda terbatas. **Uraian, foto, dan catatan tidak diekspor.** Sel diamankan dari formula injection. | "Tidak mengekspor informasi pribadi tanpa izin." |

Batas tanggal aktivitas: tidak boleh di masa depan (WIB) dan tidak lebih dari 366 hari ke belakang.

## 3. Cakupan FR

| FR | Implementasi |
| --- | --- |
| 001, 003, 004, 005, 007, 008 | `/berita-acara/tulis`: ringkasan (judul), uraian, foto, konteks, jenis (Pendampingan, Kegiatan gedung, Rapat/koordinasi, Masalah/kejadian penting, Lainnya), tanggal, lokasi, toggle *Laporan terbatas*; tombol **Simpan draf** / **Kirim laporan**. |
| 002 | Chip konteks + pilihan sesuai D2. |
| 006 | D9. |
| 009 | `/berita-acara`: tab **Beranda** (linimasa), **Milik saya** (termasuk draf), **Perlu review** (pengawas); muat otomatis saat menggulir + "Muat lagi". |
| 010 | Pencarian (ringkasan/uraian/lokasi/kegiatan) + sheet filter (periode, tanggal, konteks → gedung/departemen/kegiatan, jenis, status); ketuk nama penulis untuk menyaring per pembuat. Bisa dipakai semua pengguna dalam batas visibilitas D4. |
| 011 | `/berita-acara/gedung/[id]`: profil gedung (jumlah laporan, kejadian, tindak lanjut, aktivitas terakhir) + linimasa dengan tab Semua/Kejadian/Tindak lanjut. |
| 012, 024 | `/berita-acara/ringkasan` (pengawas): jumlah per status, per gedung, per jenis, per departemen untuk periode/rentang tanggal; tombol ekspor CSV (D10). |
| 013, 014 | `/berita-acara/tulis?id=…` (D5); label "disunting" di post dan riwayat perubahan di detail. |
| 015, 016, 017 | `/berita-acara/[id]`: chip review, utas catatan tindak lanjut, riwayat. |
| 018 | D8. |
| 023 | Filter periode kepengurusan (`sr_periods`) atas tanggal aktivitas; snapshot departemen/gedung penulis menjaga histori. |
| 019–022 | **Belum diimplementasikan** (Pending di FR; menunggu penyelarasan alur publikasi CMS P1). |

## 4. Data (tabel milik modul `daily-log`)

`daily_logs`, `daily_log_media`, `daily_log_upload_intents`, `daily_log_notes`, `daily_log_audits` — migration `20261130110534_daily_log_foundation` (hanya membuat tabel baru). Draf tidak diaudit; audit dimulai dari pengiriman. Concurrency memakai `version` (`expectedVersion`).

## 5. Verifikasi (30 Nov 2026, lokal)

- `DAILY_LOG_TEST_DATABASE_URL=… bun --no-env-file test packages/api/src/modules/daily-log` — 7 skenario integrasi (izin konteks, draf privat, visibilitas gedung/departemen/terbatas, review/catatan/koreksi/kunci Selesai, penanda publikasi, ringkasan/ekspor/profil gedung) pada Postgres sekali pakai.
- `pnpm test:daily-log` — helper UI (CSV, waktu relatif, riwayat) dan navigasi.
- Browser lokal 375 px dengan data sintetis: linimasa, tulis & kirim, detail, review + catatan sebagai Pimpinan, ringkasan, profil gedung; tanpa error konsol.

## 6. Tindak lanjut

- PM meninjau D1–D10, terutama akses DT dan peran kepala gedung.
- Unggah foto belum diuji ujung-ke-ujung (R2 sengaja dimatikan saat verifikasi lokal agar tidak menulis ke bucket remote).
- FR-LOG-019..022 menunggu keputusan alur publikasi CMS.
- Penerapan migration ke DEV memerlukan persetujuan terpisah; UAT PM, uji perangkat nyata, dark mode manual.
