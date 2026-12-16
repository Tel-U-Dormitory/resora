# Implementasi Modul `identity` (Autentikasi, Akun, RBAC & Periode SR)

> **Phase 0 checkpoint (16 December 2026).** The protected policy derives password rotation from `requiresPasswordChange()`: administrator-reset gates apply regardless of actor, while initial-password flags gate SYSTEM_ADMIN, DITMAWA and explicitly privileged SUPERADMIN. The first-login history below retains its original phase scope. Identity QR lookup rechecks active eligibility. The dated notes below retain their original scope.

> **Status:** Terimplementasi penuh pada `resora-v2` (diupgrade dari `resora` v1).  
> **Lingkup:** Autentikasi Better Auth, manajemen akun (`SR`, `DT`, `DITMAWA`, `SYSTEM_ADMIN`), periode kepengurusan (`sr_periods`), hak akses delegasi (`user_permission_grants`), dan audit akun/reset password.

---

## 1. Upgrade dari RESORA v1 & Penambahan Stack

RESORA v1 tidak kompatibel langsung karena `resora-v2` memisahkan batas modul (`ADR 0006`) dan memperluas model aktor serta izin:

| Aspek | RESORA v1 | RESORA v2 (Terimplementasi) |
| --- | --- | --- |
| **Aktor (`actor_type`)** | `SR`, `MAHASISWA`, `ASUS`, `DITMAWA`, `SYSTEM_ADMIN` | Ditambah `DT` dan integrasi `getDtAccessStatus` di `packages/auth` |
| **Delegasi izin (`user_permission_grants`)** | Hanya `ATTENDANCE_MANUAL_MANAGE` | Ditambah `CLEAN_DORM_PERIOD_MANAGE` & `EVALUATION_MANUAL_MANAGE` |
| **Akun Ditmawa** | Belum ada UI/endpoint khusus | Endpoint `createDitmawaAccount`, `resetDitmawaPassword`, route `/admin/users/ditmawa` |
| **Session capability flags** | Terbatas event/attendance | Ditambah `canManageDt`, `canManageCms`, `canSubmitAspiration`, `canManageAspiration`, `canAccessDailyLog`, `canWriteDailyLog`, `canOverseeDailyLog`, `canAccessPenilaianWorkspace` |
| **UI & Framework** | Next `16.4.3`, shell lama | Next `16.4.6`, React `19.2.8`, Mobile-native shell (`AppNavigation`, `WorkspaceNav`, `BottomSheet`) |

---

## 2. Artefak yang Dibuat

Daftar file sumber (tanpa file tes), diambil dari repository. Path dikelompokkan per folder.

**Skema database**

- `packages/db/src/schema/`: `auth.ts`, `identity.ts`, `password-reset.ts`

**API (logika domain)**

- `packages/api/src/modules/identity/`: `account-permissions.ts`, `identity-policy.ts`, `identity-provisioning.public.ts`, `identity.public.ts`, `identity.router.ts`, `permission-catalog.ts`
- `packages/api/src/modules/identity/accounts/`: `account-admin.schema.ts`, `account-admin.ts`, `account-ditmawa.ts`, `account-period.schema.ts`, `account-period.ts`
- `packages/api/src/modules/identity/provisioning/`: `provisioning-credentials.ts`, `provisioning-csv.ts`, `sr-account.ts`, `sr-provisioning.ts`, `system-admin-bootstrap.ts`

**API (lintas modul, transport, auth)**

- `packages/auth/src/`: `index.ts`, `password-change-request.ts`, `password-recovery.ts`, `password-reset-mail.ts`, `sr-access.ts`

**Server HTTP**

- `apps/server/src/`: `database-backup.ts`

**Halaman & route Next.js**

- `apps/web/src/app/(authenticated)/admin/periods/`: `layout.tsx`, `page.tsx`
- `apps/web/src/app/(authenticated)/admin/users/ditmawa/`: `page.tsx`
- `apps/web/src/app/(authenticated)/admin/users/`: `layout.tsx`, `page.tsx`
- `apps/web/src/app/(authenticated)/admin/users/new/`: `page.tsx`
- `apps/web/src/app/(authenticated)/profile/`: `page.tsx`
- `apps/web/src/app/api/evaluator/session/`: `route.ts`
- `apps/web/src/app/change-password/`: `page.tsx`
- `apps/web/src/app/forgot-password/`: `page.tsx`
- `apps/web/src/app/login/`: `page.tsx`
- `apps/web/src/app/reset-password/`: `page.tsx`

