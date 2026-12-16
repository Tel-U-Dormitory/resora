# Implementasi Modul `need-001` (Events, Attendance, Committee, Broadcast & Activity Registration)

> **Phase 0 checkpoint (16 December 2026).** The route and API inventories reflect current source. Registration administration currently follows eligible SR KADEP and department ownership, with dedicated SYSTEM_ADMIN cross-department access approved and tracked for Phase 1. `/events/points` is a redirect into Penilaian; matrix discoverability remains a code verification item. Attendance lateness is measured after configured grace. The dated notes below retain their original scope.

> **Status:** Diupgrade besar dari `resora` v1 dengan pemisahan owner `ADR 0006` serta penambahan modul `activity` / `event-registration`, `attendance_excuse_requests`, dan `committee_position_catalog`.  
> **Lingkup:** Manajemen event internal & DT, undangan roster snapshot, sesi QR & geofence check-in, pengajuan & verifikasi izin (`LATE_EXCUSED`, `ABSENT_5K`, `ABSENT_NON_5K`), kepanitiaan, pengumuman (`broadcasts`), dan pendaftaran aktivitas (`activity`).

---

## 1. Perbandingan dengan RESORA v1 & Penambahan Stack

| Aspek | RESORA v1 | RESORA v2 (Terimplementasi) |
| --- | --- | --- |
| **Pemisahan Schema & Layer** | `events*` digabung di `attendance.ts`; tanpa `application/internal-events/` | `events.ts` dipisah dari `attendance.ts`; koordinasi lintas modul lewat `application/internal-events/` |
| **Izin Kehadiran** | Belum ada | Tabel `attendance_excuse_requests` (`LATE_EXCUSED`, `ABSENT_5K`, `ABSENT_NON_5K`) + workflow approval di Kelola Event |
| **Klasifikasi & Scoring Event** | Terbatas `INCLUDED`/`EXCLUDED` | Ditambah `activity_classification` dan roster `allDt` (`organization_context` sudah ada sejak v1) |
| **Kepanitiaan** | Posisi statis tanpa katalog | Ditambah `committee_position_catalog` + bulk `addMembers` (1–30 SR/DT) |
| **Pendaftaran Aktivitas** | Belum ada | Ditambah `activity.ts`, `activity.router.ts`, `features/event-registration/` (UI sidebar saat ini diset `"Segera hadir"`, route tetap aktif via URL) |

---

## 2. Artefak yang Dibuat

Daftar file sumber (tanpa file tes), diambil dari repository. Path dikelompokkan per folder.

**Skema database**

- `packages/db/src/schema/`: `activity.ts`, `attendance.ts`, `broadcast.ts`, `committee.ts`, `events.ts`

**API (logika domain)**

- `packages/api/src/modules/activity/`: `activity.contracts.ts`, `activity.public.ts`, `participant-registrations.ts`, `registration-facts.ts`, `registration-sessions.ts`
- `packages/api/src/modules/attendance/`: `attendance-excuse.service.ts`, `attendance-oversight.ts`, `attendance.contracts.ts`, `attendance.inputs.ts`, `attendance.public.ts`, `manual-attendance.ts`, `points-csv.ts`, `points-policy.ts`, `points-recap.ts`, `points.contracts.ts`, `reporting-policy.ts`, `reporting.ts`, `session.types.ts`
- `packages/api/src/modules/attendance/check-in/`: `check-in-policy.ts`, `check-in.ts`, `location-diagnostics.ts`, `qr.ts`
- `packages/api/src/modules/attendance/sessions/`: `session-commands.ts`, `session-queries.ts`
- `packages/api/src/modules/broadcast/`: `broadcast.contracts.ts`, `broadcast.router.ts`, `broadcast.service.ts`
- `packages/api/src/modules/committee/`: `committee.contracts.ts`, `committee.public.ts`, `committee.router.ts`, `committee.schema.ts`, `committee.service.ts`
- `packages/api/src/modules/events/`: `event-audit.ts`, `event-commands.ts`, `event-oversight.ts`, `event-queries.ts`, `event.inputs.ts`, `event.policy.ts`, `event.types.ts`, `events.public.ts`, `invitation-operations.ts`, `roster.ts`

**API (lintas modul, transport, auth)**

- `packages/api/src/application/internal-events/`: `administration.ts`, `advanced-edit.ts`, `context.ts`, `index.ts`, `lifecycle.ts`, `queries.ts`, `scoring.ts`, `sessions.ts`
- `packages/api/src/transport/`: `activity.router.ts`, `attendance.router.ts`

**Halaman & route Next.js**

- `apps/web/src/app/(authenticated)/attendance/history/`: `page.tsx`
- `apps/web/src/app/(authenticated)/broadcasts/history/`: `page.tsx`
- `apps/web/src/app/(authenticated)/broadcasts/`: `page.tsx`
- `apps/web/src/app/(authenticated)/committees/[committeeId]/`: `page.tsx`
- `apps/web/src/app/(authenticated)/committees/`: `layout.tsx`, `page.tsx`
- `apps/web/src/app/(authenticated)/events/[eventId]/edit/`: `page.tsx`
- `apps/web/src/app/(authenticated)/events/[eventId]/`: `page.tsx`
- `apps/web/src/app/(authenticated)/events/[eventId]/registration/`: `page.tsx`
- `apps/web/src/app/(authenticated)/events/new/`: `page.tsx`
- `apps/web/src/app/(authenticated)/events/`: `page.tsx`
- `apps/web/src/app/(authenticated)/events/points/`: `page.tsx`
- `apps/web/src/app/(authenticated)/scan/`: `page.tsx`

**Komponen UI**

