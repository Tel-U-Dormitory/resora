# Implementasi Modul `dt` (Manajemen Dorm Team / DT)

> **Phase 0 checkpoint (16 December 2026).** The source separates DT actor lifecycle and identity from SR. Committee and event projections can consume approved DT participation. DT Daily Log authoring remains pending under the Berita Acara PRD. The dated notes below retain their original scope.

> **Status:** Modul baru di `resora-v2` (tidak ada di `resora` v1).  
> **Lingkup:** Pendaftaran kandidat DT, aktivasi & penerbitan password sementara, manajemen periode & penugasan gedung/proker, portal pribadi DT (`/dt`), serta rekap partisipasi lintas kegiatan & kepanitiaan.

---

## 1. Perbandingan dengan RESORA v1 & Penambahan Stack

- **RESORA v1:** Tidak memiliki tabel, API, maupun halaman DT sama sekali.
- **RESORA v2:** Menambahkan aktor `DT` pada `actor_type`, 3 tabel domain `dt_*`, router transport gabungan `packages/api/src/transport/dt.router.ts` + orkestrator `application/dt/index.ts`, serta chart donut ApexCharts (`apexcharts@4.7.0`, `react-apexcharts@1.7.0`).

---

## 2. Artefak yang Dibuat

Daftar file sumber (tanpa file tes), diambil dari repository. Path dikelompokkan per folder.

**Skema database**

- `packages/db/src/schema/`: `dt.ts`

**API (logika domain)**

- `packages/api/src/modules/dt/`: `dt-policy.ts`, `dt.contracts.ts`, `dt.public.ts`, `dt.service.ts`

**API (lintas modul, transport, auth)**

- `packages/api/src/application/dt/`: `index.ts`
- `packages/api/src/transport/`: `dt.router.ts`

**Halaman & route Next.js**

- `apps/web/src/app/(authenticated)/dt/`: `page.tsx`

**Komponen UI**

- `apps/web/src/features/dt/`: `dt-dialogs.tsx`, `dt-manager-workspace.tsx`, `dt-member-detail-dialog.tsx`, `dt-portal-workspace.tsx`, `dt-ui.ts`, `public.ts`, `workspace.tsx`

### Router dan operasi admin akun DT

Router DT ada di `packages/api/src/transport/dt.router.ts` (bukan di `modules/dt/`). Selain operasi keanggotaan, tersedia `adminListAccounts`, `adminCreateAccount`, `adminUpdateAccount`, `adminArchiveAccount`, `adminResetPassword` untuk SUPERADMIN (`application/dt/`). Daftar lengkap di bagian 9.

`adminCreateAccount` (SUPERADMIN saja, `modules/dt/dt.service.ts`) membuat akun DT baru beserta keanggotaan `ACTIVE` dalam satu transaksi — tanpa tahap calon — lalu mengembalikan password sementara sekali. NIM/email yang sudah dipakai ditolak (`DT_NIM_EXISTS`/`DT_EMAIL_EXISTS`); DT lama tetap didaftarkan ulang lewat `/dt`. Audit: `MEMBERSHIP_ACTIVATED` dengan `beforeState` null. UI: halaman Tambah akun `/admin/users/new?role=dt` — dropdown **Jenis akun** (SR / DT / Ditmawa) mengganti isian form sesuai role tanpa pindah halaman; `/admin/users/ditmawa` membuka halaman yang sama dengan role Ditmawa.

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

- **Paket internal:** `@resora/api`, `@resora/auth`, `@resora/db`, `@resora/ui`
- **Bawaan Node:** —

---

## 4. Alur UI/UX & Desain