**Komponen UI**

- `apps/web/src/features/identity/accounts/`: `account-actions.tsx`, `account-create-form.tsx`, `account-dt-panel.tsx`, `account-list.tsx`, `account-modal.tsx`, `account-password-reset.tsx`, `account-status.ts`, `database-backup.tsx`, `ditmawa-account-form.tsx`
- `apps/web/src/features/identity/auth/`: `app-version.ts`, `login-form.tsx`, `password-change-form.tsx`, `password-recovery-form.tsx`
- `apps/web/src/features/identity/evaluator/`: `evaluator-bar.tsx`, `evaluator-config.ts`
- `apps/web/src/features/identity/periods/`: `account-period-manager.tsx`, `period-workspace.tsx`
- `apps/web/src/features/identity/permissions/`: `account-permissions-dialog.tsx`
- `apps/web/src/features/identity/profile/`: `sr-profile.tsx`, `user-menu.tsx`
- `apps/web/src/features/identity/`: `public.ts`, `server.ts`
- `apps/web/src/features/identity/server/`: `server-session.ts`, `sr-dashboard.tsx`

### QR identitas SR/DT

- **Siapa:** hanya akun `SR` dan `DT`. Menu **QR identitas** ada di Profil → tab Akun, dibuka sebagai modal/sheet (`features/identity/card/identity-qr-panel.tsx`) dengan aksi Unduh QR, Salin link, Lihat hasil scan. Ditmawa/SYSTEM_ADMIN tidak mendapat QR (`IDENTITY_CARD_SR_DT_ONLY`).
- **Token permanen (bisa dicetak):** `<userId>.<HMAC-SHA256 terpotong>` dengan kunci `BETTER_AUTH_SECRET`; tidak disimpan di database, tanpa migrasi (`api:modules/identity/identity-card.ts`). Merotasi `BETTER_AUTH_SECRET` membuat semua QR tercetak tidak berlaku. QR satu orang tidak bisa dicabut terpisah; status selalu dihitung ulang saat scan.
- **Endpoint:** `identity.identityCard` (protected) mengembalikan `path` + gambar QR (PNG data URL). URL web absolut hanya ditanam di gambar QR, tidak dikirim sebagai teks, karena `CORS_ORIGIN` ditandai sensitif oleh pemindai kebocoran config. `identity.publicIdentityCard` (public, tanpa login) dipakai halaman `/i/<token>` (noindex).
- **Isi hasil scan:** SR aktif (akun aktif + periode SR mencakup hari ini, WIB) → nama, role, jabatan · departemen, gedung, periode. DT aktif (`getDtAccessStatus` = `ACTIVE`) → nama, role, gedung, periode, program kerja. SR/DT tidak aktif → hanya nama, role, status **Tidak aktif**. Token salah/aktor lain → **QR tidak valid** (`IDENTITY_CARD_INVALID`, 404). Belum ada rate limit khusus; token 132-bit tidak dapat ditebak.

### Backup database (SUPERADMIN)

UI `features/identity/accounts/database-backup.tsx` memanggil `POST /api/admin/database-backup` (`apps/server/src/app.ts`, logika di `apps/server/src/database-backup.ts`). Bukan SUPERADMIN → `403 SUPERADMIN_REQUIRED`. Kode error: `BACKUP_BUSY`, `BACKUP_UNAVAILABLE`; batas ukuran 128 MiB. Hanya database primary lokal yang dipilih secara eksplisit yang bisa diekspor. Tes: `pnpm test:backup`.

---

## 3. Dependensi & Library

Diambil dari pernyataan `import` pada file di bagian 2; versi dari `package.json` / katalog pnpm.

| Library eksternal | Versi | Kegunaan | Dipakai di |
| --- | --- | --- | --- |
| `@better-auth/drizzle-adapter` | 1.7.7 | adapter DB Better Auth | packages/auth |
| `@tanstack/react-query` | ^5.102.8 | cache & state server di UI | apps/web |
| `@trpc/client` | ^11.18.0 | klien API | apps/web |
| `@trpc/server` | ^11.18.0 | router API | apps/web, packages/api |
| `better-auth` | 1.7.7 | autentikasi & sesi | packages/auth |
| `drizzle-orm` | 1.0.0-rc.4 | ORM & skema PostgreSQL | packages/api, packages/auth, packages/db |
| `lucide-react` | ^1.41.0 | ikon | apps/web |
| `next` | 16.4.6 | framework web | apps/web |
| `next-themes` | ^0.4.6 | tema terang/gelap | apps/web |
| `nodemailer` | 10.1.7 | kirim email SMTP | packages/auth |
| `react` | ^19.2.8 | UI | apps/web |
| `sonner` | ^2.0.8 | notifikasi toast | apps/web |
| `zod` | ^4.5.4 | validasi input | apps/web, packages/api, packages/auth |

