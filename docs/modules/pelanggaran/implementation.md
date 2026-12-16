# Implementasi Modul `pelanggaran` (`violations`)

> **Phase 0 checkpoint (16 December 2026).** Reports carry mandatory type and normalized offender linkage in the schema. The report list and dashboard are real flows. The older development preview remains a separate surface; dashboard drill-down filter propagation is tracked for Phase 1. The dated notes below retain their original scope.

> **Status:** Modul baru terimplementasi penuh pada `resora-v2` (di `resora` v1 hanya berupa mockup HTML statis `fe modul pelanggaran.html`).  
> **Lingkup:** Pencatatan pelanggaran mahasiswa beserta foto KTM privat (Cloudflare R2), normalisasi identitas pelanggar (`PLR-...`), daftar aktif, riwayat hapus (tombstone), edit/hapus berversi dengan audit, dan dashboard analitik pelanggaran.

---

## 1. Perbandingan dengan RESORA v1 & Penambahan Stack

- **RESORA v1:** Tidak ada tabel DB, router API, maupun halaman Next.js untuk pelanggaran (hanya file prototipe `fe modul pelanggaran.html`).
- **RESORA v2:** Mengimplementasikan backend lengkap (`violations_*`), validasi gambar `sharp@0.35.5` + `@resora/storage` (R2 private), kompresi gambar sisi klien (`createImageBitmap` + canvas JPEG), serta grafik analitik dengan `apexcharts@4.7.0`.

---

## 2. Artefak yang Dibuat

Daftar file sumber (tanpa file tes), diambil dari repository. Path dikelompokkan per folder.

**Skema database**

- `packages/db/src/schema/`: `violations.ts`

**API (logika domain)**

- `packages/api/src/modules/violations/`: `violations-oversight.ts`, `violations-policy.ts`, `violations-presenter.ts`, `violations.contracts.ts`, `violations.public.ts`, `violations.router.ts`, `violations.service.ts`

**Halaman & route Next.js**

- `apps/web/src/app/(authenticated)/pelanggaran/`: `page.tsx`
- `apps/web/src/app/(authenticated)/violations/[reportId]/`: `page.tsx`
- `apps/web/src/app/(authenticated)/violations/dashboard/`: `page.tsx`
- `apps/web/src/app/(authenticated)/violations/history/`: `page.tsx`
- `apps/web/src/app/(authenticated)/violations/`: `layout.tsx`, `page.tsx`
- `apps/web/src/app/(authenticated)/violations/new/`: `page.tsx`

**Komponen UI**

- `apps/web/src/features/violations/`: `ktm-upload.ts`, `model.ts`, `public.ts`, `report-form.tsx`, `violation-detail.tsx`, `violation-form.tsx`, `violations-dashboard-data.ts`, `violations-dashboard.tsx`, `violations-list.tsx`, `violations-section-nav.tsx`, `violations-ui.ts`, `workspace.tsx`

---

## 3. Dependensi & Library

Diambil dari pernyataan `import` pada file di bagian 2; versi dari `package.json` / katalog pnpm.

| Library eksternal | Versi | Kegunaan | Dipakai di |
| --- | --- | --- | --- |
| `@tanstack/react-query` | ^5.102.8 | cache & state server di UI | apps/web |
| `@trpc/server` | ^11.18.0 | router API | packages/api |
| `drizzle-orm` | 1.0.0-rc.4 | ORM & skema PostgreSQL | packages/api, packages/db |
| `lucide-react` | ^1.41.0 | ikon | apps/web |
| `next` | 16.4.6 | framework web | apps/web |
| `react` | ^19.2.8 | UI | apps/web |
| `sonner` | ^2.0.8 | notifikasi toast | apps/web |
| `zod` | ^4.5.4 | validasi input | packages/api |

- **Paket internal:** `@resora/api`, `@resora/auth`, `@resora/db`, `@resora/storage`, `@resora/ui`
- **Bawaan Node:** `node:crypto`