1. **Mode Pengelola (`ADAPTIF` / `SUPERADMIN`) di `/dt` (`DtManagerWorkspace`):**
   - Menampilkan kartu KPI status keanggotaan + grafik donut (`DonutWithLegend`), pencarian nama/NIM, filter periode/gedung/status.
   - Aksi siklus hidup via dialog: daftar kandidat (`registerCandidate`), aktivasi (`activate` — menghasilkan password sementara sekali lihat), tolak (`reject`), perpanjang periode (`extendPeriod`), ubah penugasan gedung/proker (`updateAssignment` dengan alasan wajib), akhiri (`endMembership`), arsipkan (`archive`), dan reset password (`resetPassword`).
   - Tab **Absensi & Event DT** menghubungkan pengelolaan kegiatan khusus DT (`/events?view=dt`).
2. **Mode Anggota DT (`/dt` sebagai `DtPortalWorkspace`):**
   - Tab **Kegiatan & Kepanitiaan** dan **Riwayat Periode & Penugasan**, dilengkapi navigasi mobile/bottom sheet.
   - Item navigasi `Pendaftaran Event`, `Berita Acara Harian`, dan `Aspirasi Anonim` pada sidebar DT saat ini dinonaktifkan dengan badge `"Segera hadir"`.

---

## 5. ERD Modul `dt`

Dibuat langsung dari skema Drizzle: 3 tabel, semua kolom dan foreign key. Entitas tanpa kolom (`user`, `departments`, `buildings`) milik modul lain. Check constraint dan trigger ada di file skema serta migrasi.

```mermaid
erDiagram
    dt_memberships ||--o{ dt_assignment_histories : "membership_id"
    user ||--o{ dt_assignment_histories : "user_id"
    departments |o--o{ dt_assignment_histories : "department_code"
    buildings |o--o{ dt_assignment_histories : "building_id"
    user ||--o{ dt_assignment_histories : "assigned_by_user_id"
    dt_memberships ||--o{ dt_audits : "membership_id"
    user ||--o{ dt_audits : "target_user_id"
    user ||--o{ dt_audits : "actor_user_id"
    user ||--o{ dt_memberships : "user_id"
    departments |o--o{ dt_memberships : "department_code"
    buildings |o--o{ dt_memberships : "building_id"
    user ||--o{ dt_memberships : "registered_by_user_id"
    user |o--o{ dt_memberships : "reviewed_by_user_id"
    user |o--o{ dt_memberships : "ended_by_user_id"
    user |o--o{ dt_memberships : "archived_by_user_id"
    dt_assignment_histories {
        uuid id PK
        uuid membership_id FK
        text user_id FK
        text department_code FK "nullable"
        uuid building_id FK "nullable"
        text work_program "nullable"
        text reason
        text assigned_by_user_id FK
        timestamptz effective_from
        timestamptz effective_to "nullable"
        timestamptz created_at
    }
    dt_audits {
        uuid id PK
        uuid membership_id FK
        text target_user_id FK
        text actor_user_id FK
        text action
        text reason
        jsonb before_state "nullable"
        jsonb after_state "nullable"
        timestamptz created_at
    }
    dt_memberships {
        uuid id PK
        text user_id FK
        text period_name
        text status
        date starts_on "nullable"
        date ends_on "nullable"
        text department_code FK "nullable"
        uuid building_id FK "nullable"
        text work_program "nullable"
        text registration_notes
        text registered_by_user_id FK
        text reviewed_by_user_id FK "nullable"
        timestamptz reviewed_at "nullable"
        text decision_reason "nullable"
        text ended_by_user_id FK "nullable"
        timestamptz ended_at "nullable"
        text ended_reason "nullable"
        text archived_by_user_id FK "nullable"
        timestamptz archived_at "nullable"
        timestamptz created_at
        timestamptz updated_at
    }
```

**Keunikan gabungan**

- `dt_memberships`: unik (user_id (parsial)); (user_id (parsial))

---

## 6. Use Case Diagram