- `apps/web/src/features/attendance/`: `check-in-camera.ts`, `check-in-diagnostics.ts`, `check-in-location.ts`, `check-in-scanner.tsx`, `check-in-ui.ts`, `event-recap.tsx`, `excuse-requests.tsx`, `own-history.tsx`, `points-recap.tsx`, `public.ts`
- `apps/web/src/features/broadcast/`: `broadcast-dialog.tsx`, `broadcast-feed.tsx`, `broadcast-ui.ts`, `public.ts`
- `apps/web/src/features/committee/`: `committee-detail.tsx`, `committee-dialog.tsx`, `committee-list.tsx`, `committee-ui.ts`, `public.ts`
- `apps/web/src/features/event-registration/`: `configuration-fields.tsx`, `configuration-model.ts`, `managed-registration-events.tsx`, `participant-registration-card.tsx`, `public.ts`, `registration-capacity-summary.tsx`, `registration-history.tsx`, `registration-report.tsx`, `registration-sessions.tsx`, `registration-settings.tsx`
- `apps/web/src/features/events/detail/`: `administration-panel.tsx`, `detail-model.ts`, `event-confirmation.tsx`, `event-detail.tsx`, `invitations-panel.tsx`, `metadata-panel.tsx`, `scoring-panel.tsx`, `session-panel.tsx`
- `apps/web/src/features/events/`: `event-admin-history.tsx`, `event-list.tsx`, `event-location-map.tsx`, `event-location-picker.tsx`, `public.ts`, `roster-selection.ts`
- `apps/web/src/features/events/form/`: `draft-editor.tsx`, `event-form.tsx`, `form-model.ts`, `roster-fields.tsx`, `schedule-fields.tsx`, `session-fields.tsx`

**Gaya khusus**

- `apps/web/src/styles/`: `workspace-committee.css`, `workspace-events.css`, `workspace-inbox.css`, `workspace-scanner.css`

### Tabel audit penghapusan event

`event_deletion_audits` (`events.ts`): jejak penghapusan draft event (`event_id` unik, `actor_user_id` → `user`, `action` = `EVENT_DRAFT_DELETED`, `reason` wajib, `event_snapshot` jsonb). `event_id` sengaja tanpa FK karena event-nya sudah dihapus.

---

## 3. Dependensi & Library

Diambil dari pernyataan `import` pada file di bagian 2; versi dari `package.json` / katalog pnpm.

| Library eksternal | Versi | Kegunaan | Dipakai di |
| --- | --- | --- | --- |
| `@tanstack/react-query` | ^5.102.8 | cache & state server di UI | apps/web |
| `@trpc/client` | ^11.18.0 | klien API | apps/web |
| `@trpc/server` | ^11.18.0 | router API | apps/web, packages/api |
| `drizzle-orm` | 1.0.0-rc.4 | ORM & skema PostgreSQL | packages/api, packages/db |
| `leaflet` | 1.9.4 | peta lokasi | apps/web |
| `lucide-react` | ^1.41.0 | ikon | apps/web |
| `next` | 16.4.6 | framework web | apps/web |
| `qr-scanner` | 1.4.2 | pemindai QR di kamera | apps/web |
| `qrcode` | 1.5.4 | membuat gambar QR | packages/api |
| `react` | ^19.2.8 | UI | apps/web |
| `react-dom` | ^19.2.8 | UI | apps/web |
| `sonner` | ^2.0.8 | notifikasi toast | apps/web |
| `zod` | ^4.5.4 | validasi input | packages/api |

- **Paket internal:** `@resora/api`, `@resora/auth`, `@resora/db`, `@resora/ui`
- **Bawaan Node:** `node:crypto`

---

## 4. Alur UI/UX & Desain

1. **Event & Absensi (`/events`, `/events/[eventId]`, `/scan`, `/attendance/history`):**
   - Pengelola event adalah SR HCO atau SUPERADMIN (ADAPTIF khusus event DT). Peserta melihat agenda `Sedang berlangsung`, `Akan datang`, `Sudah lewat`; pengelola (`?view=manage` atau `?view=dt`) membuat draft, menyusun roster (lego filter departemen/jabatan/komite/allDt), mempublish snapshot, mengaktifkan sesi QR, memantau rekap & memverifikasi pengajuan izin (`Tab Kehadiran`).
   - Scanner (`/scan`) membaca QR dengan `qr-scanner`, mengambil koordinat GPS (ceiling akurasi runtime `<= 40 m`), mendukung retry tanpa kehilangan QR di memori, dan menyediakan tombol cepat **Izin**.
   - Riwayat (`/attendance/history`) menampilkan riwayat `EARLY`/`ON_TIME`/`LATE`/`ABSENT`/`EXCUSED` (Izin) dan form pengajuan izin (`LATE_EXCUSED`, `ABSENT_5K`, `ABSENT_NON_5K`).
2. **Kepanitiaan (`/committees`) & Pengumuman (`/broadcasts`):**
   - SR HCO/SUPERADMIN membuat kepanitiaan, divisi, katalog jabatan (`committee_position_catalog`), dan menambah anggota massal (1–30 kandidat SR/DT).
   - Broadcast dikelola Departemen INTI, KADEP, atau SUPERADMIN (dibaca SR aktif), memiliki masa tayang maksimal 7 hari (168 jam) dan tampil di Beranda.
3. **Status Navigasi Saat Ini (`apps/web/src/config/navigation.ts`):**
   - Menu **Pendaftaran Event** (`#pendaftaran-event` di grup SR/DT) dan **Kelola pendaftaran** (`#kelola-pendaftaran` di grup HCO) saat ini dinonaktifkan (`disabled: true`, badge `"Segera hadir"`), namun route `/events?view=registration*` dan `/events/[eventId]/registration` tetap dapat diakses via URL langsung.

---

## 5. ERD Modul `need-001`

Dibuat langsung dari skema Drizzle: 17 tabel, semua kolom dan foreign key. Entitas tanpa kolom (`user`, `departments`, `user_profiles`) milik modul lain. Check constraint dan trigger ada di file skema serta migrasi.

