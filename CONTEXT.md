# Konteks proyek

Serah terima antarsesi. Baca ini dulu, perbarui sebelum selesai.

**Cara merawat:** tulis kondisi sekarang, bukan riwayat. Butir yang sudah beres dihapus, bukan dicoret. Usahakan bagian tulisan tangan muat satu layar. Bagian otomatis diisi `pnpm run context`, yang juga mencetak cabang dan perubahan git terakhir.

## Sekarang

Diperbarui: 24 Desember 2026

- RESORA 3.1.0 selesai dibangun di cabang `migrasi/ui-3.1.0`: antarmuka baru, backend yang disesuaikan, dan PWA. Sudah digabung ke `dev`, **belum dirilis.** Perubahan sesudahnya (layar pembuka, tombol masuk, label isian mengapung) ada di cabang itu.
- Cabang `fix/ui-3.1.0` (dari `migrasi/ui-3.1.0`, PR ke `dev`): nama singkat dan sebutan peran di header dan "Akun saya", kontras lembar akun, dialog ganti password, ikon khas RESORA di menu serta daftar data, dan warna mode gelapnya. Tampilannya belum dilihat di browser dengan akun masuk.
- Migrasi `20261224000610_ui_3_1_0` sudah di database dev, belum di produksi. Produksi berisi data pengguna asli dan diurus pemilik proyek.
- Keenam migrasi 3.1.0 sudah dicoba pada salinan lokal data produksi (24 Desember 2026): berhasil, isi 86 tabel lama tidak berubah. Sebelum HCO mengunci periode, kategori penilaian kegiatan lama harus diisi.
- Notifikasi perangkat ([modulnya](docs/modules/notifikasi/implementasi.md)) selesai di cabang `fitur/notifikasi-push`, belum digabung. Migrasi `20261224115612_push_notifications` baru dijalankan di database uji lokal, dan kunci VAPID belum dibuat untuk dev maupun produksi. Pengirimannya sudah dicoba dengan Chrome di komputer, belum di HP.
- Diuji 24 Desember 2026 dengan data rekaan: unggah gambar dan video ke R2 dev, tes lupa sandi (tanpa kirim email asli), dan akses API CMS. Semuanya lolos.
- Dokumentasi baru ditata ulang: satu folder per modul berisi PRD dan implementasi, ditambah [struktur folder](docs/struktur-folder.md) dan [daftar perintah](docs/perintah.md).

## Langkah berikut

1. Coba masuk dengan akun asli di dev, dan coba unggah berkas dari layar. Masuk dengan akun asli belum pernah diuji; unggah berkas sudah diuji lewat API, belum lewat layar.
2. Rilis lewat dev, staging, lalu main, dengan [migrasi produksi](docs/deployment.md#migrasi-produksi) lebih dulu.

## Hal terbuka

- Kode kehadiran 6 digit belum punya batas percobaan. Pengirimnya tetap harus masuk, diundang, dan berada di lokasi.
- Izin yang dicatat HCO lewat input manual langsung disetujui. Perlu dipastikan ke HCO.
- Kegiatan yang sudah terbit belum bisa dibatalkan dari layar, dan yang dulu disembunyikan atau diarsipkan tidak bisa dipulihkan.
- Beberapa kemampuan API belum punya layar, misalnya pendaftaran mandiri kegiatan internal. Daftarnya ada di `implementasi.md` modulnya, pada baris "Belum dipakai layar".
- [Uji beban](tests/resora-loadtest/README.md) sudah disesuaikan dengan 3.1.0, tetapi baru diuji tanpa jaringan. Belum pernah dijalankan ke server.
- Email hanya bisa untuk lupa sandi (`password-reset-mail.ts`). Kebutuhan email lain perlu pengirim umum lebih dulu.
- Berita acara lama tetap di tabel `daily_logs` dan tidak muncul di inDorm.
- Judul "Administrasi akun" tertimpa kotak angka di lebar 1280 sampai 1440.
- `check:type` dan `check:tokens` gagal karena `kaca.css` dan beberapa berkas lama, jadi belum masuk `verify:pr`.
- Uji browser hanya ada di komputer pemilik proyek, tidak ikut git.

## Keputusan yang perlu diingat

- Tampilan 3.1.0 adalah acuan. Perubahan desain besar perlu persetujuan pemilik proyek.
- Commit dan PR tidak mencantumkan AI sebagai kontributor.
- Tabel lama tanpa kode dibiarkan supaya datanya aman. Daftar [kandidat hapus](docs/architecture.md#kandidat-tabel-untuk-dihapus) ditinjau setelah 3.1.0 stabil.

<!-- OTOMATIS:MULAI -->
## Isi kode

Diisi `pnpm run context`. Jangan disunting tangan.

- **Versi:** 3.1.0
- **Migrasi:** 58, terakhir `20261224115612_push_notifications`
- **Modul API:** `activity`, `aspiration`, `attendance`, `broadcast`, `clean-dorm`, `cms`, `committee`, `daily-log`, `dashboard`, `dt`, `events`, `guest-event`, `identity`, `notification`, `penilaian`, `violations`
- **Fitur web:** `accounts`, `activity`, `aspiration`, `attendance`, `auth`, `broadcast`, `clean-dorm`, `cms`, `committee`, `daily-log`, `dashboard`, `dt`, `events`, `penilaian`, `penilaian-forms`, `penilaian-hub`, `penilaian-kelola`, `profile`, `scan`, `violations`
- **Prosedur tRPC (201):** `activity` 3, `aspiration` 10, `attendance` 36, `broadcast` 4, `cleanDorm` 8, `cms` 14, `committee` 18, `dailyLog` 6, `dashboard` 2, `dt` 10, `guestEvent` 13, `healthCheck` 1, `identity` 20, `notification` 5, `penilaian` 43, `penilaianPublicForm` 3, `violations` 5
- **Halaman (54):** `/`, `/admin/akun`, `/admin/akun/[id]`, `/aspirasi`, `/aspirasi/[id]`, `/beranda`, `/berita-acara`, `/berita-acara/[id]`, `/cms`, `/cms/[id]`, `/cms/[id]/ubah`, `/cms/galeri`, `/cms/gedung`, `/cms/informasi`, `/cms/kegiatan`, `/cms/kegiatan/[id]`, `/cms/sr`, `/cms/tur`, `/daftar/[token]`, `/ditmawa`, `/dt`, `/dt/[id]`, `/f/[token]`, `/inbox`, `/inbox/[id]`, `/kebersihan`, `/kebersihan/[id]`, `/kegiatan`, `/kegiatan/[id]`, `/kegiatan/[id]/izin`, `/kegiatan/[id]/ubah`, `/kegiatan/baru`, `/kelola/kepanitiaan`, `/kelola/kepanitiaan/[id]`, `/layanan`, `/login`, `/lupa-password`, `/masuk`, `/pelanggaran`, `/pelanggaran/[id]`, `/pengumuman`, `/pengumuman/[id]`, `/penilaian`, `/penilaian/formulir`, `/penilaian/kelola`, `/penilaian/poin`, `/peserta-luar`, `/peserta-luar/[id]`, `/reset-password`, `/saya`, `/scan`, `/tidak-berhak`, `/tiket/[id]`, `/verifikasi/[kode]`
<!-- OTOMATIS:SELESAI -->