- **Paket internal:** `@resora/api`, `@resora/auth`, `@resora/db`, `@resora/ui`
- **Bawaan Node:** `node:child_process`, `node:crypto`, `node:fs`, `node:fs/promises`, `node:net`, `node:os`, `node:path`, `node:stream`, `node:stream/promises`, `node:tls`, `node:util`

---

## 4. Alur UI/UX & Desain

1. **Alur Login & Rotasi Password:**
   - Pengguna masuk via `/login` (`username` NIM/admin + `password` melalui `/api/auth/sign-in/username`).
   - Jika `requiresPasswordChange` bernilai `true` (`SYSTEM_ADMIN`, `DITMAWA`, `SUPERADMIN` login pertama, atau flag `passwordResetRequired`), layout terautentikasi otomatis mengarahkan ke `/change-password` sebelum fitur lain terbuka.
   - Lupa password melalui `/forgot-password` -> token email SMTP / link manual admin -> `/reset-password`.
2. **Navigasi Autentikasi & Shell (`apps/web/src/config/navigation.ts`):**
   - Desktop: `WorkspaceNav` (rail ikon 72px + panel menu per grup: `Umum`, `Senior Resident`, `Departemen · ...`, `Administrasi`, `Segera hadir`).
   - Mobile/Tablet: `AppNavigation` (floating pill bar `Beranda`, `Inbox`/`Portal DT`, `Profil`, `Apps` bottom sheet + tombol bulat `Scan QR` untuk SR/DT; Ditmawa menyembunyikan `Inbox` dan `Scan QR`).
3. **Panel Administrasi (`/admin/users`, `/admin/periods`):**
   - Kelola akun SR (buat, ubah departemen/jabatan/gedung, arsipkan, reset password sementara), tab Akun DT, buat/reset akun Ditmawa (`/admin/users/ditmawa`), dialog delegasi izin (`Kelola Hak Akses`), kelola periode (`sr_periods`), serta backup database.

---

## 5. ERD Modul `identity`

Dibuat langsung dari skema Drizzle: 16 tabel, semua kolom dan foreign key.  Check constraint dan trigger ada di file skema serta migrasi.

```mermaid
erDiagram
    user ||--o{ account : "user_id"
    user ||--o{ session : "user_id"
    user |o--o{ account_audit_logs : "actor_user_id"
    user ||--o{ account_audit_logs : "target_user_id"
    sr_profiles ||--o{ sr_period_memberships : "user_id"
    sr_periods ||--o{ sr_period_memberships : "period_id"
    user_profiles ||--o| sr_profiles : "user_id"
    departments ||--o{ sr_profiles : "department_code"
    positions ||--o{ sr_profiles : "position_code"
    buildings ||--o{ sr_profiles : "building_id"
    user ||--o{ system_privileges : "user_id"
    user |o--o{ system_privileges : "granted_by_user_id"
    user ||--o{ user_permission_grants : "user_id"
    user ||--o{ user_permission_grants : "granted_by_user_id"
    user |o--o{ user_permission_grants : "revoked_by_user_id"
    user ||--o| user_profiles : "user_id"
    user |o--o{ password_reset_audit : "user_id"
    account {
        text id PK
        text account_id
        text provider_id
        text user_id FK
        text access_token "nullable"
        text refresh_token "nullable"
        text id_token "nullable"
        timestamp access_token_expires_at "nullable"
        timestamp refresh_token_expires_at "nullable"
        text scope "nullable"
        text password "nullable"
        timestamp created_at
        timestamp updated_at
    }
    rate_limit {
        text id PK
        text key UK
        integer count
        bigint last_request
    }
    session {
        text id PK
        timestamp expires_at
        text token UK
        timestamp created_at
        timestamp updated_at
        text ip_address "nullable"
        text user_agent "nullable"
        text user_id FK
    }
    user {
        text id PK
        text name
        text email UK
        boolean email_verified
        text image "nullable"
        text username UK "nullable"
        text display_username "nullable"
        timestamp created_at
        timestamp updated_at
    }
    verification {
        text id PK
        text identifier
        text value
        timestamp expires_at
        timestamp created_at
        timestamp updated_at
    }
    account_audit_logs {
        uuid id PK
        text actor_user_id FK "nullable"
        text target_user_id FK
        text action
        jsonb details "nullable"
        timestamptz created_at
    }
    buildings {
        uuid id PK
        text code UK
        text name
        boolean is_active
    }
    departments {
        text code PK
        text name
        boolean is_active
    }
    positions {
        text code PK
        text name
        boolean is_active
    }
    sr_period_memberships {
        text user_id PK,FK
        uuid period_id PK,FK
        timestamptz created_at
    }
    sr_periods {
        uuid id PK
        text name UK
        date starts_on
        date ends_on
        timestamptz created_at
        timestamptz updated_at
    }
    sr_profiles {
        text user_id PK,FK
        text department_code FK
        text position_code FK
        uuid building_id FK
        timestamptz created_at
        timestamptz updated_at
    }
    system_privileges {
        text user_id PK,FK
        system_privilege privilege_code PK
        timestamptz granted_at
        text granted_by_user_id FK "nullable"
    }
    user_permission_grants {
        text user_id PK,FK
        text permission_code PK
        text granted_by_user_id FK
        timestamptz granted_at
        text revoked_by_user_id FK "nullable"
        timestamptz revoked_at "nullable"
    }
    user_profiles {
        text user_id PK,FK
        actor_type actor
        boolean is_active
        boolean must_change_password
        boolean password_reset_required
        timestamptz created_at
        timestamptz updated_at
    }
    password_reset_audit {
        uuid id PK
        uuid request_id "nullable"
        text user_id FK "nullable"
        text target_email
        text event_type
        text source
        inet request_ip "nullable"
        timestamptz created_at
        text error_code "nullable"
    }
```

