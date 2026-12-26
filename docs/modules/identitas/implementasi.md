# Implementasi: Akun dan identitas

Status: selesai dan dipakai layar 3.1.0. Kebutuhannya ada di [PRD](prd.md).

## Cara kerja

- **Masuk.** Better Auth (`packages/auth/src/index.ts`) mengurus sandi, sesi, dan pembatasan percobaan. Web meneruskan `/api/auth` ke server supaya cookie berada di satu alamat.
- **Tombol masuk.** `TombolMasuk` menyusut jadi lingkaran memuat, lalu jadi centang. Centang baru tampil setelah sandi diterima **dan** sesinya terbaca, kemudian halaman berpindah. Bila gagal, tombol kembali seperti semula dan galatnya muncul di atas isian.
- **Identitas aktif.** Setiap permintaan tRPC memanggil `getActiveIdentity` di `packages/auth/src/sr-access.ts`. Fungsi ini membaca aktor, penugasan, periode menjabat, dan masa tugas DT dari database, bukan dari isi sesi.
- **Hak.** `packages/api/src/modules/identity/identity-policy.ts` berisi satu fungsi per hak, misalnya `canManageCms`. Modul lain memakainya lewat `identity.public.ts`. Izin tambahan per orang ada di `packages/api/src/modules/identity/permission-catalog.ts`.
- **Hak di layar.** `apps/web/src/lib/rbac.ts` memetakan hak ke menu dan rute. Ini hanya untuk tampilan; server tetap memutuskan.
- **Nama dan peran di layar** disusun di `resolveAccess` (`apps/web/src/lib/rbac.ts`): `shortName`, `accountBadge` (jenis akun), dan `roleDetail`. Sebutan jabatan SR dan kepanjangan HCO serta RnD ada di `jabatanSr` (`apps/web/src/lib/organisasi.ts`).
- **Perubahan peka** dijalankan di `authorizedTransaction`, yang membaca ulang hak pelakunya di dalam transaksi.
- **Administrasi akun DT** ikut lewat `packages/api/src/application/accounts/`, karena memakai data modul DT.

## Keputusan teknis

- Hak dibaca di setiap permintaan, sesuai [ADR 0002](../../decisions/0002-identity-and-auth.md). Harganya satu pembacaan identitas per permintaan.
- QR identitas tidak disimpan. Isinya ID pengguna dan tanda tangan HMAC dari `BETTER_AUTH_SECRET`; statusnya dihitung saat dipindai. Halaman verifikasinya terbuka tanpa masuk.
- QR cetakan 3.0 memuat `/i/<kode>`. `next.config.ts` mengalihkannya ke `/verifikasi/<kode>`; pengalihan ini jangan dihapus.
- Penyuntingan akun membawa `expectedUpdatedAt`, sehingga perubahan orang lain tidak tertimpa.
- Sandi sementara dibuat server dan dikembalikan sekali dalam jawaban. Tidak ada tempat untuk melihatnya lagi.

## Keterbatasan

