# PRD: Notifikasi

Kabar RESORA yang sampai ke perangkat, walau aplikasinya sedang ditutup. Cara kerjanya di kode ada di [implementasi](implementasi.md).

## Masalah dan tujuan

Kabar, undangan, dan tugas hanya terlihat bila orang ingat membuka RESORA. Modul ini membawa yang penting ke layar HP dan komputer, dengan Galih dan nada khas RESORA, tanpa jadi berisik.

## Pengguna dan hak

Semua pengguna yang masuk boleh menyalakannya, per perangkat. Isi yang diterima mengikuti hak akun itu **saat notifikasi dikirim**, bukan saat perangkat didaftarkan.

| Topik | Isinya | Penerima |
| --- | --- | --- |
| Kabar | Inbox dan pengumuman baru | Pembaca kanal itu, kecuali penulisnya |
| Kegiatan | Undangan baru, satu jam sebelum mulai, dan belum scan | Yang diundang |
| Pengingat tugas | Penilaian, kamar, aspirasi, dan calon Dorm Team yang menunggu | Yang bertugas |
| Sorotan | Sorotan Beranda yang belum dilihat | Pemilik sorotan |

## Alur utama

1. Setelah masuk, pesan pembaruan 3.1.0 mengenalkan notifikasi satu kali. Coach mark-nya muncul saat Profil dibuka.
2. Pengguna menyalakan notifikasi dari tawaran di Beranda atau dari Profil, lalu mengizinkannya di peramban.
3. Notifikasi datang berisi judul dan teks singkat. Saat ditarik ke bawah, teks lengkap, gambar Galih, dan tombol tautannya terlihat.
4. Mengetuk notifikasi membuka halamannya. Mengetuk tombol tautan langsung membuka alamatnya, misalnya spreadsheet.
5. Bila RESORA sedang dilihat, kabar yang sama tampil di dalam aplikasi, lengkap dengan nada RESORA.

## Kebutuhan

- **NT-1** Notifikasi sampai walau RESORA ditutup, selama perangkat terdaftar dan tersambung ke internet.
- **NT-2** Tautan di isi kabar bisa ditekan, baik dari notifikasi maupun di halaman kabarnya.
- **NT-3** Tiap topik bisa dibisukan sendiri di tiap perangkat.
- **NT-4** Ada tombol untuk mencoba kirim dan untuk mengunduh nada.
- **NT-5** Keluar akun menghentikan notifikasi akun itu di perangkat tersebut.
- **NT-6** Satu kabar tidak dikirim dua kali ke orang yang sama.

## Aturan dan batas

- Izin peramban baru diminta setelah pengguna mengetuk tombol.
- Pengingat tugas dan sorotan hanya datang pukul 08.00 sampai 20.59 WIB. Kabar dan kegiatan datang kapan pun terjadi.
- Tugas bertenggat diingatkan tiap Senin, H-3, H-1, dan hari terakhir. Aspirasi dan calon Dorm Team diingatkan bila ada yang baru, atau tiap Senin.
- Sorotan tentang masukan, momen, dan aspirasi ditahan sampai pukul 17.00 dan paling banyak satu sehari, supaya waktunya tidak membocorkan siapa pengirimnya.
- Kabar yang terbit lebih dari 24 jam lalu, atau sebelum perangkat didaftarkan, tidak dikirim.
- Tombol tautan paling banyak dua. Tautan lain ada di halaman kabarnya.

## Keadaan gagal

- Izin diblokir, peramban tidak mendukung, atau iPhone yang belum memasang RESORA: Profil menjelaskan langkahnya.
- Server belum punya kunci: tawaran tidak muncul dan Profil mengatakannya.
- Layanan push sedang gangguan: dicoba lagi pada putaran berikutnya.
- Perangkat sudah dicabut: pendaftarannya dihapus.

## Di luar cakupan

Email, WhatsApp, membalas dari notifikasi, laporan siapa yang sudah menerima, dan aplikasi native.

## Selesai bila

- Broadcast berisi alamat spreadsheet sampai ke HP Android yang RESORA-nya ditutup, dan tombolnya membuka spreadsheet itu.
- DT dan Ditmawa tidak menerima isi Inbox.
- Setelah keluar akun, perangkat itu tidak menerima apa pun lagi.
