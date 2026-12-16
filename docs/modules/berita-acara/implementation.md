# Implementasi Modul `berita-acara` (`daily-log` — Berita Acara Harian SR)

> **Phase 0 checkpoint (16 December 2026).** Existing feed, detail, author and review capabilities are represented in the source. Regular navigation remains Segera hadir under PM-05. A dedicated SYSTEM_ADMIN oversight entry and DT authoring remain tracked separately. The dated notes below retain their original scope.

> **Status:** Modul baru terimplementasi di `resora-v2` (tidak ada di `resora` v1, kecuali 1 file seed temp `packages/api/tmp/daily-log-seed.ts`).  
> **Lingkup:** Pencatatan laporan harian SR (konteks gedung, departemen, atau kegiatan), draf & koreksi berversi, lampiran foto privat R2 (maks 4 foto), linimasa & profil gedung, review pengawas (`INTI` / `KADEP` / `SUPERADMIN`), dan ekspor CSV.

---

## 1. Perbandingan dengan RESORA v1 & Penambahan Stack

- **RESORA v1:** Tidak memiliki modul berita acara harian.
- **RESORA v2:** Menambahkan 5 tabel `daily_log*`, integrasi unggah foto privat `@resora/storage` + validasi `sharp@0.35.5`, dan gaya khusus `apps/web/src/styles/daily-log.css`.

---

## 2. Artefak yang Dibuat

Daftar file sumber (tanpa file tes), diambil dari repository. Path dikelompokkan per folder.

**Skema database**

- `packages/db/src/schema/`: `daily-log.ts`

**API (logika domain)**

- `packages/api/src/modules/daily-log/`: `daily-log-oversight.ts`, `daily-log.contracts.ts`, `daily-log.public.ts`, `daily-log.router.ts`, `daily-log.service.ts`

**Halaman & route Next.js**

- `apps/web/src/app/(authenticated)/berita-acara/[logId]/`: `page.tsx`
- `apps/web/src/app/(authenticated)/berita-acara/gedung/[buildingId]/`: `page.tsx`
- `apps/web/src/app/(authenticated)/berita-acara/`: `guard.ts`, `page.tsx`
- `apps/web/src/app/(authenticated)/berita-acara/ringkasan/`: `page.tsx`
- `apps/web/src/app/(authenticated)/berita-acara/tulis/`: `page.tsx`

**Komponen UI**

- `apps/web/src/features/daily-log/`: `daily-log-building.tsx`, `daily-log-compose.tsx`, `daily-log-detail.tsx`, `daily-log-feed.tsx`, `daily-log-post.tsx`, `daily-log-summary.tsx`, `daily-log-timeline.tsx`, `daily-log-ui.ts`, `public.ts`

**Gaya khusus**

- `apps/web/src/styles/`: `daily-log.css`

---

## 3. Dependensi & Library

Diambil dari pernyataan `import` pada file di bagian 2; versi dari `package.json` / katalog pnpm.

| Library eksternal | Versi | Kegunaan | Dipakai di |
| --- | --- | --- | --- |
| `@tanstack/react-query` | ^5.102.8 | cache & state server di UI | apps/web |
| `@trpc/client` | ^11.18.0 | klien API | apps/web |
| `@trpc/server` | ^11.18.0 | router API | apps/web, packages/api |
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

1. **Linimasa & Profil Gedung (`/berita-acara`, `/berita-acara/gedung/[buildingId]`):**
   - Tab `Beranda`, `Milik saya`, `Perlu review` (khusus pengawas); filter periode `sr_periods`, tanggal, konteks, jenis, dan status review.
   - **Status Navigasi Saat Ini (`apps/web/src/config/navigation.ts`):** Menu **Berita Acara Harian** (`#berita-acara-harian`) pada sidebar SR & DT saat ini dinonaktifkan (`disabled: true`, badge `"Segera hadir"`), namun seluruh route `/berita-acara/*` tetap dapat diakses langsung oleh SR aktif melalui URL.
2. **Tulis & Koreksi (`/berita-acara/tulis`):**
   - Memilih konteks (`GEDUNG`, `DEPARTEMEN`, `KEGIATAN`), tanggal aktivitas (maks hari ini WIB, mundur maks 366 hari), jenis aktivitas, ringkasan (<=140), uraian (<=4000), toggle *Laporan terbatas*, dan maks 4 foto R2.
3. **Review, Catatan & Ekspor (`/berita-acara/[logId]`, `/berita-acara/ringkasan`):**
   - Pengawas (`INTI`, `KADEP`, `SUPERADMIN`) mengubah status review (`DITINJAU`, `PERLU_TINDAK_LANJUT`, `SELESAI`), menulis catatan tindak lanjut, dan mengekspor CSV (maks 2000 baris tanpa uraian/foto/catatan).

**Cara mengaktifkan menu:** di `apps/web/src/config/navigation.ts`, item `dailyLogItem` sudah didefinisikan tetapi menu memakai `dailyLogPlaceholder`. Ganti pemakaiannya lalu jalankan `bun --no-env-file test apps/web/src/config/navigation.test.ts`. Aktivasi menu adalah keputusan produk.