---

## 4. Alur UI/UX & Desain

1. **Navigasi & Halaman Utama (`/violations`):**
   - Menu **Pelanggaran** di sidebar langsung mengarah ke `/violations` (**Laporan aktif**), diikuti submenu **Riwayat hapus** (`/violations/history`) dan **Dashboard rekap** (`/violations/dashboard`).
   - Kartu daftar menampilkan informasi ringkas: **Nama mahasiswa** (truncate `...`), **Jenis pelanggaran · Asal gedung** (truncate `...`), dan status badge (`Aktif` / `Dihapus`), dengan pencarian & filter `BottomSheet` (gedung, jenis, rentang tanggal).
2. **Catat Pelanggaran (`/violations/new` — `ViolationCreateForm`):**
   - SR terkunci ke gedung penugasannya (box **Gedung asrama pelapor** + badge `"Otomatis dari penugasan SR"`); `SUPERADMIN` memilih gedung aktif.
   - `<form noValidate>` memakai warning inline RESORA (`FieldWarning` + `aria-invalid` + auto-scroll ke field error pertama) tanpa popup validasi bawaan browser.
   - Foto KTM wajib diunggah via presigned PUT sebelum `BottomSheet` konfirmasi gedung; tombol simpan memakai `aria-busy` agar warna primary & spinner putih tetap kontras saat loading.
3. **Detail, Edit & Soft-Delete (`/violations/[reportId]` — `ViolationDetail`):**
   - Header kartu menampilkan jenis pelanggaran, badge status, identitas mahasiswa, serta info pencatat; diikuti kartu **Kronologi** dan grup **Informasi terkait** (`Rincian laporan` & `Bukti KTM` signed URL 60 detik).
   - Edit dan soft-delete memakai `expectedVersion` dan mencatat `violations_audits`.
4. **Dashboard Rekap (`/violations/dashboard`):**
   - Menampilkan KPI total kasus, gedung terbanyak, gedung terdampak, rata-rata mingguan, serta grafik tren harian & sebaran per jenis/gedung.

---

## 5. ERD Modul `pelanggaran`

Dibuat langsung dari skema Drizzle: 4 tabel, semua kolom dan foreign key. Entitas tanpa kolom (`user`, `buildings`) milik modul lain. Check constraint dan trigger ada di file skema serta migrasi.

```mermaid
erDiagram
    violations_reports ||--o{ violations_audits : "report_id"
    user ||--o{ violations_audits : "actor_user_id"
    violations_offenders ||--o{ violations_reports : "offender_id"
    user ||--o{ violations_reports : "reporter_user_id"
    buildings ||--o{ violations_reports : "recorded_building_id"
    user |o--o{ violations_reports : "deleted_by_user_id"
    user ||--o{ violations_upload_intents : "reporter_user_id"
    violations_audits {
        uuid id PK
        uuid report_id FK
        text actor_user_id FK
        text action
        text reason "nullable"
        jsonb before_state "nullable"
        jsonb after_state "nullable"
        timestamptz created_at
    }
    violations_offenders {
        uuid id PK
        text code UK
        text nim_key UK
        timestamptz created_at
    }
    violations_reports {
        uuid id PK
        text public_code UK
        text student_name
        text student_nim
        uuid offender_id FK
        text violation_type
        date incident_date
        text description
        text reporter_user_id FK
        uuid recorded_building_id FK
        text recorded_building_name
        text ktm_object_key UK
        text ktm_content_type
        bigint ktm_size_bytes
        uuid idempotency_key
        integer version
        timestamptz recorded_at
        timestamptz updated_at
        timestamptz deleted_at "nullable"
        text deleted_by_user_id FK "nullable"
        text delete_reason "nullable"
    }
    violations_upload_intents {
        uuid id PK
        text reporter_user_id FK
        text temporary_object_key UK
        text content_type
        text result_object_key "nullable"
        timestamptz expires_at
        timestamptz consumed_at "nullable"
        timestamptz created_at
    }
```