```mermaid
flowchart LR
    Adaptif(["SR Departemen ADAPTIF / SUPERADMIN"])
    DT(["Anggota DT Aktif"])

    UC1["Daftarkan & Aktivasi Kandidat DT"]
    UC2["Kelola Periode & Penugasan Gedung/Proker"]
    UC3["Arsipkan Riwayat & Reset Password DT"]
    UC4["Lihat Rekap Partisipasi & Kepanitiaan DT"]
    UC5["Lihat Portal Status, Kegiatan & Riwayat (/dt)"]

    Adaptif --> UC1
    Adaptif --> UC2
    Adaptif --> UC3
    Adaptif --> UC4
    DT --> UC5
```

---

## 7. Class Diagram

> Catatan: kotak non-Router pada diagram mewakili **file/modul TypeScript** berisi fungsi, bukan `class` sungguhan.

```mermaid
classDiagram
    class DtRouter {
        +myCapabilities()
        +list()
        +detail()
        +participationRecap()
        +myPortal()
        +registerCandidate()
        +activate()
        +reject()
        +extendPeriod()
        +endMembership()
        +archive()
        +updateAssignment()
        +resetPassword()
    }
    class DtPolicy {
        +authorizeDtManager(identity)
        +authorizeDtPersonal(identity)
    }
    class DtService {
        +registerDtCandidate()
        +activateDtMembership()
        +rejectDtCandidate()
        +extendDtPeriod()
        +endDtMembership()
        +archiveDtMembership()
        +updateDtAssignment()
        +resetDtPassword()
    }
    class DtApplicationAggregator {
        +getDtMemberDetail()
        +getDtParticipationRecap()
        +getMyDtPortal()
    }
    DtRouter --> DtPolicy : checks role
    DtRouter --> DtService : mutations & queries
    DtRouter --> DtApplicationAggregator : cross-module reads
```

---

## 8. Panduan Troubleshooting ("Kalo Kenapa-napa Harus Apa")

| Gejala / Masalah | Kemungkinan Penyebab | Langkah Penanganan |
| --- | --- | --- |
| DT ditolak login (`DT_MEMBERSHIP_INACTIVE` / `EXPIRED`) | Status bukan `ACTIVE` atau `ends_on < hari ini (WIB)` | Login sebagai `ADAPTIF`/`SUPERADMIN`, buka `/dt`, perpanjang periode (`extendPeriod`, hanya untuk keanggotaan berstatus tersimpan `ACTIVE` yang punya `ends_on`; tanggal baru harus lebih lambat). |
| Pendaftaran kandidat ditolak `DT_NIM_USED_BY_OTHER_ACTOR` | NIM sudah dipakai akun dengan aktor selain `DT` | Gunakan NIM lain; sistem melarang pencampuran aktor `SR` dan `DT` pada satu akun. |
| SR non-Adaptif dapat `FORBIDDEN` saat buka `/dt` | `authorizeDtManager` mewajibkan `departmentCode === 'ADAPTIF'` atau grant `SUPERADMIN` | Pastikan penugasan SR aktif berada di departemen `ADAPTIF` pada `/admin/users`. |
| Perpanjang ditolak `DT_NOT_EXTENDABLE` / `DT_PERIOD_MUST_EXTEND` | Keanggotaan tidak `ACTIVE`, atau tanggal baru tidak melewati `ends_on` lama | Periksa status di `/dt` dan pilih tanggal lebih lambat. |

### Kode error yang dilempar server

Cari kode yang muncul di respons/log, lalu buka lokasinya untuk melihat syarat yang gagal. `api:` = `packages/api/src/`, `auth:` = `packages/auth/src/`, `server:` = `apps/server/src/`. Nomor baris sesuai kondisi saat dokumen dibuat.