```mermaid
erDiagram
    events ||--o{ event_audit_logs : "event_id"
    user ||--o{ event_audit_logs : "actor_user_id"
    user ||--o{ event_deletion_audits : "actor_user_id"
    events ||--o{ event_participants : "event_id"
    user ||--o{ event_participants : "user_id"
    user ||--o{ events : "created_by_user_id"
    committees |o--o{ events : "committee_id"
    attendance_records ||--o{ attendance_audit_logs : "attendance_id"
    attendance_sessions ||--o{ attendance_audit_logs : "session_id"
    user ||--o{ attendance_audit_logs : "user_id"
    user ||--o{ attendance_audit_logs : "actor_user_id"
    events ||--o{ attendance_excuse_requests : "event_id"
    user ||--o{ attendance_excuse_requests : "user_id"
    user |o--o{ attendance_excuse_requests : "reviewed_by_user_id"
    attendance_sessions ||--o{ attendance_records : "session_id"
    user ||--o{ attendance_records : "user_id"
    user ||--o{ attendance_records : "recorded_by_user_id"
    events ||--o| attendance_sessions : "internal_event_id"
    attendance_sessions ||--o{ qr_challenges : "session_id"
    user ||--o{ qr_challenges : "issued_by_user_id"
    events ||--o| activity_registration_configs : "event_id"
    departments ||--o{ activity_registration_configs : "department_code"
    activity_registration_configs ||--o{ activity_registration_sessions : "event_id"
    activity_registration_configs ||--o{ activity_registrations : "event_id"
    user ||--o{ activity_registrations : "user_id"
    committees ||--o{ committee_divisions : "committee_id"
    committees ||--o{ committee_members : "committee_id"
    user_profiles ||--o{ committee_members : "user_id"
    committee_position_catalog ||--o{ committee_members : "position_code"
    committee_divisions ||--o{ committee_members : "committee_id, division_id"
    user |o--o{ committee_position_catalog : "created_by_user_id"
    user ||--o{ committees : "created_by_user_id"
    user ||--o{ broadcasts : "created_by_user_id"
    user |o--o{ broadcasts : "updated_by_user_id"
    event_audit_logs {
        uuid id PK
        uuid event_id FK
        text actor_user_id FK
        text action
        text reason
        jsonb before_state
        jsonb after_state
        timestamptz created_at
    }
    event_deletion_audits {
        uuid id PK
        uuid event_id UK
        text actor_user_id FK
        text action
        text reason
        jsonb event_snapshot
        timestamptz created_at
    }
    event_participants {
        uuid event_id PK,FK
        text user_id PK,FK
        text snapshot_nim
        text snapshot_name
        text snapshot_department
        text snapshot_position
        text snapshot_building_code
        text snapshot_building_name
        text snapshot_committee_division "nullable"
        text snapshot_committee_position "nullable"
        timestamptz invited_at
    }
    events {
        uuid id PK
        text title
        text description
        text created_by_user_id FK
        text status
        text visibility
        text attendance_scoring_mode "nullable"
        text activity_classification
        timestamptz starts_at
        timestamptz ends_at
        jsonb roster_criteria
        text organization_context
        uuid committee_id FK "nullable"
        text snapshot_committee_name "nullable"
        timestamptz published_at "nullable"
        timestamptz closed_at "nullable"
        timestamptz created_at
        timestamptz updated_at
    }
    attendance_audit_logs {
        uuid id PK
        uuid attendance_id FK
        uuid session_id FK
        text user_id FK
        text actor_user_id FK
        text action
        jsonb before_state "nullable"
        jsonb after_state
        text reason
        timestamptz created_at
    }
    attendance_excuse_requests {
        uuid id PK
        uuid event_id FK
        text user_id FK
        text excuse_kind
        text category_5k "nullable"
        text reason
        text evidence_url "nullable"
        text status
        timestamptz submitted_at
        text reviewed_by_user_id FK "nullable"
        timestamptz reviewed_at "nullable"
        text review_note "nullable"
        timestamptz updated_at
    }
    attendance_records {
        uuid id PK
        uuid session_id FK
        text user_id FK
        timestamptz attendance_at
        timestamptz recorded_at
        text source
        text timing_class
        text recorded_by_user_id FK
        text manual_reason "nullable"
        timestamptz updated_at
        double_precision scan_lat "nullable"
        double_precision scan_lng "nullable"
        double_precision gps_accuracy_m "nullable"
    }
    attendance_sessions {
        uuid id PK
        uuid internal_event_id FK,UK
        text status
        double_precision center_lat
        double_precision center_lng
        integer geofence_radius_m
        integer late_grace_minutes
        integer qr_ttl_minutes
        timestamptz activated_at "nullable"
        timestamptz closed_at "nullable"
    }
    qr_challenges {
        uuid id PK
        uuid session_id FK
        timestamptz activated_at
        timestamptz expires_at
        timestamptz revoked_at "nullable"
        boolean is_current
        text issued_by_user_id FK
    }
    activity_registration_configs {
        uuid event_id PK,FK
        text department_code FK
        boolean enabled
        boolean waiting_list_enabled
        boolean confirmation_required
        timestamptz opens_at "nullable"
        timestamptz closes_at "nullable"
        integer capacity "nullable"
    }
    activity_registration_sessions {
        uuid id PK
        uuid event_id FK
        text name
        integer capacity "nullable"
    }
    activity_registrations {
        uuid id PK
        uuid event_id FK
        text user_id FK
        timestamptz registered_at
        timestamptz cancelled_at "nullable"
    }
    committee_divisions {
        uuid id PK
        uuid committee_id FK
        text name
    }
    committee_members {
        uuid committee_id PK,FK
        text user_id PK,FK
        uuid division_id FK
        text position_code FK
    }
    committee_position_catalog {
        text code PK
        text label
        text evaluation_scope
        integer sort_order
        boolean is_system_default
        boolean is_active
        text created_by_user_id FK "nullable"
        timestamptz created_at
        timestamptz updated_at
    }
    committees {
        uuid id PK
        text name
        text description
        text created_by_user_id FK
        timestamptz created_at
        timestamptz updated_at
    }
    broadcasts {
        uuid id PK
        text title
        text content
        text link_url "nullable"
        text created_by_user_id FK
        text updated_by_user_id FK "nullable"
        timestamptz published_at
        timestamptz expires_at
        timestamptz archived_at "nullable"
        timestamptz created_at
        timestamptz updated_at
    }
```

