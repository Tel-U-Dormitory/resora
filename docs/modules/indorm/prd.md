# PRD: inDorm

Linimasa momen asrama. Dulu bernama berita acara, sehingga rutenya masih `/berita-acara`. Cara kerjanya di kode ada di [implementasi](implementasi.md).

## Masalah dan tujuan

Berita acara lama terasa seperti laporan administrasi dan jarang diisi. inDorm menggantinya dengan cerita singkat dan foto, supaya kejadian sehari-hari di asrama tetap tercatat dan Ditmawa bisa melihat suasananya.

## Pengguna dan hak

| Siapa | Boleh |
| --- | --- |
| SR dan DT aktif | Menulis, menyukai, berkomentar, menghapus miliknya |
| Superadmin | Menyukai, berkomentar, dan menghapus postingan atau komentar siapa pun |
| Ditmawa | Membaca saja |

## Alur utama

1. Penulis menulis cerita atau memilih foto, memberi topik dan gedung bila perlu, lalu mengirim.
2. Postingan tampil paling atas di linimasa.
3. Orang lain menyukai dan berkomentar.
4. Penulis bisa mengubah atau menghapus postingannya.

## Kebutuhan

- **IN-1** Postingan boleh berisi teks saja, foto saja, atau keduanya.
- **IN-2** Linimasa bisa disaring menurut topik dan penulis.
- **IN-3** Foto dikecilkan di perangkat sebelum dikirim.
- **IN-4** Komentar terlihat bersama postingannya, lengkap dengan nama dan peran.

## Aturan dan batas

- Teks sampai 1.000 karakter, paling banyak 4 foto. Tidak boleh kosong keduanya.
- Topik: Seru, Tugas, Kegiatan, Bebas.
- Gedung opsional dan harus gedung yang aktif.
- Komentar 1 sampai 300 karakter.
- Yang tampil hanya 300 postingan terbaru.

## Keadaan gagal

- Foto rusak atau terlalu besar: ditolak dengan pesan yang menyebut fotonya.
- Penyimpanan foto belum diatur: postingan teks tetap bisa dikirim.
- Postingan sudah dihapus saat dikomentari: pesan "datanya sudah dihapus".

## Di luar cakupan

Video, menandai orang, membagikan ulang, dan menampilkan berita acara versi lama.

## Selesai bila

- Ditmawa tidak bisa menulis, menyukai, atau berkomentar, termasuk lewat API.
- Hanya pemilik dan superadmin yang bisa menghapus.
