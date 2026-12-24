# PRD: Inbox dan pengumuman

Dua kanal kabar satu arah. Cara kerjanya di kode ada di [implementasi](implementasi.md).

## Masalah dan tujuan

Kabar penting mudah tenggelam di grup obrolan. Modul ini memberi satu tempat yang pasti dibaca: pesan pengurus untuk SR, dan pengumuman aplikasi untuk semua pengguna.

## Pengguna dan hak

| Kanal | Yang menulis | Yang membaca |
| --- | --- | --- |
| Inbox (`INBOX`) | INTI, Kadep, superadmin | SR aktif |
| Pengumuman (`SISTEM`) | Superadmin | Semua pengguna yang masuk |

DT dan Ditmawa tidak membaca Inbox.

## Alur utama

1. Penulis mengisi judul, isi, tautan opsional, dan lama tayang.
2. Kabar langsung terbit dan muncul di daftar aktif.
3. Pembaca membuka kabar; tanda belum dibaca hilang di perangkatnya.
4. Setelah masa tayang habis atau diakhiri lebih cepat, kabar pindah ke riwayat.

## Kebutuhan

- **KB-1** Kabar aktif dan riwayat terpisah.
- **KB-2** Penulis bisa mengubah isi dan lama tayang, atau mengakhiri lebih awal.
- **KB-3** Jumlah yang belum dibaca terlihat di navigasi.
- **KB-4** Tautan boleh menuju alamat luar atau halaman di dalam RESORA.
- **KB-5** Pengingat penilaian dari sistem masuk ke Inbox tanpa ditulis manual.
- **KB-6** Alamat yang ditulis di isi kabar bisa ditekan, dan kabar baru sampai ke perangkat lewat [notifikasi](../notifikasi/prd.md).

## Aturan dan batas

- Judul 1 sampai 150 karakter, isi 1 sampai 5.000 karakter, teks polos.
- Tayang 1 sampai 7 hari, dihitung sejak **pertama** terbit. Mengubah isi tidak mengulang hitungannya.
- Tautan harus diawali `http://`, `https://`, atau `/`.
- Tanda sudah dibaca disimpan di perangkat, bukan di server.

## Keadaan gagal

- Kabar sudah diakhiri saat dibuka: tampil sebagai riwayat atau tidak ditemukan, bukan galat umum.
- Tanpa hak menulis: tombol tidak tampil dan server menolak.

## Di luar cakupan

Email, balasan, lampiran berkas, memilih penerima tertentu, dan laporan siapa yang sudah membaca.

## Selesai bila

- DT dan Ditmawa tidak bisa membaca Inbox, termasuk lewat API.
- Kabar hilang dari daftar aktif tepat saat masa tayangnya habis tanpa tindakan siapa pun.
