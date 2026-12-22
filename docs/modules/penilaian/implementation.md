# Implementasi Modul `penilaian` (Penilaian Kinerja SR & Formulir Custom)

> **Revisi 22 Desember 2026 (A-11).** Jika dokumen ini berbeda dari [`pedoman-penilaian-by-hco.md`](./pedoman-penilaian-by-hco.md), pedoman yang berlaku. Dokumen ini menggambarkan kode yang ada sekarang, yang baru mengikuti Tahap 1–4 revisi: indikator Komunikasi memakai kolom fisik `attitude` (field Drizzle/API `communication`), poin maksimal Sidak per periode berlaku di semua rekap kehadiran lewat `readSidakMaximum` yang disuntikkan ke modul Attendance, transaksi poin dihapus (tabel `evaluation_point_transactions` masih ada tetapi tidak dibaca atau ditulis aplikasi), hak konfigurasi hanya untuk anggota HCO, dan revisi hanya dibuka KADEP HCO/Superadmin. Bonus jabatan dihitung di `penilaian-bonus.ts` dari `committees.pic_bonus`, `committee_divisions.kadiv_bonus`, dan event utama (`events.is_committee_main_event`), lalu ditambahkan ke total dan disimpan di `evaluation_result_snapshots.position_bonus` beserta rinciannya. Perubahan bonus tercatat di `committee_bonus_audits` (hanya tambah). Perbaikan setelah audit menambah `penilaian-missing.service.ts`, penolakan `EVENT_CANCELLED` dan `SELF_MODERATION_NOT_ALLOWED`, serta migrasi `20261222063310_external_form_respondents` untuk responden `KKA`/`HELP_DESK`. Status pengerjaan: [`rencana-revisi-pedoman.md`](./rencana-revisi-pedoman.md).

> **Status:** Modul baru terimplementasi penuh pada `resora-v2` (`resora` v1 hanya memiliki 3 file prototipe non-aktif tanpa skema DB atau router).  
> **Lingkup:** Orkestrasi periode penilaian (`QUARTERLY`/`CUSTOM`, `generateQuarterlyPeriods`), penilaian event & departemen (4 indikator 0–100), impor GForm & sinkronisasi Google Sheets, formulir kuesioner in-app & publik (`/penilaian/isi`, `/f/[token]`), moderasi komentar, rekap triwulanan/tahunan, dan finalisasi berversi.

---

## 1. Perbandingan dengan RESORA v1 & Penambahan Stack

- **RESORA v1:** Tidak memiliki skema `penilaian.ts`, API router, maupun route `/penilaian`. Yang ada hanya kode awal pemantauan (`modules/penilaian/penilaian-monitoring.ts` dan `features/penilaian/penilaian-monitoring-panel.tsx`) yang belum tersambung ke router atau halaman mana pun.
- **RESORA v2:** Membangun 13 tabel domain `penilaian_*` / `evaluation_*`, kalkulator bobot & presensi terintegrasi ke `attendance`, `evaluation_forms` untuk kuesioner internal/eksternal tanpa login (`/f/[token]`), serta `evaluation_sheet_sources` untuk sync Google Sheets.

---

## 2. Artefak yang Dibuat

Daftar file sumber (tanpa file tes), diambil dari repository. Path dikelompokkan per folder.

**Skema database**

- `packages/db/src/schema/`: `penilaian.ts`

**API (logika domain)**

- `packages/api/src/modules/penilaian/forms/`: `forms.contracts.ts`, `forms.router.ts`, `forms.service.ts`, `public-rate-limit.ts`
- `packages/api/src/modules/penilaian/`: `penilaian-analytics.service.ts`, `penilaian-calculator.ts`, `penilaian-comments.service.ts`, `penilaian-import.service.ts`, `penilaian-monitoring.ts`, `penilaian-oversight.ts`, `penilaian-periods.service.ts`, `penilaian-points.service.ts`, `penilaian-policy.ts`, `penilaian-recap.service.ts`, `penilaian-scoring.service.ts`, `penilaian-sheets.service.ts`, `penilaian.contracts.ts`, `penilaian.public.ts`, `penilaian.router.ts`

**Halaman & route Next.js**

- `apps/web/src/app/(authenticated)/penilaian/isi/`: `page.tsx`
- `apps/web/src/app/(authenticated)/penilaian/`: `page.tsx`
- `apps/web/src/app/f/[token]/`: `page.tsx`

**Komponen UI**

- `apps/web/src/features/penilaian/`: `confirm-sheet.tsx`, `event-evaluation-card.tsx`, `penilaian-admin-panel.tsx`, `penilaian-analytics-panel.tsx`, `penilaian-annual-recap.tsx`, `penilaian-comments-panel.tsx`, `penilaian-input-panel.tsx`, `penilaian-manual-score-sheet.tsx`, `penilaian-monitoring-panel.tsx`, `penilaian-points-panel.tsx`, `penilaian-recap-panel.tsx`, `penilaian-setup-panel.tsx`, `penilaian-shared.tsx`, `penilaian-sheets-panel.tsx`, `penilaian-target-list.tsx`, `penilaian-ui.ts`, `public.ts`, `workspace.tsx`
- `apps/web/src/features/penilaian/forms/`: `form-fill-section.tsx`, `form-results-panel.tsx`, `form-settings-sheet.tsx`, `forms-manager-panel.tsx`, `forms-ui.ts`, `public-form-flow.tsx`, `question-editor-sheet.tsx`, `sr-forms-workspace.tsx`

### Tabel audit penilaian

`evaluation_audits` (`penilaian.ts`): riwayat perubahan per periode (`evaluation_period_id` → `evaluation_periods`, `target_user_id`, `entity_type`, `entity_id`, `actor_user_id`, `action`, `reason`, `before_state`, `after_state`). Dibaca lewat `penilaian.auditHistory`.

---

## 3. Dependensi & Library