| Kode | Dilempar di |
| --- | --- |
| `DT_ACCESS_DENIED` | `api:application/dt/index.ts:110`, `api:application/dt/index.ts:141`, `api:modules/dt/dt.service.ts:39` (+1) |
| `DT_ACTIVE_OR_CANDIDATE_EXISTS` | `api:modules/dt/dt.service.ts:440` |
| `DT_ARCHIVE_REQUIRES_INACTIVE` | `api:modules/dt/dt.service.ts:791` |
| `DT_BUILDING_REQUIRED` | `api:modules/dt/dt.service.ts:69` |
| `DT_DUPLICATE_STATE` | `api:modules/dt/dt.service.ts:120` |
| `DT_EMAIL_EXISTS` | `api:modules/dt/dt.service.ts:426`, `api:modules/dt/dt.service.ts:448` |
| `DT_INVALID_BUILDING` | `api:modules/dt/dt.service.ts:76` |
| `DT_MEMBERSHIP_NOT_FOUND` | `api:modules/dt/dt.service.ts:56`, `api:modules/dt/dt.service.ts:274`, `api:modules/dt/dt.service.ts:281` (+7) |
| `DT_NIM_USED_BY_OTHER_ACTOR` | `api:modules/dt/dt.service.ts:420` |
| `DT_NOT_ACTIVE` | `api:modules/dt/dt.service.ts:719`, `api:modules/dt/dt.service.ts:858`, `api:modules/dt/dt.service.ts:937` |
| `DT_NOT_CANDIDATE` | `api:modules/dt/dt.service.ts:512`, `api:modules/dt/dt.service.ts:611` |
| `DT_NOT_EXTENDABLE` | `api:modules/dt/dt.service.ts:660` |
| `DT_PERIOD_MUST_EXTEND` | `api:modules/dt/dt.service.ts:666` |
| `DT_PERSONAL_ACCESS_DENIED` | `api:application/dt/index.ts:210` |
| `DT_REQUEST_FAILED` | `api:modules/dt/dt.service.ts:124` |
| `SUPERADMIN_REQUIRED` | `api:application/dt/index.ts:243` |
| `Tanggal berakhir harus sama dengan atau setelah tanggal mulai` | `api:modules/dt/dt.contracts.ts:82` |

---

## 9. Daftar Endpoint tRPC (diambil dari kode)

**`dt.*`** — `packages/api/src/transport/dt.router.ts`

- query (`protectedProcedure`): `myCapabilities`, `references`, `list`, `detail`, `participationRecap`, `myPortal`, `adminListAccounts`
- mutation (`protectedProcedure`): `registerCandidate`, `activate`, `reject`, `extendPeriod`, `endMembership`, `archive`, `updateAssignment`, `resetPassword`, `adminCreateAccount`, `adminUpdateAccount`, `adminArchiveAccount`, `adminResetPassword`

---

## 10. Cara Mengerjakan Modul Ini

**Letak kode**

- Skema DB: `packages/db/src/schema/dt.ts`
- Logika API: `packages/api/src/modules/dt/`
- Koordinasi lintas modul: `packages/api/src/application/dt/`
- UI: `apps/web/src/features/dt/`

**Urutan perubahan**

1. Ubah skema, lalu `pnpm db:generate` dan tinjau SQL-nya. Jangan mengedit migrasi yang sudah pernah diterapkan. Terapkan ke DB lokal dengan `pnpm db:migrate:local`.
2. Ubah policy/service di API (otorisasi wajib di server), lalu router.
3. Ubah UI di folder feature; ikuti `docs/design-system.md`.
4. Verifikasi: tes di bawah, `pnpm check-types`, `pnpm build`. Hati-hati: `pnpm check` menulis ulang file (`biome --write`).

**Migrasi yang membuat/mengubah tabel modul ini** (`packages/db/src/migrations/`)

- `20261128013708_dt_foundation`

**Tes unit/UI**

```bash
bun --no-env-file test apps/web/src/features/dt/dt-ui.test.ts packages/api/src/modules/dt/dt.test.ts packages/db/src/schema/dt.test.ts
```

**Tes integrasi** (butuh Postgres uji lokal; baca `docs/setup.md` dulu, jangan arahkan ke DB remote)

- `packages/api/src/modules/dt/tests/integration/dt.integration.test.ts`

**Dokumen terkait:** `docs/setup.md`, `docs/architecture.md`, `docs/module-data-ownership.md`, dan PRD di folder ini (PRD = rencana; dokumen ini = yang terimplementasi).
