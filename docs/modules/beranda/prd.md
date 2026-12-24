# PRD: Beranda dan Ditmawa

Halaman pembuka tiap peran, menu lengkap, dan ringkasan untuk Ditmawa. Cara kerjanya di kode ada di [implementasi](implementasi.md).

## Masalah dan tujuan

Dengan banyak modul, orang mudah melewatkan hal yang harus dikerjakan. Beranda menjawab "apa yang perlu kulakukan sekarang?" dalam satu layar. Ditmawa butuh gambaran keadaan asrama tanpa membuka data pribadi.

## Pengguna dan hak

| Halaman | Untuk |
| --- | --- |
| Beranda (`/beranda`) | SR, DT, dan superadmin, isinya sesuai hak masing-masing |
| Layanan (`/layanan`) | Pengguna HP, daftar semua modul yang boleh dibuka |
| Ditmawa (`/ditmawa`) | Akun Ditmawa |

## Alur utama

1. Setelah masuk, pengguna diarahkan ke halaman pembuka sesuai perannya.
2. Beranda menampilkan sorotan, jadwal terdekat, dan tugas yang belum selesai.
3. Pengguna mengetuk salah satunya dan langsung sampai di tempat mengerjakannya.
4. Ditmawa memilih periode dan membaca ringkasan kegiatan, penilaian, pelanggaran, dan kebersihan.

## Kebutuhan

- **BR-1** Tugas hanya muncul bila memang harus dikerjakan pengguna itu, dan hilang setelah selesai.
- **BR-2** Sorotan diurutkan dari yang paling penting dan bisa ditutup. Yang sudah ditutup muncul lagi hanya bila isinya berubah.
- **BR-3** Menu Layanan di HP setara dengan menu samping di desktop.
- **BR-4** Ringkasan Ditmawa bisa dilihat per periode menjabat, termasuk yang lampau.

## Aturan dan batas

- Yang bisa menjadi sorotan: nilai final, keputusan izin, masa tugas DT hampir habis, feedback baru, masuk kepanitiaan, info aplikasi, aspirasi yang ditanggapi, dan postingan inDorm yang ramai.
- Ditmawa hanya membaca. Tidak ada nama penilai, identitas pelanggar, atau data pribadi yang tidak perlu.
- Penilaian yang tampil untuk Ditmawa hanya yang sudah final.
- Data yang belum ada ditulis strip, bukan nol.

## Keadaan gagal

- Satu bagian gagal dimuat: bagian lain tetap tampil dan yang gagal bisa dicoba lagi.
- Belum ada data di periode terpilih: tampil keadaan kosong, bukan angka nol yang menyesatkan.

## Di luar cakupan

Susunan beranda yang bisa diatur sendiri, grafik analitik bebas, dan ekspor laporan Ditmawa.

## Selesai bila

- Angka di Beranda dan Ditmawa sama dengan angka di modul asalnya.
- Ditmawa tidak bisa memperoleh identitas orang lewat halaman ini maupun jawabannya di API.