Diambil dari pernyataan `import` pada file di bagian 2; versi dari `package.json` / katalog pnpm.

| Library eksternal | Versi | Kegunaan | Dipakai di |
| --- | --- | --- | --- |
| `@tanstack/react-query` | ^5.102.8 | cache & state server di UI | apps/web |
| `@trpc/client` | ^11.18.0 | klien API | apps/web |
| `@trpc/server` | ^11.18.0 | router API | packages/api |
| `drizzle-orm` | 1.0.0-rc.4 | ORM & skema PostgreSQL | packages/api, packages/db |
| `lucide-react` | ^1.41.0 | ikon | apps/web |
| `next` | 16.4.6 | framework web | apps/web |
| `react` | ^19.2.8 | UI | apps/web |
| `sonner` | ^2.0.8 | notifikasi toast | apps/web |
| `zod` | ^4.5.4 | validasi input | apps/web, packages/api |

- **Paket internal:** `@resora/api`, `@resora/auth`, `@resora/db`, `@resora/ui`
- **Bawaan Node:** `node:crypto`

---

## 4. Alur UI/UX & Desain

1. **Workspace Pengelola HCO / SUPERADMIN (`/penilaian`)** — hak tiap aksi berbeda, lihat bagian 6:
   - **Alur & Pantau (`overview`):** Setup periode (`generateQuarterlyPeriods` membuat Q1–Q4 otomatis), konfigurasi bobot/threshold/5K (`custom5kCategories`), cek kelengkapan 3 langkah, dan finalisasi / buka revisi (`openRevision`).
   - **Event & Formulir (`instruments`):** Pemetaan event tahunan/bulanan/mingguan, impor GForm CSV/XLSX, konfigurasi Google Sheets (`evaluation_sheet_sources`), dan pembuat formulir kuesioner (`penilaian.forms.*`).
   - **Poin (`points`):** Rekap poin kehadiran otomatis dari `attendance.pointsRecap`, dan fallback manual.
   - **Hasil SR (`analytics`):** Rekap triwulanan, rekap tahunan (`annualRecap`), grafik analitik, ekspor CSV, dan panel moderasi komentar (`listCommentsForModeration`, `moderateComment`).
2. **Workspace SR Penilai & Subjek (`/penilaian`, `/penilaian/isi`):**
   - Mengisi penilaian event & departemen (`Tugas Menilai`), mengisi kuesioner sesama SR di `/penilaian/isi`, melihat komentar anonim yang dikirim sendiri, serta melihat nilai pribadi setelah periode berstatus `FINAL`.
3. **Formulir Publik Eksternal (`/f/[token]`):**
   - Wizard 5 langkah tanpa login (`identity` dengan honeypot anti-bot -> `building` -> `target` -> `fill` -> `done`) dengan pembatasan rate IP (`enforcePublicFormLimit`).

---

### 4a. Penyegaran UI/UX Penilaian (Desember 2026)

Hanya tampilan; **tidak ada perubahan rumus, RBAC, skema DB, atau kontrak API**.

- **Tugas:** ringkasan ringkas ("X dari Y selesai", batas terdekat, tombol "Mulai/Lanjut menilai"), dikelompokkan Perlu dinilai / Belum dibuka / Selesai. Kartu progres terpisah dan `MonitoringSummary` dihapus (digabung ke Tugas dan Rekap SR).
- **Nilai saya:** satu kartu utama (angka total → lima komponen dengan porsi terhadap total → tiga nilai terpisah), satu baris "N catatan kelengkapan" yang bisa dibuka, dan kartu "Rincian" berisi disclosure tertutup (Nilai per kegiatan, Penilaian departemen, Masukan untukku). Kelengkapan data cukup satu baris di bawah angka. Alasan: angka yang sama tidak lagi diulang di tiga kartu dan hanya satu hal yang dominan.
- **Klarifikasi bobot "120%":** 25+10+10+25+50 hanyalah jumlah *pengali* (Tahunan 0,25, Bulanan 0,10, Mingguan 0,10 per kegiatan; Departemen 0,25 per triwulan; GForm 0,50 per siklus). Skor berbobot semua kegiatan dijumlahkan dan total sengaja tidak dibatasi 100 (PRD §5.2–5.4, `penilaian-calculator.ts`). UI kini menjelaskan ini, bukan menampilkannya sebagai porsi dari 100%.
- **Rekap SR:** tabel padat (header sticky, urut, cari, filter departemen/gedung, 25 baris/halaman), unduh CSV eksplisit, drawer rincian, status pencarian/filter tersimpan di `sessionStorage` per periode. Kartu ringkasan: blok yang bisa diketuk berisi gauge "X/Y SR lengkap" (desktop juga Departemen, GForm, Kegiatan selesai dinilai); unduh CSV hanya ada di menu titik tiga. Lembar detail SR (`member-detail.tsx`): tab **Nilai** / **Penilai (n)**; tab Penilai hanya ada bila backend mengirim `evaluatorDetails` (HCO/Superadmin), dilipat per triwulan/kegiatan dengan rata-rata tampilan (rata-rata sederhana skor penilai, bukan nilai berbobot), penilai berkomentar didahulukan, dan dapat dicari. Lembar Progres pengisian (`monitoring-panel.tsx`): blok kelengkapan + status kunci, ubin Departemen & GForm, lalu bagian lipat Penilai yang ditunggu, Kegiatan, SR belum lengkap; bagian kosong tidak ditampilkan.
- **Kelola › Kunci** memuat "Lengkapi nilai yang kosong" (`missingScores` → `upsertManualScore`) bagi pemegang hak nilai manual. **Kelola › Komentar** (`CommentsPanel`) terbuka untuk semua anggota HCO.
- **Kelola:** kondisi periode, daftar "Perlu perhatian" dari data nyata, aksi dikelompokkan Operasi rutin / Konfigurasi periode / Tata kelola & akses.
- **Formulir:** hero dihapus; `PageHeader` + tombol "Buat formulir", tabel/daftar dengan filter status (Aktif, Terjadwal, Draf, Ditutup; "Terjadwal" = PUBLISHED dengan `opensAt` di masa depan, turunan UI). Tidak ada fitur duplikasi formulir, jadi tidak ditambahkan.
- **Komponen bersama:** `Table` (`bare`, `scrollClassName`) dan `ModuleHeader` (header membungkus di lebar md) diubah secara aditif.
- **Belum dikerjakan / rekomendasi:** tren multi-periode butuh data lintas periode (belum ada endpoint); log audit belum punya UI (hanya riwayat konfigurasi); editor formulir, hasil, dan formulir publik `/f/[token]` belum disentuh; halaman `/penilaian/poin` belum ditinjau.

