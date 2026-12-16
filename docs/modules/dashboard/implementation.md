# Implementasi Modul `dashboard` (Dashboard Utama & Portal Ditmawa)

> **Phase 0 checkpoint (16 December 2026).** Ditmawa uses the dedicated `dashboard` aggregate API, separate from the general personal and management dashboard. Current Ditmawa authorization is actor-specific. Dedicated SYSTEM_ADMIN oversight is an approved target with a recorded implementation gap. The dated notes below retain their original scope.

> **Status:** Modul baru di `resora-v2` (di `resora` v1 hanya berupa grid kartu aksi statis di `/dashboard`).  
> **Lingkup:** Dashboard overview untuk `SR` / `DT` / `SYSTEM_ADMIN` (`/dashboard`) dan portal pengawasan read-only agregat untuk aktor `DITMAWA` (`/dashboard`, `/ditmawa/[halaman]`).

---

## 1. Perbandingan dengan RESORA v1 & Penambahan Stack

- **RESORA v1:** Tidak memiliki `packages/api/src/modules/dashboard/`, `features/dashboard/`, maupun role/halaman Ditmawa.
- **RESORA v2:** Menambahkan agregator read-only `dashboardRouter` (`dashboard.ditmawa.*`) yang membaca kontrak `.public.ts` modul sumber tanpa memiliki tabel DB sendiri, plus grafik interaktif `apexcharts@4.7.0`.

---

## 2. Artefak yang Dibuat

Daftar file sumber (tanpa file tes), diambil dari repository. Path dikelompokkan per folder.

**API (logika domain)**

- `packages/api/src/modules/dashboard/`: `dashboard.contracts.ts`, `dashboard.router.ts`, `dashboard.service.ts`, `dashboard.sources.ts`

**Halaman & route Next.js**

- `apps/web/src/app/(authenticated)/dashboard/`: `page.tsx`
- `apps/web/src/app/(authenticated)/design-system/`: `catalog.tsx`, `page.tsx`
- `apps/web/src/app/(authenticated)/ditmawa/[halaman]/`: `page.tsx`
- `apps/web/src/app/(authenticated)/ditmawa/`: `layout.tsx`

**Komponen UI**

- `apps/web/src/features/dashboard/`: `dashboard-actions.tsx`, `dashboard-activities.tsx`, `dashboard-committee-card.tsx`, `dashboard-export-dialog.tsx`, `dashboard-hero.tsx`, `dashboard-metric-card.tsx`, `dashboard-metrics.tsx`, `dashboard-mode-tabs.tsx`, `dashboard-preview-api.ts`, `dashboard-preview-context.tsx`, `dashboard-preview-export.ts`, `dashboard.contracts.ts`, `ditmawa-dashboard.tsx`, `ditmawa-pages.tsx`, `ditmawa-ui.tsx`, `live-dashboard-metrics.tsx`, `public.ts`

**Gaya khusus**

- `apps/web/src/styles/`: `workspace-dashboard.css`

### Katalog design system (khusus development)

Route `/design-system` menampilkan katalog komponen UI; di `NODE_ENV=production` mengembalikan 404. Baru di v2.

---

## 3. Dependensi & Library

Diambil dari pernyataan `import` pada file di bagian 2; versi dari `package.json` / katalog pnpm.

| Library eksternal | Versi | Kegunaan | Dipakai di |
| --- | --- | --- | --- |
| `@tanstack/react-query` | ^5.102.8 | cache & state server di UI | apps/web |
| `@trpc/client` | ^11.18.0 | klien API | apps/web |
| `@trpc/server` | ^11.18.0 | router API | packages/api |
| `lucide-react` | ^1.41.0 | ikon | apps/web |
| `next` | 16.4.6 | framework web | apps/web |
| `react` | ^19.2.8 | UI | apps/web |
| `sonner` | ^2.0.8 | notifikasi toast | apps/web |
| `zod` | ^4.5.4 | validasi input | apps/web, packages/api |

- **Paket internal:** `@resora/api`, `@resora/db`, `@resora/ui`
- **Bawaan Node:** —

---

## 4. Alur UI/UX & Desain