- Mengganti `BETTER_AUTH_SECRET` membatalkan semua sesi dan QR yang sudah dicetak.
- Reset lewat email mati sampai `PASSWORD_RESET_EMAIL_ENABLED=true`. Alasannya ada di [deployment](../../deployment.md#pemulihan-sandi).

## Mengubah dan menguji

- Menambah hak: buat fungsinya di `identity-policy.ts`, ekspor lewat `identity.public.ts`, pakai di service, lalu tambahkan ke `rbac.ts` dan tesnya.
- `pnpm run test:auth`, `pnpm run test:rbac`, `pnpm run test:account-lifecycle`, `pnpm run test:password-reset`, `pnpm run test:system-admin`, `pnpm run test:provision`.

<!-- OTOMATIS:MULAI -->
## Isi kode

Diisi `pnpm run context`. Jangan disunting tangan.

### Halaman

- `/admin/akun`
- `/admin/akun/[id]`
- `/login`
- `/lupa-password`
- `/masuk`
- `/reset-password`
- `/saya`
- `/tidak-berhak`
- `/verifikasi/[kode]`

### Prosedur tRPC

| Router | Membaca | Mengubah |
| --- | --- | --- |
| `identity` | `permissionCatalog`, `accountPermissions`, `listPeriods`, `accountReferences`, `myProfile`, `profilePhotos`, `verifyCard`, `session`, `listAccounts`, `account` | `setAccountPermission`, `archiveAccount`, `createPeriod`, `extendPeriod`, `assignPeriod`, `resetAccountPassword`, `createAccount`, `createDitmawaAccount`, `changePhoto`, `updateAccount` |

### Tabel database

`user`, `account`, `session`, `verification`, `user_profiles`, `sr_profiles`, `departments`, `positions`, `buildings`, `sr_periods`, `sr_period_memberships`, `system_privileges`, `user_permission_grants`, `account_audit_logs`, `password_reset_audit`, `rate_limit`

### Kode galat

| Kode dari server | Kalimat di layar |
| --- | --- |
| `ACCOUNT_CREATE_OUTCOME_UNCONFIRMED` | pesan umum layarnya |
| `ACCOUNT_NOT_FOUND` | Akun SR yang dipilih tidak ditemukan. |
| `AUTH_CONFIG_MISSING` | pesan umum layarnya |
| `EMAIL_EXISTS` | Email ini sudah dipakai akun lain. |
| `INVALID_CREDENTIAL_ACCOUNT` | Akun ini tidak bisa direset kata sandinya. |
| `INVALID_ORGANIZATION_ASSIGNMENT` | pesan umum layarnya |
| `INVALID_OR_INACTIVE_ORGANIZATION_REFERENCE` | pesan umum layarnya |
| `INVALID_PERIOD_DATES` | Tanggal selesai tidak boleh sebelum tanggal mulai. |
| `LAPORAN_BUKAN_HAK` | Akunmu belum punya akses untuk ini. |
| `NIM_EXISTS` | NIM atau username ini sudah dipakai akun lain. |
| `NIM_OR_EMAIL_EXISTS` | NIM atau email sudah terdaftar. |
| `PERIOD_MUST_EXTEND` | Pilih tanggal setelah masa sekarang berakhir. |
| `PERIOD_NAME_EXISTS` | Nama periode sudah dipakai. |
| `PERIOD_NOT_FOUND` | Periode tidak ditemukan. |
| `PERMISSION_ALREADY_INTRINSIC` | Akun ini sudah punya hak itu lewat jabatannya. |
| `PERMISSION_CODE_INVALID` | pesan umum layarnya |
| `PERMISSION_TARGET_INELIGIBLE` | Akun ini tidak memenuhi syarat untuk hak itu. |
| `SR_ACCOUNT_NOT_FOUND` | pesan umum layarnya |
| `SUPERADMIN_REQUIRED` | Hanya Superadmin yang bisa melakukan ini. |

### Berkas dan isinya

**`apps/web/src/features/accounts`**

| Berkas | Yang diekspor |
| --- | --- |
| `account-admin-page.tsx` | `AccountAdminPage` |
| `account-form.tsx` | `AccountFormSheet` |
| `credential-dialog.tsx` | `CredentialDialog` |
| `csv-import.tsx` | `parseCsv`, `CsvImportSheet` |
| `ditmawa-panel.tsx` | `DitmawaSheet` |
| `halaman-akun.tsx` | `HalamanAkun` |
| `periods-panel.tsx` | `PeriodsPanel` |
| `permissions-sheet.tsx` | `PermissionsSheet` |
| `public.ts` | meneruskan ekspor atau tipe saja |

**`apps/web/src/features/auth`**

| Berkas | Yang diekspor |
| --- | --- |
| `halaman-lupa-password.tsx` | `HalamanLupaPassword` |
| `halaman-masuk.tsx` | `HalamanMasuk` |
| `halaman-reset-password.tsx` | `HalamanResetPassword` |
| `public.ts` | meneruskan ekspor atau tipe saja |
| `tombol-masuk.tsx` | `TombolMasuk` |

**`apps/web/src/features/profile`**

| Berkas | Yang diekspor |
| --- | --- |
| `foto.tsx` | `FotoProfil`, `TombolFoto` |
| `ganti-password.tsx` | `GantiPassword` |
| `halaman-profil.tsx` | `HalamanProfil` |
| `halaman-verifikasi.tsx` | `HalamanVerifikasi` |
| `public.ts` | meneruskan ekspor atau tipe saja |
| `qr-identitas.tsx` | `WARNA`, `unduhQr`, `QrIdentitas` |

**`packages/api/src/application/accounts`**

| Berkas | Yang diekspor |
| --- | --- |
| `index.ts` | `listAccounts`, `readAccount`, `updateAccount` |

**`packages/api/src/modules/identity`**

| Berkas | Yang diekspor |
| --- | --- |
| `account-permissions.ts` | `accountPermissionsSchema`, `setAccountPermissionSchema`, `getPermissionCatalog`, `accountPermissions`, `setAccountPermission` |
| `identity-accounts.public.ts` | meneruskan ekspor atau tipe saja |
| `identity-card.ts` | `identityCardTokenSchema`, `createIdentityCardToken`, `verifyIdentityCardToken`, `jakartaToday` |
| `identity-policy.ts` | `canAccessPersonalSr`, `canAccessPersonalDt`, `canViewDtLeaderboard`, `canSubmitExcuse`, `canAccessDitmawaDashboard`, `canManageCms`, `canSubmitAspiration`, `canManageAspiration`, dan 14 lagi |
| `identity-profile.ts` | `changePhotoSchema`, `readMyProfile`, `verifyIdentityCard`, `readProfilePhotos`, `changeMyPhoto` |
| `identity-provisioning.public.ts` | meneruskan ekspor atau tipe saja |
| `identity.public.ts` | `getActiveSrDirectory`, `getActiveBuildings`, `findActiveBuildingByCode`, `readBuildingDirectory`, `getActiveBuilding`, `canManageCleanDormPeriods`, `readDtMemberScope`, `canOperateDtAttendance`, dan 22 lagi |
| `identity.router.ts` | `identityRouter` |
| `permission-catalog.ts` | `permissionCodes`, `permissionCatalog`, `applicablePermissions`, `eligibleForManualGrant`, `eligibleForEvaluationSetupGrant`, `canAdministerPermission`, `canAdministerAnyPermission`, `needsManualGrant`, dan 7 lagi |
| `profile-photo.ts` | `storeProfilePhoto` |

**`packages/api/src/modules/identity/accounts`**

| Berkas | Yang diekspor |
| --- | --- |
| `account-admin.schema.ts` | `listAccountsSchema`, `createAccountSchema`, `createDitmawaAccountSchema`, `accountIdSchema`, `updateAccountSchema`, `archiveAccountSchema` |
| `account-admin.ts` | `requireAdmin`, `accountReferences`, `listAccounts`, `readAccount`, `createAccount`, `resetAccountPassword`, `updateAccount`, `archiveAccount`, dan 1 lagi |
| `account-credentials.ts` | `requireAuthConfig`, `lockIdentityNames`, `findLoginOwners`, `endSessions`, `createLoginUser`, `issueTemporaryPassword` |
| `account-dt.ts` | `getDtAccounts`, `saveDtAccount`, `deactivateDtAccount` |
| `account-period.schema.ts` | `createPeriodSchema`, `extendPeriodSchema`, `assignPeriodSchema` |
| `account-period.ts` | `listPeriods`, `createPeriod`, `extendPeriod`, `assignPeriod` |

**`packages/api/src/modules/identity/provisioning`**

| Berkas | Yang diekspor |
| --- | --- |
| `provisioning-credentials.ts` | `prepareCredentials` |
| `provisioning-csv.ts` | `ProvisioningError`, `csvColumns`, `maxCsvBytes`, `readCsv`, `parseSrCsv`, `encodeCsv` |
| `sr-account.ts` | `createSrAccount` |
| `sr-provisioning.ts` | `localProvisioningTarget`, `verifyLocalProvisioningDatabase`, `provisionSrAccounts` |
| `system-admin-bootstrap.ts` | `systemAdminInputSchema`, `BootstrapError`, `validateBootstrapTarget`, `verifyBootstrapTls`, `verifyBootstrapDatabase`, `bootstrapSystemAdmin` |

**`packages/api/src/transport`**

| Berkas | Yang diekspor |
| --- | --- |
| `account.router.ts` | `accountRouter` |

**`packages/auth/src`**

| Berkas | Yang diekspor |
| --- | --- |
| `index.ts` | `createAuth` |
| `password-change-request.ts` | `handlePasswordChangeRequest` |
| `password-recovery.ts` | `resetRequestSchema`, `genericResetResponse`, `resetPage`, `resetRequestIp`, `recoveryEligible`, `recoveryUser`, `createPasswordRecovery` |
| `password-reset-mail.ts` | `ResetMailError`, `smtpOptions`, `resetMessage`, `sendResetMail` |
| `sr-access.ts` | `getActiveIdentity`, `getActiveSr`, `requiresPasswordChange`, `getSrTenureStatus`, `getDtAccessStatus` |

### Tes

- `packages/api/src/modules/identity/account-permissions.test.ts`
- `packages/api/src/modules/identity/accounts/account-admin.test.ts`
- `packages/api/src/modules/identity/accounts/tests/integration/account-lifecycle.integration.test.ts`
- `packages/api/src/modules/identity/display-names.test.ts`
- `packages/api/src/modules/identity/dt-access.test.ts`
- `packages/api/src/modules/identity/identity-card.test.ts`
- `packages/api/src/modules/identity/identity-policy.test.ts`
- `packages/api/src/modules/identity/identity-profile.test.ts`
- `packages/api/src/modules/identity/pic-permissions.test.ts`
- `packages/api/src/modules/identity/provisioning/provisioning-csv.test.ts`
- `packages/api/src/modules/identity/provisioning/system-admin-bootstrap.test.ts`
- `packages/api/src/modules/identity/provisioning/tests/integration/sr-provisioning.integration.test.ts`
- `packages/api/src/modules/identity/provisioning/tests/integration/system-admin.integration.test.ts`
- `packages/api/src/modules/identity/tests/integration/account-permissions.integration.test.ts`
- `packages/api/src/modules/identity/tests/integration/accounts.integration.test.ts`
- `packages/api/src/modules/identity/tests/integration/identity-policy.integration.test.ts`
- `packages/auth/src/identity-access.test.ts`
- `packages/auth/src/identity.test.ts`
- `packages/auth/src/password-policy.test.ts`
- `packages/auth/src/password-recovery.integration.test.ts`
- `packages/auth/src/password-recovery.test.ts`
- `packages/auth/src/password-reset-mail.test.ts`
- `packages/auth/src/pilot.integration.test.ts`
- `packages/auth/src/pilot.test.ts`
- `packages/auth/src/rate-limit.integration.test.ts`
- `packages/auth/src/rate-limit.test.ts`
- `packages/auth/src/session-read.test.ts`
<!-- OTOMATIS:SELESAI -->