## 5. ERD Modul `penilaian`

Dibuat langsung dari skema Drizzle: 13 tabel, semua kolom dan foreign key. Entitas tanpa kolom (`user`, `events`, `sr_periods`) milik modul lain. Check constraint dan trigger ada di file skema serta migrasi.

```mermaid
erDiagram
    evaluation_periods ||--o{ evaluation_attendance_fallbacks : "evaluation_period_id"
    user ||--o{ evaluation_attendance_fallbacks : "target_user_id"
    user ||--o{ evaluation_attendance_fallbacks : "recorded_by_user_id"
    evaluation_periods ||--o{ evaluation_audits : "evaluation_period_id"
    user |o--o{ evaluation_audits : "target_user_id"
    user ||--o{ evaluation_audits : "actor_user_id"
    evaluation_periods ||--o{ evaluation_department_scores : "evaluation_period_id"
    user ||--o{ evaluation_department_scores : "evaluator_user_id"
    user ||--o{ evaluation_department_scores : "target_user_id"
    user |o--o{ evaluation_department_scores : "entered_by_user_id"
    user |o--o{ evaluation_department_scores : "comment_moderated_by_user_id"
    evaluation_periods ||--o{ evaluation_event_scores : "evaluation_period_id"
    evaluation_period_events ||--o{ evaluation_event_scores : "period_event_id"
    user ||--o{ evaluation_event_scores : "evaluator_user_id"
    user ||--o{ evaluation_event_scores : "target_user_id"
    user |o--o{ evaluation_event_scores : "entered_by_user_id"
    user |o--o{ evaluation_event_scores : "comment_moderated_by_user_id"
    evaluation_forms ||--o{ evaluation_form_questions : "form_id"
    evaluation_forms ||--o{ evaluation_form_responses : "form_id"
    user |o--o{ evaluation_form_responses : "respondent_user_id"
    user ||--o{ evaluation_form_responses : "target_user_id"
    evaluation_gform_responses |o--o{ evaluation_form_responses : "gform_response_id"
    user |o--o{ evaluation_form_responses : "excluded_by_user_id"
    user |o--o{ evaluation_form_responses : "comment_moderated_by_user_id"
    evaluation_periods ||--o{ evaluation_forms : "evaluation_period_id"
    user ||--o{ evaluation_forms : "created_by_user_id"
    evaluation_periods ||--o{ evaluation_gform_responses : "evaluation_period_id"
    user ||--o{ evaluation_gform_responses : "target_user_id"
    user |o--o{ evaluation_gform_responses : "comment_moderated_by_user_id"
    user ||--o{ evaluation_gform_responses : "imported_by_user_id"
    evaluation_periods ||--o{ evaluation_period_events : "evaluation_period_id"
    events ||--o{ evaluation_period_events : "event_id"
    user ||--o{ evaluation_period_events : "configured_by_user_id"
    sr_periods ||--o{ evaluation_periods : "sr_period_id"
    user ||--o{ evaluation_periods : "created_by_user_id"
    user |o--o{ evaluation_periods : "finalized_by_user_id"
    evaluation_periods ||--o{ evaluation_point_transactions : "evaluation_period_id"
    user ||--o{ evaluation_point_transactions : "target_user_id"
    user ||--o{ evaluation_point_transactions : "proposed_by_user_id"
    user |o--o{ evaluation_point_transactions : "decided_by_user_id"
    evaluation_periods ||--o{ evaluation_result_snapshots : "evaluation_period_id"
    user ||--o{ evaluation_result_snapshots : "target_user_id"
    user ||--o{ evaluation_result_snapshots : "finalized_by_user_id"
    evaluation_periods ||--o{ evaluation_sheet_sources : "evaluation_period_id"
    user ||--o{ evaluation_sheet_sources : "configured_by_user_id"
    evaluation_attendance_fallbacks {
        uuid id PK
        uuid evaluation_period_id FK
        text target_user_id FK
        text activity_type
        text activity_title
        date activity_date
        text attendance_status
        double_precision max_points
        double_precision earned_points
        text source_kind
        text source_reference "nullable"
        text notes
        text recorded_by_user_id FK
        timestamptz created_at
        timestamptz updated_at
    }
    evaluation_audits {
        uuid id PK
        uuid evaluation_period_id FK
        text target_user_id FK "nullable"
        text entity_type
        uuid entity_id "nullable"
        text actor_user_id FK
        text action
        text reason
        jsonb before_state "nullable"
        jsonb after_state "nullable"
        timestamptz created_at
    }
    evaluation_department_scores {
        uuid id PK
        uuid evaluation_period_id FK
        integer quarter_number
        text evaluator_user_id FK
        text target_user_id FK
        text target_department_code
        text target_position_code
        double_precision commitment
        double_precision teamwork
        double_precision attitude
        double_precision contribution
        text comment "nullable"
        boolean is_manual_override
        text override_reason "nullable"
        text entered_by_user_id FK "nullable"
        text comment_moderation_status
        text comment_moderated_by_user_id FK "nullable"
        timestamptz comment_moderated_at "nullable"
        text comment_moderation_reason "nullable"
        timestamptz submitted_at
        timestamptz updated_at
    }
    evaluation_event_scores {
        uuid id PK
        uuid evaluation_period_id FK
        uuid period_event_id FK
        text evaluator_user_id FK
        text target_user_id FK
        double_precision commitment
        double_precision teamwork
        double_precision attitude
        double_precision contribution
        text comment "nullable"
        boolean is_manual_override
        text override_reason "nullable"
        text entered_by_user_id FK "nullable"
        text comment_moderation_status
        text comment_moderated_by_user_id FK "nullable"
        timestamptz comment_moderated_at "nullable"
        text comment_moderation_reason "nullable"
        timestamptz submitted_at
        timestamptz updated_at
    }
    evaluation_form_questions {
        uuid id PK
        uuid form_id FK
        integer position
        text kind
        text title
        text description "nullable"
        boolean required
        jsonb options "nullable"
    }
    evaluation_form_responses {
        uuid id PK
        uuid form_id FK
        text respondent_key
        text respondent_user_id FK "nullable"
        text respondent_name
        text target_user_id FK
        text building_code "nullable"
        jsonb answers
        integer scale_total "nullable"
        uuid gform_response_id FK "nullable"
        timestamptz excluded_at "nullable"
        text excluded_by_user_id FK "nullable"
        text exclusion_reason "nullable"
        text comment_moderation_status
        text comment_moderated_by_user_id FK "nullable"
        timestamptz comment_moderated_at "nullable"
        text comment_moderation_reason "nullable"
        timestamptz submitted_at
    }
    evaluation_forms {
        uuid id PK
        uuid evaluation_period_id FK
        text title
        text description "nullable"
        text audience
        text respondent_role
        text target_scope
        text linked_component
        integer cycle_number
        text status
        timestamptz opens_at
        timestamptz closes_at
        text public_token UK
        text created_by_user_id FK
        timestamptz published_at "nullable"
        timestamptz closed_at "nullable"
        timestamptz created_at
        timestamptz updated_at
    }
    evaluation_gform_responses {
        uuid id PK
        uuid evaluation_period_id FK
        text source_type
        integer cycle_number
        text source_reference
        text respondent_key
        text respondent_role
        text target_user_id FK
        text building_code "nullable"
        jsonb answers
        integer total_score "jumlah jawaban mentah"
        double_precision normalized_score "skala 100, kolom turunan"
        text comment "nullable"
        text comment_moderation_status
        text comment_moderated_by_user_id FK "nullable"
        timestamptz comment_moderated_at "nullable"
        text comment_moderation_reason "nullable"
        text imported_by_user_id FK
        timestamptz imported_at
    }
    evaluation_period_events {
        uuid id PK
        uuid evaluation_period_id FK
        uuid event_id FK
        text category
        boolean is_mandatory
        timestamptz evaluation_closes_at "nullable"
        text configured_by_user_id FK
        timestamptz created_at
        timestamptz updated_at
    }
    evaluation_periods {
        uuid id PK
        uuid sr_period_id FK
        text name UK
        text period_kind
        integer quarter_number "nullable"
        date starts_on "nullable"
        date ends_on "nullable"
        text status
        integer version
        boolean is_active
        jsonb schedules
        jsonb weights_config
        jsonb evaluator_rules_config
        double_precision sidak_max_points
        double_precision performance_threshold "nullable"
        text created_by_user_id FK
        timestamptz finalized_at "nullable"
        text finalized_by_user_id FK "nullable"
        timestamptz created_at
        timestamptz updated_at
    }
    evaluation_point_transactions {
        uuid id PK
        uuid evaluation_period_id FK
        text target_user_id FK
        text transaction_type
        double_precision points
        text category
        text reason
        date occurred_on
        text status
        text proposed_by_user_id FK
        text decided_by_user_id FK "nullable"
        text decision_note "nullable"
        timestamptz decided_at "nullable"
        timestamptz created_at
        timestamptz updated_at
    }
    evaluation_result_snapshots {
        uuid id PK
        uuid evaluation_period_id FK
        integer version
        text target_user_id FK
        text snapshot_nim
        text snapshot_name
        text snapshot_department_code
        text snapshot_position_code
        text snapshot_building_code
        text snapshot_building_name
        double_precision annual_weighted
        double_precision monthly_weighted
        double_precision weekly_weighted
        double_precision department_weighted
        double_precision gform_weighted
        double_precision total_weighted_score
        double_precision attendance_points_total
        double_precision net_adjustment_points
        double_precision position_bonus
        double_precision external_score_average "nullable"
        jsonb component_breakdown
        text finalized_by_user_id FK
        timestamptz finalized_at
    }
    evaluation_sheet_sources {
        uuid id PK
        uuid evaluation_period_id FK
        text source_type
        integer cycle_number
        text label
        text spreadsheet_url
        text spreadsheet_id
        text sheet_gid "nullable"
        jsonb column_mapping
        boolean is_active
        timestamptz last_synced_at "nullable"
        text last_sync_status
        jsonb last_sync_summary "nullable"
        text configured_by_user_id FK
        timestamptz created_at
        timestamptz updated_at
    }
```

