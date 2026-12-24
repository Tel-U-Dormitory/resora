# Implementasi: Aspirasi

Status: selesai dan dipakai layar 3.1.0. Kebutuhannya ada di [PRD](prd.md).

## Cara kerja

- `packages/api/src/modules/aspiration/aspiration.service.ts` mengurus kiriman, status, catatan, dan penerbitan. Semua tindakan pengelola lewat satu fungsi, `changeAspiration`, yang mengunci baris dan menulis riwayat.
- Batas harian memakai penghitung terpisah. Kuncinya HMAC dari ID pengguna, bukan ID-nya, dan penghitung hari sebelumnya dihapus saat ada kiriman baru.
- Situs asrama membaca lewat `apps/server/src/public-aspiration.ts` di `/api/public/aspirasi`, hanya teks publik yang sudah terbit.

## Keputusan teknis

- Tabel aspirasi tidak punya kolom pengirim. Ini jaminan bentuk data, bukan sekadar menyembunyikan kolom.
- Riwayat kiriman masuk mencatat pelaku kosong, dan waktunya dibulatkan ke tanggal.
- Penyunting dan penerbit dibandingkan di server saat menerbitkan.
- Menandai sensitif atau menolak ikut menghapus versi publiknya.
- Jawaban publik boleh disimpan sementara 60 detik oleh browser dan CDN, jadi penarikan bisa terlambat sekitar satu sampai dua menit di sana.

## Keterbatasan

- Selama hari yang sama, orang yang memegang `BETTER_AUTH_SECRET` **dan** akses database bisa mengetahui berapa kali seseorang mengirim, tetapi tidak yang mana kirimannya.
- Gaya bahasa atau isi yang ditulis pengirim sendiri tetap bisa membuka identitasnya.

## Mengubah dan menguji

- Sebelum menambah log, kolom, atau pesan galat, pastikan tidak menghubungkan kiriman dengan pengirim.
- `pnpm run test:aspiration`.

<!-- OTOMATIS:MULAI -->
## Isi kode

Diisi `pnpm run context`. Jangan disunting tangan.

### Halaman

- `/aspirasi`
- `/aspirasi/[id]`

### Prosedur tRPC

| Router | Membaca | Mengubah |
| --- | --- | --- |
| `aspiration` | `quota`, `published`, `managed` | `submit`, `changeStatus`, `note`, `toggleSensitivity`, `draft`, `publish`, `withdraw` |

### Tabel database

`aspirations`, `aspiration_notes`, `aspiration_audits`, `aspiration_submission_counters`

### Kode galat

| Kode dari server | Kalimat di layar |
| --- | --- |
| `ASPIRASI_BELUM_SIAP` | Kotak aspirasinya belum siap. Coba lagi nanti, ya. |
| `ASPIRASI_PENYUSUN_SAMA` | Teks ini kamu yang menyusun, jadi pengelola lain yang menerbitkan. |
| `ASPIRASI_SEDANG_TERBIT` | Aspirasi ini sedang terbit. Tarik dulu sebelum mengubahnya. |
| `GEDUNG_TIDAK_ADA` | Gedungnya nggak ketemu. Muat ulang halaman, ya. |
| `LAPORAN_BERUBAH` | Ada yang baru mengubah datanya. Muat ulang, lalu coba lagi, ya. |
| `LAPORAN_TIDAK_ADA` | Datanya nggak ketemu atau sudah dihapus. Muat ulang halaman, ya. |

### Berkas dan isinya

**`apps/server/src`**

| Berkas | Yang diekspor |
| --- | --- |
| `public-aspiration.ts` | `createPublicAspirationRouter` |

**`apps/web/src/features/aspiration`**

| Berkas | Yang diekspor |
| --- | --- |
| `formulir.tsx` | `FormulirAspirasi` |
| `halaman-aspirasi.tsx` | `HalamanAspirasi` |
| `jenis.ts` | `JENIS`, `PILIHAN_JENIS` |
| `public.ts` | meneruskan ekspor atau tipe saja |

**`packages/api/src/modules/aspiration`**

| Berkas | Yang diekspor |
| --- | --- |
| `aspiration-public-read.ts` | `aspirationPublicTaxonomy`, `listPublishedAspirations`, `readLatestPublishedAspiration`, `countUnreviewedAspirations` |
| `aspiration.contracts.ts` | `ASPIRATION_CATEGORIES`, `ASPIRATION_STATUSES`, `ASPIRATION_CATEGORY_LABELS`, `ASPIRATION_NEXT_STATUS`, `canChangeAspirationStatus`, `ASPIRATION_DAILY_LIMIT`, `ASPIRATION_MIN_INTERVAL_SECONDS`, `submitAspirationSchema`, dan 6 lagi |
| `aspiration.public.ts` | meneruskan ekspor atau tipe saja |
| `aspiration.router.ts` | `aspirationRouter` |
| `aspiration.service.ts` | `aspirationSubjectKey`, `aspirationQuota`, `submitAspiration`, `listPublishedForMembers`, `listManagedAspirations`, `changeAspirationStatus`, `noteAspiration`, `toggleAspirationSensitivity`, dan 3 lagi |

### Tes

- `apps/server/src/public-aspiration.test.ts`
- `packages/api/src/modules/aspiration/aspiration.test.ts`
- `packages/api/src/modules/aspiration/tests/integration/aspiration.integration.test.ts`
<!-- OTOMATIS:SELESAI -->