**Keunikan gabungan**

- `attendance_excuse_requests`: unik (event_id, user_id)
- `attendance_records`: unik (session_id, user_id)
- `qr_challenges`: unik (session_id (parsial))
- `activity_registrations`: unik (event_id, user_id (parsial))
- `committee_divisions`: unik (committee_id, id); (committee_id, ekspresi)

---

## 6. Use Case Diagram

```mermaid
flowchart LR
    HCO(["SR HCO / SUPERADMIN"])
    ADP(["SR ADAPTIF"])
    KH(["KADEP HCO / pemegang ATTENDANCE_MANUAL_MANAGE"])
    PUB(["INTI / KADEP / SUPERADMIN"])
    KD(["KADEP (departemen apa pun)"])
    SR(["SR peserta"])
    DT(["DT peserta"])

    E["Kelola & terbitkan event, sesi QR"]
    ED["Kelola event khusus DT"]
    M["Input/koreksi kehadiran manual"]
    V["Verifikasi pengajuan izin"]
    C["Kelola kepanitiaan"]
    B["Terbitkan & arsipkan broadcast"]
    R["Kelola pendaftaran aktivitas departemen"]
    Q["Check-in QR + geofence"]
    I["Ajukan izin"]
    D["Daftar/batal daftar aktivitas"]

    HCO --> E
    HCO --> V
    HCO --> C
    ADP --> ED
    KH --> M
    KH --> V
    PUB --> B
    KD --> R
    SR --> Q
    SR --> I
    SR --> D
    DT --> Q
    DT --> D
```

- `SUPERADMIN` juga boleh input/koreksi manual. Pemeriksa izin tidak boleh memeriksa pengajuannya sendiri (`SELF_EXCUSE_REVIEW_NOT_ALLOWED`).
- ADAPTIF (pengelola DT) hanya boleh mengelola event yang cakupan pesertanya DT; selain itu ditolak `DT_EVENT_SCOPE_REQUIRED`.
- Pengajuan izin hanya untuk akun SR; DT ditolak `SR_ACCESS_REQUIRED`.

---

## 7. Class Diagram

> Catatan: kotak non-Router pada diagram mewakili **file/modul TypeScript** berisi fungsi, bukan `class` sungguhan.

```mermaid
classDiagram
    class AttendanceRouter {
        +list()
        +detail()
        +create()
        +publish()
        +activate()
        +checkIn()
        +close()
        +manualInsert()
        +manualCorrect()
        +submitExcuseRequest()
        +reviewExcuseRequest()
        +pointsRecap()
    }
    class InternalEventsApp {
        +publishEvent()
        +activateSession()
        +closeEvent()
        +advancedEditEvent()
    }
    class CheckInService {
        +checkIn()
        +verifySessionChallenge()
        +validLocation()
        +locationFailure()
        +classifyTiming()
    }
    class CommitteeRouter {
        +create()
        +addMembers()
        +upsertPositionCatalog()
    }
    class BroadcastRouter {
        +list()
        +create()
        +archive()
    }
    AttendanceRouter --> InternalEventsApp : coordinates
    AttendanceRouter --> CheckInService : check-in flow
```

---

## 8. Panduan Troubleshooting ("Kalo Kenapa-napa Harus Apa")

| Gejala / Masalah | Kemungkinan Penyebab | Langkah Penanganan |
| --- | --- | --- |
| Scan QR ditolak karena akurasi GPS | Akurasi GPS perangkat > `40 m` atau izin lokasi presisi mati | Minta peserta pindah ke area terbuka, aktifkan Precise Location, atau lakukan input manual (`manualInsert`) oleh KADEP HCO, SUPERADMIN, atau pemegang grant `ATTENDANCE_MANUAL_MANAGE`. |
| QR scan gagal setelah event berakhir | Sesi atau `qr_challenges` sudah `CLOSED` / `revoked_at` / lewat `qr_ttl_minutes` | Jika event belum ditutup (`status = 'PUBLISHED'`), HCO klik `Terbitkan QR baru` (`reissueQr`). |
| Pengajuan izin pasca-event ditolak | Event sudah `CLOSED` dan jenis izin bukan `ABSENT_5K` kategori darurat | Pastikan izin pasca-event memakai `ABSENT_5K` atau ajukan koreksi manual oleh KADEP HCO. |
| DT tidak bisa mengajukan izin (`SR_ACCESS_REQUIRED`) | Alur izin hanya untuk akun SR | Catat lewat input/koreksi kehadiran manual. |
| ADAPTIF ditolak `DT_EVENT_SCOPE_REQUIRED` | Peserta event memuat non-DT | Batasi roster ke DT, atau minta HCO yang mengelola. |
| Broadcast ditolak `BROADCAST_EXPIRATION_EXCEEDS_SEVEN_DAYS` | Masa tayang lebih dari 7 hari sejak terbit | Pilih tanggal kedaluwarsa dalam 7 hari. |

### Kode error yang dilempar server

Cari kode yang muncul di respons/log, lalu buka lokasinya untuk melihat syarat yang gagal. `api:` = `packages/api/src/`, `auth:` = `packages/auth/src/`, `server:` = `apps/server/src/`. Nomor baris sesuai kondisi saat dokumen dibuat.