**Keunikan gabungan**

- `evaluation_attendance_fallbacks`: unik (evaluation_period_id, target_user_id, activity_type, activity_date, activity_title)
- `evaluation_department_scores`: unik (evaluation_period_id, quarter_number, evaluator_user_id, target_user_id)
- `evaluation_event_scores`: unik (period_event_id, evaluator_user_id, target_user_id)
- `evaluation_form_questions`: unik (form_id, position)
- `evaluation_form_responses`: unik (form_id, respondent_key, target_user_id)
- `evaluation_gform_responses`: unik (evaluation_period_id, source_type, cycle_number, respondent_key, target_user_id)
- `evaluation_period_events`: unik (evaluation_period_id, event_id)
- `evaluation_periods`: unik (is_active (parsial))
- `evaluation_result_snapshots`: unik (evaluation_period_id, version, target_user_id)

---

## 6. Use Case Diagram

```mermaid
flowchart LR
    GOV(["KADEP HCO / SUPERADMIN"])
    GR(["Anggota HCO dengan grant EVALUATION_MANUAL_MANAGE"])
    HCO(["Anggota HCO"])
    INTI(["INTI"])
    KD(["KADEP departemen"])
    SR(["SR penilai / dinilai"])
    EXT(["Pengisi tanpa login"])

    A["Buat & atur periode"]
    F["Set periode aktif, finalisasi, buka revisi"]
    N["Konfigurasi event, nilai manual, koreksi nilai"]
    M["Pantau kelengkapan & moderasi komentar"]
    E["Nilai anggota departemen"]
    S["Nilai rekan event & isi form"]
    X["Isi form publik (/f/token)"]

    GOV --> A
    GOV --> F
    GOV --> N
    GOV --> M
    GR --> A
    GR --> N
    HCO --> M
    INTI --> E
    KD --> E
    SR --> S
    EXT --> X
```

