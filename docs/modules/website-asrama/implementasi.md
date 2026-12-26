# Implementasi: Website asrama

Status: selesai dan dipakai layar 3.0.0. Kebutuhannya ada di [PRD](prd.md).

## Cara kerja

| Bagian | Berkas di `packages/api/src/modules/cms` |
| --- | --- |
| Artikel, prestasi, kegiatan | `cms-content.ts` |
| Galeri dan unggahan | `cms-media.ts`, `cms-video.ts` |
| Salinan publik media | `cms-media-sync.ts` |
| Tur foto | `cms-photo-tour.ts` |
| Informasi | `cms-structured-pages.ts` |
| Gedung dan SR | `cms-directory.ts` |
| Bacaan untuk situs | `cms-public-read.ts`, `cms-public-events.ts` |

- Unggahan berjalan tiga langkah: minta alamat sementara, kirim dari browser ke R2, lalu server memeriksa isi berkas dan memasukkannya ke galeri.
- Media tersimpan di bucket tertutup. Saat dipakai konten yang terbit, salinannya dibuat di bucket publik; saat tidak lagi dipakai, salinannya dihapus.
- Jawaban untuk situs dibentuk fungsi `projectPublic*` yang menyebut kolomnya satu per satu.
- Rute publik ada di `apps/server/src/public-cms.ts`, `apps/server/src/public-directory.ts`, dan `apps/server/src/public-openapi.ts`.

## Keputusan teknis

- Kontrak publik ditulis di `public-api.openapi.json` dan dicocokkan oleh tes. Ubah keduanya bersama, lalu samakan salinan di repo situs.
- Isi publik dikirim tanpa penyimpanan sementara (`no-store`), kecuali daftar kategori yang boleh disimpan 60 detik.
- Penyelarasan media publik berjalan setelah transaksi selesai. Bila gagal, kontennya tetap tersimpan dan editor diberi tahu.

## Keterbatasan

- Unggah media butuh keenam variabel `R2_*`, termasuk bucket publik.
- Video tidak diubah formatnya di server. MP4 yang tidak *faststart* harus disimpan ulang oleh editor.

## Mengubah dan menguji

