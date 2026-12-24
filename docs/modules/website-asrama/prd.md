# PRD: Website asrama

CMS untuk situs publik asrama. Situsnya ada di repo lain dan membaca [API publik](../../reference/api-publik-cms.md). Cara kerjanya di kode ada di [implementasi](implementasi.md).

## Masalah dan tujuan

Mengubah isi situs lewat kode membuat MEDIA bergantung pada pengembang. Modul ini memberi MEDIA tempat menulis, mengatur foto, dan menerbitkan sendiri, sementara situs publik hanya bisa membaca yang sudah terbit.

## Pengguna dan hak

| Siapa | Boleh |
| --- | --- |
| MEDIA dan superadmin | Mengelola semua isi situs dan galeri |
| Pengunjung situs | Membaca yang terbit, tanpa masuk |

## Alur utama

1. Editor mengunggah foto atau video ke galeri.
2. Editor menulis artikel, prestasi, atau kegiatan, memilih media, lalu menyimpan draf atau menerbitkan.
3. Situs asrama mengambilnya lewat API publik.
4. Editor bisa menarik isi yang sudah terbit, atau menyuntingnya.

## Kebutuhan

- **WA-1** Artikel (berita, pengumuman, dokumentasi, kehidupan asrama, organisasi SR), prestasi, dan kegiatan dikelola di satu tempat.
- **WA-2** Galeri menunjukkan media mana yang sedang dipakai dan di mana.
- **WA-3** Tur foto berisi foto udara dan foto dekat dengan judul, narasi, dan titik fokus.
- **WA-4** Tiga bagian informasi: kehidupan asrama, organisasi SR, dan peran SR; masing-masing punya status sendiri.
- **WA-5** Nama resmi, kode kampus, dan kelompok gedung bisa diatur untuk situs.
- **WA-6** Daftar SR di situs mengikuti periode menjabat yang berjalan.
- **WA-7** Draf boleh belum lengkap; kelengkapan diperiksa saat terbit.

## Aturan dan batas

- Judul 3 sampai 200 karakter, ringkasan sampai 400, isi sampai 50.000.
- Paling banyak 10 foto per konten, masing-masing 10 MB, format JPG, PNG, atau WebP. Foto yang sama tidak boleh dua kali.
- Paling banyak 3 video per konten: YouTube, atau MP4 sampai 100 MB dan 5 menit yang bisa langsung diputar di web (*faststart*).
- Kegiatan wajib bertanggal.
- Tur foto terbit bila punya minimal 3 foto udara dan 2 foto dekat, lengkap dengan judul dan narasinya.
- Kode kampus tidak boleh dipakai dua gedung.
- Media yang masih dipakai tidak bisa dihapus.
- NIM, kontak, dan nama penyunting tidak pernah keluar lewat API publik.

## Keadaan gagal

- Unggahan terlalu lama atau berkasnya bukan format yang diaku: ditolak setelah isinya diperiksa server.
- Media sudah dihapus orang lain saat konten disimpan: ditolak dan diminta memilih lagi.
- Menarik konten langsung menghilangkannya dari API. Situs asrama bisa masih menyimpannya sebentar di sisi mereka.

## Di luar cakupan

Tampilan situs asrama, penjadwalan terbit, banyak bahasa, komentar pengunjung, dan statistik kunjungan.

## Selesai bila

- Draf dan konten yang ditarik tidak pernah muncul di API publik.
- Mengubah kontrak API publik tidak merusak situs yang sedang berjalan.