**Siapa menilai siapa (departemen, `departmentEvaluatorRole`):** target KADEP atau anggota INTI dinilai INTI; anggota HCO dinilai KADEP HCO; anggota lain dinilai KADEP departemennya (KADEP HCO boleh mengisi sebagai pengelola). Tidak ada penilaian diri.

---

## 7. Class Diagram

> Catatan: kotak non-Router pada diagram mewakili **file/modul TypeScript** berisi fungsi, bukan `class` sungguhan.

```mermaid
classDiagram
    class PenilaianRouter {
        +listPeriods()
        +generateQuarterlyPeriods()
        +submitEventScore()
        +submitDepartmentScore()
        +upsertManualScore()
        +syncSheetSource()
        +finalizePeriod()
        +annualRecap()
        +moderateComment()
    }
    class PenilaianCalculator {
        +indicatorMean()
        +calculatePeriodEvaluations()
    }
    class PenilaianFormsRouter {
        +create()
        +saveQuestions()
        +publish()
        +submit()
    }
    class PenilaianPublicFormRouter {
        +get()
        +targets()
        +submit()
    }
    PenilaianRouter --> PenilaianCalculator : lewat penilaian-recap.service
    PenilaianRouter --> PenilaianFormsRouter : nested forms
```

---

## 8. Panduan Troubleshooting ("Kalo Kenapa-napa Harus Apa")

| Gejala / Masalah | Kemungkinan Penyebab | Langkah Penanganan |
| --- | --- | --- |
| Finalisasi periode diblokir | Masih ada nilai yang belum lengkap dan periode belum berakhir. Setelah berakhir, pilih "Kunci walau belum lengkap" atau tunggu kunci otomatis | Cek tab **Alur & Pantau** -> bagian kelengkapan untuk melihat daftar penilai/event yang belum selesai. |
| Nilai manual tidak bisa diedit oleh anggota HCO | User belum memiliki grant `EVALUATION_MANUAL_MANAGE` | Buka `/admin/users` sebagai `SUPERADMIN` dan aktifkan izin `EVALUATION_MANUAL_MANAGE` untuk SR HCO tersebut. |
| Form publik `/f/[token]` menolak submit | Status form bukan `PUBLISHED`, di luar `opens_at..closes_at`, atau terkena rate limit IP | Periksa status & jadwal form di tab **Event & Formulir**, atau tunggu jeda rate limit. |
| Anggota HCO tidak bisa membuat periode / finalisasi | Membuat dan mengatur periode butuh KADEP HCO, SUPERADMIN, atau grant `EVALUATION_MANUAL_MANAGE`; set aktif, finalisasi, dan revisi hanya KADEP HCO/SUPERADMIN | Minta peran yang sesuai; grant tidak membuka finalisasi. |

### Kode error yang dilempar server

Cari kode yang muncul di respons/log, lalu buka lokasinya untuk melihat syarat yang gagal. `api:` = `packages/api/src/`, `auth:` = `packages/auth/src/`, `server:` = `apps/server/src/`. Nomor baris sesuai kondisi saat dokumen dibuat.

