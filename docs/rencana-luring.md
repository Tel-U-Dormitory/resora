# Rencana: data tetap terbuka saat luring

Status: **rancangan, belum disetujui dan belum dikerjakan** (25 Desember 2026). Yang berlaku sekarang tetap [ADR 0007](decisions/0007-interface-and-pwa.md): data tidak disimpan di perangkat.

## Tujuan

RESORA terpasang terasa seperti aplikasi native: saat dibuka tanpa internet, yang tampil adalah data terakhir, bukan layar "Kamu lagi offline".

## Keadaan sekarang

Diuji 25 Desember 2026 di Chrome ukuran HP, build produksi.

- Kerangka halaman dan aset tersimpan, jadi aplikasi tetap terbuka.
- Data yang sudah dimuat terlihat selama aplikasi belum ditutup.
- Setelah dimuat ulang atau dibuka lagi, yang tampil layar "Kamu lagi offline", karena sesi dan data tidak ada di perangkat.

## Rancangan

- **Simpan di IndexedDB**, bukan `localStorage`: kapasitasnya lebih besar dan tidak menahan layar.
- **Daftar yang diizinkan.** Hanya kueri yang didaftarkan yang disimpan. Kueri baru tidak ikut tersimpan sampai sengaja ditambahkan.
- **Sesi terakhir ikut disimpan** secukupnya untuk menggambar cangkang dan menu. Tanpa ini aplikasi tetap berhenti di layar luring. Hak akses tetap diputuskan server.
- **Hanya baca.** Scan hadir, kirim nilai, dan isian lain tetap butuh internet. Tidak ada antrean kirim belakangan.
- **Terlihat umurnya.** Data lama diberi keterangan kapan terakhir diperbarui, lalu disegarkan begitu tersambung.
- **Dihapus** saat keluar akun, sesi ditolak server, ganti akun, lewat masa simpan, atau bentuk datanya berubah karena versi baru.

Dasarnya sudah pernah ada: `apps/web/src/utils/query-persistence.ts` sebelum migrasi 3.1.0 (ada di riwayat git) menyimpan daftar kueri tertentu per akun selama 12 jam. Versi itu belum menyimpan sesi, jadi belum bisa dibuka saat luring.

## Belum diputuskan

| Pertanyaan | Saran |
| --- | --- |
| Data apa yang disimpan? | Milik sendiri dan rujukan bersama: Beranda, kegiatan, kabar, profil. Nilai, laporan, dan data orang lain tidak disimpan |
| Berapa lama? | 24 jam, lalu dianggap tidak ada. Perlu dipastikan pemilik proyek |
| Perlu pilihan "jangan simpan di HP ini"? | Ya, di Profil, untuk HP pinjaman |

## Risiko

- Akun yang dinonaktifkan atau berganti peran masih melihat data tersimpan sampai perangkatnya tersambung lagi.
- Siapa pun yang memegang HP tanpa kunci layar bisa membaca data itu.
- iPhone bisa menghapus simpanan aplikasi web yang lama tidak dibuka.

## Sebelum dikerjakan

1. Pemilik proyek memilih cakupan datanya.
2. Tulis ADR baru yang mengganti sebagian ADR 0007.
3. Periksa isi tiap kueri yang akan diizinkan, termasuk apakah Beranda memuat nama atau nilai orang lain.

## Selesai bila

- Ditutup lalu dibuka tanpa internet, Beranda, kegiatan, dan kabar tampil dengan keterangan waktunya.
- Setelah keluar akun, tidak ada data tersisa di perangkat.
- Data yang tidak ada di daftar terbukti tidak tersimpan.
