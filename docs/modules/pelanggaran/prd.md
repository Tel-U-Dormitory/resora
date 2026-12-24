# PRD: Pelanggaran

Laporan pelanggaran penghuni asrama. Cara kerjanya di kode ada di [implementasi](implementasi.md).

## Masalah dan tujuan

Laporan pelanggaran yang tersebar di obrolan sulit direkap, dan pelanggaran berulang tidak terlihat. Modul ini mencatat dengan bukti yang seragam dan menghitung berapa kali orang yang sama dilaporkan.

## Pengguna dan hak

| Siapa | Boleh |
| --- | --- |
| SR aktif | Melapor dan membaca semua laporan |
| Pelapor | Mengubah dan menghapus laporannya sendiri, dengan alasan |
| Superadmin | Semua di atas untuk laporan siapa pun |
| Ditmawa | Hanya angka ringkasan di [Ditmawa](../beranda/prd.md), tanpa identitas |

## Alur utama

1. SR mengisi jenis, NIM, nama, gedung, tanggal, kronologi, dan foto KTM.
2. Laporan masuk daftar. Bila NIM yang sama pernah dilaporkan, jumlahnya terlihat.
3. Pelapor membetulkan atau menghapus bila keliru, dengan alasan yang tercatat.

## Kebutuhan

- **PG-1** Daftar bisa dicari dan disaring menurut jenis dan gedung.
- **PG-2** Pelanggaran berulang dari orang yang sama terlihat tanpa menghitung manual.
- **PG-3** Ada rekap jumlah per jenis dan gedung.
- **PG-4** Riwayat perubahan laporan bisa dilihat.

## Aturan dan batas

- Jenis: merokok, mabuk, mencuri, pulang malam, gaduh, lainnya.
- NIM 8 sampai 15 digit, nama 3 sampai 100 karakter, kronologi 10 sampai 2.000 karakter.
- Tanggal kejadian tidak boleh setelah hari ini.
- Foto KTM wajib saat melapor. Saat mengubah, foto lama tetap dipakai bila tidak diganti.
- NIM yang sama dengan spasi atau penulisan berbeda dianggap orang yang sama.
- Pelanggaran tidak mengurangi nilai atau poin SR.
- Data ini sensitif. Foto KTM hanya dibuka lewat alamat sementara, dan teks di modul ini tidak memakai candaan.

## Keadaan gagal

- Foto gagal disimpan: laporan tidak ikut tersimpan, supaya tidak ada laporan tanpa bukti.
- Laporan diubah orang yang bukan pelapor: ditolak server.

## Di luar cakupan

Sanksi, surat peringatan, banding, dan pemberitahuan ke orang yang dilaporkan.

## Selesai bila

- DT dan Ditmawa tidak bisa membuka laporan, termasuk lewat API.
- Setiap perubahan dan penghapusan punya alasan dan pelakunya.
