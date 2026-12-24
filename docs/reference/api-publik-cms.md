# API publik situs asrama

Dibaca situs asrama. Hanya baca, tanpa login dan tanpa cookie.

- Kontrak lengkap: `packages/api/src/modules/cms/public-api.openapi.json`
- Di server: `/api/v1/public/cms/docs` (Swagger) dan `/api/v1/public/cms/openapi.json`

Pengelolaan isinya ada di modul [website asrama](../modules/website-asrama/prd.md) dan [aspirasi](../modules/aspirasi/prd.md).

Awalan `/api/v1/public/cms`. Awalan lama `/api/public/cms` melayani rute konten yang sama, tetapi tanpa gedung, SR, dan Swagger.

| Alamat | Isi |
| --- | --- |
| `/taxonomy` | Daftar jenis dan kategori konten |
| `/contents`, `/contents/{slug}` | Artikel dan prestasi. Saring dengan `section`, `category`, `categories` |
| `/events`, `/events/{slug}` | Kegiatan untuk publik, bukan kegiatan internal |
| `/buildings` | Gedung aktif |
| `/senior-residents` | SR aktif di periode berjalan. Saring dengan `building` |
| `/pages/{slug}` | Informasi: `dorm-life`, `sr-organization`, `sr-roles` |
| `/photo-tours/asrama` | Tur foto udara dan dekat |

Daftar berhalaman memakai `page` dan `pageSize` (1 sampai 50, bawaan 12), terbaru dulu.

Aspirasi yang terbit punya alamat sendiri di luar awalan itu: `/api/public/aspirasi`.

## Umur jawaban

| Isi | Boleh disimpan |
| --- | --- |
| Konten, kegiatan, gedung, SR, informasi, tur | Tidak (`no-store`) |
| `/taxonomy` | 60 detik |
| Aspirasi | 60 detik |

## Aturan kontrak

- Hanya konten terbit. Kolom yang keluar didaftar satu per satu; NIM, kontak, nama penyunting, dan kunci berkas tidak pernah ikut.
- Menambah kolom boleh. Mengubah arti, mengganti nama, atau menghapus kolom merusak situs asrama, jadi buat versi baru.
- Ubah berkas OpenAPI di perubahan yang sama, lalu samakan salinannya di repo situs asrama.