---

## 6. Use Case Diagram

```mermaid
flowchart LR
    Guest(["Belum login"])
    User(["Pengguna terautentikasi"])
    Admin(["SUPERADMIN"])

    U1["Login (/login)"]
    U2["Lupa & reset password"]
    U3["Wajib ganti password (/change-password)"]
    U4["Lihat profil (/profile)"]
    U5["Kelola akun SR & Ditmawa"]
    U6["Kelola periode SR"]
    U7["Beri/cabut izin delegasi"]
    U8["Unduh backup database"]

    Guest --> U1
    Guest --> U2
    User --> U3
    User --> U4
    Admin --> U5
    Admin --> U6
    Admin --> U7
    Admin --> U8
```

SUPERADMIN = privilege aktif pada akun `SYSTEM_ADMIN` atau SR dengan penugasan sah, dan sudah tidak wajib ganti password (`hasSuperadminPrivilege`).

---

## 7. Class Diagram

> Catatan: kotak non-Router pada diagram mewakili **file/modul TypeScript** berisi fungsi, bukan `class` sungguhan.

```mermaid
classDiagram
    class IdentityRouter {
        +session()
        +profile()
        +listAccounts()
        +createAccount()
        +updateAccount()
        +archiveAccount()
        +resetAccountPassword()
        +createDitmawaAccount()
        +resetDitmawaPassword()
        +permissionCatalog()
        +accountPermissions()
        +setAccountPermission()
        +listPeriods()
        +createPeriod()
        +extendPeriod()
        +assignPeriod()
    }
    class SrAccessService {
        +getActiveIdentity(db, userId)
        +getActiveSr(db, userId)
        +requiresPasswordChange(profile, privileges)
        +getSrTenureStatus(db, userId)
        +getDtAccessStatus(db, userId)
    }
    class IdentityPolicy {
        +hasSuperadminPrivilege()
        +canManageDt()
        +canManageCms()
        +canWriteDailyLog()
        +canManageAspiration()
    }
    class AccountAdminService {
        +createAccount()
        +maintainAccount()
        +listAccounts()
        +resetAccountPassword()
        +createDitmawaAccount()
        +setAccountPermission()
    }
    IdentityRouter --> IdentityPolicy : authorizes
    IdentityRouter --> AccountAdminService : delegates
    AccountAdminService --> SrAccessService : verifies live state
```

---

## 8. Panduan Troubleshooting ("Kalo Kenapa-napa Harus Apa")

