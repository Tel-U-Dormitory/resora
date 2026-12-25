# Dokumentasi RESORA

Kode adalah kebenaran terakhir. Dokumen di sini menjelaskan aturan dan alasannya, bukan menyalin kode.

## Baru bergabung

Baca berurutan: [produk](product.md), [struktur folder](struktur-folder.md), [setup](setup.md), lalu PRD modul yang akan dikerjakan.

## Umum

| Dokumen | Menjawab |
| --- | --- |
| [Konteks](../CONTEXT.md) | Bagaimana kondisi proyek sekarang dan apa langkah berikutnya? |
| [Produk](product.md) | Untuk siapa aplikasinya, siapa boleh apa, apa arti istilahnya? |
| [Struktur folder](struktur-folder.md) | Apa isi tiap folder dan di mana mengubah sesuatu? |
| [Arsitektur](architecture.md) | Bagaimana bagian-bagiannya bekerja sama dan apa batasnya? |
| [Design system](design-system.md) | Bagaimana layar dibuat supaya seragam? |
| [Setup](setup.md) | Bagaimana menjalankannya di komputerku? |
| [Perintah](perintah.md) | Perintah apa saja yang ada, termasuk tes? |
| [Rencana luring](rencana-luring.md) | Bagaimana data tetap terbuka tanpa internet? (rancangan) |
| [Deployment](deployment.md) | Bagaimana merilis, memigrasi, dan memulihkan? |
| [Keputusan](decisions/README.md) | Kenapa dipilih begini? |

## Modul

Tiap modul punya satu folder berisi dua dokumen:

- **PRD**: masalah, pengguna, kebutuhan, aturan, dan kapan dianggap selesai. Ditulis tangan.
- **Implementasi**: cara kerjanya sekarang, alasannya, keterbatasannya, dan cara mengujinya. Bagian "Isi kode" di bawahnya diisi otomatis dari kode.

| Modul | Dokumen | Rute web | Router API |
| --- | --- | --- | --- |
| Akun dan identitas | [PRD](modules/identitas/prd.md), [implementasi](modules/identitas/implementasi.md) | `/masuk`, `/saya`, `/admin/akun`, `/verifikasi` | `identity` |
| Kegiatan dan absensi | [PRD](modules/kegiatan-absensi/prd.md), [implementasi](modules/kegiatan-absensi/implementasi.md) | `/kegiatan`, `/scan` | `attendance` |
| Kepanitiaan | [PRD](modules/kepanitiaan/prd.md), [implementasi](modules/kepanitiaan/implementasi.md) | `/kelola/kepanitiaan` | `committee` |
| Penilaian | [PRD](modules/penilaian/prd.md), [implementasi](modules/penilaian/implementasi.md) | `/penilaian`, `/f` | `penilaian`, `penilaianPublicForm` |
| Peserta luar | [PRD](modules/peserta-luar/prd.md), [implementasi](modules/peserta-luar/implementasi.md) | `/peserta-luar`, `/daftar`, `/tiket` | `guestEvent`, `activity` |
| Inbox dan pengumuman | [PRD](modules/kabar/prd.md), [implementasi](modules/kabar/implementasi.md) | `/inbox`, `/pengumuman` | `broadcast` |
| Notifikasi | [PRD](modules/notifikasi/prd.md), [implementasi](modules/notifikasi/implementasi.md) | bagian di `/saya` | `notification` |
| inDorm | [PRD](modules/indorm/prd.md), [implementasi](modules/indorm/implementasi.md) | `/berita-acara` | `dailyLog` |
| Aspirasi | [PRD](modules/aspirasi/prd.md), [implementasi](modules/aspirasi/implementasi.md) | `/aspirasi` | `aspiration` |
| Pelanggaran | [PRD](modules/pelanggaran/prd.md), [implementasi](modules/pelanggaran/implementasi.md) | `/pelanggaran` | `violations` |
| Kebersihan kamar | [PRD](modules/kebersihan/prd.md), [implementasi](modules/kebersihan/implementasi.md) | `/kebersihan` | `cleanDorm` |
| Dorm Team | [PRD](modules/dorm-team/prd.md), [implementasi](modules/dorm-team/implementasi.md) | `/dt` | `dt` |
| Website asrama | [PRD](modules/website-asrama/prd.md), [implementasi](modules/website-asrama/implementasi.md) | `/cms` | `cms` |
| Beranda dan Ditmawa | [PRD](modules/beranda/prd.md), [implementasi](modules/beranda/implementasi.md) | `/beranda`, `/layanan`, `/ditmawa` | `dashboard` |

## Rujukan

- [Pedoman penilaian HCO](reference/pedoman-penilaian-hco.md): aturan resmi dari HCO, jangan diubah tanpa HCO.
- [API publik situs asrama](reference/api-publik-cms.md)
- [Ingress Traefik](../deploy/traefik/README.md)
- [Uji beban](../tests/resora-loadtest/README.md)

## Merawat dokumen

| Yang berubah | Yang dilakukan |
| --- | --- |
| Kode sebuah modul | Jalankan `pnpm run context`. Bagian "Isi kode" ikut berubah, dan modul yang tulisan tangannya mungkin basi disebutkan |
| Perilaku atau aturan | Ubah `prd.md` dan `implementasi.md` modul itu di perubahan yang sama |
| Modul, fitur, router, atau rute baru | Daftarkan di `scripts/module-map.ts`, lalu buat folder dokumennya |
| Folder baru | Tambahkan ke [struktur folder](struktur-folder.md) |
| Perintah baru | Tambahkan ke [perintah](perintah.md) |
| Keputusan besar | Tulis [ADR](decisions/README.md) baru |

`pnpm run check:docs` menolak bagian otomatis yang basi, kode yang belum masuk modul, PRD yang bagiannya kurang, folder atau perintah yang belum dijelaskan, tautan mati, dan path yang tidak ikut git. Pemeriksaan ini bagian dari CI. Yang **tidak** bisa diperiksanya adalah apakah kalimatnya masih benar, jadi baca ulang tulisan tangannya.

- Satu fakta satu tempat. Tempat lain cukup menautkan.
- Tulis aturan dan alasan. Log pengerjaan cukup di git.
- Dokumen sebelum dirapikan (PRD lama, catatan fase, rilis 3.0.0 yang waktu itu masih ditulis 3.1.0) ada di riwayat git, commit `4628062`.