| Kode | Dilempar di |
| --- | --- |
| `ADVANCED_EDIT_END_INVALID` | `api:application/internal-events/advanced-edit.ts:182` |
| `ADVANCED_EDIT_STATE_CHANGED` | `api:application/internal-events/advanced-edit.ts:64` |
| `ALREADY_REGISTERED` | `api:modules/activity/participant-registrations.ts:181` |
| `ATTENDANCE_AFTER_CLOSURE` | `api:modules/attendance/reporting-policy.ts:64` |
| `ATTENDANCE_ALREADY_RECORDED` | `api:modules/attendance/manual-attendance.ts:95`, `api:modules/attendance/manual-attendance.ts:137` |
| `ATTENDANCE_TIME_INVALID` | `api:modules/attendance/reporting-policy.ts:59` |
| `Akun sistem tidak memiliki rekap kehadiran SR.` | `api:modules/attendance/points-recap.ts:329` |
| `BROADCAST_ACCESS_DENIED` | `api:modules/broadcast/broadcast.service.ts:50`, `api:modules/broadcast/broadcast.service.ts:117`, `api:modules/broadcast/broadcast.service.ts:174` (+1) |
| `BROADCAST_ALREADY_ARCHIVED` | `api:modules/broadcast/broadcast.service.ts:240` |
| `BROADCAST_EXPIRED` | `api:modules/broadcast/broadcast.service.ts:242` |
| `BROADCAST_NOT_OWNER` | `api:modules/broadcast/broadcast.service.ts:238` |
| `BROADCAST_REQUEST_FAILED` | `api:modules/broadcast/broadcast.service.ts:249` |
| `CLOSED_EFFECTIVE_TIME_REQUIRED` | `api:modules/attendance/reporting-policy.ts:53` |
| `COMMITTEE_ACCESS_DENIED` | `api:modules/committee/committee.service.ts:43`, `api:modules/committee/committee.service.ts:583` |
| `COMMITTEE_DIVISION_NOT_FOUND` | `api:modules/committee/committee.service.ts:333`, `api:modules/committee/committee.service.ts:356`, `api:modules/committee/committee.service.ts:388` (+1) |
| `COMMITTEE_DUPLICATE` | `api:modules/committee/committee.service.ts:94`, `api:modules/committee/committee.service.ts:482` |
| `COMMITTEE_MEMBER_INELIGIBLE` | `api:modules/committee/committee.service.ts:374`, `api:modules/committee/committee.service.ts:468` |
| `COMMITTEE_MEMBER_NOT_FOUND` | `api:modules/committee/committee.service.ts:419`, `api:modules/committee/committee.service.ts:513` |
| `COMMITTEE_NOT_EMPTY` | `api:modules/committee/committee.service.ts:301` |
| `COMMITTEE_NOT_FOUND` | `api:modules/committee/committee.service.ts:64`, `api:modules/committee/committee.service.ts:215` |
| `COMMITTEE_POSITION_INVALID` | `api:modules/committee/committee.service.ts:403`, `api:modules/committee/committee.service.ts:458` |
| `COMMITTEE_POSITION_NOT_FOUND` | `api:modules/committee/committee.service.ts:650` |
| `COMMITTEE_REFERENCE_IN_USE` | `api:modules/committee/committee.service.ts:98` |
| `COMMITTEE_REQUEST_FAILED` | `api:modules/committee/committee.service.ts:102` |
| `Confirmation requires limited capacity` | `api:modules/activity/activity.contracts.ts:33` |
| `DRAFT_DELETE_NOT_ALLOWED` | `api:application/internal-events/administration.ts:91`, `api:application/internal-events/administration.ts:106`, `api:application/internal-events/administration.ts:127` (+1) |
| `DT_EVENT_SCOPE_REQUIRED` | `api:application/internal-events/context.ts:94` |
| `DT_ONLY_QR` | `api:modules/attendance/check-in/check-in.ts:102` |
| `EVALUATION_MANUAL_MANAGE_REQUIRED` | `api:modules/committee/committee.service.ts:600`, `api:modules/committee/committee.service.ts:639` |
| `EVENT_COMMITTEE_UNAVAILABLE` | `api:modules/committee/committee.public.ts:59` |
| `EVENT_INVITEE_INELIGIBLE` | `api:application/internal-events/advanced-edit.ts:144` |
| `EVENT_NOT_FOUND` | `api:modules/attendance/attendance-excuse.service.ts:63` |
| `EVENT_ORGANIZATION_CHANGED` | `api:application/internal-events/context.ts:48` |
| `EVENT_ORGANIZATION_FROZEN` | `api:application/internal-events/advanced-edit.ts:82` |
| `EVENT_VISIBILITY_CONFLICT` | `api:application/internal-events/administration.ts:43` |
| `EXCUSE_5K_CATEGORY_REQUIRED` | `api:modules/attendance/attendance.inputs.ts:102` |
| `EXCUSE_ALREADY_APPROVED` | `api:modules/attendance/attendance-excuse.service.ts:99` |
| `EXCUSE_EVIDENCE_REQUIRED` | `api:modules/attendance/attendance.inputs.ts` (Zod `mediaIds.min(1)`) |
| `EXCUSE_MEDIA_DUPLICATE` | `api:modules/attendance/attendance.inputs.ts` |
| `EXCUSE_MEDIA_INVALID` | `api:modules/attendance/attendance-excuse.service.ts` (`submitExcuseRequest`, `completeExcuseUpload`) |
| `EXCUSE_STORAGE_UNAVAILABLE` | `api:modules/attendance/attendance-excuse.service.ts` (R2 belum dikonfigurasi) |
| `EXCUSE_UPLOAD_EXPIRED` | `api:modules/attendance/attendance-excuse.service.ts` (`completeExcuseUpload`) |
| `EXCUSE_UPLOAD_NOT_FOUND` | `api:modules/attendance/attendance-excuse.service.ts` (`completeExcuseUpload`) |
| `EXCUSE_REQUEST_NOT_FOUND` | `api:modules/attendance/attendance-excuse.service.ts:285` |
| `Event unavailable` | `api:application/internal-events/context.ts:107`, `api:application/internal-events/queries.ts:161`, `api:application/internal-events/queries.ts:197` (+2) |
| `Event/session state does not permit this action` | `api:application/internal-events/context.ts:156`, `api:modules/attendance/sessions/session-commands.ts:62` |
| `GPS_INACCURATE` | `api:modules/attendance/check-in/location-diagnostics.ts:2` |
| `HCO_REQUIRED` | `api:modules/attendance/attendance-excuse.service.ts:200`, `api:modules/attendance/attendance-excuse.service.ts:274` |
| `HIDDEN_EVENT_ACTIVATION_FORBIDDEN` | `api:application/internal-events/sessions.ts:25` |
| `INVALID_QR` | `api:modules/attendance/check-in/check-in.ts:53`, `api:modules/attendance/check-in/check-in.ts:59`, `api:modules/attendance/check-in/check-in.ts:69` (+2) |
| `Invalid advanced event edit` | `api:application/internal-events/advanced-edit.ts:42` |
| `Invalid deletion request` | `api:application/internal-events/administration.ts:77` |
| `Invalid visibility request` | `api:application/internal-events/administration.ts:30` |
| `Kamu belum terdaftar sebagai peserta pada periode ini.` | `api:modules/attendance/points-recap.ts:385` |
| `MANUAL_ACCESS_REQUIRED` | `api:modules/attendance/manual-attendance.ts:36`, `api:modules/attendance/manual-attendance.ts:58` |
| `MANUAL_LIFECYCLE_INVALID` | `api:modules/attendance/reporting-policy.ts:48` |
| `MANUAL_TARGET_INACTIVE_OR_INELIGIBLE` | `api:modules/attendance/manual-attendance.ts:103` |
| `NOT_ELIGIBLE` | `api:modules/attendance/check-in/check-in.ts:48`, `api:modules/attendance/check-in/check-in.ts:76`, `api:modules/attendance/check-in/check-in.ts:81` |
| `NOT_INVITED` | `api:modules/attendance/attendance-excuse.service.ts:82`, `api:modules/attendance/check-in/check-in.ts:83`, `api:modules/attendance/manual-attendance.ts:71` |
| `PARTICIPANT_TYPE_NOT_APPLICABLE` | `api:modules/attendance/reporting.ts:165` |
| `PAST_EVENT_EMERGENCY_EXCUSE_ONLY` | `api:modules/attendance/attendance-excuse.service.ts:75` |
| `PERIOD_NOT_FOUND` | `api:modules/attendance/points-recap.ts:182` |
| `POINTS_EVENT_SELECTION_INVALID` | `api:modules/attendance/attendance.inputs.ts:43`, `api:modules/attendance/points-recap.ts:195` |
| `Periode menjabat aktif belum tersedia.` | `api:modules/attendance/points-recap.ts:349`, `api:modules/attendance/points-recap.ts:364` |
| `QR_EXPIRED` | `api:modules/attendance/check-in/check-in.ts:98` |
| `QR_REVOKED` | `api:modules/attendance/check-in/check-in.ts:97` |
| `RECAP_UNAVAILABLE` | `api:modules/attendance/reporting.ts:92` |
| `REGISTRATION_FULL` | `api:modules/activity/participant-registrations.ts:174` |
| `REGISTRATION_NOT_ACTIVE` | `api:modules/activity/participant-registrations.ts:207` |
| `Registration closing time must follow opening time` | `api:modules/activity/activity.contracts.ts:23` |
| `Rekap kehadiran pribadi hanya tersedia untuk SR aktif.` | `api:modules/attendance/points-recap.ts:340` |
| `Revoke or wait for expiry before reissue` | `api:application/internal-events/sessions.ts:62` |
| `SCORING_MODE_INPUT_INVALID` | `api:application/internal-events/scoring.ts:26` |
| `SCORING_MODE_REQUIRES_PUBLISHED_EVENT` | `api:application/internal-events/scoring.ts:40` |
| `SELF_EXCUSE_REVIEW_NOT_ALLOWED` | `api:modules/attendance/attendance-excuse.service.ts:291` |
| `SESSION_CLOSED` | `api:modules/attendance/check-in/check-in.ts:71` |
| `SESSION_INACTIVE` | `api:modules/attendance/check-in/check-in.ts:73` |
| `SR_ACCESS_REQUIRED` | `api:modules/attendance/attendance-excuse.service.ts:51`, `api:modules/attendance/attendance-excuse.service.ts:58` |
| `SR_ONLY_QR` | `api:modules/attendance/check-in/check-in.ts:104` |