| Gejala / Masalah | Kemungkinan Penyebab | Langkah Penanganan |
| --- | --- | --- |
| Login gagal `503 AUTH_UNAVAILABLE` | Error internal pada layanan auth (respons 5xx dibungkus di `apps/server/src/app.ts`), paling sering PostgreSQL tidak terjangkau | Pastikan Postgres jalan dan `DATABASE_URL` pada environment server mengarah ke host/port yang benar; lihat log server dan `docs/setup.md`. |
| User selalu diarahkan ke `/change-password` | `must_change_password = true` atau `password_reset_required = true` | Selesaikan form `/change-password`; jika terkunci, reset password lewat admin di `/admin/users`. |
| SR tidak bisa akses fitur meski sudah aktif | Tidak punya baris `sr_period_memberships` pada periode `sr_periods` yang berlaku hari ini (WIB) | Buka `/admin/periods` dan assign SR ke periode aktif, atau perpanjang `ends_on`. |
| Menu admin `/admin/users` ditolak (`FORBIDDEN`) | Akun tidak memiliki baris aktif di `system_privileges` (`SUPERADMIN`) | Verifikasi tabel `system_privileges` atau jalankan bootstrap admin (`system-admin-bootstrap.ts`). |

### Kode error yang dilempar server

Cari kode yang muncul di respons/log, lalu buka lokasinya untuk melihat syarat yang gagal. `api:` = `packages/api/src/`, `auth:` = `packages/auth/src/`, `server:` = `apps/server/src/`. Nomor baris sesuai kondisi saat dokumen dibuat.