| Kode | Dilempar di |
| --- | --- |
| `ATTENDANCE_FALLBACK_DUPLICATE` | `api:modules/penilaian/penilaian-points.service.ts:128` |
| `ATTENDANCE_FALLBACK_SAVE_FAILED` | `api:modules/penilaian/penilaian-points.service.ts:157` |
| `Akun sistem tidak memiliki nilai kinerja SR pribadi.` | `api:modules/penilaian/penilaian-analytics.service.ts:1073` |
| `COMMENT_RECORD_NOT_FOUND` | `api:modules/penilaian/penilaian-comments.service.ts:219` |
| `DEPARTMENT_EVALUATION_NOT_AUTHORIZED` | `api:modules/penilaian/penilaian-scoring.service.ts:827` |
| `DEPARTMENT_SCORE_SAVE_FAILED` | `api:modules/penilaian/penilaian-scoring.service.ts:874` |
| `Data penilaian pribadi belum tersedia pada periode ini.` | `api:modules/penilaian/penilaian-analytics.service.ts:1095` |
| `EVALUATION_ACCESS_DENIED` | `api:modules/penilaian/penilaian-analytics.service.ts:548`, `api:modules/penilaian/penilaian-analytics.service.ts:555`, `api:modules/penilaian/penilaian-analytics.service.ts:601` (+15) |
| `EVALUATION_ANALYTICS_ACCESS_DENIED` | `api:modules/penilaian/penilaian-analytics.service.ts:771`, `api:modules/penilaian/penilaian-analytics.service.ts:778` |
| `EVALUATION_AUDIT_ACCESS_DENIED` | `api:modules/penilaian/penilaian-analytics.service.ts:1139`, `api:modules/penilaian/penilaian-analytics.service.ts:1146` |
| `EVALUATION_DATE_RANGE_INVALID` | `api:modules/penilaian/penilaian-periods.service.ts:402`, `api:modules/penilaian/penilaian.contracts.ts:159`, `api:modules/penilaian/penilaian.contracts.ts:179` |
| `EVALUATION_DUPLICATE_SUBMISSION` | `api:modules/penilaian/penilaian-scoring.service.ts:652`, `api:modules/penilaian/penilaian-scoring.service.ts:843` |
| `EVALUATION_FINALIZED_OPEN_REVISION_REQUIRED` | `api:modules/penilaian/penilaian-recap.service.ts:448` |
| `EVALUATION_INCOMPLETE_CANNOT_FINALIZE` | `api:modules/penilaian/penilaian-recap.service.ts:302` |
| `EVALUATION_MANAGEMENT_SUMMARY_DENIED` | `api:modules/penilaian/penilaian-analytics.service.ts:1036` |
| `EVALUATION_MANUAL_MANAGE_REQUIRED` | `api:modules/penilaian/penilaian-scoring.service.ts:911`, `api:modules/penilaian/penilaian-scoring.service.ts:920` |
| `EVALUATION_MEMBER_NOT_FOUND` | `api:modules/penilaian/penilaian-analytics.service.ts:626` |
| `EVALUATION_PERIOD_ALREADY_FINAL` | `api:modules/penilaian/penilaian-recap.service.ts:298` |
| `EVALUATION_PERIOD_CREATE_FAILED` | `api:modules/penilaian/penilaian-periods.service.ts:187` |
| `EVALUATION_PERIOD_EVENT_NOT_FOUND` | `api:modules/penilaian/penilaian-scoring.service.ts:609`, `api:modules/penilaian/penilaian-scoring.service.ts:949` |
| `EVALUATION_PERIOD_EVENT_SAVE_FAILED` | `api:modules/penilaian/penilaian-scoring.service.ts:276` |
| `EVALUATION_PERIOD_FINALIZED` | `api:modules/penilaian/forms/forms.service.ts:417`, `api:modules/penilaian/forms/forms.service.ts:462`, `api:modules/penilaian/forms/forms.service.ts:511` (+13) |
| `EVALUATION_PERIOD_NAME_EXISTS` | `api:modules/penilaian/penilaian-periods.service.ts:148`, `api:modules/penilaian/penilaian-periods.service.ts:254`, `api:modules/penilaian/penilaian-periods.service.ts:385` |
| `EVALUATION_PERIOD_NOT_FINAL` | `api:modules/penilaian/penilaian-recap.service.ts:391` |
| `EVALUATION_PERIOD_NOT_FOUND` | `api:modules/penilaian/forms/forms.service.ts:124`, `api:modules/penilaian/penilaian-analytics.service.ts:561`, `api:modules/penilaian/penilaian-analytics.service.ts:614` (+27) |
| `EVALUATION_PERIOD_UPDATE_EMPTY` | `api:modules/penilaian/penilaian.contracts.ts:224` |
| `EVALUATION_PREFINAL_ACCESS_DENIED` | `api:modules/penilaian/penilaian-analytics.service.ts:564`, `api:modules/penilaian/penilaian-analytics.service.ts:617`, `api:modules/penilaian/penilaian-analytics.service.ts:787` (+4) |
| `EVALUATION_SCHEDULE_RANGE_INVALID` | `api:modules/penilaian/penilaian.contracts.ts:66` |
| `EVALUATION_SCORE_NOT_FOUND` | `api:modules/penilaian/penilaian-recap.service.ts:472` |
| `EVALUATION_TARGET_ACCESS_DENIED` | `api:modules/penilaian/penilaian-analytics.service.ts:620`, `api:modules/penilaian/penilaian-points.service.ts:214` |
| `EVALUATION_TEXT_INVALID` | `api:modules/penilaian/penilaian.contracts.ts:50` |
| `EVALUATOR_NOT_IN_EVENT_ROSTER` | `api:modules/penilaian/penilaian-scoring.service.ts:627` |
| `EVENT_IN_OTHER_PERIOD` | `api:modules/penilaian/penilaian-scoring.service.ts:240` |
| `EVENT_NOT_FINISHED` | `api:modules/penilaian/penilaian-scoring.service.ts:615` |
| `EVENT_NOT_FOUND` | `api:modules/penilaian/penilaian-scoring.service.ts:209` |
| `EVENT_NOT_PUBLISHED` | `api:modules/penilaian/penilaian-scoring.service.ts:211`, `api:modules/penilaian/penilaian-scoring.service.ts:613` |
| `EVENT_SCORE_SAVE_FAILED` | `api:modules/penilaian/penilaian-scoring.service.ts:681` |
| `EVENT_TARGET_OUT_OF_ROLE_SCOPE` | `api:modules/penilaian/penilaian-scoring.service.ts:639` |
| `FORM_ALREADY_SUBMITTED` | `api:modules/penilaian/forms/forms.service.ts:310` |
| `FORM_ANSWER_INCOMPLETE` | `api:modules/penilaian/forms/forms.service.ts:266` |
| `FORM_ANSWER_INVALID` | `api:modules/penilaian/forms/forms.service.ts:265` |
| `FORM_CLOSED` | `api:modules/penilaian/forms/forms.service.ts:464` |
| `FORM_CLOSE_IN_PAST` | `api:modules/penilaian/forms/forms.service.ts:476` |
| `FORM_HAS_RESPONSES` | `api:modules/penilaian/forms/forms.service.ts:634` |
| `FORM_LOCKED` | `api:modules/penilaian/forms/forms.service.ts:474`, `api:modules/penilaian/forms/forms.service.ts:512` |
| `FORM_NOT_CREATED` | `api:modules/penilaian/forms/forms.service.ts:435` |
| `FORM_NOT_DRAFT` | `api:modules/penilaian/forms/forms.service.ts:541`, `api:modules/penilaian/forms/forms.service.ts:629` |
| `FORM_NOT_FOUND` | `api:modules/penilaian/forms/forms.service.ts:376`, `api:modules/penilaian/forms/forms.service.ts:459`, `api:modules/penilaian/forms/forms.service.ts:508` (+8) |
| `FORM_NOT_OPEN` | `api:modules/penilaian/forms/forms.service.ts:1030`, `api:modules/penilaian/forms/forms.service.ts:1128`, `api:modules/penilaian/forms/forms.service.ts:1148` |
| `FORM_NOT_PUBLISHED` | `api:modules/penilaian/forms/forms.service.ts:603` |
| `FORM_RATE_LIMITED` | `api:modules/penilaian/forms/public-rate-limit.ts:41` |
| `FORM_RESPONSE_DUPLICATE_COMPONENT` | `api:modules/penilaian/forms/forms.service.ts:848` |
| `FORM_RESPONSE_NOT_FOUND` | `api:modules/penilaian/forms/forms.service.ts:799` |
| `FORM_SELF_EVALUATION` | `api:modules/penilaian/forms/forms.service.ts:1032`, `api:modules/penilaian/forms/forms.service.ts:1161` |
| `FORM_TARGET_NOT_ELIGIBLE` | `api:modules/penilaian/forms/forms.service.ts:1039`, `api:modules/penilaian/forms/forms.service.ts:1157` |
| `GFORM_IMPORT_HAS_DUPLICATES` | `api:modules/penilaian/penilaian-import.service.ts:321` |
| `GFORM_IMPORT_HAS_INVALID_ROWS` | `api:modules/penilaian/penilaian-import.service.ts:319` |
| `GFORM_IMPORT_NO_VALID_ROWS` | `api:modules/penilaian/penilaian-import.service.ts:334` |
| `GOOGLE_SHEET_FETCH_FAILED` | `api:modules/penilaian/penilaian-sheets.service.ts:234` |
| `GOOGLE_SHEET_ID_NOT_FOUND` | `api:modules/penilaian/penilaian-sheets.service.ts:68` |
| `GOOGLE_SHEET_NOT_PUBLIC_OR_ACCESSIBLE` | `api:modules/penilaian/penilaian-sheets.service.ts:239`, `api:modules/penilaian/penilaian-sheets.service.ts:243`, `api:modules/penilaian/penilaian-sheets.service.ts:253` |
| `GOOGLE_SHEET_REDIRECT_NOT_ALLOWED` | `api:modules/penilaian/penilaian-sheets.service.ts:224` |
| `GOOGLE_SHEET_TOO_LARGE` | `api:modules/penilaian/penilaian-sheets.service.ts:247` |
| `GOOGLE_SHEET_TOO_MANY_REDIRECTS` | `api:modules/penilaian/penilaian-sheets.service.ts:257` |
| `GOOGLE_SHEET_URL_DOMAIN_NOT_ALLOWED` | `api:modules/penilaian/penilaian-sheets.service.ts:61` |
| `GOOGLE_SHEET_URL_INVALID` | `api:modules/penilaian/penilaian-sheets.service.ts:58` |
| `HCO_KADEP_OR_SUPERADMIN_REQUIRED` | `api:modules/penilaian/penilaian-periods.service.ts:127`, `api:modules/penilaian/penilaian-periods.service.ts:139`, `api:modules/penilaian/penilaian-periods.service.ts:225` (+15) |
| `HCO_REQUIRED` | `api:modules/penilaian/forms/forms.service.ts:97`, `api:modules/penilaian/forms/forms.service.ts:100`, `api:modules/penilaian/penilaian-comments.service.ts:42` (+28) |
| `Hasil penilaian periode aktif belum difinalisasi.` | `api:modules/penilaian/penilaian-analytics.service.ts:1083` |
| `MANUAL_EVALUATION_TARGET_INCOMPLETE` | `api:modules/penilaian/penilaian.contracts.ts:285` |
| `Periode evaluasi aktif belum ditetapkan.` | `api:modules/penilaian/penilaian-analytics.service.ts:1027` |
| `SELF_CORRECTION_NOT_ALLOWED` | `api:modules/penilaian/penilaian-recap.service.ts:474` |
| `SELF_EVALUATION_NOT_ALLOWED` | `api:modules/penilaian/penilaian-scoring.service.ts:576`, `api:modules/penilaian/penilaian-scoring.service.ts:796` |
| `SHEET_SOURCE_NOT_FOUND` | `api:modules/penilaian/penilaian-sheets.service.ts:348`, `api:modules/penilaian/penilaian-sheets.service.ts:390`, `api:modules/penilaian/penilaian-sheets.service.ts:427` (+1) |
| `SR_EVALUATOR_IDENTITY_REQUIRED` | `api:modules/penilaian/penilaian-scoring.service.ts:309`, `api:modules/penilaian/penilaian-scoring.service.ts:316`, `api:modules/penilaian/penilaian-scoring.service.ts:573` (+5) |
| `SR_IDENTITY_REQUIRED` | `api:modules/penilaian/penilaian-analytics.service.ts:674`, `api:modules/penilaian/penilaian-analytics.service.ts:680` |
| `SR_PERIOD_NOT_FOUND` | `api:modules/penilaian/penilaian-periods.service.ts:142`, `api:modules/penilaian/penilaian-periods.service.ts:239`, `api:modules/penilaian/penilaian-scoring.service.ts:74` |
| `SR_REQUIRED` | `api:modules/penilaian/forms/forms.service.ts:906`, `api:modules/penilaian/forms/forms.service.ts:908` |
| `TARGET_NOT_IN_EVENT_ROSTER` | `api:modules/penilaian/penilaian-scoring.service.ts:628` |
| `TARGET_SR_NOT_IN_PERIOD_ROSTER` | `api:modules/penilaian/penilaian-points.service.ts:111`, `api:modules/penilaian/penilaian-points.service.ts:306`, `api:modules/penilaian/penilaian-scoring.service.ts:818` (+1) |

