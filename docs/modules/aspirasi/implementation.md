# Implementasi Modul `aspirasi` (`aspiration` — Aspirasi Anonim)

> **Phase 0 checkpoint (16 December 2026).** The submission path covers eligible SR and DT behind server authorization. Regular disabled navigation has its own rollout status. The public items/taxonomy routes serve the public projection; landing consumption and withdrawal cache behavior require separate evidence. The dated notes below retain their original scope.

> **Status:** Modul baru terimplementasi di `resora-v2` (tidak ada di `resora` v1).  
> **Lingkup:** Pengiriman aspirasi anonim struktural (`/aspirasi`), pembatasan anti-spam berbasis HMAC-SHA256 (`aspiration_submission_counters`), moderasi HCO/SUPERADMIN (`/aspirasi/kelola`), publikasi maker-checker, dan REST API publik `/api/public/aspirasi/*`.

---

## 1. Perbandingan dengan RESORA v1 & Penambahan Stack

- **RESORA v1:** Tidak memiliki modul aspirasi anonim.
- **RESORA v2:** Menambahkan 4 tabel `aspiration_*` dengan anonimitas struktural (tanpa kolom `user_id` pengirim), rate limit HMAC-SHA256 (`node:crypto`), serta endpoint HTTP publik Express (`/api/public/aspirasi/taxonomy` & `/items`).

---

## 2. Artefak yang Dibuat

Daftar file sumber (tanpa file tes), diambil dari repository. Path dikelompokkan per folder.

**Skema database**

- `packages/db/src/schema/`: `aspiration.ts`

**API (logika domain)**

- `packages/api/src/modules/aspiration/`: `aspiration-public-read.ts`, `aspiration.contracts.ts`, `aspiration.public.ts`, `aspiration.router.ts`, `aspiration.service.ts`

**Server HTTP**

- `apps/server/src/`: `public-aspiration.ts`

**Halaman & route Next.js**

- `apps/web/src/app/(authenticated)/aspirasi/kelola/[aspirationId]/`: `page.tsx`
- `apps/web/src/app/(authenticated)/aspirasi/kelola/`: `page.tsx`
- `apps/web/src/app/(authenticated)/aspirasi/`: `page.tsx`

**Komponen UI**

- `apps/web/src/features/aspiration/`: `aspiration-manage-detail.tsx`, `aspiration-manage-list.tsx`, `aspiration-submit.tsx`, `aspiration-ui.ts`, `public.ts`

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
| `zod` | ^4.5.4 | validasi input | packages/api |

- **Paket internal:** `@resora/api`, `@resora/auth`, `@resora/db`, `@resora/ui`
- **Bawaan Node:** `node:crypto`

---

## 4. Alur UI/UX & Desain

1. **Form Kirim (`/aspirasi` — `AspirationSubmit`):**
   - Memilih kategori (`SARAN`, `KRITIK`, `APRESIASI`, `KELUHAN`), tujuan (`GENERAL` atau gedung aktif), isi 10–2000 karakter, dan menyetujui `BottomSheet` kebijakan privasi (`acknowledgedPolicy: true`).
   - **Status Navigasi Saat Ini (`apps/web/src/config/navigation.ts`):** Entri menu **Aspirasi Anonim** di sidebar SR & DT saat ini dinonaktifkan (`#aspirasi-anonim`, `disabled: true`, badge `"Segera hadir"`), namun halaman `/aspirasi` tetap dapat diakses via URL langsung.
2. **Moderasi HCO / SUPERADMIN (`/aspirasi/kelola`, `/aspirasi/kelola/[aspirationId]`):**
   - Menu **Kelola aspirasi** aktif di grup `Departemen · HCO` dan `Administrasi`.
   - Mendukung pencarian, filter status/jenis/tujuan/rentang tanggal, penanda sensitif, catatan internal (`aspiration_notes`), alur maker-checker publikasi (`CANDIDATE` -> `PUBLISHED` oleh pengelola berbeda dari penyusun draf publik (`ASPIRATION_SELF_PUBLISH`) -> `WITHDRAWN`), dan audit history.