| Kode | Dilempar di |
| --- | --- |
| `ACCOUNT_CREATE_OUTCOME_UNCONFIRMED` | `api:modules/identity/accounts/account-admin.ts:264`, `api:modules/identity/accounts/account-ditmawa.ts:123` |
| `ACCOUNT_NOT_FOUND` | `api:modules/identity/account-permissions.ts:55` |
| `AUTH_ACCOUNT_CREATION_FAILED` | `api:modules/identity/accounts/account-ditmawa.ts:81`, `api:modules/identity/accounts/account-ditmawa.ts:88`, `api:modules/identity/identity.public.ts:545` (+6) |
| `Akun Dorm Team Anda tidak aktif. Hubungi Departemen Adaptif.` | `auth:index.ts:211` |
| `Authentication required` | `api:modules/identity/identity.router.ts:147`, `api:modules/identity/identity.router.ts:204`, `auth:index.ts:294` (+3) |
| `BACKUP_BUSY` | `server:database-backup.ts:15`, `server:database-backup.ts:142` |
| `BACKUP_UNAVAILABLE` | `server:database-backup.ts:46`, `server:database-backup.ts:80`, `server:database-backup.ts:92` (+5) |
| `BOOTSTRAP_FAILED_NO_ACCOUNT_COMMITTED` | `api:modules/identity/provisioning/system-admin-bootstrap.ts:328` |
| `BOOTSTRAP_OUTCOME_UNCONFIRMED_VERIFY_IDENTITY_AND_EXPORT_BEFORE_RETRY` | `api:modules/identity/provisioning/system-admin-bootstrap.ts:325` |
| `BOOTSTRAP_SCHEMA_PREREQUISITES_MISMATCH` | `api:modules/identity/provisioning/system-admin-bootstrap.ts:204` |
| `CREDENTIAL_EXPORT_FAILED` | `api:modules/identity/provisioning/provisioning-credentials.ts:179` |
| `Choose a different password` | `auth:index.ts:325` |
| `DATABASE_IDENTITY_MISMATCH` | `api:modules/identity/provisioning/system-admin-bootstrap.ts:169` |
| `DEDICATED_SYSTEM_ADMIN_ALREADY_EXISTS_VERIFY_DO_NOT_RETRY` | `api:modules/identity/provisioning/system-admin-bootstrap.ts:239` |
| `DITMAWA_ACCOUNT_NOT_FOUND` | `api:modules/identity/accounts/account-ditmawa.ts:152` |
| `DT_ACCOUNT_NOT_FOUND` | `api:modules/identity/identity.public.ts:645`, `api:modules/identity/identity.public.ts:659`, `api:modules/identity/identity.public.ts:721` |
| `DT_MEMBERSHIP_EXPIRED` | `auth:index.ts:198` |
| `DT_MEMBERSHIP_INACTIVE` | `auth:index.ts:209` |
| `DT_MEMBERSHIP_NOT_ACTIVE` | `auth:index.ts:203` |
| `DUPLICATE_CSV_IDENTITY` | `api:modules/identity/provisioning/provisioning-csv.ts:129` |
| `Data akun DT sudah berubah. Perbarui data sebelum mencoba lagi.` | `api:modules/identity/identity.public.ts:651` |
| `Data akun sudah berubah. Perbarui data sebelum mencoba lagi.` | `api:modules/identity/accounts/account-admin.ts:363` |
| `EMAIL_EXISTS` | `api:modules/identity/accounts/account-admin.ts:203`, `api:modules/identity/accounts/account-admin.ts:412`, `api:modules/identity/accounts/account-admin.ts:463` (+2) |
| `EMPTY_CSV_IMPORT` | `api:modules/identity/provisioning/provisioning-csv.ts:115` |
| `EXISTING_ACCOUNT_CONFLICT` | `api:modules/identity/provisioning/sr-provisioning.ts:200` |
| `EXISTING_SUPERADMIN_GRANT_REQUIRES_REVIEW` | `api:modules/identity/provisioning/system-admin-bootstrap.ts:246` |
| `EXPLICIT_PRODUCTION_DIRECT_OR_SESSION_TARGET_REQUIRED` | `api:modules/identity/provisioning/system-admin-bootstrap.ts:80` |
| `EXPLICIT_TARGET_REQUIRED` | `api:modules/identity/provisioning/system-admin-bootstrap.ts:61` |
| `IMPORT_OUTCOME_UNCONFIRMED_CHECK_PRIVATE_EXPORT` | `api:modules/identity/provisioning/sr-provisioning.ts:304` |
| `INACTIVE_ORGANIZATION_REFERENCE` | `api:modules/identity/provisioning/sr-provisioning.ts:178` |
| `INVALID_CREDENTIAL_ACCOUNT` | `api:modules/identity/accounts/account-admin.ts:308`, `api:modules/identity/accounts/account-ditmawa.ts:169`, `api:modules/identity/identity.public.ts:578` |
| `INVALID_CSV_COLUMNS` | `api:modules/identity/provisioning/provisioning-csv.ts:121` |
| `INVALID_CSV_HEADER` | `api:modules/identity/provisioning/provisioning-csv.ts:114` |
| `INVALID_CSV_ROW` | `api:modules/identity/provisioning/provisioning-csv.ts:127` |
| `INVALID_CSV_SIZE_OR_CONTENT` | `api:modules/identity/provisioning/provisioning-csv.ts:55` |
| `INVALID_ORGANIZATION_ASSIGNMENT` | `api:modules/identity/accounts/account-admin.ts:161`, `api:modules/identity/accounts/account-admin.ts:385` |
| `INVALID_ORIGIN` | `auth:index.ts:231` |
| `INVALID_OR_INACTIVE_ORGANIZATION_REFERENCE` | `api:modules/identity/accounts/account-admin.ts:189`, `api:modules/identity/accounts/account-admin.ts:405` |
| `INVALID_PERIOD_DATES` | `api:modules/identity/accounts/account-period.schema.ts:12` |
| `INVALID_RESET_REDIRECT` | `auth:password-recovery.ts:158` |
| `INVALID_TOKEN` | `auth:index.ts:72`, `auth:index.ts:264`, `auth:index.ts:273` (+1) |
| `INVALID_USERNAME_OR_PASSWORD` | `auth:index.ts:215` |
| `Invalid department/position assignment` | `api:modules/identity/provisioning/provisioning-csv.ts:48` |
| `Invalid reset redirect` | `auth:password-recovery.ts:159` |
| `Invalid token` | `auth:index.ts:73`, `auth:index.ts:265`, `auth:index.ts:274` (+1) |
| `Invalid username or password` | `auth:index.ts:216` |
| `Jika email terdaftar, tautan reset password akan dikirimkan.` | `auth:password-recovery.ts:37` |
| `Keanggotaan Dorm Team Anda belum aktif. Hubungi Departemen Adaptif.` | `auth:index.ts:205` |
| `LOCAL_DATABASE_IDENTITY_MISMATCH` | `api:modules/identity/provisioning/system-admin-bootstrap.ts:176` |
| `LOCAL_SCRATCH_TARGET_MISMATCH` | `api:modules/identity/provisioning/sr-provisioning.ts:85` |
| `LOCAL_SCRATCH_TARGET_REQUIRED` | `api:modules/identity/provisioning/sr-provisioning.ts:53`, `api:modules/identity/provisioning/sr-provisioning.ts:62` |
| `LOCAL_TARGET_MISMATCH` | `api:modules/identity/provisioning/system-admin-bootstrap.ts:66` |
| `MALFORMED_CSV` | `api:modules/identity/provisioning/provisioning-csv.ts:96`, `api:modules/identity/provisioning/provisioning-csv.ts:100` |
| `MIGRATION_HISTORY_MISMATCH` | `api:modules/identity/provisioning/system-admin-bootstrap.ts:197` |
| `Masa keanggotaan Dorm Team Anda telah berakhir.` | `auth:index.ts:199` |
| `NEW_PASSWORD_REQUIRED` | `auth:index.ts:324` |
| `NIM_EXISTS` | `api:modules/identity/accounts/account-admin.ts:201`, `api:modules/identity/accounts/account-ditmawa.ts:65` |
| `NIM_OR_EMAIL_EXISTS` | `api:modules/identity/accounts/account-admin.ts:260`, `api:modules/identity/accounts/account-ditmawa.ts:120` |
| `PASSWORD_CHANGE_REQUIRED` | `auth:index.ts:302` |
| `PERIOD_MUST_EXTEND` | `api:modules/identity/accounts/account-period.ts:86` |
| `PERIOD_NAME_EXISTS` | `api:modules/identity/accounts/account-period.ts:55` |
| `PERIOD_NOT_FOUND` | `api:modules/identity/accounts/account-admin.ts:222`, `api:modules/identity/accounts/account-period.ts:82`, `api:modules/identity/accounts/account-period.ts:121` |
| `PERMISSION_ALREADY_INTRINSIC` | `api:modules/identity/account-permissions.ts:135` |
| `PERMISSION_CODE_INVALID` | `api:modules/identity/account-permissions.ts:130` |
| `PERMISSION_TARGET_INELIGIBLE` | `api:modules/identity/account-permissions.ts:140` |
| `PILOT_AUTH_ONLY` | `auth:index.ts:239` |
| `PRODUCTION_MIGRATION_ROLE_REQUIRED` | `api:modules/identity/provisioning/system-admin-bootstrap.ts:178` |
| `PRODUCTION_PROJECT_MISMATCH` | `api:modules/identity/provisioning/system-admin-bootstrap.ts:89` |
| `PRODUCTION_TLS_CONNECTION_FAILED` | `api:modules/identity/provisioning/system-admin-bootstrap.ts:111` |
| `PRODUCTION_TLS_REQUIRED` | `api:modules/identity/provisioning/system-admin-bootstrap.ts:135`, `api:modules/identity/provisioning/system-admin-bootstrap.ts:142`, `api:modules/identity/provisioning/system-admin-bootstrap.ts:146` |
| `PROVISIONING_FAILED_NO_ACCOUNTS_COMMITTED` | `api:modules/identity/provisioning/sr-provisioning.ts:312` |
| `Password change required` | `auth:index.ts:303` |
| `Periode jabatan Anda belum aktif. Hubungi administrator.` | `auth:index.ts:190` |
| `Perubahan belum dapat dipastikan. Perbarui data sebelum mencoba lagi.` | `api:modules/identity/accounts/account-admin.ts:467` |
| `Request origin is not allowed` | `auth:index.ts:232` |
| `SMTP_CONFIG` | `auth:password-reset-mail.ts:28` |
| `SMTP_SEND` | `auth:password-reset-mail.ts:70` |
| `SR_ACCOUNT_NOT_FOUND` | `api:modules/identity/accounts/account-admin.ts:290`, `api:modules/identity/accounts/account-admin.ts:357`, `api:modules/identity/accounts/account-admin.ts:379` (+1) |
| `SR_TENURE_EXPIRED` | `auth:index.ts:183` |
| `SR_TENURE_NOT_ACTIVE` | `auth:index.ts:188` |
| `SUPERADMIN_REQUIRED` | `api:modules/identity/account-permissions.ts:35`, `api:modules/identity/accounts/account-admin.ts:39`, `api:modules/identity/accounts/account-ditmawa.ts:37` (+1) |
| `TOO_MANY_CSV_RECORDS` | `api:modules/identity/provisioning/provisioning-csv.ts:66` |
| `This authentication operation is unavailable` | `auth:index.ts:240` |
| `UNKNOWN_ORGANIZATION_REFERENCE` | `api:modules/identity/provisioning/sr-provisioning.ts:175` |
| `USERNAME_OR_EMAIL_CONFLICT` | `api:modules/identity/provisioning/system-admin-bootstrap.ts:257` |
| `VERIFIED_PRODUCTION_TLS_CA_REQUIRED` | `api:modules/identity/provisioning/system-admin-bootstrap.ts:109` |