---

## 9. Daftar Endpoint tRPC (diambil dari kode)

**`penilaian.*`** — `packages/api/src/modules/penilaian/penilaian.router.ts`

- query (`protectedProcedure`): `myCapabilities`, `srTenureOptions`, `listPeriods`, `candidateEvents`, `myEventTasks`, `eventEvaluationTask`, `myDepartmentTasks`, `listSheetSources`, `listCommentsForModeration`, `ownAnonymousComments`, `annualRecap`, `listGformImports`, `attendancePointsSummary`, `monitoring`, `completenessStatus`, `listCorrectableScores`, `recapList`, `memberDetail`, `ownRecap`, `analytics`, `exportRecapCsv`, `dashboardSummary`, `auditHistory`
- mutation (`protectedProcedure`): `createPeriod`, `generateQuarterlyPeriods`, `updatePeriodConfig`, `setActivePeriod`, `configurePeriodEvent`, `submitEventScore`, `submitDepartmentScore`, `upsertManualScore`, `upsertSheetSource`, `deleteSheetSource`, `previewSheetSource`, `syncSheetSource`, `moderateComment`, `previewGformImport`, `confirmGformImport`, `recordAttendanceFallback`, `finalizePeriod`, `openRevision`, `correctScore`

**`penilaian.forms.*`** — `packages/api/src/modules/penilaian/forms/forms.router.ts`

