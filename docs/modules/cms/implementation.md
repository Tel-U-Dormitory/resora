# Implementasi Modul `cms` (CMS Konten Website & Media Publik)

> **Phase 0 checkpoint (16 December 2026).** Public v1 serves contents, editorial events, directory, structured pages, photo tour and OpenAPI. The older content prefix shares the CMS content router. CMS owns editorial state and media, while Identity supplies approved directory DTOs and Events retains operational ownership. Video metadata checks and media-kind validation remain in the Phase 1 register. The dated notes below retain their original scope.

> **Status:** Modul baru terimplementasi di `resora-v2` (tidak ada di `resora` v1).  
> **Lingkup:** Editor artikel & prestasi untuk Departemen `MEDIA` / `SUPERADMIN` (`/cms`), manajemen galeri gambar (maks 10 gambar), sinkronisasi R2 bucket privat -> publik saat publish/unpublish (`cms_public_renditions`), serta REST API publik `/api/public/cms/*` untuk repository terpisah `landing-page-asrama`.

---

> Audit terbaru dan handoff: [Fase 0, 9 Desember 2026](#11-fase-0--audit-dan-baseline-integrasi-9-desember-2026). Scope target baru berbeda dari fitur yang sudah tersedia.

## 1. Perbandingan dengan RESORA v1 & Penambahan Stack

- **RESORA v1:** Tidak memiliki modul CMS maupun endpoint publik konten.
- **RESORA v2:** Menambahkan 6 tabel `cms_*`, dual-bucket R2 media sync (`cms-media-sync.ts` via `@resora/storage`), dan router HTTP publik Express `/api/public/cms/*`.

---

## 2. Artefak yang Dibuat

Daftar file sumber (tanpa file tes), diambil dari repository. Path dikelompokkan per folder.

**Skema database**

- `packages/db/src/schema/`: `cms.ts`

**API (logika domain)**

- `packages/api/src/modules/cms/`: `cms-media-sync.ts`, `cms-public-read.ts`, `cms-public-summary.ts`, `cms.contracts.ts`, `cms.public.ts`, `cms.router.ts`, `cms.service.ts`

**Server HTTP**

- `apps/server/src/`: `public-cms.ts`

**Halaman & route Next.js**

- `apps/web/src/app/(authenticated)/cms/[contentId]/`: `page.tsx`
- `apps/web/src/app/(authenticated)/cms/new/`: `page.tsx`
- `apps/web/src/app/(authenticated)/cms/`: `page.tsx`

**Komponen UI**

- `apps/web/src/features/cms/`: `cms-editor.tsx`, `cms-list.tsx`, `cms-ui.ts`, `public.ts`
- `apps/web/src/features/landing/`: `mascot-stage.tsx`, `mascot-switch.tsx`, `public.ts`, `welcome-page.tsx`

### Halaman landing aplikasi (bukan konten CMS)

Route `/` (`apps/web/src/app/page.tsx`) merender `WelcomePage` dari `features/landing/` (sudah ada sejak v1). Landing page publik yang mengonsumsi `/api/public/cms/*` berada di repository terpisah.

---

## 3. Dependensi & Library

Diambil dari pernyataan `import` pada file di bagian 2; versi dari `package.json` / katalog pnpm.

| Library eksternal | Versi | Kegunaan | Dipakai di |
| --- | --- | --- | --- |
| `@tanstack/react-query` | ^5.102.8 | cache & state server di UI | apps/web |
| `@trpc/client` | ^11.18.0 | klien API | apps/web |
| `@trpc/server` | ^11.18.0 | router API | packages/api |
| `drizzle-orm` | 1.0.0-rc.4 | ORM & skema PostgreSQL | packages/api, packages/db |
| `express` | ^5.2.1 | server HTTP | apps/server |
| `lucide-react` | ^1.41.0 | ikon | apps/web |
| `next` | 16.4.6 | framework web | apps/web |
| `react` | ^19.2.8 | UI | apps/web |
| `sonner` | ^2.0.8 | notifikasi toast | apps/web |
| `styled-components` | ^6.6.0 | CSS-in-JS pada komponen | apps/web |
| `zod` | ^4.5.4 | validasi input | packages/api |

- **Paket internal:** `@resora/api`, `@resora/auth`, `@resora/db`, `@resora/storage`, `@resora/ui`
- **Bawaan Node:** `node:crypto`

---

## 4. Alur UI/UX & Desain

1. **Daftar Konten (`/cms` — `CmsContentList`):**
   - Pencarian konten, filter `Jenis` (`PRESTASI` atau kategori `ARTIKEL`) & `Status` (`DRAFT`, `PUBLISHED`, `UNPUBLISHED`) lewat `BottomSheet`, paginasi 20 item, banner peringatan jika ada media publik belum tersinkronisasi (`retryMediaSync`), dan FAB ke `/cms/new`.
2. **Editor Konten (`/cms/new`, `/cms/[contentId]` — `CmsEditor`):**
   - Memilih section (`ARTIKEL` + kategori wajib, atau `PRESTASI` tanpa kategori), judul, ringkasan, isi, serta hingga 10 gambar dengan urutan (posisi 0 = cover) dan alt-text.
   - Tab pratinjau, publish langsung tanpa dialog approval tambahan, dialog konfirmasi Unpublish, serta riwayat audit perubahan.
3. **API Publik (`apps/server/src/public-cms.ts`):**
   - `GET /api/public/cms/taxonomy` (`Cache-Control: public, max-age=60, stale-while-revalidate=60`)
   - `GET /api/public/cms/contents` dan `GET /api/public/cms/contents/:slug` (`Cache-Control: no-store`, mengembalikan `404` bila `DRAFT`/`UNPUBLISHED`).

---

## 5. ERD Modul `cms`

Dibuat langsung dari skema Drizzle: 6 tabel, semua kolom dan foreign key. Entitas tanpa kolom (`user`) milik modul lain. Check constraint dan trigger ada di file skema serta migrasi.

```mermaid
erDiagram
    cms_contents ||--o{ cms_audits : "content_id"
    user ||--o{ cms_audits : "actor_user_id"
    cms_contents ||--o{ cms_content_media : "content_id"
    cms_media ||--o{ cms_content_media : "media_id"
    user ||--o{ cms_contents : "created_by_user_id"
    user ||--o{ cms_contents : "updated_by_user_id"
    user |o--o{ cms_contents : "published_by_user_id"
    user ||--o{ cms_media : "uploader_user_id"
    cms_media ||--o{ cms_public_renditions : "media_id"
    user ||--o{ cms_upload_intents : "uploader_user_id"
    cms_media |o--o{ cms_upload_intents : "result_media_id"
    cms_audits {
        uuid id PK
        uuid content_id FK
        text actor_user_id FK
        text action
        jsonb before_state "nullable"
        jsonb after_state "nullable"
        timestamptz created_at
    }
    cms_content_media {
        uuid content_id PK,FK
        uuid media_id PK,FK
        integer position
        text alt_text
    }
    cms_contents {
        uuid id PK
        text section
        text category "nullable"
        text slug UK
        text title
        text summary "nullable"
        text body
        text status
        integer version
        text created_by_user_id FK
        text updated_by_user_id FK
        text published_by_user_id FK "nullable"
        timestamptz created_at
        timestamptz updated_at
        timestamptz first_published_at "nullable"
        timestamptz published_at "nullable"
        timestamptz unpublished_at "nullable"
    }
    cms_media {
        uuid id PK
        text uploader_user_id FK
        text private_object_key UK
        text content_type
        bigint size_bytes
        integer width
        integer height
        timestamptz created_at
    }
    cms_public_renditions {
        uuid id PK
        uuid media_id FK
        text public_object_key UK
        text content_type
        timestamptz created_at
        timestamptz retired_at "nullable"
        timestamptz deleted_at "nullable"
        text last_error "nullable"
    }
    cms_upload_intents {
        uuid id PK
        text uploader_user_id FK
        text temporary_object_key UK
        text content_type
        uuid result_media_id FK "nullable"
        timestamptz expires_at
        timestamptz consumed_at "nullable"
        timestamptz created_at
    }
```

**Keunikan gabungan**

- `cms_content_media`: unik (content_id, position)
- `cms_public_renditions`: unik (media_id (parsial))

---

## 6. Use Case Diagram

```mermaid
flowchart LR
    Media(["SR Departemen MEDIA / SUPERADMIN"])
    Landing(["Landing Page Publik (landing-page-asrama)"])

    UC1["Buat, Edit & Upload Galeri Konten (/cms/new)"]
    UC2["Publish / Unpublish Konten & Sync Media Publik"]
    UC3["Retry Sinkronisasi Media R2 (/cms)"]
    UC4["Konsumsi Taxonomy, Daftar & Detail Slug (/api/public/cms/*)"]

    Media --> UC1
    Media --> UC2
    Media --> UC3
    Landing --> UC4
```

---

## 7. Class Diagram

> Catatan: kotak non-Router pada diagram mewakili **file/modul TypeScript** berisi fungsi, bukan `class` sungguhan.

```mermaid
classDiagram
    class CmsRouter {
        +list()
        +detail()
        +create()
        +update()
        +publish()
        +unpublish()
        +createUploadIntent()
        +completeUpload()
        +retryMediaSync()
    }
    class CmsService {
        +createCmsSlug()
        +createCmsContent()
        +updateCmsContent()
        +publishCmsContent()
        +unpublishCmsContent()
    }
    class CmsMediaSync {
        +syncPublicMedia()
        +pendingMediaSyncCount()
    }
    class PublicCmsHttp {
        +GET /api/public/cms/taxonomy
        +GET /api/public/cms/contents
        +GET /api/public/cms/contents/:slug
    }
    CmsRouter --> CmsService : executes
    CmsService --> CmsMediaSync : copies/retires R2 objects
    PublicCmsHttp --> CmsService : reads published content
```

---

## 8. Panduan Troubleshooting ("Kalo Kenapa-napa Harus Apa")

| Gejala / Masalah | Kemungkinan Penyebab | Langkah Penanganan |
| --- | --- | --- |
| Banner gambar belum sinkron muncul di `/cms` | Gagal salin/hapus objek ke `R2_PUBLIC_BUCKET` saat publish/unpublish (`last_error` di `cms_public_renditions`) | Cek konfigurasi `R2_PUBLIC_BUCKET` & `R2_PUBLIC_BASE_URL` di `apps/server/.env`, lalu klik **Sinkronkan ulang** (`retryMediaSync`). |
| Konten tidak muncul di `GET /api/public/cms/contents` | Status konten masih `DRAFT` atau `UNPUBLISHED` | Publish konten dari `/cms/[contentId]`; hanya konten berstatus `PUBLISHED` yang dikirim oleh endpoint publik. |

### Kode error yang dilempar server

Cari kode yang muncul di respons/log, lalu buka lokasinya untuk melihat syarat yang gagal. `api:` = `packages/api/src/`, `auth:` = `packages/auth/src/`, `server:` = `apps/server/src/`. Nomor baris sesuai kondisi saat dokumen dibuat.

| Kode | Dilempar di |
| --- | --- |
| `CMS_ACCESS_DENIED` | `api:modules/cms/cms.service.ts:59`, `api:modules/cms/cms.service.ts:64` |
| `CMS_CATEGORY_FILTER_CONFLICT` | `api:modules/cms/cms.contracts.ts:170` |
| `CMS_CATEGORY_INVALID` | `api:modules/cms/cms.contracts.ts:113`, `api:modules/cms/cms.contracts.ts:123` |
| `CMS_MEDIA_DUPLICATE` | `api:modules/cms/cms.contracts.ts:114`, `api:modules/cms/cms.contracts.ts:124` |
| `CMS_TEXT_INVALID` | `api:modules/cms/cms.contracts.ts:64`, `api:modules/cms/cms.contracts.ts:79` |
| `CMS_UNAVAILABLE` | `server:public-cms.ts:26` |
| `CMS_VERSION_CONFLICT` | `api:modules/cms/cms.service.ts:165` |
| `INVALID_QUERY` | `server:public-cms.ts:60` |
| `METHOD_NOT_ALLOWED` | `server:public-cms.ts:48` |

---

## 9. Daftar Endpoint tRPC (diambil dari kode)

**`cms.*`** — `packages/api/src/modules/cms/cms.router.ts`

- query (`protectedProcedure`): `list`, `detail`
- mutation (`protectedProcedure`): `create`, `update`, `publish`, `unpublish`, `createUploadIntent`, `completeUpload`, `retryMediaSync`

---

## 10. Cara Mengerjakan Modul Ini

**Letak kode**

- Skema DB: `packages/db/src/schema/cms.ts`
- Logika API: `packages/api/src/modules/cms/`
- UI: `apps/web/src/features/cms/`

**Urutan perubahan**

1. Ubah skema, lalu `pnpm db:generate` dan tinjau SQL-nya. Jangan mengedit migrasi yang sudah pernah diterapkan. Penerapan migration hanya pada target yang secara eksplisit diinstruksikan pengguna, menggunakan credential dari `.env` melalui loader existing; jangan otomatis membuat/memilih DB lokal.
2. Ubah policy/service di API (otorisasi wajib di server), lalu router.
3. Ubah UI di folder feature; ikuti `docs/design-system.md`.
4. Verifikasi: tes di bawah, `pnpm check-types`, `pnpm build`. Hati-hati: `pnpm check` menulis ulang file (`biome --write`).

**Migrasi yang membuat/mengubah tabel modul ini** (`packages/db/src/migrations/`)

- `20261130021720_cms_foundation`

**Tes unit/UI**

```bash
bun --no-env-file test apps/web/src/features/cms/cms-ui.test.ts packages/api/src/modules/cms/cms.test.ts
```

**Tes integrasi** (butuh Postgres uji lokal; baca `docs/setup.md` dulu, jangan arahkan ke DB remote)

- `packages/api/src/modules/cms/tests/integration/cms.integration.test.ts`

**Dokumen terkait:** `docs/setup.md`, `docs/architecture.md`, `docs/module-data-ownership.md`, dan PRD di folder ini (PRD = rencana; dokumen ini = yang terimplementasi).


## 11. Fase 0 — audit dan baseline integrasi (9 Desember 2026)

### 11.1 Status, otoritas, dan cara melanjutkan

**Status laporan: PASS untuk audit dan dokumentasi P00; kesiapan build/runtime belum lulus.**
PASS ini berarti seluruh acceptance audit sudah dipetakan, termasuk keterbatasan verifikasi;
bukan bukti semua fitur tersedia, seluruh quality gate hijau, migrasi diterapkan, atau production siap.
Fase berikutnya memerlukan review PM. Jangan otomatis menjalankan P01 atau memperbaiki aplikasi.

Acuan penugasan: `docs per sistem/CMS/resora-landing-integration-prompts.md` pada root workspace,
Master Instruction dan P00. Roadmap baru menggunakan P00–P11; nomor “Fase 3/6” pada kontrak
bertanggal 6 Desember adalah riwayat integrasi sebelumnya, bukan bukti fase roadmap baru selesai.
Indeks handoff workspace dan laporan implementasi konsumen pada snapshot ini berada di luar checkout RESORA. Handoff dalam repo tersedia pada [kontrak integrasi landing](landing-page-phase6-api-contract.md).

Snapshot awal:

| Repository | Branch existing (tidak diganti) | HEAD saat audit | Working tree awal |
| --- | --- | --- | --- |
| resora-v2 | `fix/sistem-penilaian` | `17f2a7c7aaa222c0e9748ce0cd8d375e70e538e3` | Hanya `.claude/` untracked; dibiarkan |
| landing-page-asrama | `feat/cms-landing-page-integration` | `14f9562e4eb64bf4c9a41ad15ab703ce38741f63` | Bersih |

Tidak ada commit/push/merge, perubahan branch, fitur, schema, migration, dependency, env,
seed, akun, storage, DNS, atau deployment. Build/typegen menghasilkan artefak ignored saja.

### 11.2 Baseline bisnis target terbaru — belum seluruhnya diimplementasikan

- CMS tetap milik editorial: artikel, prestasi, kegiatan manual, tiga section informasi, tur foto/media.
- Kegiatan landing adalah konten editorial CMS; **tidak memakai Events operasional** dan tidak
  membutuhkan peserta, absensi, tiket, lokasi, atau approval tambahan.
- Identity tetap pemilik SR, gedung, periode, keaktifan dan penugasan. Semua gedung aktif
  muncul otomatis, termasuk tanpa SR; semua SR aktif pada roster periode berjalan muncul
  otomatis. Tidak ada editor profil duplikat atau toggle publikasi individual.
- CMS hanya dapat mengelola metadata presentasi gedung yang benar-benar belum tersedia.
  Tidak menyalin authoritative records ke tabel CMS. Komunikasi memakai `.public.ts`.
- Foto dipakai lintas konten; original privat, rendition publik hanya selama masih dirujuk
  publikasi yang eligible. YouTube dan upload video adalah scope roadmap selanjutnya, belum fitur.
- Navigasi/footer/CTA/layout/style tetap frontend-owned; foto CMS yang dipakai sebagai dekorasi
  footer tetap konsumen tur foto. Tidak ada page builder.
- Batas video 100 MB/5 menit/3 video dalam prompt adalah rekomendasi P01, **belum batas disahkan**.

Bagian historis PRD/kontrak yang menunda profil/event atau mengharuskan approval individual
harus dibaca bersama baseline ini. Perubahan ini mendefinisikan arah implementasi, bukan
mengaktifkan endpoint atau mengubah database.

### 11.3 CMS yang benar-benar tersedia

| Bagian | Bukti kode | Implementasi dan batasnya |
| --- | --- | --- |
| UI | `apps/web/src/app/(authenticated)/cms/{page,new/page,[contentId]/page}.tsx`, `features/cms/cms-list.tsx`, `cms-editor.tsx` | Daftar/search/filter/status/pagination 20; editor, upload, reorder, sampul pertama, pratinjau privat, simpan/publish/tarik, metadata dan audit. Route memeriksa sesi, ganti password dan capability. |
| tRPC | `packages/api/src/modules/cms/cms.router.ts` | `list`, `detail`, `create`, `update`, `publish`, `unpublish`, `createUploadIntent`, `completeUpload`, `retryMediaSync`; seluruhnya protected. |
| RBAC | `cms.service.ts`, `identity/identity-policy.ts` | Active Media semua jabatan sah serta SUPERADMIN; precheck dan recheck live Identity dalam transaksi. UI bukan security boundary. |
| Lifecycle | `cms.service.ts` | DRAFT → PUBLISHED ⇄ UNPUBLISHED; tidak ada hapus konten/approval queue/autosave. Edit konten terbit langsung berlaku. Slug stabil saat judul berubah. |
| Concurrency/audit | `lockContent`, `auditState`, `cmsAudits` | Row lock dan `expectedVersion`; audit menyimpan metadata, panjang body dan ID media, bukan salinan lengkap body untuk restore/revision history. UI menampilkan maksimal 30 audit terakhir. |
| Publik | `apps/server/src/public-cms.ts`, mount `app.ts:270`, `cms.public.ts`, `cms-public-read.ts` | GET/HEAD taxonomy/list/detail; OPTIONS; mutasi 405. Hanya PUBLISHED. Explicit DTO; draft/unpublished/hilang 404, query invalid 400, dependency failure 503 `CMS_UNAVAILABLE`. CORS `*` tanpa cookie/credential. |
| Listing | `cms.contracts.ts`, `cms-public-read.ts` | ARTIKEL/PRESTASI; kategori artikel BERITA/PENGUMUMAN/DOKUMENTASI/KEHIDUPAN_ASRAMA/ORGANISASI_SR. Page 1..10000, size 1..50/default 12; category/categories eksklusif. Global filter/count, urut firstPublishedAt DESC/id DESC. |
| Cache | `public-cms.ts`, `cms-media-sync.ts` | List/detail/error no-store; taxonomy max-age 60/stale-while-revalidate 60; rendition baru max-age 300/must-revalidate. Tidak menjamin purge CDN/berkas unduhan. |
| Public fields | `cms-public-read.ts` | slug, section, category, title, summary, coverImage, publishedAt, updatedAt; detail menambah body/images. Gambar URL/alt/width/height. Identitas editor, akun dan private key tidak masuk DTO. |
| Pengumuman | `cms-public-summary.ts` | Summary null mendapat fallback whitespace-normalized dari body, maksimal 400 Unicode code point; tidak disimpan ulang ke DB. |

UI pengelolaan kegiatan/informasi terstruktur/tur foto/presentasi gedung/read-only SR/media
selection/video belum ada. REST `/api/public/events[/{slug}]`, `/buildings`, `/senior-residents`,
`/cms/pages/{slug}`, `/cms/photo-tours/asrama` belum dipasang. Swagger UI dan canonical OpenAPI
backend untuk seluruh delapan kelompok belum tersedia; itu pekerjaan P01.

### 11.4 Schema, migration, media, dan defect

Enam tabel di `packages/db/src/schema/cms.ts`: `cms_contents`, `cms_media`,
`cms_upload_intents`, `cms_content_media`, `cms_public_renditions`, `cms_audits`.
Migration pembentuk: `packages/db/src/migrations/20261130021720_cms_foundation/migration.sql`.
Enam tabel mengaktifkan RLS; keberadaan RLS saja bukan bukti authorization atau policy DB
aktif pada target. Query domain tetap harus memakai policy service.

Constraint `cms_contents_section_category_consistent` sekarang hanya menerima ARTIKEL
berkategori atau PRESTASI tanpa kategori. Belum ada tanggal kegiatan, section EVENT,
model informasi/tur terstruktur atau metadata video. Reuse schema membutuhkan desain
perubahan constraint/field yang kompatibel; bukan cukup menambah pilihan UI. Audit ini
tidak membuat schema/tabel baru. Status migration **pada DB aktif belum diverifikasi**;
tidak ada koneksi, migration, seed, atau query data pengguna yang dijalankan.

Alur gambar existing:

1. Browser resize sisi panjang maksimal 1600/re-encode JPEG; batas input 10 MiB dan maksimal 10 gambar.
2. Protected upload intent; presigned private PUT 300 detik, create-once `if-none-match:*`.
3. Complete memeriksa kepemilikan/expiry/replay, metadata/ukuran, signature dan full decode
   melalui `utils/uploaded-image.ts`/Sharp; server membaca bytes terbatas ukuran ke memori.
4. Original canonical privat; preview signed GET60 detik. Publish commit lebih dahulu,
   sinkron media kemudian. Kegagalan R2 menjadi pending/retry, tidak membatalkan status DB.
5. `cms-media-sync.ts:desiredMediaIds` hanya menghitung lampiran `cms_content_media` yang
   kontennya PUBLISHED. Advisory lock menyerialkan sync. Shared references pada konten
   existing diperhitungkan; original tidak otomatis dihapus ketika unpublish.

Temuan untuk handoff:

| ID | Temuan dan bukti | Dampak / fase penanganan |
| --- | --- | --- |
| CMS-01 | `cms-editor.tsx:180–232`: save pada `/cms/new` melakukan create lalu hanya mengembalikan ID; publish sesudahnya bisa gagal; redirect hanya sukses publish. ID tidak dipertahankan sebagai identitas editor. | Retry create dapat menghasilkan draft kedua. Dikonfirmasi lewat penelusuran handler, **belum reproduksi UI/DB**. P02 harus mereproduksi dan menambah regression proof sebelum fix. |
| CMS-02 | `assertMediaAttachable` hanya menerima unggahan sendiri atau lampiran yang sudah berada pada konten yang sama. | Media library/pemilih reusable belum ada. Jangan membuka seluruh media draft lintas editor tanpa kontrak izin P01/P05. |
| CMS-03 | Reference detection hanya dua tabel konten existing. | P05 harus mencakup semua consumer baru; menarik satu publikasi tidak boleh menghapus media yang masih dipakai publikasi lain. |
| CMS-04 | Form diisi ulang saat versi server berubah; `beforeunload` hanya menjaga keluar dokumen. | Belum ada perlindungan route internal atau jaminan pemulihan edit lokal terhadap refetch versi baru. Catatan statis, bukan alasan refactor di P00. |
| CMS-05 | Tanpa storage, public read mengembalikan gambar kosong; publish bergambar memerlukan storage. | Bedakan storage belum tersedia, sync pending dan konten tidak bergambar; DB publish sukses tidak membuktikan gambar publik siap. |

### 11.5 Identity: reuse, semantik, dan gap

Bukti utama: `packages/api/src/modules/identity/identity.public.ts`,
`identity/accounts/account-period.ts`, `packages/db/src/sr-tenure.ts`,
`packages/db/src/organization.ts`, `schema/identity.ts`.

| Interface/data | Semantik aktual | Gap untuk publik |
| --- | --- | --- |
| `getActiveBuildings` | Semua gedung isActive; id/code/name, diurut `compareBuildingCodes` (kolasi numeric Indonesia), independen dari keberadaan SR. | Belum slug/campusCode/officialName/sortOrder. Urut existing bukan urut katalog landing A–F lalu1–12. |
| `getDormitoryClassification` | Kode1–10 male, A–F dan11–12 female; unknown null. | Dapat dipetakan ke Putra/Putri melalui interface existing; jangan duplikasi klasifikasi yang sudah ada. |
| `getActiveSrDirectory` | Actor SR, akun aktif, tenure ACTIVE, department/position/building aktif, assignment valid, NIM nonblank; return kandidat beserta userId/NIM/kode penugasan. | **Bukan DTO internet**. Belum public slug/role label/periodLabel. Jangan spread kandidat ke response publik. |
| `srTenureStatus` | Aktif jika ada membership pada tanggal kalender Jakarta inklusif; dihitung di waktu statement, bukan Date+24 jam. | Menandakan ada periode aktif, tidak memilih satu periode otoritatif. |
| `readSrPeriod` | Membaca periode tertentu menurut ID. | Tidak menentukan periode berjalan sendiri. |
| `readSrPeriodRoster` | Anggota periode tertentu dengan actor SR; current department/building; termasuk NIM. Tidak memfilter isActive/tenure/reference aktif. | Tidak boleh langsung diekspos sebagai roster publik aktif. Perlu operasi Identity yang sesuai dan allowlist enam field. |
| Period administration | Nama periode unik, rentang tanggal valid; membership pasangan user/period; create/extend/assign tidak melarang overlap global. | P01 harus menetapkan pemilihan/penanganan lebih dari satu periode berjalan, tanpa menebak latest/first. |

Katalog resmi Identity dan landing sama-sama memuat kode A–F,1–12 (18 gedung), dengan
klasifikasi Putri untuk11–12. Landing punya campusCode B01–B06/A01–A12 dan nama resmi
Dana…Duabelas; metadata ini tidak ada pada schema gedung Identity. Kesesuaian **kode sumber**
terverifikasi; isi/keaktifan gedung pada database aktif belum diperiksa. Urutan, stable public
slug SR/gedung, role publik dan label periode harus didesain P01 lewat public interface,
bukan membaca tabel Identity langsung atau menyimpan profil SR duplikat.

### 11.6 Video dan delivery

`packages/storage/src/index.ts` sudah menyediakan direct presigned PUT, private GET,
HEAD, bounded byte read, private/public copy/delete dan HTTPS public origin validation.
Upload/download expiry 300/60 detik. Adapter generik ini bukan pipeline video.

Belum ditemukan YouTube parser/normalizer/trusted embed, source discriminator, video
intent/verification/codec/duration/poster, multipart workflow, native player pada landing,
Range test, HLS/DASH manifest/player/transcoder. `aspect-video` di editor hanyalah class
rasio foto; `acceptRanges:false` pada download backup bukan playback video.
Tidak ada bukti HTTP 206/416 pada domain publik nyata. Tidak ada akses R2/CDN atau playback
browser dalam P00. Jalur baca gambar yang memuat bytes penuh tidak boleh langsung dipakai
untuk video besar. P01 perlu menentukan validasi, limit, cleanup, readiness dan Range V1;
HLS/DASH/transcoding membutuhkan persetujuan terpisah.

### 11.7 Verifikasi aktual dan batasnya

Perintah dijalankan9 Desember 2026, Bun 1.4.3. Detail hasil tidak mengambil credential atau
mengganti target. Log sementara tersedia di `/tmp/resora-cms-phase0-20261209/`; bukan artefak
handoff permanen. Ringkasan ini adalah catatan durable. Jangan menjalankan ulang checks
write-oriented hanya berdasarkan tersedianya test.

| Perintah / cwd | Hasil |
| --- | --- |
| Root: `bun --no-env-file test packages/api/src/modules/cms/cms.test.ts apps/web/src/features/cms/cms-ui.test.ts apps/server/src/public-cms.test.ts packages/api/src/modules/identity/identity-policy.test.ts packages/db/src/organization.test.ts packages/api/src/utils/uploaded-image.test.ts packages/storage/src/index.test.ts` | **49 pass, 0 fail; 332 assertions, 7 file**. HTTP memakai port loopback dan DB tiruan; storage/signing memakai synthetic config, bukan bucket nyata. |
| Root: `pnpm run check:architecture`, `pnpm run lint`, `pnpm run check-types`, `pnpm run build` | Semua terhalang launcher pnpm11.25.0 yang mencoba auto-install; registry fetch gagal dan store symlink EROFS. Bukan hasil quality gate aplikasinya. Tidak melakukan install ulang atau mengganti package manager/config. |
| Root: `bun --no-env-file scripts/check-architecture.ts` | **PASS**, termasuk sanctioned read auth→dt_memberships menurut ADR0006. |
| Root: `./node_modules/.bin/biome check .` | **Exit 0**,702 file ; 56 warning dan 2 info existing, tanpa fix. Bukan lint tanpa warning. |
| apps/web: `node node_modules/next/dist/bin/next typegen` | **PASS**. |
| packages/api dan apps/web: `./node_modules/.bin/tsc --noEmit` | **PASS** masing-masing. |
| apps/server: `./node_modules/.bin/tsc --noEmit` | **FAIL TS2339** `src/index.ts:14`: `AUTH_PROXY_MODE` tidak ada pada tipe `CoercedEnvSchema`. Schema env mendefinisikan key, generated type belum selaras. Tidak melakukan codegen/fix di P00. |
| apps/server: `bun run build` | **PASS**, tsdown bundling. Tidak menggantikan typecheck yang gagal. |
| apps/web: `bun run build` | **UNVERIFIED/TIMEOUT**, dihentikan batas 150 detik saat “Creating an optimized production build”. Tidak ada hasil sukses/error kompilasi; sebab belum ditentukan, tidak boleh mengklaim kegagalan font atau bug CMS. |
| Landing |31 test pass, lint/typecheck pass; build gagal. Detail perintah dan kegagalan di implementasi landing. |

Tidak dijalankan: DB integration (`CMS_TEST_DATABASE_URL`, memanggil migrate/seed/create akun),
read-only audit migration DB aktif, app runtime bersama, browser/screenshot/UAT, real R2
upload/delete, CDN withdrawal, YouTube, Range/ABR, same-VPS containers, separate servers,
Docker build/deployment, full-repo offline suite dan seluruh workspace typecheck.
Env backend/web/landing ada (hanya keberadaan diperiksa; nilai tidak disalin); packages/db/.env
absen. Tidak dipilih env/DB alternatif. DB integration harus diselaraskan ke loader existing
dan hanya dijalankan pada target yang secara eksplisit diinstruksikan; larangan user atas
pembuatan/memilih DB sendiri mengalahkan contoh disposable DB pada dokumen lama.

### 11.8 Keputusan terbuka dan daftar kerja P01

1. Gabungkan kontrak core existing dengan enam operasi target di canonical OpenAPI 3.1 backend;
   Swagger membaca sumber itu, beri status planned/operational. OpenAPI target landing saat
   ini hanya enam operasi dan belum menggambarkan video; tidak diubah pada P00.
2. Identity: definisikan periode berjalan/overlap, role label, stable public slugs tanpa NIM/userId,
   catalog order, metadata gedung unknown/missing, dan pemetaan relasi. Tidak ada toggle SR/gedung.
3. Kegiatan: tipe editorial/tanggal-waktu dan mapping body→description, pagination EventRepository
   (sekarang list tanpa argumen), homepage max3; cover/gallery/video adalah pengembangan konsumen.
4. Informasi: tiga key tetap, intro dan ordered items; putuskan model penyimpanan/publication
   halaman/section serta bootstrap yang tidak menimpa edit. Hindari page builder.
5. Foto: kontrak3/2 vs consumer4/4, seluruh hero/footer/cover/HomeScenes; rancang consumer resilient
   dan import idempotent delapan aset terpakai. Jangan menaikkan minimum diam-diam untuk menutup bug.
6. Media: aturan pemilihan lintas editor, reference detection semua consumer, upload readiness,
   video discriminator/YouTube/trusted embeds/Range serta size/duration/count/quotas yang disetujui.
7. Konfigurasi: base `/api/public/cms` tidak boleh langsung ditambahi `events`; rewrite web RESORA
   sekarang hanya CMS dan aspirasi, belum semua public routes. Pilih desain kompatibel P01.
8. Catat kegagalan baseline type/build; pisahkan tooling/environment dari defect produk,
   jangan menganggap UAT/runtime sudah teruji. P02 menangani duplicate-draft dengan bukti reproduksi.

### 11.9 Acceptance checklist dan handoff

- [x] Delapan kelompok data, route, field, sumber dan ownership diinventarisasi di dua dokumentasi.
- [x] CMS existing, API/UI hilang serta gap Identity dicatat dengan sumber kode.
- [x] Semua lima file consumer tur foto, fixed indices dan mismatch minimum diverifikasi statis.
- [x] Kegiatan diklasifikasi editorial CMS, tanpa integrasi Events operasional.
- [x] Duplicate-draft/shared-media/video dinilai; runtime yang belum dibuktikan ditandai.
- [x] Test/check dan keterbatasan eksplisit; status applied migration ditandai unverified.
- [x] Kedua implementation docs diperbarui; tidak ada perubahan fitur/DB.

Rekomendasi: **P01 dapat dimulai setelah review PM atas laporan audit**, dengan keputusan
terbuka di11.8 sebagai agenda. Kegagalan baseline tidak ditutupi dan harus dilacak sebelum
rilis. P00 berhenti pada laporan ini; belum ada persetujuan menjalankan fase berikutnya.

### 11.10 Perubahan dokumentasi dan status akhir

**resora-v2 (empat file tracked diubah):**

- `docs/modules/cms/implementation.md`: koreksi dialog publish, batas otorisasi migration,
  audit lengkap P00, sumber kode, ownership, schema/media, defect, hasil checks dan handoff.
- `docs/modules/cms/prd.md`: baseline target terbaru, dipisahkan dari riwayat scope lama.
- `docs/modules/cms/landing-page-api-contract.md`: penanda riwayat/core implemented vs target baru.
- `docs/modules/cms/landing-page-phase6-api-contract.md`: koreksi sumber kegiatan, SR otomatis,
  katalog aktif dan mismatch consumer foto; schema JSON/DTO tidak diubah.

**landing-page-asrama:** `docs/implementation.md` baru sebagai dokumentasi canonical;
`README.md` index; `docs/architecture.md`, `docs/landing-page-api-contract.md`,
`docs/landing-page-phase6-api-contract.md`, `docs/integration-raihan.md`,
`docs/website-publik-khairul.md` diselaraskan/diberi penanda historis.

**Workspace di luar kedua Git repository:** `docs per sistem/CMS/README.md` menjadi indeks
laporan per fase; tidak menduplikasi laporan teknis. File prompt existing tidak diubah.
Developer berikutnya harus mempertahankan laporan fase bertanggal pada canonical docs,
memperbarui status implementasi aktual dan indeks setelah setiap fase. Indeks workspace
perlu ikut diserahkan karena tidak otomatis tercakup commit kedua repo.

Tidak ada commit baru. `.claude/` yang sudah untracked sebelum audit tetap dibiarkan.
Diff terakhir wajib hanya file Markdown tersebut; build output tetap ignored. Jangan
membawa log sementara atau secret ke Git. Baseline root check terhambat launcher dan
server typecheck/web build tetap perlu penyelesaian terpisah sebelum rilis.

---

## 12. Fase 1 — kontrak API dan desain teknis (9 Desember 2026)

### 12.1 Status dan lingkup P01

**Status: PASS untuk kontrak API, canonical OpenAPI 3.1, Swagger UI, dan desain teknis P01.**
Tidak ada perubahan schema DB, migration aktif, seed, R2, atau pengaktifan endpoint bisnis baru.
Implementasi fitur berjalan bertahap mulai P02–P07; batas produk video (ukuran/durasi/jumlah) dicatat sebagai **rekomendasi yang memerlukan persetujuan PM sebelum mengaktifkan upload P07**.

Artefak yang ditambahkan/disinkronkan pada P01:
- **Canonical OpenAPI 3.1 (`resora-v2`):** `packages/api/src/modules/cms/public-api.openapi.json` (diekspor lewat `packages/api/src/modules/cms/cms.public.ts` sebagai `publicCmsOpenApiSpec`).
- **Swagger UI & JSON spec (`resora-v2`):** `apps/server/src/public-openapi.ts`, di-mount read-only di `apps/server/src/app.ts` pada `GET /api/public/openapi.json` dan `GET /api/public/docs`.
- **Test validasi kontrak & drift (`resora-v2`):** `apps/server/src/public-openapi.test.ts`.
- **Sinkronisasi konsumen (`landing-page-asrama`):** `docs/phase6-public-api.openapi.json` (salinan identik canonical OpenAPI 3.1), `src/features/public-content/phase6-contracts.ts`, `src/features/public-content/phase6-contracts.test.ts`, dan `docs/implementation.md` bagian 9.

### 12.2 Kontrak API publik dan topologi route

Seluruh 9 endpoint publik `GET` (anonim, read-only, `security: []`, `additionalProperties: false` pada seluruh DTO):

| Route `GET` | Status (`x-implementation-status`) | Target | Cache-Control | Catatan kontrak |
| --- | --- | --- | --- | --- |
| `/api/public/cms/taxonomy` | `operational` | Implemented | `public, max-age=60, stale-while-revalidate=60` | Section & category editorial existing. |
| `/api/public/cms/contents` | `operational` | Implemented | `no-store` | `ARTIKEL`/`PRESTASI`, `category` vs `categories` eksklusif, `items/page/pageSize/total`, `503 CMS_UNAVAILABLE`. |
| `/api/public/cms/contents/{slug}` | `operational` | Implemented | `no-store` | Detail editorial + `body` + `images`; `404` untuk draft/unpublished/missing. |
| `/api/public/events` | `planned` | P06 | `no-store` | Kegiatan editorial CMS (`startsAt DESC, slug ASC`), `page` 1..10000, `pageSize` 1..50 (default 12; homepage meminta `pageSize=3`), `coverImage` nullable. |
| `/api/public/events/{slug}` | `planned` | P06/P07 | `no-store` | Detail kegiatan: `description` (`string \| null`), `coverImage`, `media: ActivityMediaItem[]` (di P06 berisi `IMAGE` saja / `[]`; video menyusul P07). |
| `/api/public/buildings` | `planned` | P03 | `no-store` | Semua gedung aktif Identity; `campusCode`, `officialName`, `group` nullable bila belum dikonfigurasi; `sortOrder ASC, slug ASC`. |
| `/api/public/senior-residents` | `planned` | P03 | `no-store` | Filter opsional `?building={slug}`; tepat 6 field allowlist (`slug`, `name`, `role`, `buildingSlug`, `buildingName`, `periodLabel`). |
| `/api/public/cms/pages/{slug}` | `planned` | P04 | `no-store` | `slug` hanya `asrama` (`dorm-life`, `sr-organization`) atau `senior-resident` (`sr-roles`); hanya section `PUBLISHED` dalam urutan kanonik; `404` bila 0 section terbit. |
| `/api/public/cms/photo-tours/asrama` | `planned` | P05 | `no-store` | Grup `aerial` (`minItems: 3`) dan `closeUps` (`minItems: 2`); `image{url,alt,width,height}`, `title`, `narrative`, `focus` (`X% Y%`), `sortOrder`. |

**Konfigurasi URL lintas mount:**
- `CMS_API_BASE_URL` yang berakhiran `/api/public/cms` dipertahankan kompatibel untuk adapter core CMS.
- Untuk endpoint non-`/cms` (`/api/public/events`, `/api/public/buildings`, `/api/public/senior-residents`), P08 menggunakan origin publik (env `RESORA_PUBLIC_API_ORIGIN` opsional atau derivasi origin dari `CMS_API_BASE_URL` dengan melepas akhiran `/api/public/cms`), sehingga tidak pernah menghasilkan path ganda `/api/public/cms/events`.
- Pada `apps/web/src/utils/api-rewrites.ts`, rewrite `/api/public/:path*` (atau penambahan path publik baru) ditambahkan pada fase backend terkait tanpa memutus `/api/public/cms/:path*` dan `/api/public/aspirasi/:path*`.

### 12.3 Desain Identity: gedung, SR, slug stabil, dan overlap periode (P03)

- **Kepemilikan:** Identity pemilik otoritatif gedung aktif, status keaktifan, periode SR, roster, departemen, jabatan, dan penugasan gedung. CMS **tidak** menyalin profil SR atau membuat toggle publikasi gedung/SR.
- **Slug gedung konsisten lintas endpoint:** `gedung-${code.toLowerCase()}` (contoh: `A` → `gedung-a`, `1` → `gedung-1`), dipakai identik pada `/api/public/buildings` dan `buildingSlug` di `/api/public/senior-residents`.
- **Gedung aktif tanpa metadata CMS:** `getActiveBuildings` + `getDormitoryClassification` (`male` → `"Putra"`, `female` → `"Putri"`, unknown → `null`) digabung dengan tabel metadata suplementer CMS (`cms_building_metadata`). Gedung aktif baru tanpa metadata tetap tampil dengan `campusCode: null`, `officialName: null`, dan `sortOrder: 1000 + rank` (urutan `compareBuildingCodes`).
- **Periode SR berjalan & overlap:** Tambah public interface `getAuthoritativeCurrentSrPeriod(db)` dan `getPublicActiveSrRoster(db, buildingSlug?)` di `identity.public.ts` berbasis kalender `Asia/Jakarta` inklusif (`startDate <= today <= endDate`):
  - `0` periode aktif → `items: []` (valid empty, bukan error).
  - `1` periode aktif → dipakai langsung.
  - `>1` periode aktif bertumpuk → tie-breaker deterministik `startDate DESC, endDate DESC, id ASC` + log peringatan terstruktur `IDENTITY_OVERLAPPING_ACTIVE_SR_PERIODS`. *(Keputusan terbuka PM: apakah periode overlap cukup warning + tie-breaker deterministik atau perlu flag `isCurrent` eksklusif di Identity.)*
- **Slug publik SR stabil (non-PII):** Disimpan sebagai `publicSlug` (kolom non-PII atau mapping deterministik dari `slugify(name)` dengan akhiran `-2`, `-3` saat bentrok) yang tetap stabil saat perubahan nama/periode dan **tidak pernah** mengandung `nim` atau `userId`.
- **Label role & periode:** `role` diambil dari `positions.name` (label manusia, bukan kode enum mentah); `periodLabel` dari `sr_periods.name`.

### 12.4 Desain media diskriminatif dan video kegiatan (P06/P07)

Model lampiran kegiatan (`ActivityMediaItem`) memakai discriminator `kind`:
1. `IMAGE`: `sortOrder`, `image: PublicImage`, `caption: string | null`.
2. `YOUTUBE_VIDEO`: `sortOrder`, `youtubeId` (11 karakter ketat `^[A-Za-z0-9_-]{11}$`), `title`, `caption`, `poster: PublicImage | null`.
   - **Validasi URL admin:** hanya menerima `https://www.youtube.com/watch?v=...`, `https://youtube.com/watch?v=...`, `https://youtu.be/...`, `https://www.youtube.com/shorts/...` via URL parser ketat + host allowlist eksak. Menolak lookalike host, provider lain, dan HTML/iframe/script mentah.
   - **Embed & privasi:** frontend menyusun URL terpercaya `https://www.youtube-nocookie.com/embed/{youtubeId}` dengan mode click-to-load, CSP sempit (`frame-src https://www.youtube-nocookie.com`), dan fallback rapi untuk video privat/dihapus/embedding-disabled. Tidak memakai reference counting R2.
3. `UPLOADED_VIDEO`: `sortOrder`, `playback: { method: "HTTP_RANGE" | "HLS" | "DASH", url, contentType, width, height, durationSeconds }`, `title`, `caption`, `poster: PublicImage | null`.
   - **Upload:** memakai ulang `cms_upload_intents` (direct-to-R2 presigned PUT berumur pendek; multipart hanya bila dijustifikasi oleh batas ukuran yang disahkan). Server wajib memverifikasi file nyata (magic bytes/container MP4 `ftyp`, codec H.264+AAC, durasi, ukuran) tanpa mempercayai nama file/MIME klien, tanpa membaca seluruh file ke RAM aplikasi, dan tanpa transcoding di proses aplikasi. Original tetap privat; file publik hanya diterbitkan saat `PUBLISHED`.
   - **Playback V1:** `HTTP_RANGE` (progressive MP4 dengan atom `moov` di awal untuk seeking cepat). Wajib diverifikasi pada hostname publik nyata: HTTP `206 Partial Content`, `Content-Range`, `Content-Length`, `Content-Type`, integritas byte, dan `416` untuk range tidak valid. `HTTP_RANGE` bukan ABR.
   - **HLS/DASH:** hanya nilai schema cadangan, **belum operational** dan membutuhkan persetujuan PM terpisah (worker transcoding terisolasi, multi-rendition, biaya storage, lifecycle manifest/segmen).

**Register batas produk video (DISAHKAN PM 9 Desember 2026 — best practice V1):**

| Parameter | Ketentuan disahkan | Status persetujuan |
| --- | --- | --- |
| Metode playback V1 | `HTTP_RANGE` (verifikasi HTTP 206) | Disahkan (best practice V1) |
| Format & codec upload | MP4 (H.264 + AAC, faststart `moov`) | Disahkan |
| Ukuran maksimum per file | 100 MB | Disahkan |
| Durasi maksimum per video | 5 menit (300 detik) | Disahkan |
| Jumlah maksimum video per kegiatan | 3 video | Disahkan |
| Autoplay | Off | Disahkan |
| Video di luar kegiatan | Tidak diperlukan | Disahkan |
| Transcoding di server aplikasi | Dilarang | Disahkan (aturan arsitektur) |
| YouTube | Responsive click-to-load `youtube-nocookie.com` | Disahkan |
| HLS/DASH | Cadangan schema, non-operational kecuali diminta khusus | Disahkan |

### 12.5 Desain persistensi minimal, shared media, migrasi, dan bootstrap idempotent

**Perubahan schema minimal (rencana untuk P03–P07, belum diterapkan pada P01):**
1. `cms_contents`: tambah `starts_at timestamptz NULL`; perluas constraint `cms_contents_section_category_consistent` agar menerima `section = 'EVENT' AND category IS NULL AND starts_at IS NOT NULL`. `body` dipetakan ke `description` di API kegiatan.
2. `cms_building_metadata` (P03): `building_id uuid PK` (referensi gedung Identity via kontrak yang disetujui), `campus_code text NULL`, `official_name text NULL`, `sort_order integer NOT NULL`, `version integer NOT NULL DEFAULT 1`, `updated_by_user_id text NOT NULL`, `updated_at timestamptz NOT NULL`.
3. `cms_structured_pages` (P04): `section_key text PK` (`dorm-life` | `sr-organization` | `sr-roles`), `intro text NOT NULL`, `items jsonb NOT NULL` (array `{ title, text }`), `status`, `version`, `published_at`, `unpublished_at`, `updated_by_user_id`, `updated_at`.
4. `cms_photo_tours` & `cms_photo_tour_items` (P05): header `slug` (`asrama`), `status`, `version`, audit; item `group_key` (`aerial` | `closeUps`), `media_id FK cms_media`, `title`, `narrative`, `focus`, `alt_text`, `sort_order`.
5. `cms_media` & lampiran video (P07): perluas `cms_media` dengan `media_kind` (`IMAGE` | `VIDEO`), `duration_seconds int NULL`, `width`/`height` tetap positif; tambah `cms_content_attachments` (atau perluas `cms_content_media`) untuk mendukung urutan campuran `IMAGE`, `YOUTUBE_VIDEO` (`youtube_id`), dan `UPLOADED_VIDEO` (`media_id`, `poster_media_id`, `title`, `caption`).
6. **Shared media & otorisasi pemilih reusable (P05):**
   - `desiredMediaIds` di `cms-media-sync.ts` wajib menghitung union seluruh consumer `PUBLISHED`: `cms_content_media` (artikel/prestasi), lampiran `EVENT` (gambar, video upload, poster), dan `cms_photo_tour_items` (saat tur `PUBLISHED`).
   - Media publik tidak pernah ditarik selama masih dirujuk minimal 1 entitas `PUBLISHED`. Original privat tidak otomatis dihapus.
   - Pemilih media reusable mengizinkan SR Departemen `MEDIA` aktif dan `SUPERADMIN` memilih aset `cms_media` terverifikasi lintas editor dalam batas CMS (hanya menampilkan preview signed URL 60 detik, tanpa mengekspos `privateObjectKey`).

**Rencana migrasi & pemulihan (tidak dieksekusi di P01):**
- Seluruh perubahan schema bersifat aditif (kolom nullable / tabel baru / perluasan check constraint yang tetap meloloskan baris `ARTIKEL` dan `PRESTASI` existing).
- Urutan rilis selalu backend-first: backup DB → apply Drizzle migration pada target terotorisasi → verifikasi smoke → deploy landing. Pemulihan menggunakan forward-fix atau restore backup; jangan mengubah migrasi yang sudah diterapkan.

**Desain bootstrap/import idempotent (tidak dieksekusi di P01):**
- **Metadata 18 gedung (`A`–`F`, `1`–`12`):** cocokkan kode gedung aktif Identity lalu `INSERT ... ON CONFLICT (building_id) DO NOTHING`; tidak menimpa edit editor dan tidak membuat gedung Identity baru.
- **3 section informasi (`dorm-life`, `sr-organization`, `sr-roles`):** impor teks/urutan dari `landing-page-asrama/src/features/site-content/content.ts` dengan `ON CONFLICT (section_key) DO NOTHING` dalam status `DRAFT` (butuh review/publish sadar).
- **8 foto tur lokal (`udara-1..4.jpg`, `dekat-1..4.jpg`; kecualikan `dekat-1.jpeg`/`dekat-4.jpeg` yang tidak terpakai):** deduplikasi berbasis SHA256/key agar upload ulang tidak menggandakan objek R2; simpan metadata `title`, `narrative`, `focus`, `sortOrder` secara idempotent sebagai `DRAFT`.

### 12.6 Resolusi mismatch tur foto dan kebutuhan UI CMS

- **Resolusi mismatch tur foto (`3/2` vs consumer `4/4`):** Batas minimum publish kontrak tetap `aerial >= 3` dan `closeUps >= 2` (tidak dinaikkan secara artifisial). Pada P08, seluruh 5 file consumer foto di landing memakai helper resilien (modulo terhadap panjang grup non-kosong + fallback visual aman bila grup kosong/unpublished/unavailable). Bootstrap P05 tetap mengimpor 8 aset penuh agar variasi visual awal lengkap.
- **Kebutuhan UI CMS (`apps/web`, mengikuti `docs/design-system.md`):**
  1. Editorial existing (`/cms`, `/cms/new`, `/cms/[contentId]`): dipertahankan; perbaikan duplicate-draft dilakukan di P02.
  2. Kegiatan (`/cms/events` atau filter/tab di `/cms`, P06–P07): daftar + form judul, ringkasan, tanggal-waktu (`startsAt`), deskripsi, cover, lampiran gambar/YouTube/upload video (progress, status verifikasi, preview, reorder/hapus), pratinjau privat, draft/publish/unpublish/republish, konflik `expectedVersion`, retry sync.
  3. Informasi terstruktur (`/cms/pages`, P04): daftar 3 key tetap, editor intro, tambah/ubah/hapus/urutkan kartu `{ title, text }`, preview, publish/unpublish.
  4. Tur foto (`/cms/photo-tour`, P05): grup terpisah `aerial` dan `closeUps`, pilih dari media reusable atau upload baru, editor `title`/`narrative`/`focus`, reorder, indikator kesiapan minimum (`3/2`), publish/unpublish.
  5. Metadata gedung (`/cms/buildings`, P03): daftar seluruh gedung aktif Identity (identitas Identity read-only), edit `campusCode`/`officialName`/`sortOrder` dengan `expectedVersion` dan audit.
  6. Pratinjau SR read-only (`/cms/senior-residents`, P03): tampilan read-only periode aktif otoritatif dan 6 field publik hasil endpoint `/api/public/senior-residents` tanpa edit/toggle/PII.
  7. Pemilih media reusable (P05): modal/sheet pencarian dan pemilihan gambar `cms_media` terverifikasi + upload baru untuk dipakai di artikel, kegiatan, dan tur foto.

### 12.7 Verifikasi P01 dan checklist acceptance

- [x] Canonical OpenAPI 3.1 divalidasi (`apps/server/src/public-openapi.test.ts`), Swagger UI (`GET /api/public/docs`) mengonsumsi `/api/public/openapi.json`, dan endpoint `operational` vs `planned` dibedakan jelas.
- [x] Kedua repository mereferensikan kontrak yang identik; 3 endpoint core CMS existing tetap kompatibel.
- [x] Seluruh 8 kelompok data memiliki schema eksplisit dan allowlist publik (`additionalProperties: false`).
- [x] Kegiatan sepenuhnya editorial CMS tanpa dependensi Events operasional; aturan kepemilikan Identity dipertahankan.
- [x] Kontrak sumber/playback video eksplisit; batas best practice video/media (MP4 H.264+AAC, 100 MB, 5 menit, maks 3 video/kegiatan, HTTP Range 206 V1, YouTube click-to-load, no in-app transcoding) telah disahkan PM (9 Desember 2026).
- [x] Resolusi mismatch tur foto disepakati; bootstrap idempotent dan kebutuhan UI terdokumentasi.
- [x] Kedua dokumentasi implementasi canonical dan indeks handoff workspace diperbarui.
- [x] Pekerjaan dipindahkan ke branch baru `feat/cms-landing-full-integration` di kedua repo (`resora-v2` dan `landing-page-asrama`), belum di-commit.

Rekomendasi: **P02 (Existing CMS Hardening) siap dimulai** pada branch `feat/cms-landing-full-integration`. Kebijakan overlap periode SR (default tie-breaker deterministik + warning vs flag eksklusif) dapat dikonfirmasi sebelum P03.


---

## 13. Fase 2.0 (P02) — hardening CMS existing (9 Desember 2026)

### 13.1 Status dan ruang lingkup

**Status: PASS untuk hardening kode, regression tests, media-sync readiness, dan guard test integrasi DB.**
Branch aktif: `feat/cms-landing-full-integration` (`resora-v2`). Tidak ada perubahan schema DB, migration, atau kontrak API publik (sehingga `landing-page-asrama` tidak terdampak).

### 13.2 Perbaikan duplicate-draft (CMS-01) dan alur retry

- **Akar masalah terkonfirmasi (`apps/web/src/features/cms/cms-editor.tsx`):** Pada route `/cms/new` (`contentId` kosong), klik **Terbitkan** menjalankan `cms.create` lalu `cms.publish`. Bila `create` berhasil tetapi `publish` gagal (mis. `CMS_STORAGE_UNAVAILABLE` atau error jaringan), `CmsEditor` sebelumnya tidak menyimpan `{ id, version }` ke state dan tetap di `/cms/new`. Retry klik **Terbitkan** atau **Simpan draft** memanggil `cms.create` lagi dan menciptakan draft duplikat.
- **Perbaikan (`apps/web/src/features/cms/cms-ui.ts`, `cms-editor.tsx`):**
  - Menambahkan helper `persistEditorDraft`, `publishEditorDraft`, dan `PublishAfterCreateError`.
  - Begitu `cms.create` sukses, `CmsEditor` langsung menyimpan `{ id, version }` di state `createdTarget` dan menyinkronkan `baseline` serta `loadedVersion.current`.
  - Jika `cms.publish` gagal sesudah `create`, editor menampilkan pesan akurat (*"Draft sudah tersimpan, tetapi gagal diterbitkan: ... Coba terbitkan ulang tanpa membuat draft baru."*), meng-invalidate daftar CMS, dan mempertahankan input lokal.
  - Retry **Terbitkan** (tanpa edit) langsung memanggil `cms.publish` ke draft yang sama (0 panggilan `create`/`update` tambahan). Retry sesudah edit memanggil `cms.update` ke draft yang sama lalu `cms.publish` memakai versi terbaru. Retry **Simpan draft** tidak membuat draft kedua.
- **Bukti regresi (`apps/web/src/features/cms/cms-ui.test.ts`):** 3 test regresi baru memverifikasi retry publish tanpa edit, retry publish sesudah edit, dan retry save tanpa duplikasi.

### 13.3 Verifikasi lifecycle, media-sync readiness, dan keamanan test integrasi

- **Lifecycle, auth, conflict & audit (`cms.service.ts`):** Pemeriksaan kode dan test existing memastikan `DRAFT -> PUBLISHED <-> UNPUBLISHED`, `expectedVersion` (`FOR UPDATE` + `CMS_VERSION_CONFLICT`), `firstPublishedAt` tetap terjaga saat republish, precheck + recheck live Identity dalam transaksi, dan audit `CREATED`/`UPDATED`/`PUBLISHED`/`UNPUBLISHED` tetap kompatibel tanpa defect tambahan.
- **Kesiapan shared media & video (`packages/api/src/modules/cms/cms-media-sync.ts`):**
  - Mengekstrak `planPublicMediaReconciliation(desiredMediaIds, active)` dan `collectDesiredMediaIds(tx, collectors)` dengan tipe `PublicMediaReferenceCollector` agar P05 (tur foto) dan P07 (video upload & poster) dapat mendaftarkan query referensi terbit tanpa menduplikasi logika advisory lock/deduplikasi.
  - Menambah 2 unit test di `packages/api/src/modules/cms/cms.test.ts` yang membuktikan media bersama tidak ditarik selama masih dirujuk publikasi lain dan hanya ditarik setelah referensi terakhir hilang.
- **Guard database terisolasi (`packages/api/src/modules/cms/tests/integration/cms.integration.test.ts`):**
  - Menambahkan `guardCmsTestDatabaseUrl(value)` yang menolak host non-loopback, override query `?host=`, dan nama DB tanpa kata `test` sebelum `createDb()` atau `migrate()` berjalan.
  - Menambahkan unit test yang selalu aktif untuk memverifikasi penolakan URL remote/shared/non-test. Eksekusi test integrasi DB penuh tetap dilewati saat `CMS_TEST_DATABASE_URL` tidak disetel.

### 13.4 Verifikasi P02 dan checklist acceptance

- [x] Masalah duplicate-draft terkonfirmasi, diperbaiki, dan dilindungi test regresi; retry tidak menggandakan draft.
- [x] Lifecycle, authorization, `expectedVersion`, dan audit existing tetap kompatibel.
- [x] Media-sync readiness untuk multi-consumer dan guard DB terisolasi teruji (unit test lulus; tidak ada perubahan schema/fitur spekulatif).
- [x] Dokumentasi canonical CMS dan indeks workspace diperbarui (kontrak landing tidak berubah).

**Belum diverifikasi di P02:** Eksekusi `cms.integration.test.ts` terhadap Postgres lokal terisolasi (membutuhkan `CMS_TEST_DATABASE_URL` yang disetel eksplisit), serta UAT browser.

Rekomendasi: **P03 (Phase 2.1 — Public Buildings and Senior Residents)** dapat dimulai setelah review PM atas P02.


---

## 14. Fase 2.1 (P03) — Gedung Publik dan Senior Resident (9 Desember 2026)

### 14.1 Status dan ruang lingkup

**Status: PASS untuk implementasi interface Identity, schema/migrasi aditif metadata gedung, API publik & tRPC, UI CMS, sinkronisasi OpenAPI 3.1, dan test unit/HTTP.**
Branch aktif: `feat/cms-landing-full-integration` di kedua repo. Migrasi SQL baru telah dihasilkan (`packages/db/src/migrations/20261208185124_cms_building_metadata/migration.sql`) dan **belum diterapkan** ke database aktif.

### 14.2 Interface Identity dan kepemilikan data

- `packages/api/src/modules/identity/identity.public.ts`:
  - `toPublicBuildingSlug(code)` → `gedung-${code.toLowerCase()}` dipakai konsisten antara `/api/public/buildings` dan `/api/public/senior-residents`.
  - `deriveStablePublicSrSlug(userId)` → `sr-${sha256_12hex}` (satu arah, domain-separated): stabil lintas perubahan nama/periode, tanpa NIM, tanpa `userId` mentah, tanpa sequential ID.
  - `selectAuthoritativeCurrentSrPeriod(activePeriods)` → memilih periode berjalan berdasarkan kalender inklusif `Asia/Jakarta`; 0 aktif → kosong; >1 overlap → tie-breaker deterministik `startsOn DESC, endsOn DESC, id ASC` + log `IDENTITY_OVERLAPPING_ACTIVE_SR_PERIODS`.
  - `getPublicCurrentSrRoster(db)` → memfilter `actor='SR'`, akun/departemen/jabatan/gedung `isActive=true`, validasi `isValidSrAssignment`, hanya memproyeksikan field publik aman.
- CMS tidak membaca tabel Identity secara langsung (lolos `scripts/check-architecture.ts`) dan tidak menduplikasi profil SR.

### 14.3 Schema, bootstrap, API publik, tRPC, dan UI

- **Schema (`packages/db/src/schema/cms.ts`):** `cms_building_metadata` (`building_id PK FK buildings.id`, `campus_code`, `official_name`, `sort_order`, `version`, `updated_by_user_id`, `updated_at`, RLS) + `cms_building_metadata_audits` (`CREATED`/`UPDATED`/`BOOTSTRAPPED`, RLS). Migrasi SQL: `packages/db/src/migrations/20261208185124_cms_building_metadata/migration.sql`.
- **Service & bootstrap (`packages/api/src/modules/cms/cms-directory.ts`):**
  - `projectPublicBuildings`: menyertakan semua gedung aktif (termasuk tanpa SR); metadata belum dikonfigurasi bernilai `null` dan `sortOrder: 1000 + index` (tidak difabrikasi/dibuang); `group` dari `getDormitoryClassification`.
  - `projectPublicSeniorResidents`: filter opsional `building`, urutan katalog gedung → nama kolasi `id` → slug, tepat 6 field allowlist (`slug`, `name`, `role`, `buildingSlug`, `buildingName`, `periodLabel`).
  - `bootstrapCmsBuildingMetadata`: bootstrap idempotent 18 gedung (`A`–`F`, `1`–`12`) dengan `ON CONFLICT DO NOTHING` (tidak menimpa edit editor; tidak dieksekusi otomatis).
- **tRPC (`cms.router.ts`):** `cms.buildings`, `cms.upsertBuildingMetadata` (`expectedVersion` + `FOR UPDATE` + audit), `cms.seniorResidentsPreview` (read-only).
- **REST publik (`apps/server/src/public-directory.ts`, mounted di `app.ts` & rewrite `apps/web/src/utils/api-rewrites.ts`):**
  - `GET /api/public/buildings` dan `GET /api/public/senior-residents[?building={slug}]`, `Cache-Control: no-store`, CORS `*`, `400 INVALID_QUERY`, `405 METHOD_NOT_ALLOWED`, `503 PUBLIC_CONTENT_UNAVAILABLE`.
  - OpenAPI 3.1 (`public-api.openapi.json` + salinan sinkron di `landing-page-asrama/docs/phase6-public-api.openapi.json`) menandai kedua endpoint sebagai `operational`.
- **UI (`apps/web`):** `/cms/buildings` (`CmsBuildingsManager`) untuk edit `campusCode`/`officialName`/`sortOrder` saja; `/cms/senior-residents` (`CmsSeniorResidentsPreview`) untuk pratinjau read-only 6 field publik + filter gedung; tautan navigasi ditambahkan di `/cms`.

### 14.4 Verifikasi P03 dan checklist acceptance

- [x] Semua gedung aktif tampil otomatis (termasuk tanpa SR); gedung nonaktif dikecualikan.
- [x] Semua SR aktif periode berjalan tampil otomatis dengan tepat 6 field allowlist; tanpa data privat/duplikasi Identity.
- [x] Slug publik SR/gedung stabil dan konsisten lintas endpoint.
- [x] Metadata suplementer gedung dapat dikelola dengan `expectedVersion` & audit; field Identity terlindungi; bootstrap idempotent siap.
- [x] OpenAPI 3.1 + salinan landing sinkron (`operational`), test unit/HTTP/lint/typecheck/architecture lulus, dokumentasi diperbarui.

**Belum diverifikasi di P03:** Penerapan migrasi & test integrasi Postgres nyata (butuh DB terisolasi yang diotorisasi) serta UAT browser.

Rekomendasi: **P04 (Phase 2.2 — Structured Information Management)** dapat dimulai setelah review PM atas P03.


### 14.5 Addendum PM — Migrasi prefix API publik ke `/api/v1/public/cms/` (9 Desember 2026)

Aturan baru PM menetapkan seluruh endpoint publik CMS/landing berada di bawah satu prefix berversi `/api/v1/public/cms/`, di mana `v1` menunjukkan **versi modul CMS sebagai orkestrator dan backend konten publik** (bukan versi aplikasi RESORA secara keseluruhan):
- **Operational:** `GET /api/v1/public/cms/taxonomy`, `/contents`, `/contents/{slug}`, `/buildings`, `/senior-residents`, `/openapi.json`, `/docs`.
- **Planned:** `GET /api/v1/public/cms/pages/{slug}` (P04), `/photo-tours/asrama` (P05), `/events` & `/events/{slug}` (P06/P07).
- **Backward compatibility:** Alias lama `/api/public/cms/*` tetap di-mount sementara pada `createPublicCmsRouter` dan `apps/web/src/utils/api-rewrites.ts` untuk core CMS hingga `.env` landing (`CMS_API_BASE_URL`) diperbarui ke `https://<host>/api/v1/public/cms`. `/api/public/aspirasi` tidak berubah.
- **Keuntungan arsitektur:** Landing cukup memakai satu `CMS_API_BASE_URL` berakhiran `/api/v1/public/cms` untuk seluruh 9 endpoint (tidak perlu lagi memisahkan origin vs path `/api/public/cms`).


---

## 15. Fase 2.3 (P05) — Shared Image Management dan Photo Tour (9 Desember 2026)

### 15.1 Status dan catatan urutan fase

**Status: PASS untuk shared image management, multi-consumer reference sync, schema & migrasi SQL tur foto, tRPC & REST publik, UI CMS, sinkronisasi OpenAPI 3.1, dan test unit/HTTP.**
Branch aktif: `feat/cms-landing-full-integration` di kedua repo. Migrasi SQL baru (`packages/db/src/migrations/20261208190058_cms_photo_tour/migration.sql`) **belum diterapkan** ke database aktif.
*Catatan urutan:* P05 dikerjakan sesuai instruksi pengguna setelah audit ulang prefix `/api/v1/public/cms/` (termasuk penyesuaian `docker-compose.prod.yml` Traefik router rule, `docker-context.test.ts`, dan `app.test.ts`). **P04 (Structured Information Management) masih belum dikerjakan** dan tetap berada pada daftar pending sebelum P08.

### 15.2 Shared image management & multi-consumer media sync

- **Pemilih media reusable (`cms.service.ts`, `cms.router.ts`, `cms-media-picker.tsx`):**
  - `cms.listMedia` (protected tRPC) mengembalikan aset `cms_media` terverifikasi beserta `previewUrl` bertanda tangan 60 detik tanpa pernah mengekspos `privateObjectKey`.
  - `assertMediaAttachable` mengizinkan editor CMS terotorisasi (active Media SR / SUPERADMIN, diverifikasi `requireEditor`) memakai ulang aset `cms_media` terverifikasi lintas artikel dan tur foto tanpa menggandakan file original.
  - Komponen `CmsMediaPickerSheet` terintegrasi pada `CmsEditor` (`/cms/new`, `/cms/[contentId]`) dan `CmsPhotoTourManager` (`/cms/photo-tour`).
- **Rekonsiliasi referensi lintas consumer (`packages/api/src/modules/cms/cms-media-sync.ts`):**
  - `publishedPhotoTourMediaIds` didaftarkan ke `defaultReferenceCollectors` bersama `publishedCmsContentMediaIds`.
  - Di bawah `pg_advisory_xact_lock`, penarikan satu publikasi (artikel atau tur foto) tidak pernah menghapus rendition publik selama media tersebut masih dirujuk publikasi lain yang berstatus `PUBLISHED`. Original privat tidak pernah dihapus otomatis.

### 15.3 Schema, API publik, tRPC, bootstrap, dan UI tur foto

- **Schema (`packages/db/src/schema/cms.ts`):** `cms_photo_tours` (`slug='asrama'`, `status`, `version`, audit metadata, RLS), `cms_photo_tour_items` (`group_key` `aerial`|`closeUps`, `media_id FK cms_media`, `title`, `narrative`, `focus`, `alt_text`, `sort_order`, RLS), dan `cms_photo_tour_audits` (RLS). Migrasi SQL: `packages/db/src/migrations/20261208190058_cms_photo_tour/migration.sql`.
- **Service & bootstrap (`packages/api/src/modules/cms/cms-photo-tour.ts`):**
  - Draft boleh belum memenuhi batas minimum; **publish** memvalidasi minimum `aerial >= 3`, `closeUps >= 2`, `focus` valid (`0..100% 0..100%`), `title`/`altText` non-blank, dan `storage` tersedia.
  - `DEFAULT_ASRAMA_PHOTO_TOUR_BOOTSTRAP` memuat tepat 8 foto lokal terpakai (`udara-1..4.jpg`, `dekat-1..4.jpg`; mengecualikan `dekat-1.jpeg`/`dekat-4.jpeg`) dengan key deterministik berbasis SHA256 (`bootstrapPrivateObjectKey`) untuk impor idempotent tanpa duplikasi objek atau menimpa edit editor. Tidak dieksekusi otomatis terhadap DB/R2 aktif.
- **tRPC (`cms.router.ts`):** `cms.listMedia`, `cms.photoTourDetail`, `cms.savePhotoTour`, `cms.publishPhotoTour`, `cms.unpublishPhotoTour` (semua protected + `expectedVersion` + audit).
- **REST publik (`apps/server/src/public-cms.ts`):** `GET /api/v1/public/cms/photo-tours/asrama` (`Cache-Control: no-store`, `400 INVALID_QUERY` untuk query tak dikenal, `404 NOT_FOUND` bila belum terbit/hilang/rendition di bawah minimum `3/2`, `503 PUBLIC_CONTENT_UNAVAILABLE` saat DB error). OpenAPI 3.1 (`public-api.openapi.json` & salinan landing) menandainya sebagai `operational`.
- **UI (`apps/web`):** `/cms/photo-tour` (`CmsPhotoTourManager`) dengan tab `aerial`/`closeUps`, unggah & pilih dari Media CMS, editor judul/narasi/fokus/alt, reorder, indikator kesiapan `3/2`, simpan draft/terbitkan/tarik, retry media sync; tautan ditambahkan di `/cms`.

### 15.4 Verifikasi P05 dan checklist acceptance

- [x] Audit ulang `/api/public` menutup celah Traefik `docker-compose.prod.yml` (`docker-context.test.ts` & `app.test.ts` lulus).
- [x] Gambar dapat dipakai ulang dengan aman lintas editor/consumer; penarikan satu publikasi tidak merusak publikasi lain.
- [x] Grup `aerial` dan `closeUps` dapat dikelola lengkap dengan metadata, urutan, dan validasi minimum `3/2` saat publish.
- [x] Kontrak publik `/api/v1/public/cms/photo-tours/asrama` aktif & sinkron di OpenAPI 3.1 kedua repo; original privat terlindungi.
- [x] Bootstrap 8 aset lokal siap; 45 test backend + 31 test landing lulus; lint, typecheck (`db`/`api`/`web`/landing), `check-architecture`, dan server build lulus; dokumentasi diperbarui.

**Belum diverifikasi di P05:** Penerapan migrasi SQL, upload/copy/delete R2 nyata, test integrasi Postgres, dan UAT browser.

Rekomendasi: **P04 (Structured Information Management)** atau **P06 (CMS Activity Editorial Management)** dapat dipilih berikutnya sesuai prioritas PM.


---

## 16. Fase 2.2 (P04) — Structured Information Management & Audit Kelengkapan P00–P05 (9 Desember 2026)

### 16.1 Status dan ruang lingkup P04

**Status: PASS untuk persistence, migrasi SQL, tRPC, REST publik, UI `/cms/pages`, bootstrap idempotent, sinkronisasi OpenAPI 3.1, dan test unit/HTTP.**
Branch aktif: `feat/cms-landing-full-integration` di kedua repo. Migrasi SQL baru (`packages/db/src/migrations/20261208190958_cms_structured_pages/migration.sql`) **belum diterapkan** ke database aktif.

### 16.2 Implementasi P04

- **Schema (`packages/db/src/schema/cms.ts`):** `cms_structured_pages` (`section_key PK` hanya `'dorm-life' | 'sr-organization' | 'sr-roles'`, `intro`, `items jsonb`, `status`, `version`, audit metadata, RLS) + `cms_structured_page_audits` (RLS). Migrasi SQL: `packages/db/src/migrations/20261208190958_cms_structured_pages/migration.sql`.
- **Service & bootstrap (`packages/api/src/modules/cms/cms-structured-pages.ts`):**
  - `listCmsStructuredPages`, `saveCmsStructuredPage`, `publishCmsStructuredPage`, `unpublishCmsStructuredPage` (semua protected + live `requireEditor` + `expectedVersion` `FOR UPDATE` + audit).
  - `getPublishedStructuredPage`: memetakan `asrama` → `[dorm-life, sr-organization]` dan `senior-resident` → `[sr-roles]` dalam urutan kanonik, hanya section `PUBLISHED`, mengembalikan `null` (`404`) bila 0 section terbit. Plain text saja; tidak ada page builder atau halaman ekstra.
  - `DEFAULT_STRUCTURED_PAGES_BOOTSTRAP` & `bootstrapCmsStructuredPages`: menyalin tepat 3 intro dan 9 kartu dari `landing-page-asrama/src/features/site-content/content.ts` dengan `ON CONFLICT DO NOTHING` sebagai `DRAFT` (tidak menimpa edit editor, tidak dieksekusi otomatis).
- **tRPC (`cms.router.ts`):** `cms.pages`, `cms.savePageSection`, `cms.publishPageSection`, `cms.unpublishPageSection`.
- **REST publik (`apps/server/src/public-cms.ts`):** `GET /api/v1/public/cms/pages/:slug` (`400 INVALID_QUERY` untuk query tak dikenal, `404 NOT_FOUND` untuk slug tak didukung/belum terbit, `503 PUBLIC_CONTENT_UNAVAILABLE` saat DB error, `Cache-Control: no-store`). OpenAPI 3.1 kedua repo menandainya `operational`.
- **UI (`apps/web`):** `/cms/pages` (`CmsStructuredPagesManager`) dengan tab 3 section tetap, mode Editor/Pratinjau, editor intro, tambah/ubah/hapus/urutkan kartu, simpan draft, terbitkan/tarik; tautan ditambahkan di `/cms`.

### 16.3 Audit kelengkapan lintas fase P00–P05

| Fase | Status kode & kontrak | Migrasi SQL (belum diterapkan) | Catatan sisa / belum diverifikasi |
| --- | --- | --- | --- |
| P00 — Audit & baseline | **PASS** | — | Baseline `apps/server` `tsc` (`AUTH_PROXY_MODE`) & landing `next build` (`--showConfig`) tetap isu pra-existing. |
| P01 — Kontrak & desain | **PASS** | — | Canonical OpenAPI 3.1 + Swagger UI `/api/v1/public/cms/docs`; batas video best practice disahkan PM. |
| P02 — Hardening CMS | **PASS** | — | Fix duplicate-draft + 3 regression tests, multi-consumer sync readiness, guard DB integrasi. |
| P03 — Gedung & SR | **PASS** | `20261208185124_cms_building_metadata` | `/api/v1/public/cms/buildings` & `/senior-residents` `operational`; `/cms/buildings` & `/cms/senior-residents` siap. |
| P04 — Info terstruktur | **PASS** | `20261208190958_cms_structured_pages` | `/api/v1/public/cms/pages/{slug}` `operational`; `/cms/pages` + bootstrap 3 section/9 kartu siap. |
| P05 — Shared images & tur foto | **PASS** | `20261208190058_cms_photo_tour` | `/api/v1/public/cms/photo-tours/asrama` `operational`; picker media reusable + `/cms/photo-tour` + multi-consumer sync siap. |

Dari 9 endpoint publik di canonical OpenAPI 3.1: **7 sudah `operational`** (`taxonomy`, `contents`, `contents/{slug}`, `buildings`, `senior-residents`, `pages/{slug}`, `photo-tours/asrama`) dan **2 tersisa `planned`** (`events`, `events/{slug}` — target P06/P07).

Rekomendasi: **P00–P05 lengkap pada level kode, kontrak, migrasi SQL, dan unit/HTTP tests.** Siap lanjut ke **P06 (Phase 2.4 — CMS Activity Editorial Management)** setelah review PM.


---

## 17. Fase 2.4 (P06) — CMS Activity Editorial Management (9 Desember 2026)

### 17.1 Status dan ruang lingkup

**Status: PASS untuk kegiatan editorial CMS (schema/migrasi SQL, service, tRPC, REST publik `/events` & `/events/{slug}`, UI `/cms/events`, OpenAPI 3.1 `operational`, dan test unit/HTTP).**
Branch aktif: `feat/cms-landing-full-integration` di kedua repo. Migrasi SQL baru (`packages/db/src/migrations/20261208191404_cms_activity_events/migration.sql`) **belum diterapkan** ke database aktif. Dukungan video (YouTube & upload video) dijadwalkan pada P07.

### 17.2 Implementasi P06

- **Schema (`packages/db/src/schema/cms.ts`):** menambah `starts_at timestamptz NULL` pada `cms_contents` dan memperluas constraint `cms_contents_section_category_consistent` agar menerima `section = 'EVENT' AND category IS NULL AND starts_at IS NOT NULL`. Nol dependensi pada modul `events` operasional (tanpa absensi, tiket, registrasi, peserta, atau lokasi).
- **Isolasi editorial existing:** `listPublishedCmsContents`, `getPublishedCmsContent`, dan `listCmsContents` memfilter `section IN ('ARTIKEL', 'PRESTASI')` sehingga kegiatan (`EVENT`) tidak pernah tercampur ke endpoint artikel/prestasi.
- **Service (`packages/api/src/modules/cms/cms-activities.ts`):**
  - `listCmsActivities`, `cmsActivityDetail`, `createCmsActivity`, `updateCmsActivity`, `publishCmsActivity`, `unpublishCmsActivity` (protected + live `requireEditor` + `expectedVersion` `FOR UPDATE` + audit `cms_audits` + `syncPublicMedia` otomatis karena memakai `cms_content_media` yang sudah terhubung ke multi-consumer sync P05).
  - `listPublishedEvents`: urutan global `startsAt DESC, slug ASC`, paginasi `page` 1..10000, `pageSize` 1..50 (default 12; homepage memakai `pageSize=3`).
  - `getPublishedEvent`: `description` (`body`), `coverImage`, dan `media` berbentuk array diskriminatif `ActivityImageAttachment[]` (`kind: "IMAGE"`, `sortOrder`, `image`, `caption: null`) atau `[]` — video-ready untuk P07.
- **tRPC (`cms.router.ts`):** `cms.activities`, `cms.activityDetail`, `cms.createActivity`, `cms.updateActivity`, `cms.publishActivity`, `cms.unpublishActivity`.
- **REST publik (`apps/server/src/public-cms.ts`):** `GET /api/v1/public/cms/events` & `GET /api/v1/public/cms/events/:slug` (`Cache-Control: no-store`, `400 INVALID_QUERY`, `404 NOT_FOUND` untuk slug malformed/draft/unpublished, `503 PUBLIC_CONTENT_UNAVAILABLE`). Seluruh 9 endpoint pada OpenAPI 3.1 kedua repo kini berstatus `operational`.
- **UI (`apps/web`):** `/cms/events` (`CmsActivityList`), `/cms/events/new` & `/cms/events/[contentId]` (`CmsActivityEditor` dengan `datetime-local` WIB, galeri foto + `CmsMediaPickerSheet`, cover `#1`, reorder, Pratinjau, alur duplicate-draft-safe `persistEditorDraft`/`publishEditorDraft`); tautan **Kegiatan** ditambahkan di `/cms`.

### 17.3 Verifikasi P06 dan checklist acceptance

- [x] Editor terotorisasi dapat membuat/mengelola kegiatan editorial manual dengan teks dan foto (tanpa dependensi Events operasional).
- [x] Lifecycle draft/preview/publish/unpublish/republish, `expectedVersion`, dan audit terpasang.
- [x] `GET /api/v1/public/cms/events` & `/events/{slug}` sesuai kontrak video-ready; draft/unpublished tak dapat diakses.
- [x] 54 test backend + 31 test landing lulus; `check-architecture`, lint, typecheck (`db`/`api`/`web`/landing), server build, dan OpenAPI 0-diff lulus.

**Belum diverifikasi di P06:** Penerapan migrasi SQL, test integrasi Postgres nyata, R2 nyata, dan UAT browser.

Rekomendasi: **P07 (Phase 2.5 — YouTube and Uploaded Video Support)** dapat dimulai setelah review PM atas P06.


---

## 18. Fase 2.5 (P07) — YouTube dan Uploaded Video Support (9 Desember 2026)

### 18.1 Status dan ruang lingkup

**Status: PARTIAL (Implementasi kode, validasi YouTube, verifikasi header MP4, multi-consumer sync, UI editor video, migrasi SQL, dan unit tests PASS; verifikasi HTTP Range 206/416 & playback/seeking browser pada R2/CDN nyata belum diverifikasi karena infrastruktur R2/browser belum tersedia pada sesi ini).**
Branch aktif: `feat/cms-landing-full-integration`. Migrasi SQL baru (`packages/db/src/migrations/20261208191901_cms_activity_videos/migration.sql`) **belum diterapkan** ke database aktif.

### 18.2 Implementasi P07 (mengikuti batas best practice yang disahkan PM)

- **Schema (`packages/db/src/schema/cms.ts`):**
  - `cms_media`: tambah `media_kind` (`IMAGE` | `VIDEO`, default `IMAGE`) dan `duration_seconds` (nullable, `> 0`); `listCmsMedia` memfilter `media_kind = 'IMAGE'` agar pemilih gambar tidak menampilkan video.
  - `cms_activity_videos` (RLS aktif): `source_kind` (`YOUTUBE_VIDEO` | `UPLOADED_VIDEO`), `position`, `youtube_id` (11-char regex), `media_id FK cms_media`, `poster_media_id FK cms_media`, `title`, `caption`.
- **Storage bounded head read (`packages/storage/src/index.ts`):** tambah `getPrivateObjectHeadBytes(key, maxBytes)` memakai S3 `Range: bytes=0-${maxBytes - 1}` (maks 64 KB) agar verifikasi MP4 tidak memuat file 100 MB ke RAM aplikasi.
- **YouTube & MP4 verifier (`packages/api/src/modules/cms/cms-video.ts`):**
  - `parseYouTubeVideoId`: parser ketat dengan host allowlist eksak (`youtube.com`, `www.youtube.com`, `m.youtube.com`, `youtu.be`), mendukung `/watch?v=`, `youtu.be/`, `/shorts/`, menormalisasi ID 11 karakter, menolak lookalike, provider lain, kredensial, dan HTML/iframe/script.
  - `buildTrustedYouTubeEmbedUrl`: menghasilkan `https://www.youtube-nocookie.com/embed/{id}?rel=0&modestbranding=1`.
  - `inspectMp4HeaderBytes`: memverifikasi magic bytes `ftyp` & brand MP4 sah, batas ukuran 100 MB, durasi `moov`/`mvhd` maks 300 detik (5 menit), dan menolak file spoofed; tidak melakukan transcoding di proses aplikasi.
- **Multi-consumer reference sync (`cms-media-sync.ts`):** mendaftarkan `publishedActivityVideoMediaIds` (`media_id` + `poster_media_id`) ke `defaultReferenceCollectors`. YouTube tidak memakai reference counting R2.
- **Upload, tRPC, REST & UI (`cms-activities.ts`, `cms.router.ts`, `cms-activities.tsx`):**
  - `cms.createVideoUploadIntent` & `cms.completeVideoUpload` (direct-to-R2 presigned PUT, `video/mp4`, replay-safe).
  - `GET /api/v1/public/cms/events/:slug`: menggabungkan `IMAGE`, `YOUTUBE_VIDEO`, dan `UPLOADED_VIDEO` (`playback.method = "HTTP_RANGE"`) secara terurut di `media[]`; kegiatan hanya-gambar tetap 100% kompatibel.
  - `CmsActivityEditor` (`/cms/events/new`, `/cms/events/[contentId]`): menambahkan bagian **Video kegiatan (maks 3)** untuk tambah tautan YouTube, unggah MP4 langsung ke R2, judul/caption, reorder, dan hapus.

### 18.3 Verifikasi P07 dan acceptance

- [x] Admin dapat menambahkan tautan YouTube sah; tautan/embed tidak aman ditolak (`cms-video.test.ts`).
- [x] Upload MP4 diverifikasi batas ukuran (100 MB), durasi (`mvhd` maks 5 menit), dan container `ftyp` tanpa whole-file RAM buffering.
- [ ] **Belum diverifikasi (alasan status PARTIAL):** Pengujian HTTP `206 Partial Content` / `416` nyata pada hostname publik R2/CDN serta playback/seeking browser (dijadwalkan di P09/P10 saat target R2 & browser tersedia).
- [x] Media privat tetap privat; shared references mencegah penarikan dini; kegiatan gambar-saja tetap kompatibel.
- [x] 50 test backend lulus; `check-architecture`, lint, typecheck (`storage`/`db`/`api`/`web`), dan server build lulus; dokumentasi diperbarui.

Rekomendasi: **P08 (Phase 3 — Full Landing Page Integration)** dapat dimulai; verifikasi HTTP Range 206 nyata dan playback browser tetap wajib diselesaikan di P09/P10 sebelum rilis.


---

## 19. Fase 4 (P09) — Media and Infrastructure Readiness (9 Desember 2026)

### 19.1 Status dan ruang lingkup

**Status: PARTIAL (Audit env/storage/Docker/Coolify/Traefik, kebijakan cache/CORS/CSP, proteksi resource, migrasi DB dev 49/49, integrasi live lokal `3000`↔`3003`, read-only TLS probe R2, dan unit/Docker tests PASS; uji tulis/hapus objek R2 terisolasi untuk verifikasi HTTP `206`/`416` Range MP4 nyata serta playback/seeking browser belum dieksekusi karena menunggu otorisasi eksplisit tulis R2 & uji browser).**
Tidak ada perubahan production, DNS, TLS, firewall, atau Coolify live.

### 19.2 Audit env, topologi deployment, dan kesiapan Docker/Coolify

- **Env loaders & `.env.example`:**
  - `apps/server/.env.schema` (Varlock) dan `apps/server/.env.example` memvalidasi seluruh variabel R2 (`R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_PRIVATE_BUCKET`, `R2_PUBLIC_BUCKET`, `R2_PUBLIC_BASE_URL` wajib origin HTTPS tanpa path/query). Tidak ada kredensial R2/DB pada `apps/web/.env.schema` maupun `landing-page-asrama/.env.example`.
  - `apps/server/.env.example` diperbarui dengan dokumentasi alur direct-to-R2 presigned PUT (`300s`, `If-None-Match: *`) dan delivery langsung `R2_PUBLIC_BASE_URL` (HTTPS Range `206`, tanpa proxy/transcoding di proses aplikasi).
- **3 topologi independen tanpa ubah kode:**
  1. **Proses lokal terpisah (TERUJI LIVE):** RESORA server `http://localhost:3000`, RESORA web `http://localhost:3001`, Landing Page `http://localhost:3003` (`CMS_API_BASE_URL=http://localhost:3000/api/v1/public/cms`).
  2. **Container terpisah pada server sama (DIRANCANG & TERUJI KONFIGURASI):** jaringan internal Docker/Coolify memakai service discovery (`http://resora-server:3000/api/v1/public/cms`), bukan `localhost` lintas container; `docker-compose.prod.yml` Traefik sudah mencakup `/api/v1/public/cms` dan `/api/public/cms`.
  3. **Server terpisah via HTTPS (DIRANCANG & TERUJI UNIT):** `CMS_API_BASE_URL=https://resora.telkomdormitory.com/api/v1/public/cms` melalui reverse proxy TLS; `apps/server/Dockerfile`, `apps/web/Dockerfile`, dan `landing-page-asrama/Dockerfile` (standalone, port `3003`, `HEALTHCHECK /healthz`) independen.

### 19.3 Media, cache, proteksi resource, dan penarikan (withdrawal)

- **Privasi & proteksi resource:** Upload langsung browser → `R2_PRIVATE_BUCKET` via presigned PUT `300s` (`If-None-Match: *`); preview privat bertanda tangan `60s`; verifikasi MP4 hanya membaca head range maks `64 KB` (`getPrivateObjectHeadBytes`), tidak pernah memuat file 100 MB ke RAM atau melakukan transcoding di proses aplikasi; pengiriman video publik langsung dari `R2_PUBLIC_BASE_URL` tanpa proxy aplikasi.
- **Cache & CDN withdrawal:**
  - REST publik: `GET /api/v1/public/cms/taxonomy` → `Cache-Control: public, max-age=60, stale-while-revalidate=60`; seluruh 8 endpoint data lain → `Cache-Control: no-store`, `Access-Control-Allow-Origin: *`, tanpa `Access-Control-Allow-Credentials`.
  - Objek publik R2 disalin dengan `Cache-Control: public, max-age=300, must-revalidate` dan key rendition unik per publish. Penarikan konten segera menghilangkan referensi dari API (`no-store`) dan menghapus objek publik via `syncPublicMedia` (`pg_advisory_xact_lock`, retryable bila gagal); edge CDN dapat menahan salinan maksimum hingga jendela TTL 300 detik kecuali di-purge terpisah. Original privat tidak pernah dihapus otomatis.

### 19.4 Hasil verifikasi aktual (9 Desember 2026)

- **Migrasi DB dev (`apps/server/.env`, diotorisasi pengguna):** 6 migrasi pending diterapkan (`49/49` terpasang, `Migration: PASS`).
- **Live local topology (`localhost:3000` ↔ `localhost:3003`):**
  - `200 GET /taxonomy` (`1ms`, `public, max-age=60, stale-while-revalidate=60`), `200 GET /buildings` (`18` gedung, `no-store`), `200 GET /senior-residents` (`25` SR `SR 14`, `no-store`, 0 PII, 25/25 `sr-<12hex>`), `200 GET /events` (`no-store`), `200 GET /contents` (`no-store`), `204 OPTIONS /buildings`.
  - Landing `localhost:3003`: `/asrama` merender `18/18` gedung live, `/senior-resident` merender `25/25` SR live, `/healthz` `200` (`43ms`), semua route tanpa `__next_error__`.
- **Read-only R2 public origin TLS probe:** `HEAD https://<R2_PUBLIC_BASE_URL>/__p09-nonexistent-probe` → `404` (`917ms`, `server="cloudflare"`, `cf-ray=true`), TLS valid dan reachable.
- **Unit & Docker tests:** `docker-context.test.ts` (**6 pass, 0 fail**); `public-openapi.test.ts`, `public-directory.test.ts`, `api-rewrites.test.ts`, `cms.test.ts`, `cms-video.test.ts` (**PASS**); catatan pra-existing pada `app.test.ts:1001` (duplicate header status `400` vs `403` pada Bun 1.4.3).
- **Belum diverifikasi (alasan status PARTIAL):** Uji tulis/hapus objek MP4 terisolasi pada R2 nyata untuk HTTP `206 Partial Content` (initial/middle/suffix), `416 Range Not Satisfiable`, integritas byte, serta playback/seeking browser + playback YouTube nyata (menunggu otorisasi tulis R2 & uji browser di P09/P10).

Rekomendasi: **Siap lanjut ke P10 (End-to-End Integration Testing & UAT)**, atau jalankan terlebih dahulu uji tulis R2 terisolasi (HTTP `206`/`416`) dan bootstrap konten awal bila pengguna mengotorisasi.


---

## 20. Fase 5 (P10) — End-to-End Integration Testing and UAT (9 Desember 2026)

### 20.1 Status dan ruang lingkup

**Status: PARTIAL (Seluruh automated test suite kedua repo, architecture check, OpenAPI 0-diff, lint, typecheck `storage`/`db`/`api`/`web`/landing, serta live read-only E2E HTTP integration & security gate pada `localhost:3000`↔`3001`↔`3003` PASS; alur tulis/edit/publish/unpublish interaktif via UI, upload/playback video R2 HTTP `206`/`416` nyata, uji integrasi DB terisolasi `CMS_TEST_DATABASE_URL`, dan Human UAT belum dieksekusi).**
Tidak ada perubahan kode produksi; pengujian menggunakan aplikasi berjalan lokal secara read-only tanpa mutasi DB/R2 yang tidak diotorisasi.

### 20.2 Hasil pengujian terverifikasi (9 Desember 2026)

- **Automated gates (`resora-v2`):**
  - `bun --no-env-file scripts/check-architecture.ts`: **PASS** (hanya 1 pengecualian terotorisasi ADR 0006).
  - `bun --no-env-file test` (12 file CMS/public/Docker/UI): **51 pass, 1 skip (`CMS_TEST_DATABASE_URL`), 0 fail** (585 assertions).
  - `diff -u packages/api/src/modules/cms/public-api.openapi.json ../landing-page-asrama/docs/phase6-public-api.openapi.json`: **0 diff (PASS)**.
  - `tsc --noEmit` (`packages/storage`, `packages/db`, `packages/api`, `apps/web`): **PASS**.
- **Automated gates (`landing-page-asrama`):**
  - `bun --no-env-file test`: **39 pass, 0 fail** (326 assertions, 9 file).
  - `tsc --noEmit` & `eslint .`: **PASS**.
- **Live read-only E2E & security (`localhost:3000` ↔ `localhost:3001` ↔ `localhost:3003`):**
  - **Konsistensi gedung & SR:** `/api/v1/public/cms/buildings` mengembalikan **18 gedung aktif** (termasuk **17 gedung tanpa SR**); `/api/v1/public/cms/senior-residents` mengembalikan **25 SR aktif** (`SR 14`, 0 orphan `buildingSlug`, 0 PII, 25/25 `sr-<12hex>`); filter `?building=gedung-a` → 25, `?building=gedung-1` → 0, `?foo=bar` → `400`.
  - **Landing page live rendering:** `/asrama` merender **18/18 gedung**; `/senior-resident` dan `/senior-resident?gedung=gedung-a` merender **25/25 SR**; `/events/nonexistent-p10-check` & `/berita/nonexistent-p10-check` → `404`; seluruh route utama → `200` tanpa `__next_error__`.
  - **Keamanan akses tanpa login:** 6 prosedur tRPC CMS (`cms.list`, `cms.buildings`, `cms.pages`, `cms.photoTourDetail`, `cms.activities`, `cms.listMedia`) → **`401`**; 6 route admin RESORA Web (`/cms`, `/cms/buildings`, `/cms/senior-residents`, `/cms/pages`, `/cms/photo-tour`, `/cms/events`) → **`307 /login?reason=session`**.

### 20.3 Cakupan yang belum terverifikasi (Coverage Gaps)

- Alur tulis interaktif (create → preview → publish → edit → conflict `expectedVersion` → unpublish → republish) untuk artikel, prestasi, kegiatan + YouTube + MP4 upload, informasi terstruktur (`dorm-life`, `sr-organization`, `sr-roles`), tur foto (`3/2`), dan metadata gedung pada akun uji Media SR / SUPERADMIN.
- Uji shared media R2 nyata (unggah ke private bucket, copy ke public bucket, retensi saat 1 dari 2 publikasi ditarik, withdrawal saat referensi terakhir hilang, retry saat gagal).
- Uji playback & seeking browser nyata (desktop & mobile) untuk MP4 `HTTP_RANGE` (`206`/`416`) dan YouTube click-to-load (`youtube-nocookie.com`).
- Eksekusi `cms.integration.test.ts` terhadap Postgres test lokal (`CMS_TEST_DATABASE_URL`), `apps/server` `tsc` (`AUTH_PROXY_MODE` pra-existing), `app.test.ts:1001` (Bun 1.4.3 duplicate header `400` vs `403` pra-existing), dan `landing-page-asrama` `next build` (`--showConfig` pra-existing).

### 20.4 Checklist Human UAT (Status: BELUM DIEKSEKUSI — wajib sign-off manusia)

**Editor UAT (`http://localhost:3001/cms` — akun Media SR aktif & SUPERADMIN; akun non-Media ditolak):**
- [ ] Login sebagai Media SR aktif & SUPERADMIN bisa akses `/cms`, `/cms/events`, `/cms/pages`, `/cms/photo-tour`, `/cms/buildings`, `/cms/senior-residents`; akun SR non-Media / nonaktif ditolak.
- [ ] Buat & terbitkan 1 berita, 1 pengumuman, 1 prestasi; pastikan tampil di landing `/`, `/berita`, `/prestasi`; tarik (unpublish) lalu pastikan hilang dari list & detail (`404`).
- [ ] Buat & terbitkan 1 kegiatan di `/cms/events` dengan foto, 1 tautan YouTube sah, dan 1 video MP4 (≤100 MB, ≤5 menit); uji penolakan URL YouTube palsu/HTML dan file non-MP4; pastikan draft tak dapat diakses publik.
- [ ] Uji shared media: pakai 1 gambar yang sama di 2 konten terbit; tarik 1 konten, pastikan gambar di konten kedua tetap tampil; tarik keduanya, pastikan objek publik ditarik.
- [ ] Isi & terbitkan 3 section di `/cms/pages` (`dorm-life`, `sr-organization`, `sr-roles`) dan tur foto `/cms/photo-tour` (min `3` aerial / `2` closeUps); ubah metadata 1 gedung di `/cms/buildings`; verifikasi perubahan muncul di landing.

**Visitor UAT (`http://localhost:3003` — desktop & mobile):**
- [ ] Beranda (`/`), `/asrama`, `/senior-resident`, `/berita`, `/prestasi`, `/events`, dan `/events/[slug]` tampil sesuai identitas visual tanpa crash/layout rusak.
- [ ] Video YouTube di `/events/[slug]` berjalan click-to-load (`youtube-nocookie.com`, tanpa autoplay) dan video MP4 dapat diputar serta di-seek maju/mundur (verifikasi HTTP `206` di DevTools Network).
- [ ] Filter gedung & role di `/senior-resident` serta `BuildingExplorer` di `/asrama` bekerja konsisten.

Rekomendasi: **Siap lanjut ke P11 Stage A (Release Readiness Review)** sambil menyelesaikan Human UAT & uji R2 HTTP `206`/`416` sebelum Stage B (production release).
