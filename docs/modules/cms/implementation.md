# Implementasi Modul `cms` (CMS Konten Website & Media Publik)

> **Status:** Modul baru terimplementasi di `resora-v2` (tidak ada di `resora` v1).  
> **Lingkup:** Editor artikel & prestasi untuk Departemen `MEDIA` / `SUPERADMIN` (`/cms`), manajemen galeri gambar (maks 10 gambar), sinkronisasi R2 bucket privat -> publik saat publish/unpublish (`cms_public_renditions`), serta REST API publik `/api/public/cms/*` untuk repository terpisah `landing-page-asrama`.

---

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
   - Tab pratinjau, dialog konfirmasi Publish/Unpublish, serta riwayat audit perubahan.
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

1. Ubah skema, lalu `pnpm db:generate` dan tinjau SQL-nya. Jangan mengedit migrasi yang sudah pernah diterapkan. Terapkan ke DB lokal dengan `pnpm db:migrate:local`.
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