**Keunikan gabungan**

- `violations_reports`: unik (reporter_user_id, idempotency_key)

---

## 6. Use Case Diagram

```mermaid
flowchart LR
    SR(["SR aktif"])
    SA(["SUPERADMIN"])

    C["Catat pelanggaran + foto KTM (gedung sendiri)"]
    L["Daftar, filter, detail & foto KTM"]
    H["Riwayat hapus"]
    S["Dashboard rekap"]
    O["Edit / hapus laporan buatan sendiri"]
    A["Edit / hapus laporan siapa pun"]
    G["Pilih gedung saat mencatat"]

    SR --> C
    SR --> L
    SR --> H
    SR --> S
    SR --> O
    SA --> C
    SA --> L
    SA --> H
    SA --> S
    SA --> A
    SA --> G
```

---

## 7. Class Diagram

> Catatan: kotak non-Router pada diagram mewakili **file/modul TypeScript** berisi fungsi, bukan `class` sungguhan.

```mermaid
classDiagram
    class ViolationsRouter {
        +activeBuildings()
        +createUploadIntent()
        +create()
        +list()
        +detail()
        +history()
        +remove()
        +update()
        +statistics()
    }
    class ViolationsPolicy {
        +canReadViolations(identity)
        +canCreateViolation(identity)
        +canSelectViolationBuilding(identity)
        +canMutateViolation(identity, report)
    }
    class ViolationsService {
        +createViolationUploadIntent()
        +createViolation()
        +listViolations()
        +violationDetail()
        +violationHistory()
        +updateViolation()
        +deleteViolation()
        +violationsStatistics()
    }
    class ViolationsPresenter {
        +publicReport()
    }
    ViolationsService --> ViolationsPolicy : authorizes
    ViolationsRouter --> ViolationsService : executes
    ViolationsService --> ViolationsPresenter : formats DTO
```

---

## 8. Panduan Troubleshooting ("Kalo Kenapa-napa Harus Apa")

| Gejala / Masalah | Kemungkinan Penyebab | Langkah Penanganan |
| --- | --- | --- |
| Upload KTM gagal `VIOLATION_UPLOAD_INTENT_INVALID` / error 412 | File gagal didekode Sharp, melebihi 10 MiB, atau replay key dengan `If-None-Match: *` | Pilih ulang foto JPEG/PNG/WEBP valid; pastikan R2 bucket mengizinkan header `If-None-Match` pada CORS. |
| Konflik saat edit (`VIOLATION_VERSION_CONFLICT`) | Laporan sudah diubah/dihapus user lain sehingga `expectedVersion` usang | Muat ulang halaman detail `/violations/[reportId]` sebelum mengirim ulang perubahan. |
| Tombol submit loading tampak buram/tidak terlihat | Rule CSS `:disabled` tanpa `:not([aria-busy="true"])` | Pastikan `apps/web/src/styles/workspace-foundation.css` mengecualikan `[aria-busy="true"]` pada `:disabled`. |
| SR tidak bisa mengedit/menghapus laporan orang lain | Hanya pelapor asli atau SUPERADMIN yang boleh (`canMutateViolation`) | Minta pelapor atau SUPERADMIN. |

### Kode error yang dilempar server

Cari kode yang muncul di respons/log, lalu buka lokasinya untuk melihat syarat yang gagal. `api:` = `packages/api/src/`, `auth:` = `packages/auth/src/`, `server:` = `apps/server/src/`. Nomor baris sesuai kondisi saat dokumen dibuat.

