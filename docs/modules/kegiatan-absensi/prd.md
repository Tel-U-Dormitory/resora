# PRD: Kegiatan dan absensi

Kegiatan internal SR dan DT: undangan, scan hadir, izin, dan poin kehadiran. Cara kerjanya di kode ada di [implementasi](implementasi.md).

## Masalah dan tujuan

Kehadiran dulu dicatat di formulir dan spreadsheet yang terpisah, sehingga sulit memastikan siapa yang benar-benar datang dan siapa yang mengubah catatan. Modul ini membuat satu catatan kehadiran per orang per kegiatan, dengan bukti waktu server dan lokasi, serta riwayat untuk setiap koreksi.

## Pengguna dan hak

| Siapa | Boleh |
| --- | --- |
| SR aktif | Melihat undangan, scan hadir, mengajukan izin, melihat riwayat dan poinnya |
| DT aktif | Melihat undangan, scan hadir, mengajukan izin, dan melihat riwayatnya |
| HCO | Membuat dan mengelola kegiatan yang mengundang SR, menampilkan QR SR, meninjau izin SR, membaca rekap dan poin |
| Kadep HCO, atau pemegang `ATTENDANCE_MANUAL_MANAGE` | Mencatat hadir manual SR dan mengoreksi poin |
| Kadep Adaptif, atau PIC Dorm Team (`DT_MANAGE`) | Mengelola kegiatan khusus DT. Di semua kegiatan: menampilkan QR DT, mencatat hadir manual DT, meninjau izin DT, dan membaca rekap DT |
| Superadmin | Semua di atas |

## Alur utama

1. **Membuat.** Pengelola mengisi judul, waktu, lokasi di peta, dan peserta. Hasilnya draf.
2. **Menerbitkan.** Daftar undangan dikunci sebagai salinan. Setelah ini hanya judul dan deskripsi yang bisa diubah.
3. **Berlangsung.** Sesi absensi terbuka otomatis saat mulai. Pengelola menampilkan QR dan kode 6 digit; peserta memindai atau mengetik kodenya di lokasi.
4. **Izin.** SR atau DT yang terlambat atau berhalangan mengajukan izin dengan bukti. Izin SR diputuskan HCO, izin DT diputuskan Kadep Adaptif atau PIC Dorm Team.
5. **Selesai.** Sesi ditutup otomatis 24 jam setelah jam selesai. Yang belum hadir tercatat alfa.
6. **Rekap.** Pengelola melihat kehadiran, mengunduh CSV, dan membaca rekap poin per periode menjabat.

## Kebutuhan

- **KG-1** Peserta bisa dipilih dari seluruh SR, departemen, INTI, Kadep, seluruh DT, kepanitiaan, atau perorangan, dengan pengecualian.
- **KG-2** Undangan yang sudah terbit tidak berubah walau jabatan orangnya berganti.
- **KG-3** Peserta bisa hadir lewat QR atau kode 6 digit dengan pemeriksaan yang sama.
- **KG-4** Peserta mendapat alasan yang jelas saat scan ditolak: terlalu jauh, GPS kurang akurat, kode kedaluwarsa, atau tidak diundang.
- **KG-5** SR dan DT bisa mengajukan izin dengan bukti foto atau video dan melihat keputusannya.
- **KG-6** Pengelola bisa mencabut QR yang bocor dan menerbitkan yang baru tanpa menutup sesi.
- **KG-7** Pencatatan dan koreksi manual wajib beralasan, dan catatan aslinya tetap terbaca di riwayat.
- **KG-8** Poin dihitung otomatis dari kehadiran dan bisa diunduh.
- **KG-9** Draf yang belum pernah dipakai bisa dihapus permanen.

## Aturan dan batas

Kegiatan campuran SR dan DT:

- Dibuat dan dikelola HCO dengan satu sesi, tetapi QR dan kodenya terpisah: HCO hanya mendapat milik SR, pengelola DT hanya milik DT.
- Yang boleh mencatat manual ditentukan oleh pesertanya, bukan oleh jenis kegiatannya.
- Kegiatan khusus DT tidak terlihat dan tidak bisa diubah HCO.

Kehadiran:

- Satu orang satu catatan per kegiatan. Scan ulang tidak membuat catatan kedua.
- Waktu server menentukan lebih awal, tepat waktu, atau telat. Toleransi bawaan 15 menit.
- Akurasi GPS paling buruk 40 m. Radius lokasi bawaan 20 m. QR berlaku bawaan 360 menit.
- Kode 6 digit berganti tiap 60 detik.

Izin:

- Jenisnya telat dengan izin, tidak hadir 5K, dan tidak hadir non-5K. 5K berarti kesehatan, keluarga, kuliah, kegiatan kampus resmi, dan kondisi darurat.
- Alasan 3 sampai 1.000 karakter. Bukti 1 sampai 3 berkas, masing-masing paling besar 15 MB setelah dikompres; video paling lama 60 detik.
- Setelah kegiatan selesai, hanya 5K darurat yang diterima.
- Peninjau tidak bisa meninjau izinnya sendiri, dan hanya melihat izin peserta yang menjadi urusannya. Syarat izin DT sama dengan SR.

Poin (sesuai [pedoman HCO](../../reference/pedoman-penilaian-hco.md)):

| Kehadiran | Skala 10 |
| --- | --- |
| Tepat waktu | 10 |
| Telat sampai 15 menit | 7, dengan izin 8 |
| Telat lebih dari 15 menit | 5, dengan izin 6 |
| Tidak hadir dengan izin | 5K 4, non-5K 3 |
| Alfa | 0 |

- Skala 10 dipakai untuk kegiatan seluruh SR tanpa pengecualian dan Rapat All Panitia. Kegiatan sebagian SR memakai skala 6.
- Sidak memakai nilai maksimum per periode penilaian, bawaan 10.
- Rapat departemen dan divisi tidak dihitung.
- Poin adalah laporan terpisah dan **tidak masuk total nilai** SR.
- Tidak seorang pun boleh mengoreksi poinnya sendiri.

## Keadaan gagal

- GPS atau kamera tidak bisa dipakai: peserta diarahkan memakai kode, dan bila lokasinya tetap gagal, menghubungi HCO untuk dicatat manual.
- Jaringan putus saat scan: peserta boleh mengulang tanpa takut tercatat dua kali.
- QR dicabut atau kedaluwarsa: ditolak, peserta diminta memindai yang baru.
- Layar pengelola gagal mengambil kode terbaru: kode terakhir tetap tampil dengan peringatan bahwa bisa sudah basi.
- Kegiatan ditutup sebelum mulai dianggap batal, bukan alfa.

## Di luar cakupan

Kegiatan untuk orang tanpa akun ([Peserta luar](../peserta-luar/prd.md)), notifikasi push, kalender eksternal, dan jaminan mutlak bahwa lokasi tidak dipalsukan.

## Selesai bila

- Yang tidak diundang, di luar radius, atau memakai QR kedaluwarsa selalu ditolak server.
- Kiriman ganda dan bersamaan menghasilkan tepat satu catatan.
- Laporan memuat semua undangan, termasuk yang tidak hadir.
- Setiap koreksi menunjukkan nilai lama, nilai baru, pelaku, dan alasannya.

## Hal terbuka

- Izin yang dicatat HCO lewat input manual langsung disetujui. Perlu dipastikan ke HCO.
- Kode 6 digit belum punya batas percobaan salah.
- Kegiatan yang sudah terbit belum bisa ditutup atau dibatalkan dari layar, walau API-nya ada.