---

## 9. Daftar Endpoint tRPC (diambil dari kode)

**`attendance.*`** — `packages/api/src/transport/attendance.router.ts`

- query (`protectedProcedure`): `ownDashboardSummary`, `pointsPeriods`, `exportPointsCsv`, `pointsRecap`, `eventAuditHistory`, `deletedDraftHistory`, `auditHistory`, `recap`, `exportCsv`, `ownHistory`, `listMyExcuseRequests`, `listEventExcuseRequests`, `excuseDetail`, `list`, `detail`, `directory`, `preview`, `qr`
- mutation (`protectedProcedure`): `setScoringMode`, `setVisibility`, `deleteDraft`, `advancedEdit`, `manualInsert`, `manualCorrect`, `submitExcuseRequest`, `excuseUploadIntent`, `completeExcuseUpload`, `reviewExcuseRequest`, `checkIn`, `create`, `editDraft`, `editMetadata`, `publish`, `activate`, `revokeQr`, `reissueQr`, `close`

**`activity.*`** — `packages/api/src/transport/activity.router.ts`

- query (`protectedProcedure`): `getRegistrationReport`, `exportRegistrationReport`, `listRegistrationSessions`, `myRegistrationHistory`, `getMyRegistrationDetail`, `getMyRegistration`, `getParticipantRegistrationState`, `listManagedEvents`, `getConfiguration`
- mutation (`protectedProcedure`): `saveRegistrationSession`, `register`, `cancelRegistration`, `create`, `configure`