**Cara mengaktifkan menu:** di `apps/web/src/config/navigation.ts`, item `aspirationItem` sudah didefinisikan tetapi menu memakai `aspirationPlaceholder`. Ganti pemakaiannya lalu jalankan `bun --no-env-file test apps/web/src/config/navigation.test.ts`. Aktivasi menu adalah keputusan produk.

---

## 5. ERD Modul `aspirasi`

Dibuat langsung dari skema Drizzle: 4 tabel, semua kolom dan foreign key. Entitas tanpa kolom (`user`, `buildings`) milik modul lain. Check constraint dan trigger ada di file skema serta migrasi.

```mermaid
erDiagram
    aspirations ||--o{ aspiration_audits : "aspiration_id"
    user |o--o{ aspiration_audits : "actor_user_id"
    aspirations ||--o{ aspiration_notes : "aspiration_id"
    user ||--o{ aspiration_notes : "author_user_id"
    buildings |o--o{ aspirations : "target_building_id"
    user |o--o{ aspirations : "public_draft_by_user_id"
    user |o--o{ aspirations : "published_by_user_id"
    aspiration_audits {
        uuid id PK
        uuid aspiration_id FK
        text actor_user_id FK "nullable"
        text action
        jsonb before_state "nullable"
        jsonb after_state "nullable"
        timestamptz created_at
    }
    aspiration_notes {
        uuid id PK
        uuid aspiration_id FK
        text author_user_id FK
        text body
        timestamptz created_at
    }
    aspiration_submission_counters {
        text subject_key PK
        date window_date PK
        integer submission_count
        timestamptz last_submitted_at
    }
    aspirations {
        uuid id PK
        text reference_code UK
        text category
        text body
        uuid target_building_id FK "nullable"
        text status
        text rejection_reason "nullable"
        boolean is_sensitive
        text sensitive_note "nullable"
        text publication_status
        text public_title "nullable"
        text public_body "nullable"
        text public_draft_by_user_id FK "nullable"
        timestamptz published_at "nullable"
        text published_by_user_id FK "nullable"
        timestamptz withdrawn_at "nullable"
        text withdrawal_reason "nullable"
        integer version
        timestamptz submitted_at
        timestamptz updated_at
    }
```

---

## 6. Use Case Diagram

```mermaid
flowchart LR
    Sender(["SR / DT Pengirim"])
    HCO(["HCO / SUPERADMIN"])
    Public(["Landing Page Publik"])

    UC1["Kirim Aspirasi Anonim (/aspirasi)"]
    UC2["Moderasi Status, Catatan & Sensitivitas (/aspirasi/kelola)"]
    UC3["Ajukan & Terbitkan Publikasi (Maker-Checker)"]
    UC4["Baca Feed Publik (/api/public/aspirasi/*)"]

    Sender --> UC1
    HCO --> UC2
    HCO --> UC3
    Public --> UC4
```

---

## 7. Class Diagram

> Catatan: kotak non-Router pada diagram mewakili **file/modul TypeScript** berisi fungsi, bukan `class` sungguhan.

```mermaid
classDiagram
    class AspirationRouter {
        +submissionContext()
        +submit()
        +list()
        +summary()
        +detail()
        +updateStatus()
        +setSensitivity()
        +addNote()
        +savePublicDraft()
        +publish()
        +withdraw()
    }
    class AspirationService {
        +aspirationSubjectKey(userId)
        +submitAspiration()
        +updateAspirationStatus()
        +publishAspiration()
    }
    class PublicAspirationHttp {
        +GET /api/public/aspirasi/taxonomy
        +GET /api/public/aspirasi/items
    }
    AspirationRouter --> AspirationService : executes
    PublicAspirationHttp --> AspirationService : reads published items
```

---

## 8. Panduan Troubleshooting ("Kalo Kenapa-napa Harus Apa")