- query (`protectedProcedure`): `list`, `get`, `results`, `targetResult`, `myOpenForms`, `myTask`
- mutation (`protectedProcedure`): `create`, `update`, `saveQuestions`, `publish`, `close`, `remove`, `excludeResponse`, `restoreResponse`, `submit`

**`penilaianPublicForm.*`** — `packages/api/src/modules/penilaian/forms/forms.router.ts`

- query (`publicProcedure`): `get`, `targets`
- mutation (`publicProcedure`): `submit`

---

## 10. Cara Mengerjakan Modul Ini

**Letak kode**

- Skema DB: `packages/db/src/schema/penilaian.ts`
- Logika API: `packages/api/src/modules/penilaian/`
- UI: `apps/web/src/features/penilaian/`

**Urutan perubahan**

1. Ubah skema, lalu `pnpm db:generate` dan tinjau SQL-nya. Jangan mengedit migrasi yang sudah pernah diterapkan. Terapkan ke DB lokal dengan `pnpm db:migrate:local`.
2. Ubah policy/service di API (otorisasi wajib di server), lalu router.
3. Ubah UI di folder feature; ikuti `docs/design-system.md`.
4. Verifikasi: tes di bawah, `pnpm check-types`, `pnpm build`. Hati-hati: `pnpm check` menulis ulang file (`biome --write`).

**Migrasi yang membuat/mengubah tabel modul ini** (`packages/db/src/migrations/`)

- `20261127112641_penilaian_foundation`
- `20261129155252_evaluation_forms`
- `20261208042758_penilaian_automated_evaluation_foundation`
- `20261222034518_flexible_gform_scores`
- `20261222040101_committee_position_bonus`

**Tes unit/UI**

```bash
bun --no-env-file test apps/web/src/features/penilaian/forms/forms-ui.test.ts apps/web/src/features/penilaian/penilaian-target-list.test.ts apps/web/src/features/penilaian/penilaian-ui.test.ts packages/api/src/modules/penilaian/forms/forms.test.ts packages/api/src/modules/penilaian/penilaian-analytics.test.ts packages/api/src/modules/penilaian/penilaian-import.test.ts packages/api/src/modules/penilaian/penilaian-monitoring.test.ts packages/api/src/modules/penilaian/penilaian-periods.test.ts packages/api/src/modules/penilaian/penilaian-points.test.ts packages/api/src/modules/penilaian/penilaian-policy.test.ts packages/api/src/modules/penilaian/penilaian-recap.test.ts packages/api/src/modules/penilaian/penilaian-scoring.test.ts packages/api/src/modules/penilaian/penilaian-sheets.test.ts packages/db/src/schema/penilaian.test.ts
```

**Tes integrasi** (butuh Postgres uji lokal; baca `docs/setup.md` dulu, jangan arahkan ke DB remote)

- `packages/api/src/modules/penilaian/tests/integration/forms.integration.test.ts`
- `packages/api/src/modules/penilaian/tests/integration/penilaian.integration.test.ts`

**Dokumen terkait:** `docs/setup.md`, `docs/architecture.md`, `docs/module-data-ownership.md`, dan PRD di folder ini (PRD = rencana; dokumen ini = yang terimplementasi).

## Kunci otomatis dan koreksi poin (A-11 Tahap 5, 22 Des 2026)

- `apps/server/src/index.ts` memanggil `reconcileEvaluationPeriods` (`packages/api/src/application/evaluation-schedule.ts`) tiap 60 detik. Aturan tanggalnya ada di `penilaian-schedule.ts`; penguncian, pengingat, dan pergantian periode aktif di `penilaian-schedule.service.ts`.
- Baris periode dikunci (`FOR UPDATE`) dan diperiksa ulang, jadi beberapa server aman berjalan bersamaan. Pengingat yang sudah diproses dicatat di `evaluation_audits` (`LOCK_REMINDER_SENT` atau `LOCK_REMINDER_SKIPPED`); penguncian sistem dicatat sebagai `PERIOD_AUTO_FINALIZED`.
- `finalized_by_user_id` kosong berarti dikunci sistem. `total_weighted_score` kosong berarti "Belum lengkap".
- `attendance.correctPoints` dan `attendance.adjustmentHistory` mengelola koreksi poin. Layarnya: Poin kehadiran › pilih SR › pilih kegiatan.