**`committee.*`** — `packages/api/src/modules/committee/committee.router.ts`

- query (`protectedProcedure`): `ownMemberships`, `list`, `detail`, `candidates`, `listPositionCatalog`
- mutation (`protectedProcedure`): `create`, `update`, `delete`, `createDivision`, `updateDivision`, `deleteDivision`, `addMember`, `addMembers`, `updateMember`, `removeMember`, `upsertPositionCatalog`, `togglePositionCatalog`

**`broadcast.*`** — `packages/api/src/modules/broadcast/broadcast.router.ts`

- query (`protectedProcedure`): `list`, `latest`, `detail`
- mutation (`protectedProcedure`): `create`, `update`, `archive`

## 9a. Perizinan Kehadiran dengan Bukti Foto/Video (11 Des 2026)

Scope bisnis: [PRD NEED-001 §Perizinan kehadiran dengan bukti](prd.md). Semua tabel dan logika milik modul **Attendance**; tidak ada join ke tabel modul lain.

**Data (migration `20261211014848_attendance_excuse_media`)**

| Tabel | Isi |
| --- | --- |
| `attendance_excuse_media` | Satu baris per file bukti terverifikasi: `media_kind` (`IMAGE`/`VIDEO`), `private_object_key` (unik), `content_type`, `size_bytes`, dimensi foto. `excuse_request_id` NULL selama belum dikirim; FK ke `attendance_excuse_requests` `ON DELETE CASCADE`. |
| `attendance_excuse_upload_intents` | Sesi unggah 5 menit per file (staging key `attendance-excuse/tmp/<uuid>`), `consumed_at` + `result_media_id` untuk idempotensi. |

**Alur unggah** (pola yang sama dengan clean-dorm/pelanggaran, ADR 0006 shared kernel)

1. Browser mengompres file: foto via `prepareImageForUpload` (1280 px, JPEG 0,7); video via `apps/web/src/utils/video-compress.ts` — video diputar ke canvas yang diperkecil (sisi terpanjang 854 px) lalu direkam ulang `MediaRecorder` (prioritas MP4/H.264, fallback WebM) ±600 kbps + audio 48 kbps. Hanya API bawaan browser (tanpa dependency baru); proses berjalan secepat durasi video, karena itu video dibatasi 60 detik. Bila browser tidak mendukung, file asli dipakai jika ≤ 15 MB.
2. `attendance.excuseUploadIntent({ contentType })` → signed PUT privat (`If-None-Match: *`); browser PUT langsung ke R2.
3. `attendance.completeExcuseUpload({ uploadIntentId })` membaca ulang byte (≤ 15 MB), memverifikasi gambar (`validateImageBytes`, decode penuh) atau struktur container video (`utils/uploaded-video.ts`: ISO-BMFF `ftyp`/`moov`/`mdat|moof`, WebM EBML), lalu menyalin ke `attendance-excuse/media/<uuid>` dan membuat baris media.
4. `attendance.submitExcuseRequest({ …, mediaIds })` wajib 1–3 `mediaIds` unik milik pengaju yang belum terpasang (atau sudah terpasang ke izin yang sama). Saat memperbarui izin, media yang dilepas dihapus dari DB dan objeknya dihapus dari R2 setelah commit.

**Rekap & detail HCO**

- `attendance.recap` membaca `readEventExcuseSummaries(eventId)` (tabel Attendance sendiri) dan menambah `excuse` per peserta serta `counts.excused`. `excusedPresence()` (`reporting-policy.ts`) menurunkan `presence = "EXCUSED"` hanya untuk peserta tanpa record dengan izin tidak hadir `PENDING`/`APPROVED`. CSV ikut menulis `EXCUSED`. Poin (`points-policy`) tidak berubah: tetap hanya izin `APPROVED`.
- `attendance.ownHistory` memakai aturan yang sama lewat `readOwnExcuseSummaries(userId, eventIds)`: riwayat pribadi SR (Profil › Kehadiran, `/attendance/history`, aktivitas dashboard) menampilkan **Izin** beserta ringkasan `excuse` alih-alih *Tidak hadir*.
- `attendance.excuseDetail({ excuseId })` untuk pemilik atau peninjau HCO (`canManageInternalEvent` / `canManageManualAttendance`); nama pengguna dan judul event diambil lewat `identity.public` (`getUserDisplayNames`) dan `events.public` (`readEventSummaries`). URL media ditandatangani **hanya** di endpoint ini, berumur 30 menit (`createPrivateDownloadUrl(key, expiresInSeconds)`, batas 1 jam) supaya cukup untuk pemutaran video.
- UI: `excuse-detail.tsx` memakai `<video preload="metadata">` sehingga browser mengambil header lalu potongan byte (HTTP 206 Range) saat diputar/di-seek — tanpa mengunduh seluruh file. Query detail `staleTime` 20 menit dan tidak refetch saat fokus agar sumber video tidak berganti di tengah pemutaran. Daftar izin hanya memuat ringkasan (`media` tanpa URL).

**File utama**