1. **Dashboard SR / Admin (`/dashboard`):**
   - `SrDashboard` merender hero sapaan, switcher mode (`Personal` vs `Manajemen` untuk pemegang hak kelola), `LiveDashboardMetrics` (mengonsumsi API langsung dari `penilaian`, `attendance`, `violations`), kartu kepanitiaan (`DashboardCommitteeCard`), kegiatan mendatang/riwayat (`DashboardActivities`), dan feed pengumuman (`BroadcastFeed`).
2. **Dashboard & Portal Ditmawa (`/dashboard`, `/ditmawa/[halaman]`):**
   - Jika `actor === "DITMAWA"`, `/dashboard` otomatis merender `DitmawaDashboard` (ringkasan KPI agregat, pemilihan periode, grafik ApexCharts).
   - Route `/ditmawa/[halaman]` melayani 7 halaman detail read-only: `organisasi`, `kegiatan`, `kehadiran`, `kinerja`, `pelanggaran`, `kebersihan`, dan `berita-acara`.
   - Menu sidebar Ditmawa saat ini menandai 3 entri placeholder sebagai `"Segera"` (`Timeline kegiatan`, `Evaluasi eksternal`, `Isu sosial MABA`).

---

## 5. ERD / Peta Ketergantungan Data Modul `dashboard`

Modul `dashboard` tidak memiliki tabel sendiri. Relasi konsumsi kontrak publik antar-domain di `dashboard.sources.ts`:

```mermaid
erDiagram
    dashboard_aggregator ||--o{ identity_public : "readScoringPeriods, readOrganizationSummary"
    dashboard_aggregator ||--o{ events_public : "readEventOversight"
    dashboard_aggregator ||--o{ attendance_public : "readAttendanceAggregate"
    dashboard_aggregator ||--o{ penilaian_public : "readFinalEvaluationAggregate"
    dashboard_aggregator ||--o{ violations_public : "readViolationAggregate"
    dashboard_aggregator ||--o{ clean_dorm_public : "readCleanlinessAggregate"
    dashboard_aggregator ||--o{ daily_log_public : "readPublishedDailyLogs"
```

---

## 6. Use Case Diagram

```mermaid
flowchart LR
    SR(["SR / DT / SUPERADMIN"])
    Ditmawa(["Aktor DITMAWA"])

    UC1["Lihat Ringkasan Personal/Manajemen & Broadcast (/dashboard)"]
    UC2["Lihat Overview Agregat Lintas Domain (/dashboard)"]
    UC3["Jelajahi Rincian Agregat per Modul (/ditmawa/*)"]

    SR --> UC1
    Ditmawa --> UC2
    Ditmawa --> UC3
```

---

## 7. Class Diagram

> Catatan: kotak non-Router pada diagram mewakili **file/modul TypeScript** berisi fungsi, bukan `class` sungguhan.

```mermaid
classDiagram
    class DashboardRouter {
        +ditmawa.overview()
        +ditmawa.periods()
        +ditmawa.organization()
        +ditmawa.activities()
        +ditmawa.attendance()
        +ditmawa.points()
        +ditmawa.performance()
        +ditmawa.violations()
        +ditmawa.cleanliness()
        +ditmawa.dailyMinutes()
    }
    class DitmawaService {
        +createDitmawaDashboard()
        +resolvePeriod()
        +guard()
        +withPeriod()
    }
    class DatabaseSources {
        +readScoringPeriods()
        +readOrganizationSummary()
        +readEventOversight()
        +readAttendanceAggregate()
        +readFinalEvaluationAggregate()
        +readViolationAggregate()
        +readCleanlinessAggregate()
        +readPublishedDailyLogs()
    }
    DashboardRouter --> DitmawaService : delegates
    DitmawaService --> DatabaseSources : reads .public contracts
```

---

## 8. Panduan Troubleshooting ("Kalo Kenapa-napa Harus Apa")

