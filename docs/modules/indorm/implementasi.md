# Implementasi: inDorm

Status: selesai dan dipakai layar 3.1.0. Kebutuhannya ada di [PRD](prd.md).

## Cara kerja

- Kode memakai nama lama: modul `daily-log`, router `dailyLog`, rute `/berita-acara`. Yang dilihat pengguna selalu "inDorm".
- Postingan, foto, suka, dan komentar ada di tabel `daily_log_posts`, `daily_log_post_photos`, `daily_log_post_likes`, dan `daily_log_post_comments`.
- Foto dikecilkan di perangkat, dikirim bersama postingannya, lalu disimpan server ke R2 yang tertutup. Layar mendapat alamat sementara.
- Server mengirim 300 postingan terbaru sekaligus. Saringan topik dan penulis bekerja di layar.

## Keputusan teknis

- Foto disimpan sebelum transaksi. Bila transaksinya gagal, foto yang baru diunggah dihapus lagi.
- Nama teknis tidak diganti supaya tautan lama tetap berjalan.

## Keterbatasan

- Postingan lebih lama dari 300 terbaru tidak bisa dibuka lewat aplikasi.
- Tabel `daily_logs`, `daily_log_media`, `daily_log_upload_intents`, `daily_log_notes`, dan `daily_log_audits` berisi berita acara versi lama. Tidak ada kode yang membacanya; datanya sengaja dibiarkan.

## Mengubah dan menguji

- `pnpm run test:daily-log`. Tesnya tes integrasi, jadi butuh [database uji](../../perintah.md#tes-integrasi).

<!-- OTOMATIS:MULAI -->
## Isi kode

Diisi `pnpm run context`. Jangan disunting tangan.

### Halaman

- `/berita-acara`
- `/berita-acara/[id]`

### Prosedur tRPC

| Router | Membaca | Mengubah |
| --- | --- | --- |
| `dailyLog` | `list` | `save`, `remove`, `like`, `comment`, `removeComment` |

### Tabel database

`daily_log_posts`, `daily_log_post_photos`, `daily_log_post_likes`, `daily_log_post_comments`, `daily_logs`, `daily_log_media`, `daily_log_upload_intents`, `daily_log_notes`, `daily_log_audits`

### Kode galat

| Kode dari server | Kalimat di layar |
| --- | --- |
| `GEDUNG_TIDAK_ADA` | Gedungnya nggak ketemu. Muat ulang halaman, ya. |
| `LAPORAN_BERUBAH` | Ada yang baru mengubah datanya. Muat ulang, lalu coba lagi, ya. |
| `LAPORAN_BUKAN_HAK` | Akunmu belum punya akses untuk ini. |
| `LAPORAN_TIDAK_ADA` | Datanya nggak ketemu atau sudah dihapus. Muat ulang halaman, ya. |

### Berkas dan isinya

**`apps/web/src/features/daily-log`**

| Berkas | Yang diekspor |
| --- | --- |
| `bagian.tsx` | `DASAR`, `TOPIK`, `NAMA_JENIS`, `namaTopik`, `Hati`, `useSuka`, `KartuMomen`, `DaftarKomentar`, dan 4 lagi |
| `halaman-indorm.tsx` | `HalamanInDorm` |
| `public.ts` | meneruskan ekspor atau tipe saja |

**`packages/api/src/modules/daily-log`**

| Berkas | Yang diekspor |
| --- | --- |
| `daily-log.contracts.ts` | `POST_TOPICS`, `savePostSchema`, `postIdSchema`, `likePostSchema`, `commentPostSchema`, `removeCommentSchema` |
| `daily-log.public.ts` | `readRecentPosts`, `readTrendingPost` |
| `daily-log.router.ts` | `dailyLogRouter` |
| `daily-log.service.ts` | `listPosts`, `savePost`, `removePost`, `likePost`, `commentPost`, `removeComment` |

### Tes

- `packages/api/src/modules/daily-log/tests/integration/daily-log.integration.test.ts`
<!-- OTOMATIS:SELESAI -->