---

## 5. ERD Modul `berita-acara`

Dibuat langsung dari skema Drizzle: 5 tabel, semua kolom dan foreign key. Entitas tanpa kolom (`user`, `buildings`, `events`) milik modul lain. Check constraint dan trigger ada di file skema serta migrasi.

```mermaid
erDiagram
    daily_logs ||--o{ daily_log_audits : "log_id"
    user ||--o{ daily_log_audits : "actor_user_id"
    user ||--o{ daily_log_media : "uploader_user_id"
    daily_logs |o--o{ daily_log_media : "log_id"
    daily_logs ||--o{ daily_log_notes : "log_id"
    user ||--o{ daily_log_notes : "author_user_id"
    user ||--o{ daily_log_upload_intents : "uploader_user_id"
    daily_log_media |o--o{ daily_log_upload_intents : "result_media_id"
    user ||--o{ daily_logs : "author_user_id"
    buildings ||--o{ daily_logs : "author_building_id"
    buildings |o--o{ daily_logs : "context_building_id"
    events |o--o{ daily_logs : "context_event_id"
    user |o--o{ daily_logs : "reviewed_by_user_id"
    daily_log_audits {
        uuid id PK
        uuid log_id FK
        text actor_user_id FK
        text action
        jsonb before_state "nullable"
        jsonb after_state "nullable"
        timestamptz created_at
    }
    daily_log_media {
        uuid id PK
        text uploader_user_id FK
        uuid log_id FK "nullable"
        integer position "nullable"
        text private_object_key UK
        text content_type
        bigint size_bytes
        integer width
        integer height
        timestamptz created_at
    }
    daily_log_notes {
        uuid id PK
        uuid log_id FK
        text author_user_id FK
        text body
        timestamptz created_at
    }
    daily_log_upload_intents {
        uuid id PK
        text uploader_user_id FK
        text temporary_object_key UK
        text content_type
        uuid result_media_id FK "nullable"
        timestamptz expires_at
        timestamptz consumed_at "nullable"
        timestamptz created_at
    }
    daily_logs {
        uuid id PK
        text author_user_id FK
        text author_department_code
        uuid author_building_id FK
        text context_type
        uuid context_building_id FK "nullable"
        text context_department_code "nullable"
        uuid context_event_id FK "nullable"
        text context_event_title "nullable"
        date activity_date
        text activity_type
        text location
        text summary
        text body
        boolean is_restricted
        text status
        text review_status "nullable"
        text reviewed_by_user_id FK "nullable"
        timestamptz reviewed_at "nullable"
        boolean publication_candidate
        integer version
        timestamptz submitted_at "nullable"
        timestamptz corrected_at "nullable"
        timestamptz created_at
        timestamptz updated_at
    }
```

**Keunikan gabungan**

- `daily_log_media`: unik (log_id, position)

---

## 6. Use Case Diagram

```mermaid
flowchart LR
    SR(["SR aktif (penulis)"])
    KD(["KADEP (departemennya)"])
    ALL(["INTI / SUPERADMIN (semua)"])

    W["Tulis, simpan draf, kirim & koreksi laporan sendiri"]
    L["Lihat linimasa & profil gedung"]
    R["Review laporan orang lain"]
    N["Catatan tindak lanjut & kandidat publikasi"]
    X["Ringkasan & ekspor CSV"]

    SR --> W
    SR --> L
    KD --> R
    KD --> N
    KD --> X
    ALL --> R
    ALL --> N
    ALL --> X
```

- Review hanya untuk laporan `SUBMITTED` yang bukan milik sendiri.
- KADEP hanya menjangkau laporan yang departemen konteks atau departemen penulisnya sama dengan departemennya.
- DT belum punya akses.

---

## 7. Class Diagram

> Catatan: kotak non-Router pada diagram mewakili **file/modul TypeScript** berisi fungsi, bukan `class` sungguhan.

```mermaid
classDiagram
    class DailyLogRouter {
        +composeOptions()
        +feed()
        +detail()
        +create()
        +update()
        +deleteDraft()
        +review()
        +addNote()
        +setCandidate()
        +summary()
        +export()
        +uploadIntent()
        +completeUpload()
    }
    class DailyLogOversight {
        +oversightCovers(identity)
        +canViewLog(identity, log)
        +canReviewLog(identity, log)
    }
    class DailyLogService {
        +createDailyLog()
        +updateDailyLog()
        +reviewDailyLog()
        +exportDailyLogs()
    }
    DailyLogService --> DailyLogOversight : checks visibility
    DailyLogRouter --> DailyLogService : executes
```

---

## 8. Panduan Troubleshooting ("Kalo Kenapa-napa Harus Apa")