| Gejala / Masalah | Kemungkinan Penyebab | Langkah Penanganan |
| --- | --- | --- |
| Bagian Ditmawa menampilkan status `unavailable` / `empty` | Periode `sr_periods` belum ada atau modul sumber belum memiliki data final/terpublikasi | Cek `dashboard.ditmawa.periods` dan pastikan ada periode aktif serta data di modul sumber. |
| Akun Ditmawa melihat halaman SR atau sebaliknya | `actor` pada `user_profiles` salah | Verifikasi `user_profiles.actor === 'DITMAWA'` dan gunakan `/admin/users/ditmawa` untuk membuat akun Ditmawa yang benar. |

### Kode error yang dilempar server

Cari kode yang muncul di respons/log, lalu buka lokasinya untuk melihat syarat yang gagal. `api:` = `packages/api/src/`, `auth:` = `packages/auth/src/`, `server:` = `apps/server/src/`. Nomor baris sesuai kondisi saat dokumen dibuat.

| Kode | Dilempar di |
| --- | --- |
| `Belum ada berita acara yang dipublikasikan.` | `api:modules/dashboard/dashboard.service.ts:215` |
| `Belum ada kegiatan berpoin atau peserta pada periode ini.` | `api:modules/dashboard/dashboard.service.ts:132` |
| `Belum ada kegiatan pada periode ini.` | `api:modules/dashboard/dashboard.service.ts:112` |
| `Belum ada pelanggaran tercatat pada periode ini.` | `api:modules/dashboard/dashboard.service.ts:188` |
| `Belum ada periode inspeksi kebersihan kamar.` | `api:modules/dashboard/dashboard.service.ts:199` |
| `Belum ada poin kehadiran pada periode ini.` | `api:modules/dashboard/dashboard.service.ts:151` |
| `DITMAWA_DASHBOARD_ACCESS_DENIED` | `api:modules/dashboard/dashboard.router.ts:14` |
| `Evaluasi eksternal berbasis penugasan menunggu model assignment (DIT-02/DIT-04).` | `api:modules/dashboard/dashboard.service.ts:240` |
| `Modul pelaporan isu sosial belum tersedia. Alur dan backend dirancang terpisah.` | `api:modules/dashboard/dashboard.service.ts:230` |
| `Timeline Google Calendar menunggu integrasi sinkronisasi kalender resmi SR.` | `api:modules/dashboard/dashboard.service.ts:235` |

---

## 9. Daftar Endpoint tRPC (diambil dari kode)

**`dashboard.*`** — `packages/api/src/modules/dashboard/dashboard.router.ts`

- query (`ditmawaProcedure`): `ditmawa.overview`, `ditmawa.periods`, `ditmawa.organization`, `ditmawa.activities`, `ditmawa.attendance`, `ditmawa.points`, `ditmawa.performance`, `ditmawa.violations`, `ditmawa.cleanliness`, `ditmawa.dailyMinutes`, `ditmawa.socialIssues`, `ditmawa.timeline`, `ditmawa.externalEvaluation`

---

## 10. Cara Mengerjakan Modul Ini

**Letak kode**

- Logika API: `packages/api/src/modules/dashboard/`
- UI: `apps/web/src/features/dashboard/`

**Urutan perubahan**

1. Modul ini tidak punya tabel sendiri; ubah kontrak `.public.ts` di modul sumber bila butuh data baru.
2. Ubah policy/service di API (otorisasi wajib di server), lalu router.
3. Ubah UI di folder feature; ikuti `docs/design-system.md`.
4. Verifikasi: tes di bawah, `pnpm check-types`, `pnpm build`. Hati-hati: `pnpm check` menulis ulang file (`biome --write`).

**Tes unit/UI**

```bash
bun --no-env-file test apps/web/src/features/dashboard/dashboard-fixtures.test.ts apps/web/src/features/dashboard/dashboard-preview-api.test.ts apps/web/src/features/dashboard/dashboard-preview-export.test.ts packages/api/src/modules/dashboard/dashboard.test.ts
```

**Tes integrasi** (butuh Postgres uji lokal; baca `docs/setup.md` dulu, jangan arahkan ke DB remote)

- `packages/api/src/modules/dashboard/tests/integration/dashboard.integration.test.ts`

**Dokumen terkait:** `docs/setup.md`, `docs/architecture.md`, `docs/module-data-ownership.md`, dan PRD di folder ini (PRD = rencana; dokumen ini = yang terimplementasi).
