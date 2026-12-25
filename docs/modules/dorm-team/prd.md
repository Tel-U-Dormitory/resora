# PRD: Dorm Team

Keanggotaan mahasiswa yang membantu asrama selama masa tugas tertentu. Cara kerjanya di kode ada di [implementasi](implementasi.md).

## Masalah dan tujuan

DT bertugas sementara dan bisa pindah gedung atau diperpanjang. Tanpa catatan yang rapi, akun lama tetap aktif dan riwayat penugasan hilang. Modul ini mengikat akses akun DT pada masa tugasnya dan menyimpan setiap perubahannya.

## Pengguna dan hak

| Siapa | Boleh |
| --- | --- |
| Kadep Adaptif, PIC Dorm Team (izin `DT_MANAGE`), dan superadmin | Mengelola DT semua gedung: mendaftarkan, mengaktifkan, menolak, memindahkan, memperpanjang, mengakhiri, mengarsipkan, mereset sandi |
| SR aktif lain, dari departemen mana pun | Mengelola DT di gedungnya sendiri: melihat, mendaftarkan, mengaktifkan, menolak, mengganti program kerja, mereset sandi, mengakhiri. Tidak bisa memindahkan, memperpanjang, atau mengarsipkan |
| DT | Melihat keanggotaan, sisa masa tugas, dan partisipasinya sendiri |

## Alur utama

1. Pengelola atau SR gedung mendaftarkan calon: nama, NIM, email, gedung, periode, tanggal, dan program kerja.
2. Calon diaktifkan, dan sandi sementaranya tampil sekali. Atau calon ditolak dengan alasan.
3. Selama bertugas, DT bisa dipindah gedung, diganti program kerjanya, atau diperpanjang.
4. Masa tugas habis dengan sendirinya, atau diakhiri lebih awal dengan alasan.
5. Anggota lama diarsipkan.

## Kebutuhan

- **DT-1** Daftar bisa disaring menurut status dan dicari.
- **DT-2** Riwayat penugasan dan perubahan status lengkap per orang.
- **DT-3** Partisipasi kegiatan tiap DT terlihat oleh pengelola dan oleh DT itu sendiri.
- **DT-4** DT mendapat kabar di Beranda mulai 14 hari sebelum masa tugasnya habis.
- **DT-5** Orang yang pernah menjadi DT bisa didaftarkan lagi dengan akun yang sama.

## Aturan dan batas

- Status: calon, aktif, habis, berakhir, ditolak. "Habis" dihitung dari tanggal, tidak disimpan.
- NIM 8 sampai 15 digit. Satu orang hanya boleh punya satu keanggotaan yang masih calon atau aktif.
- Akun dibuat saat calon didaftarkan, tetapi baru bisa dipakai setelah diaktifkan.
- Akun DT hanya bisa masuk selama masa tugasnya.
- Perpanjangan harus melewati tanggal akhir yang sekarang.
- Menolak, memindahkan, memperpanjang, dan mengakhiri wajib beralasan.
- Anggota diarsipkan, tidak dihapus.
- SR gedung mengikuti gedung pada profilnya. Mendaftarkan atau mengubah DT gedung lain ditolak server.

## Keadaan gagal

- Tanggal akhir calon sudah lewat saat diaktifkan: ditolak, tanggalnya harus dibetulkan dulu.
- Gedung calon sudah nonaktif saat diaktifkan: ditolak, gedungnya harus diganti dulu.
- NIM atau email sudah dipakai: ditolak dengan sebabnya.
- Statusnya keburu diubah orang lain: diminta memuat ulang.

## Di luar cakupan

Penilaian kinerja DT, honor, dan jadwal jaga.

## Selesai bila

- Akun DT ditolak mulai hari setelah tanggal akhirnya, tanpa tindakan siapa pun.
- Setiap perubahan status dan gedung punya pelaku, waktu, dan alasan.