| Gejala / Masalah | Kemungkinan Penyebab | Langkah Penanganan |
| --- | --- | --- |
| Penulis tidak bisa koreksi laporan terkirim | Status review sudah diubah menjadi `SELESAI` oleh pengawas | Laporan `SELESAI` terkunci; gunakan catatan tindak lanjut dari pengawas bila ada klarifikasi. |
| Pengawas tidak bisa menandai `publication_candidate` | Laporan bertanda `is_restricted = true` | Constraint `daily_logs_candidate_safe` melarang laporan terbatas menjadi bahan publikasi. |
| Pengawas tidak bisa me-review laporan (`canReviewLog`) | Laporan miliknya sendiri, belum `SUBMITTED`, atau di luar jangkauan departemen KADEP | Minta pengawas lain yang berwenang (INTI/SUPERADMIN menjangkau semua). |

### Kode error yang dilempar server

Cari kode yang muncul di respons/log, lalu buka lokasinya untuk melihat syarat yang gagal. `api:` = `packages/api/src/`, `auth:` = `packages/auth/src/`, `server:` = `apps/server/src/`. Nomor baris sesuai kondisi saat dokumen dibuat.

| Kode | Dilempar di |
| --- | --- |
| `DAILY_LOG_ACCESS_DENIED` | `api:modules/daily-log/daily-log.service.ts:121`, `api:modules/daily-log/daily-log.service.ts:128` |
| `DAILY_LOG_CANDIDATE_DENIED` | `api:modules/daily-log/daily-log.service.ts:850` |
| `DAILY_LOG_CONTEXT_DENIED` | `api:modules/daily-log/daily-log.service.ts:332`, `api:modules/daily-log/daily-log.service.ts:345`, `api:modules/daily-log/daily-log.service.ts:359` |
| `DAILY_LOG_DATE_RANGE_INVALID` | `api:modules/daily-log/daily-log.contracts.ts:165`, `api:modules/daily-log/daily-log.contracts.ts:176`, `api:modules/daily-log/daily-log.contracts.ts:183` |
| `DAILY_LOG_EDIT_DENIED` | `api:modules/daily-log/daily-log.service.ts:668` |
| `DAILY_LOG_MEDIA_DUPLICATE` | `api:modules/daily-log/daily-log.contracts.ts:113` |
| `DAILY_LOG_NOTE_DENIED` | `api:modules/daily-log/daily-log.service.ts:813` |
| `DAILY_LOG_OVERSIGHT_DENIED` | `api:modules/daily-log/daily-log.service.ts:1218` |
| `DAILY_LOG_REVIEW_DENIED` | `api:modules/daily-log/daily-log.service.ts:774`, `api:modules/daily-log/daily-log.service.ts:1045` |
| `DAILY_LOG_TEXT_INVALID` | `api:modules/daily-log/daily-log.contracts.ts:84` |
| `DAILY_LOG_VERSION_CONFLICT` | `api:modules/daily-log/daily-log.service.ts:276`, `api:modules/daily-log/daily-log.service.ts:701`, `api:modules/daily-log/daily-log.service.ts:790` (+1) |
| `DAILY_LOG_WRITE_DENIED` | `api:modules/daily-log/daily-log.service.ts:135`, `api:modules/daily-log/daily-log.service.ts:300`, `api:modules/daily-log/daily-log.service.ts:617` (+1) |

---

## 9. Daftar Endpoint tRPC (diambil dari kode)

**`dailyLog.*`** — `packages/api/src/modules/daily-log/daily-log.router.ts`

- query (`protectedProcedure`): `composeOptions`, `filterOptions`, `feed`, `detail`, `buildingProfile`, `summary`, `export`
- mutation (`protectedProcedure`): `create`, `update`, `deleteDraft`, `review`, `addNote`, `setCandidate`, `uploadIntent`, `completeUpload`

---

## 10. Cara Mengerjakan Modul Ini

**Letak kode**

- Skema DB: `packages/db/src/schema/daily-log.ts`
- Logika API: `packages/api/src/modules/daily-log/`
- UI: `apps/web/src/features/daily-log/`

**Urutan perubahan**

1. Ubah skema, lalu `pnpm db:generate` dan tinjau SQL-nya. Jangan mengedit migrasi yang sudah pernah diterapkan. Terapkan ke DB lokal dengan `pnpm db:migrate:local`.
2. Ubah policy/service di API (otorisasi wajib di server), lalu router.
3. Ubah UI di folder feature; ikuti `docs/design-system.md`.
4. Verifikasi: tes di bawah, `pnpm check-types`, `pnpm build`. Hati-hati: `pnpm check` menulis ulang file (`biome --write`).

**Migrasi yang membuat/mengubah tabel modul ini** (`packages/db/src/migrations/`)

- `20261130110534_daily_log_foundation`

**Tes unit/UI**

```bash
bun --no-env-file test apps/web/src/features/daily-log/daily-log-ui.test.ts
```

**Tes integrasi** (butuh Postgres uji lokal; baca `docs/setup.md` dulu, jangan arahkan ke DB remote)

- `packages/api/src/modules/daily-log/tests/integration/daily-log.integration.test.ts`

**Dokumen terkait:** `docs/setup.md`, `docs/architecture.md`, `docs/module-data-ownership.md`, dan PRD di folder ini (PRD = rencana; dokumen ini = yang terimplementasi).