---

## 9. Daftar Endpoint tRPC (diambil dari kode)

**`identity.*`** — `packages/api/src/modules/identity/identity.router.ts`

- query (`protectedProcedure`): `permissionCatalog`, `accountPermissions`, `listPeriods`, `accountSnapshot`, `listAccounts`, `accountReferences`, `profile`
- mutation (`protectedProcedure`): `setAccountPermission`, `updateAccount`, `archiveAccount`, `createPeriod`, `extendPeriod`, `assignPeriod`, `resetAccountPassword`, `createAccount`, `createDitmawaAccount`, `resetDitmawaPassword`
- query (`publicProcedure`): `session`

---

## 10. Cara Mengerjakan Modul Ini

**Letak kode**

- Skema DB: `packages/db/src/schema/identity.ts`
- Skema DB: `packages/db/src/schema/auth.ts`
- Skema DB: `packages/db/src/schema/password-reset.ts`
- Logika API: `packages/api/src/modules/identity/`
- UI: `apps/web/src/features/identity/`

**Urutan perubahan**

1. Ubah skema, lalu `pnpm db:generate` dan tinjau SQL-nya. Jangan mengedit migrasi yang sudah pernah diterapkan. Terapkan ke DB lokal dengan `pnpm db:migrate:local`.
2. Ubah policy/service di API (otorisasi wajib di server), lalu router.
3. Ubah UI di folder feature; ikuti `docs/design-system.md`.
4. Verifikasi: tes di bawah, `pnpm check-types`, `pnpm build`. Hati-hati: `pnpm check` menulis ulang file (`biome --write`).