| Kode | Dilempar di |
| --- | --- |
| `VIOLATIONS_ACCESS_DENIED` | `api:modules/violations/violations.service.ts:89`, `api:modules/violations/violations.service.ts:202`, `api:modules/violations/violations.service.ts:408` (+6) |
| `VIOLATIONS_DATE_RANGE_INVALID` | `api:modules/violations/violations.contracts.ts:86`, `api:modules/violations/violations.contracts.ts:168` |
| `VIOLATIONS_DELETED_VIEW_FILTERS_UNSUPPORTED` | `api:modules/violations/violations.contracts.ts:94` |
| `VIOLATIONS_FUTURE_DATE_NOT_ALLOWED` | `api:modules/violations/violations.contracts.ts:128`, `api:modules/violations/violations.contracts.ts:156` |
| `VIOLATIONS_TEXT_INVALID` | `api:modules/violations/violations.contracts.ts:53` |
| `VIOLATION_CREATE_FAILED` | `api:modules/violations/violations.service.ts:393` |
| `VIOLATION_DELETE_FAILED` | `api:modules/violations/violations.service.ts:669` |
| `VIOLATION_HISTORY_ACCESS_DENIED` | `api:modules/violations/violations.service.ts:580` |
| `VIOLATION_NOT_OWNER` | `api:modules/violations/violations.service.ts:625`, `api:modules/violations/violations.service.ts:702`, `api:modules/violations/violations.service.ts:742` |
| `VIOLATION_SR_REPORTER_REQUIRED` | `api:modules/violations/violations.service.ts:172`, `api:modules/violations/violations.service.ts:176`, `api:modules/violations/violations.service.ts:218` (+2) |
| `VIOLATION_UPDATE_EMPTY` | `api:modules/violations/violations.contracts.ts:152` |
| `VIOLATION_UPDATE_FAILED` | `api:modules/violations/violations.service.ts:826` |

---

## 9. Daftar Endpoint tRPC (diambil dari kode)

**`violations.*`** — `packages/api/src/modules/violations/violations.router.ts`

- query (`protectedProcedure`): `activeBuildings`, `list`, `detail`, `history`, `statistics`
- mutation (`protectedProcedure`): `createUploadIntent`, `create`, `remove`, `update`

---

## 10. Cara Mengerjakan Modul Ini

**Letak kode**

- Skema DB: `packages/db/src/schema/violations.ts`
- Logika API: `packages/api/src/modules/violations/`
- UI: `apps/web/src/features/violations/`

**Urutan perubahan**

1. Ubah skema, lalu `pnpm db:generate` dan tinjau SQL-nya. Jangan mengedit migrasi yang sudah pernah diterapkan. Terapkan ke DB lokal dengan `pnpm db:migrate:local`.
2. Ubah policy/service di API (otorisasi wajib di server), lalu router.
3. Ubah UI di folder feature; ikuti `docs/design-system.md`.
4. Verifikasi: tes di bawah, `pnpm check-types`, `pnpm build`. Hati-hati: `pnpm check` menulis ulang file (`biome --write`).

**Migrasi yang membuat/mengubah tabel modul ini** (`packages/db/src/migrations/`)

- `20261124191908_violations_foundation`
- `20261124193022_violations_upload_intents`
- `20261124193040_violations_upload_intent_content_type`
- `20261202022409_violations_type_and_offender`

**Tes unit/UI**

```bash
bun --no-env-file test apps/web/src/features/violations/violations-dashboard-data.test.ts apps/web/src/features/violations/violations-ui.test.ts packages/api/src/modules/violations/violations-policy.test.ts packages/api/src/modules/violations/violations-presenter.test.ts packages/api/src/modules/violations/violations-statistics.test.ts packages/api/src/modules/violations/violations.contracts.test.ts packages/api/src/modules/violations/violations.service.test.ts packages/db/src/schema/violations.test.ts
```

**Dokumen terkait:** `docs/setup.md`, `docs/architecture.md`, `docs/module-data-ownership.md`, dan PRD di folder ini (PRD = rencana; dokumen ini = yang terimplementasi).
