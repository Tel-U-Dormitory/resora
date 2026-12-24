# Rilis 3.1.0

Antarmuka diganti total mengikuti `prototipe-resora`; backend dilengkapi dan dirapikan.

## Tampilan

- Acuan: `prototipe-resora`. Halaman ada di `apps/web/src/features/*`, komponen di `packages/ui`.
- Pindah halaman selalu lewat `useRouter` atau `perute` dari `lib/navigasi.ts`, bukan `next/navigation`. Di situ dijaga isian yang belum disimpan dan tombol kembali yang menutup lembar.
- Teks versi dan isi "Apa yang baru" ada di `lib/whats-new.tsx`.

## PWA

- Bisa dipasang, punya pintasan Scan hadir, Kegiatan, dan Penilaian.
- Yang disimpan di perangkat hanya kerangka aplikasi. Data, API, dan alamat berkode tidak pernah disimpan.
- Saat luring muncul "Kamu lagi offline" dan pulih sendiri begitu tersambung. Versi baru ditawarkan lewat tombol Muat ulang.

## Database

Migrasi `20261224000610_ui_3_1_0` hanya menambah tabel. Data lama tidak dihapus atau dihitung ulang.

- Broadcast lama masuk ke Inbox.
- Berita acara lama tidak otomatis tampil di inDorm.

## Dihapus dari API

Tidak punya layar di 3.1.0. Tabelnya tetap ada; kodenya bisa diambil dari riwayat git.

- Penilaian: impor Google Sheet dan GForm, analitik dan rekap tahunan lama, input poin kehadiran cadangan. Data yang sudah masuk tetap dihitung.
- Kegiatan: edit lanjutan setelah terbit, sembunyikan/arsipkan, riwayat audit. Kegiatan yang sudah tersembunyi atau diarsipkan tidak bisa dipulihkan lewat aplikasi.
- Pendaftaran: laporan, sesi, riwayat, dan pembatalan.