- Setelah mengubah jawaban publik, baca [aturan kontraknya](../../reference/api-publik-cms.md#aturan-kontrak).
- Jalankan tesnya langsung:

  ```bash
  bun --no-env-file test packages/api/src/modules/cms apps/server/src/public-cms.test.ts apps/server/src/public-directory.test.ts apps/server/src/public-openapi.test.ts
  ```

<!-- OTOMATIS:MULAI -->
## Isi kode

Diisi `pnpm run context`. Jangan disunting tangan.

### Halaman

- `/cms`
- `/cms/[id]`
- `/cms/[id]/ubah`
- `/cms/galeri`
- `/cms/gedung`
- `/cms/informasi`
- `/cms/kegiatan`
- `/cms/kegiatan/[id]`
- `/cms/sr`
- `/cms/tur`

### Prosedur tRPC

| Router | Membaca | Mengubah |
| --- | --- | --- |
| `cms` | `contents`, `media`, `photoTour`, `information`, `buildings`, `seniorResidents` | `saveContent`, `setContentStatus`, `deleteContent`, `createUpload`, `completeUpload`, `deleteMedia`, `savePage`, `saveBuildings` |

### Tabel database

`cms_contents`, `cms_media`, `cms_upload_intents`, `cms_content_media`, `cms_public_renditions`, `cms_audits`

### Kode galat

| Kode dari server | Kalimat di layar |
| --- | --- |
| `CMS_CATEGORY_FILTER_CONFLICT` | pesan umum layarnya |
| `FOTO_GANDA` | Ada foto yang dobel. Buang salah satunya, ya. |
| `FOTO_TIDAK_VALID` | Fotonya nggak bisa dibaca. Pakai JPG, PNG, atau WebP, ya. |
| `GEDUNG_TIDAK_ADA` | Gedungnya nggak ketemu. Muat ulang halaman, ya. |
| `INFORMASI_BELUM_LENGKAP` | Isinya belum lengkap, jadi belum bisa terbit. |
| `KODE_KAMPUS_DIPAKAI` | Kode kampus itu sudah dipakai gedung lain. |
| `LAPORAN_BERUBAH` | Ada yang baru mengubah datanya. Muat ulang, lalu coba lagi, ya. |
| `LAPORAN_TIDAK_ADA` | Datanya nggak ketemu atau sudah dihapus. Muat ulang halaman, ya. |
| `MEDIA_DIPAKAI` | Ada media yang masih dipakai. Lepas dulu dari kontennya. |
| `MEDIA_TIDAK_ADA` | Ada media yang sudah dihapus. Pilih lagi dari galeri, ya. |
| `TANGGAL_WAJIB` | Isi tanggalnya dulu, ya. |
| `TUR_BELUM_LENGKAP` | Turnya belum lengkap, jadi belum bisa terbit. |
| `UNGGAHAN_KEDALUWARSA` | Unggahannya kelamaan. Pilih ulang berkasnya, ya. |
| `VIDEO_TIDAK_VALID` | Videonya nggak bisa dibaca. Pakai MP4, ya. |

### Berkas dan isinya

**`apps/server/src`**

| Berkas | Yang diekspor |
| --- | --- |
| `public-cms.ts` | `createPublicCmsRouter` |
| `public-directory.ts` | `createPublicDirectoryRouter` |
| `public-openapi.ts` | `createPublicOpenApiRouter` |

**`apps/web/src/features/cms`**

| Berkas | Yang diekspor |
| --- | --- |
| `bagian.tsx` | `JENIS`, `tanggalSitus`, `alamatKonten`, `STATUS`, `HAPUS`, `kurang`, `Pratinjau`, `Diubah`, dan 3 lagi |
| `halaman-cms.tsx` | `HalamanCms` |
| `halaman-ubah-konten.tsx` | `HalamanUbahKonten` |
| `halaman.tsx` | `TurFoto`, `Informasi`, `DaftarGedung`, `DaftarSr` |
| `media.tsx` | `PilihMedia`, `SusunFoto`, `Galeri` |
| `public.ts` | meneruskan ekspor atau tipe saja |

**`packages/api/src/modules/cms`**

| Berkas | Yang diekspor |
| --- | --- |
| `cms-content.ts` | `listContents`, `slugFromTitle`, `saveContent`, `setContentStatus`, `deleteContent` |
| `cms-directory.ts` | `mapBuildingGroup`, `projectPublicBuildings`, `projectPublicSeniorResidents`, `listPublicBuildings`, `listPublicSeniorResidents`, `readBuildings`, `saveBuildings`, `readSeniorResidents` |
| `cms-editor.ts` | `STATUS_ON_SCREEN`, `readCms`, `editCms`, `publicationChange`, `editorStamp`, `requirePublicStorage`, `syncAfterCommit` |
| `cms-media-sync.ts` | `planPublicMediaReconciliation`, `collectDesiredMediaIds`, `syncPublicMedia` |
| `cms-media.ts` | `presentMedia`, `assertMediaExists`, `listMedia`, `createUpload`, `completeUpload`, `deleteMedia` |
| `cms-photo-tour.ts` | `ASRAMA_PHOTO_TOUR_SLUG`, `validatePhotoTourPublishReadiness`, `projectPublicPhotoTour`, `readPhotoTour`, `savePhotoTour`, `getPublishedAsramaPhotoTour` |
| `cms-public-events.ts` | `projectPublicEventSummary`, `projectPublicEventDetail`, `listPublishedEvents`, `getPublishedEvent` |
| `cms-public-read.ts` | `listPublishedCmsContents`, `getPublishedCmsContent`, `cmsPublicTaxonomy` |
| `cms-public-summary.ts` | `publicCmsSummary` |
| `cms-structured-pages.ts` | `STRUCTURED_PAGE_SECTION_MAP`, `projectPublicStructuredPage`, `readInformation`, `saveInformation`, `getPublishedStructuredPage` |
| `cms-video.ts` | `CMS_MAX_VIDEO_BYTES`, `CMS_MAX_VIDEO_DURATION_SECONDS`, `CMS_MAX_ACTIVITY_VIDEOS`, `CMS_VIDEO_HEADER_INSPECT_BYTES`, `UploadedVideoValidationError`, `inspectMp4HeaderBytes` |
| `cms.contracts.ts` | `CMS_SECTIONS`, `CMS_CATEGORIES`, `CMS_CATEGORY_LABELS`, `CMS_SECTION_LABELS`, `CMS_IMAGE_TYPES`, `CMS_MAX_IMAGE_BYTES`, `CMS_MAX_IMAGES`, `CONTENT_TYPES`, dan 16 lagi |
| `cms.public.ts` | `publicCmsOpenApiSpec` |
| `cms.router.ts` | `cmsRouter` |
| `public-api.openapi.json` | meneruskan ekspor atau tipe saja |

### Tes

- `apps/server/src/public-cms.test.ts`
- `apps/server/src/public-directory.test.ts`
- `apps/server/src/public-openapi.test.ts`
- `packages/api/src/modules/cms/cms-directory.test.ts`
- `packages/api/src/modules/cms/cms-photo-tour.test.ts`
- `packages/api/src/modules/cms/cms-public-events.test.ts`
- `packages/api/src/modules/cms/cms-structured-pages.test.ts`
- `packages/api/src/modules/cms/cms-video.test.ts`
- `packages/api/src/modules/cms/cms.test.ts`
- `packages/api/src/modules/cms/tests/integration/cms.integration.test.ts`
<!-- OTOMATIS:SELESAI -->