**Migrasi yang membuat/mengubah tabel modul ini** (`packages/db/src/migrations/`)

- `20261010093513_phase1_scaffold`
- `20261010114142_phase2a_identity`
- `20261013024827_phase8b_auth_rate_limit`
- `20261013170324_sa02_account_management`
- `20261014034514_sa03_system_admin`
- `20261019020318_admin_password_reset`
- `20261019020540_sr_tenure_periods`
- `20261019030747_sr_tenure_server_only`
- `20261019033819_admin_account_maintenance`
- `20261026122216_user_permission_grants`
- `20261130120000_clean_dorm_foundation`
- `20261208042758_penilaian_automated_evaluation_foundation`

**Tes unit/UI**

```bash
bun --no-env-file test apps/web/src/features/identity/accounts/account-list.test.ts apps/web/src/features/identity/accounts/account-status.test.ts apps/web/src/features/identity/auth/credential-forms.test.ts apps/web/src/features/identity/auth/password-recovery-form.test.ts apps/web/src/features/identity/evaluator/evaluator-config.test.ts apps/web/src/features/identity/permissions/account-permissions-dialog.test.ts packages/api/src/modules/identity/account-permissions.test.ts packages/api/src/modules/identity/accounts/account-admin.test.ts packages/api/src/modules/identity/display-names.test.ts packages/api/src/modules/identity/identity-policy.test.ts packages/api/src/modules/identity/identity-profile.test.ts packages/api/src/modules/identity/provisioning/provisioning-csv.test.ts packages/api/src/modules/identity/provisioning/system-admin-bootstrap.test.ts packages/auth/src/identity-access.test.ts packages/auth/src/identity.test.ts packages/auth/src/password-policy.test.ts packages/auth/src/password-recovery.test.ts packages/auth/src/password-reset-mail.test.ts packages/auth/src/pilot.test.ts packages/auth/src/rate-limit.test.ts packages/auth/src/session-read.test.ts packages/db/src/schema/identity.test.ts
```

**Tes integrasi** (butuh Postgres uji lokal; baca `docs/setup.md` dulu, jangan arahkan ke DB remote)

- `packages/api/src/modules/identity/accounts/tests/integration/account-lifecycle.integration.test.ts`
- `packages/api/src/modules/identity/provisioning/tests/integration/sr-provisioning.integration.test.ts`
- `packages/api/src/modules/identity/provisioning/tests/integration/system-admin.integration.test.ts`
- `packages/api/src/modules/identity/tests/integration/account-permissions.integration.test.ts`
- `packages/api/src/modules/identity/tests/integration/identity-policy.integration.test.ts`
- `packages/auth/src/password-recovery.integration.test.ts`
- `packages/auth/src/pilot.integration.test.ts`
- `packages/auth/src/rate-limit.integration.test.ts`
- `packages/db/src/schema/identity.integration.test.ts`

**Dokumen terkait:** `docs/setup.md`, `docs/architecture.md`, `docs/module-data-ownership.md`, dan PRD di folder ini (PRD = rencana; dokumen ini = yang terimplementasi).