- API: `packages/api/src/modules/attendance/attendance-excuse.service.ts`, `attendance.inputs.ts`, `attendance.contracts.ts` (batas: 3 file, 15 MB, 60 detik), `reporting.ts`, `reporting-policy.ts`, `packages/api/src/utils/uploaded-video.ts`, `packages/storage/src/index.ts`.
- Web: `apps/web/src/features/attendance/excuse-requests.tsx` (form bersama), `excuse-evidence.tsx` (picker + pipeline unggah), `excuse-detail.tsx`, `excuse-labels.ts`, `event-recap.tsx`, `apps/web/src/utils/video-compress.ts`.

**Batasan yang diketahui**

- File yang diunggah tetapi tidak pernah dikirim tetap tersimpan sebagai media tanpa izin (TBD: job pembersihan).
- Output WebM dari `MediaRecorder` (browser tanpa MP4 recorder) tidak menyimpan durasi; pemutaran tetap progresif, tetapi seek kurang presisi.
- Belum ada adaptive bitrate (beberapa resolusi/segmen HLS/DASH); satu file terkompresi diputar bertahap via Range.

---

## 10. Cara Mengerjakan Modul Ini

**Letak kode**

- Skema DB: `packages/db/src/schema/events.ts`
- Skema DB: `packages/db/src/schema/attendance.ts`
- Skema DB: `packages/db/src/schema/activity.ts`
- Skema DB: `packages/db/src/schema/committee.ts`
- Skema DB: `packages/db/src/schema/broadcast.ts`
- Logika API: `packages/api/src/modules/events/`
- Logika API: `packages/api/src/modules/attendance/`
- Logika API: `packages/api/src/modules/activity/`
- Logika API: `packages/api/src/modules/committee/`
- Logika API: `packages/api/src/modules/broadcast/`
- Koordinasi lintas modul: `packages/api/src/application/internal-events/`
- UI: `apps/web/src/features/events/`
- UI: `apps/web/src/features/attendance/`
- UI: `apps/web/src/features/event-registration/`
- UI: `apps/web/src/features/committee/`
- UI: `apps/web/src/features/broadcast/`

**Urutan perubahan**

1. Ubah skema, lalu `pnpm db:generate` dan tinjau SQL-nya. Jangan mengedit migrasi yang sudah pernah diterapkan. Terapkan ke DB lokal dengan `pnpm db:migrate:local`.
2. Ubah policy/service di API (otorisasi wajib di server), lalu router.
3. Ubah UI di folder feature; ikuti `docs/design-system.md`.
4. Verifikasi: tes di bawah, `pnpm check-types`, `pnpm build`. Hati-hati: `pnpm check` menulis ulang file (`biome --write`).

**Migrasi yang membuat/mengubah tabel modul ini** (`packages/db/src/migrations/`)

- `20261011135412_phase4_attendance`
- `20261012032606_phase5_checkin`
- `20261012071912_phase6_reporting`
- `20261015073510_superadmin_event_editing`
- `20261015083956_event_visibility_deletion`
- `20261024151434_committee_foundation`
- `20261025050126_committee_event_snapshots`
- `20261026013410_dashboard_broadcast`
- `20261120162537_event_attendance_scoring_mode`
- `20261128013708_dt_foundation`
- `20261201130656_activity_registration_config`
- `20261201140443_activity_participant_registrations`
- `20261201155753_activity_registration_sessions`
- `20261201160112_activity_waiting_list_configuration`
- `20261201160334_activity_confirmation_requirement`
- `20261208042758_penilaian_automated_evaluation_foundation`

**Tes unit/UI**

```bash
bun --no-env-file test apps/web/src/features/attendance/check-in-ui.test.ts apps/web/src/features/attendance/points-ui.test.ts apps/web/src/features/broadcast/broadcast-ui.test.ts apps/web/src/features/committee/committee-ui.test.ts apps/web/src/features/event-registration/configuration-model.test.ts apps/web/src/features/event-registration/managed-registration-events.test.ts apps/web/src/features/event-registration/registration-capacity-summary.test.tsx apps/web/src/features/events/detail/scoring-panel.test.ts apps/web/src/features/events/event-ui.test.ts apps/web/src/features/events/roster-selection.test.ts packages/api/src/application/internal-events/tests/event-editing.test.ts packages/api/src/application/internal-events/tests/scoring.test.ts packages/api/src/modules/activity/activity.test.ts packages/api/src/modules/attendance/attendance-excuse.test.ts packages/api/src/modules/attendance/attendance.test.ts packages/api/src/modules/attendance/check-in/check-in.test.ts packages/api/src/modules/attendance/check-in/location-diagnostics.test.ts packages/api/src/modules/attendance/session-commands.test.ts packages/api/src/modules/attendance/tests/points.test.ts packages/api/src/modules/attendance/tests/reporting.test.ts packages/api/src/modules/broadcast/broadcast.test.ts packages/api/src/modules/committee/committee.test.ts packages/api/src/modules/events/event-audit.test.ts packages/api/src/modules/events/event-commands.test.ts packages/db/src/schema/broadcast.test.ts packages/db/src/schema/committee.test.ts
```

**Tes integrasi** (butuh Postgres uji lokal; baca `docs/setup.md` dulu, jangan arahkan ke DB remote)

- `packages/api/src/application/internal-events/tests/integration/attendance.integration.test.ts`
- `packages/api/src/application/internal-events/tests/integration/event-admin.integration.test.ts`
- `packages/api/src/modules/activity/tests/integration/activity.integration.test.ts`
- `packages/api/src/modules/attendance/check-in/tests/integration/check-in.integration.test.ts`
- `packages/api/src/modules/attendance/tests/integration/points.integration.test.ts`
- `packages/api/src/modules/broadcast/tests/integration/broadcast.integration.test.ts`
- `packages/api/src/modules/committee/tests/integration/committee.integration.test.ts`
- `packages/db/src/schema/committee.integration.test.ts`

**Dokumen terkait:** `docs/setup.md`, `docs/architecture.md`, `docs/module-data-ownership.md`, dan PRD di folder ini (PRD = rencana; dokumen ini = yang terimplementasi).