| Gejala / Masalah | Kemungkinan Penyebab | Langkah Penanganan |
| --- | --- | --- |
| Pengiriman aspirasi ditolak batas harian / jeda | Melebihi 3 kiriman/hari WIB atau jeda < 60 detik | Tunggu jeda 60 detik atau hari berikutnya (WIB); cek `aspiration_submission_counters`. |
| Gagal klik `Terbitkan` (`PUBLISHED`) | Melanggar constraint `aspirations_published_safe` (pengelola sama dengan penyusun draf, atau aspirasi sensitif/ditolak) | Minta pengelola HCO lain untuk menerbitkan, dan pastikan `is_sensitive = false` serta status bukan `DITOLAK`. |

### Kode error yang dilempar server

Cari kode yang muncul di respons/log, lalu buka lokasinya untuk melihat syarat yang gagal. `api:` = `packages/api/src/`, `auth:` = `packages/auth/src/`, `server:` = `apps/server/src/`. Nomor baris sesuai kondisi saat dokumen dibuat.

| Kode | Dilempar di |
| --- | --- |
| `ASPIRATION_ACCESS_DENIED` | `api:modules/aspiration/aspiration.service.ts:241`, `api:modules/aspiration/aspiration.service.ts:247` |
| `ASPIRATION_DATE_RANGE_INVALID` | `api:modules/aspiration/aspiration.contracts.ts:142` |
| `ASPIRATION_REJECTION_REASON_REQUIRED` | `api:modules/aspiration/aspiration.contracts.ts:159` |
| `ASPIRATION_SELF_PUBLISH` | `api:modules/aspiration/aspiration.service.ts:733` |
| `ASPIRATION_SUBMIT_DENIED` | `api:modules/aspiration/aspiration.service.ts:94`, `api:modules/aspiration/aspiration.service.ts:100` |
| `ASPIRATION_TEXT_INVALID` | `api:modules/aspiration/aspiration.contracts.ts:107` |
| `ASPIRATION_UNAVAILABLE` | `server:public-aspiration.ts:52` |
| `ASPIRATION_VERSION_CONFLICT` | `api:modules/aspiration/aspiration.service.ts:263` |
| `INVALID_QUERY` | `server:public-aspiration.ts:45` |
| `METHOD_NOT_ALLOWED` | `server:public-aspiration.ts:33` |

---

## 9. Daftar Endpoint tRPC (diambil dari kode)

**`aspiration.*`** — `packages/api/src/modules/aspiration/aspiration.router.ts`

- query (`protectedProcedure`): `submissionContext`, `list`, `summary`, `detail`
- mutation (`protectedProcedure`): `submit`, `updateStatus`, `setSensitivity`, `addNote`, `savePublicDraft`, `discardPublicDraft`, `publish`, `withdraw`

---

## 10. Cara Mengerjakan Modul Ini

**Letak kode**

- Skema DB: `packages/db/src/schema/aspiration.ts`
- Logika API: `packages/api/src/modules/aspiration/`
- UI: `apps/web/src/features/aspiration/`

**Urutan perubahan**

1. Ubah skema, lalu `pnpm db:generate` dan tinjau SQL-nya. Jangan mengedit migrasi yang sudah pernah diterapkan. Terapkan ke DB lokal dengan `pnpm db:migrate:local`.
2. Ubah policy/service di API (otorisasi wajib di server), lalu router.
3. Ubah UI di folder feature; ikuti `docs/design-system.md`.
4. Verifikasi: tes di bawah, `pnpm check-types`, `pnpm build`. Hati-hati: `pnpm check` menulis ulang file (`biome --write`).

**Migrasi yang membuat/mengubah tabel modul ini** (`packages/db/src/migrations/`)

- `20261130065414_aspiration_foundation`

**Tes unit/UI**

```bash
bun --no-env-file test packages/api/src/modules/aspiration/aspiration.test.ts
```

**Tes integrasi** (butuh Postgres uji lokal; baca `docs/setup.md` dulu, jangan arahkan ke DB remote)

- `packages/api/src/modules/aspiration/tests/integration/aspiration.integration.test.ts`

**Dokumen terkait:** `docs/setup.md`, `docs/architecture.md`, `docs/module-data-ownership.md`, dan PRD di folder ini (PRD = rencana; dokumen ini = yang terimplementasi).
