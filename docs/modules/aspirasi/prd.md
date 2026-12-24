# PRD: Aspirasi

Kotak saran, kritik, apresiasi, dan keluhan. Cara kerjanya di kode ada di [implementasi](implementasi.md).

## Masalah dan tujuan

Orang enggan menyampaikan keluhan bila namanya ikut terbaca. Modul ini menjamin pengirim **tidak tersimpan di datanya**, sekaligus memberi HCO alur untuk menindaklanjuti dan menunjukkan hasilnya kepada penghuni.

## Pengguna dan hak

| Siapa | Boleh |
| --- | --- |
| SR dan DT aktif | Mengirim, membaca yang sudah terbit |
| HCO dan superadmin | Membaca semua kiriman, mengubah status, mencatat, menyunting versi publik, menerbitkan, menarik |
| Umum | Membaca yang terbit di situs asrama |

## Alur utama

1. Pengirim memilih jenis dan tujuan (satu gedung atau seluruh asrama), menulis isi, lalu mengirim.
2. HCO meninjau, menindaklanjuti, dan menyelesaikannya. Yang tidak bisa diproses ditolak dengan catatan.
3. Bila layak dibaca umum, satu orang menyunting versi publiknya.
4. Orang **lain** memeriksa dan menerbitkannya.
5. Yang terbit tampil di aplikasi dan situs asrama, dan bisa ditarik kapan saja.

## Kebutuhan

- **AS-1** Pengirim tahu sisa jatah kirimnya hari itu.
- **AS-2** Status hanya bergerak maju satu langkah, atau ditolak.
- **AS-3** Kiriman bisa ditandai sensitif supaya tidak bisa diterbitkan. Naskah publik yang sudah ada ikut dihapus.
- **AS-4** Versi publik terpisah dari kiriman asli; yang asli tidak pernah keluar.
- **AS-5** Semua tindakan pengelola tercatat.

## Aturan dan batas

- Isi 10 sampai 2.000 karakter. Paling banyak 3 kiriman per hari menurut WIB, dengan jeda 60 detik.
- Jenis: saran, kritik, apresiasi, keluhan.
- Status: masuk, ditinjau, ditindaklanjuti, selesai. Ditolak bisa dari mana saja sebelum selesai dan wajib bercatatan.
- Penyunting tidak bisa menerbitkan suntingannya sendiri.
- Hanya **tanggal** kirim yang disimpan, bukan jamnya, supaya tidak bisa dicocokkan dengan orang.
- Tidak boleh ada kolom, log, atau pesan galat yang menghubungkan kiriman dengan pengirim.

## Keadaan gagal

- Jatah habis atau terlalu cepat: ditolak dengan pesan yang berbeda untuk masing-masing.
- Mencoba menerbitkan suntingan sendiri: ditolak dan diminta orang lain.
- Kiriman sedang terbit saat mau diubah: harus ditarik dulu. Kecuali menolaknya, yang sekaligus mencabut versi publiknya.

## Di luar cakupan

Balasan pribadi ke pengirim (karena pengirimnya tidak diketahui), lampiran foto, dan kiriman dari orang tanpa akun.

## Selesai bila

- Pemilik akses penuh ke database pun tidak menemukan nama pengirim di data aspirasi.
- Tidak ada satu orang yang bisa menyunting dan menerbitkan sendirian.
