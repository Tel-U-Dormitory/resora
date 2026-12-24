# PRD: Peserta luar

Pendaftaran dan kehadiran kegiatan untuk orang tanpa akun RESORA. Cara kerjanya di kode ada di [implementasi](implementasi.md).

## Masalah dan tujuan

Kegiatan asrama sering diikuti penghuni dan tamu yang tidak punya akun. Membuatkan akun hanya untuk satu acara terlalu berat, sedangkan formulir biasa tidak menjaga kuota dan tidak mencatat kehadiran. Modul ini memberi tautan pendaftaran, tiket, dan scan masuk dalam satu alur.

## Pengguna dan hak

| Siapa | Boleh |
| --- | --- |
| Orang tanpa akun | Mendaftar, melihat tiket, membatalkan pendaftarannya |
| INTI dan superadmin | Membuat kegiatan dan mengelola semuanya |
| Kadep | Membuat kegiatan dan mengelola milik departemennya |
| Semua SR aktif | Melihat daftar kegiatan dan memindai tiket di hari acara |

## Alur utama

1. Pengelola membuat kegiatan: judul, lokasi, poster, waktu acara, waktu pendaftaran, dan kuota.
2. Pengelola membagikan tautan `/daftar/[token]`.
3. Peserta mengisi nama, NIM, email, dan nomor WhatsApp (opsional), lalu mendapat tiket di `/tiket/[id]`.
4. Di hari acara, SR memindai QR tiket, atau mengetik kode atau email peserta.
5. Pengelola melihat jumlah pendaftar dan yang hadir, mengoreksi bila perlu, dan mengunduh daftarnya.

## Kebutuhan

- **PL-1** Status pendaftaran selalu jelas: buka, penuh, belum mulai, tutup, atau batal.
- **PL-2** Kuota tidak pernah terlampaui walau banyak orang mendaftar bersamaan.
- **PL-3** Pengelola bisa menambah peserta di tempat dan langsung menandainya hadir.
- **PL-4** Peserta bisa membuka lagi tiketnya dari perangkat yang sama.
- **PL-5** Membatalkan kegiatan atau peserta wajib beralasan bila dilakukan pengelola.
- **PL-6** Kegiatan internal juga bisa membuka pendaftaran mandiri untuk SR, terpisah dari alur tanpa akun ini. **Belum ada layarnya.**

## Aturan dan batas

- Judul 5 sampai 100 karakter, keterangan sampai 1.000, satu poster, kuota 1 sampai 9.999 atau tanpa batas.
- Selesai harus sesudah mulai, dan tutup pendaftaran harus sesudah buka.
- Satu pendaftaran per email, per NIM, dan per perangkat untuk tiap kegiatan.
- Scan hanya bisa di hari acara menurut WIB, dan tidak untuk kegiatan yang batal.
- Peserta bisa membatalkan selama pendaftaran belum tutup dan belum hadir.
- Permintaan dari satu alamat IP dibatasi per menit: 60 untuk membuka dan mendaftar.
- Kuota tidak bisa diturunkan di bawah jumlah yang sudah terdaftar.

## Keadaan gagal

- Penuh di saat terakhir: pendaftar mendapat kabar penuh, bukan tiket.
- Sudah mendaftar: pesan menyebut apakah emailnya, NIM-nya, atau perangkatnya yang sudah dipakai.
- Tiket dipindai dua kali: tampil sebagai sudah hadir, tidak dihitung ulang.
- Tiket kegiatan lain atau bukan harinya: ditolak dengan sebabnya.

## Di luar cakupan

Pembayaran, daftar tunggu, kirim tiket lewat email atau WhatsApp, dan check-in berbasis lokasi.

## Selesai bila

- Pendaftaran serentak di sisa satu kursi menghasilkan satu tiket.
- Data peserta hanya terlihat oleh yang berhak mengelola atau memindai.
- Setiap perubahan kehadiran punya catatan pelaku dan alasannya.
