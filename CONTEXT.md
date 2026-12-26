# Konteks proyek

Serah terima antarsesi. Baca ini dulu, perbarui sebelum selesai.

**Cara merawat:** tulis kondisi sekarang, bukan riwayat. Butir yang sudah beres dihapus, bukan dicoret. Usahakan bagian tulisan tangan muat satu layar. Bagian otomatis diisi `pnpm run context`, yang juga mencetak cabang dan perubahan git terakhir.

## Sekarang

Diperbarui: 26 Desember 2026

- RESORA 3.0.0 selesai dibangun: antarmuka baru, backend yang disesuaikan, dan PWA. Semuanya sudah di `dev`, termasuk ikon khas RESORA, perbaikan mode gelap, dan notifikasi perangkat. **Belum dirilis dan belum siap dirilis:** masih dikembangkan tim lain. `main` ditandai `v2.1.0`.
- Tampilan sesudah 3.0.0 (ikon, identitas akun, menu bawah, mode gelap) belum dilihat di browser dengan akun masuk.
- Migrasi `20261224000610_ui_3_1_0` sudah di database dev, belum di produksi. Produksi berisi data pengguna asli dan diurus pemilik proyek.
- Keenam migrasi 3.0.0 sudah dicoba pada salinan lokal data produksi (24 Desember 2026): berhasil, isi 86 tabel lama tidak berubah. Sebelum HCO mengunci periode, kategori penilaian kegiatan lama harus diisi.
- Coach mark ajukan izin, buat kegiatan, dan kartu identitas, serta aturan agent soal pengenalan fitur, sudah masuk `dev`.
- Angka kabar belum dibaca di ikon aplikasi sudah di `dev`. Belum dicoba di iPhone, Windows, atau Mac.
- Notifikasi perangkat ([modulnya](docs/modules/notifikasi/implementasi.md)): migrasi `20261224115612_push_notifications` sudah di database dev, belum di produksi. Kunci VAPID belum dibuat untuk dev maupun produksi. Pengirimannya sudah dicoba dengan Chrome di komputer, belum di HP.
- Diuji 24 Desember 2026 dengan data rekaan: unggah gambar dan video ke R2 dev, tes lupa sandi (tanpa kirim email asli), dan akses API CMS. Semuanya lolos.
- Hak Dorm Team (cabang `feature/adaptif-department`): API sudah membatasi data DT per gedung dan menyerahkan absensi DT ke Kadep Adaptif, PIC (`DT_MANAGE`), dan superadmin. Layarnya sudah mengikuti dan dilihat di browser dengan API tiruan, belum dengan akun asli. Kartu pembaruan dan dua coach mark-nya sudah ditambahkan. Izin DT sudah jalan di API dan layar (diajukan DT, diputuskan pengelola DT); dua kartu pembaruan dan satu coach mark-nya sudah ditambahkan. Tes alur DT (`dt-access.integration.test.ts`) dan tes tabel izin sudah lolos di Postgres lokal. Migrasi `20261225103405_dt_manage_permission` sudah di database dev, belum di produksi. Jangan dirilis dulu.
- Skor DT per asas (cabang yang sama): API dan layarnya sudah ada, dilihat di browser dengan API tiruan, belum dengan akun asli. Tiga kartu pembaruan dan tiga coach mark-nya sudah ditambahkan. Tes databasenya (`dt-score.integration.test.ts`) lolos di Postgres lokal. Migrasi `20261225155035_dt_score` sudah di database dev, belum di produksi.
- Leaderboard DT (cabang yang sama): halaman `/leaderboard` untuk semua SR dan DT, tanpa migrasi baru. Dilihat di browser dengan API tiruan, belum dengan akun asli. Tes databasenya (di `dt-score.integration.test.ts`) lolos di Postgres lokal. Satu kartu pembaruan dan satu coach mark-nya sudah ditambahkan.
- Dokumentasi baru ditata ulang: satu folder per modul berisi PRD dan implementasi, ditambah [struktur folder](docs/struktur-folder.md) dan [daftar perintah](docs/perintah.md).
- Nomor rilis ini 3.0.0, sebelumnya ditulis 3.1.0. Nama lama di cabang, tag, dan migrasi dibiarkan. Aturannya di [deployment](docs/deployment.md#versi), dan hook agent mengingatkan bila versinya tertinggal.

## Langkah berikut

1. Coba masuk dengan akun asli di dev, dan coba unggah berkas dari layar. Masuk dengan akun asli belum pernah diuji; unggah berkas sudah diuji lewat API, belum lewat layar.
2. Rilis lewat dev, staging, lalu main, dengan [migrasi produksi](docs/deployment.md#migrasi-produksi) lebih dulu. Setelah terpasang, beri tag `v3.0.0`.

## Hal terbuka

- RESORA belum bisa menampilkan data saat luring. [Rancangannya](docs/rencana-luring.md) sudah ditulis, cakupan datanya belum dipilih.
- Kode kehadiran 6 digit belum punya batas percobaan. Pengirimnya tetap harus masuk, diundang, dan berada di lokasi.
- Izin yang dicatat HCO lewat input manual langsung disetujui. Perlu dipastikan ke HCO.
- Kegiatan yang sudah terbit belum bisa dibatalkan dari layar, dan yang dulu disembunyikan atau diarsipkan tidak bisa dipulihkan.
- Beberapa kemampuan API belum punya layar, misalnya pendaftaran mandiri kegiatan internal. Daftarnya ada di `implementasi.md` modulnya, pada baris "Belum dipakai layar".
- [Uji beban](tests/resora-loadtest/README.md) sudah disesuaikan dengan 3.0.0, tetapi baru diuji tanpa jaringan. Belum pernah dijalankan ke server.
- Email hanya bisa untuk lupa sandi (`password-reset-mail.ts`). Kebutuhan email lain perlu pengirim umum lebih dulu.
- Berita acara lama tetap di tabel `daily_logs` dan tidak muncul di inDorm.
- Judul "Administrasi akun" tertimpa kotak angka di lebar 1280 sampai 1440.
- `check:type` dan `check:tokens` gagal karena `kaca.css` dan beberapa berkas lama, jadi belum masuk `verify:pr`.
- Uji browser hanya ada di komputer pemilik proyek, tidak ikut git.

## Keputusan yang perlu diingat

- Tampilan 3.0.0 adalah acuan. Perubahan desain besar perlu persetujuan pemilik proyek.
- Commit dan PR tidak mencantumkan AI sebagai kontributor.
- Tabel lama tanpa kode dibiarkan supaya datanya aman. Daftar [kandidat hapus](docs/architecture.md#kandidat-tabel-untuk-dihapus) ditinjau setelah 3.0.0 stabil.

<!-- OTOMATIS:MULAI -->
## Isi kode

Diisi `pnpm run context`. Jangan disunting tangan.

- **Versi:** 3.0.0
- **Migrasi:** 60, terakhir `20261225155035_dt_score`
- **Modul API:** `activity`, `aspiration`, `attendance`, `broadcast`, `clean-dorm`, `cms`, `committee`, `daily-log`, `dashboard`, `dt`, `events`, `guest-event`, `identity`, `notification`, `penilaian`, `violations`
- **Fitur web:** `accounts`, `activity`, `aspiration`, `attendance`, `auth`, `broadcast`, `clean-dorm`, `cms`, `committee`, `daily-log`, `dashboard`, `dt`, `events`, `penilaian`, `penilaian-forms`, `penilaian-hub`, `penilaian-kelola`, `profile`, `scan`, `violations`
- **Prosedur tRPC (205):** `activity` 3, `aspiration` 10, `attendance` 36, `broadcast` 4, `cleanDorm` 8, `cms` 14, `committee` 18, `dailyLog` 6, `dashboard` 2, `dt` 14, `guestEvent` 13, `healthCheck` 1, `identity` 20, `notification` 5, `penilaian` 43, `penilaianPublicForm` 3, `violations` 5
- **Halaman (56):** `/`, `/admin/akun`, `/admin/akun/[id]`, `/aspirasi`, `/aspirasi/[id]`, `/beranda`, `/berita-acara`, `/berita-acara/[id]`, `/cms`, `/cms/[id]`, `/cms/[id]/ubah`, `/cms/galeri`, `/cms/gedung`, `/cms/informasi`, `/cms/kegiatan`, `/cms/kegiatan/[id]`, `/cms/sr`, `/cms/tur`, `/daftar/[token]`, `/ditmawa`, `/dt`, `/dt/[id]`, `/f/[token]`, `/inbox`, `/inbox/[id]`, `/kebersihan`, `/kebersihan/[id]`, `/kegiatan`, `/kegiatan/[id]`, `/kegiatan/[id]/izin`, `/kegiatan/[id]/ubah`, `/kegiatan/baru`, `/kelola/kepanitiaan`, `/kelola/kepanitiaan/[id]`, `/layanan`, `/leaderboard`, `/login`, `/lupa-password`, `/masuk`, `/pelanggaran`, `/pelanggaran/[id]`, `/pemeliharaan`, `/pengumuman`, `/pengumuman/[id]`, `/penilaian`, `/penilaian/formulir`, `/penilaian/kelola`, `/penilaian/poin`, `/peserta-luar`, `/peserta-luar/[id]`, `/reset-password`, `/saya`, `/scan`, `/tidak-berhak`, `/tiket/[id]`, `/verifikasi/[kode]`
<!-- OTOMATIS:SELESAI -->
