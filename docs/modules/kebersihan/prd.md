# PRD: Kebersihan kamar

Inspeksi kebersihan kamar per periode. Cara kerjanya di kode ada di [implementasi](implementasi.md).

## Masalah dan tujuan

Inspeksi dengan kertas atau formulir umum membuat kamar terlewat dan fotonya tercecer. Modul ini memberi tiap SR daftar kamar di gedungnya, menunjukkan yang belum diperiksa, dan memberi ADAPTIF gambaran kemajuan semua gedung.

## Pengguna dan hak

| Siapa | Boleh |
| --- | --- |
| SR aktif | Mengisi dan membaca kamar di gedungnya sendiri |
| Kadep ADAPTIF, atau pemegang `CLEAN_DORM_PERIOD_MANAGE` | Membuka dan mengubah periode, melihat kemajuan semua gedung |
| Superadmin | Semua di atas |
| Ditmawa | Angka ringkasan di [Ditmawa](../beranda/prd.md) |

## Alur utama

1. SR memastikan daftar kamar gedungnya benar: menambah, mengganti nomor, atau menonaktifkan.
2. ADAPTIF membuka periode: nama, tanggal, dan gedung yang ikut.
3. SR mendatangi kamar, memberi nilai, mengambil foto, dan menyimpan draf bila belum selesai.
4. Setelah lengkap, laporan dikirim.
5. ADAPTIF memantau kamar yang belum, draf, dan terkirim.

## Kebutuhan

- **KM-1** Tiap kamar punya status yang jelas: belum, draf, terkirim.
- **KM-2** Draf tersimpan di server, jadi bisa dilanjutkan dari HP lain atau oleh rekan segedung.
- **KM-3** Catatan konflik penghuni bisa disertakan.
- **KM-4** Hasil periode lama tetap bisa dibuka.

## Aturan dan batas

- Tiga nilai 1 sampai 5: toilet, kamar tidur, aroma.
- Untuk mengirim: ketiga nilai terisi, serta minimal satu foto toilet dan satu foto kamar tidur. Paling banyak 2 foto per bagian.
- Bila ada konflik, penjelasannya wajib. Catatan dan penjelasan sampai 500 karakter.
- Laporan hanya bisa diisi selama periodenya buka. Yang sudah terkirim tidak bisa diubah.
- Satu gedung tidak bisa ikut dua periode yang tanggalnya bertumpuk.
- Gedung sebuah periode tidak bisa diganti setelah periode dibuat, dan harus sudah punya daftar kamar.
- Lantai 1 sampai 99. Nomor kamar unik di gedungnya.
- Menonaktifkan kamar wajib beralasan. Kamar nonaktif yang sudah punya laporan tetap tampil di periode itu.

## Keadaan gagal

- Dua SR mengisi kamar yang sama: yang belakangan diberi tahu datanya sudah berubah.
- Periode habis saat mengisi: kiriman ditolak dan disebutkan sebabnya.
- Kamar gedung lain: ditolak server.

## Di luar cakupan

Jadwal piket, penilaian per penghuni, denda, dan pelaporan kerusakan fasilitas.

## Selesai bila

- Tidak ada kamar aktif yang hilang dari hitungan kemajuan.
- Setiap laporan terkirim punya ketiga nilai dan kedua jenis foto.
