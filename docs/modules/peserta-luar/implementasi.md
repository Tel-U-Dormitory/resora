# Implementasi: Peserta luar

Status: alur tanpa akun selesai dan dipakai layar 3.0.0. Pendaftaran mandiri untuk SR baru ada di API. Kebutuhannya ada di [PRD](prd.md).

## Cara kerja

- `packages/api/src/modules/guest-event/` mengurus kegiatan, pendaftar, tiket, dan scan. Aturan status dan haknya terkumpul di `guest-event.policy.ts`.
- Halaman `/daftar/[token]` dan `/tiket/[id]` terbuka tanpa masuk. Prosedurnya publik dan dibatasi per alamat IP.
- QR tiket berisi alamat tiketnya. Scan juga menerima kode pendek dan email, lewat fungsi yang sama.
- `packages/api/src/modules/activity/` adalah hal yang berbeda: pengaturan pendaftaran mandiri untuk kegiatan internal yang memakai [absensi](../kegiatan-absensi/prd.md).

## Keputusan teknis

- Baris kegiatan dikunci selama pendaftaran, sehingga kuota dihitung bergiliran dan tidak pernah terlampaui.
- Alamat pendaftaran memakai token acak, bukan ID kegiatan.
- Tiap browser punya tanda acak untuk mencegah pendaftaran ganda dan untuk membuka lagi tiketnya. Tanda ini bukan identitas orang.
- Batas mendaftar sengaja longgar (60 per menit per IP), karena banyak peserta memakai Wi-Fi asrama yang sama.

## Keterbatasan

- Pendaftaran mandiri untuk kegiatan internal (router `activity`) belum punya layar.
- Siapa pun yang memegang alamat tiket bisa membukanya. ID-nya acak, tetapi jangan dibagikan.
- Mengganti browser menghilangkan ingatan tiket di perangkat itu. SR tetap bisa mencari lewat email atau kode.

## Mengubah dan menguji

- Jalankan tesnya langsung. Tes integrasinya butuh [database uji](../../perintah.md#tes-integrasi):

  ```bash
  bun --no-env-file test packages/api/src/modules/guest-event packages/api/src/modules/activity
  ```

<!-- OTOMATIS:MULAI -->
## Isi kode

Diisi `pnpm run context`. Jangan disunting tangan.

### Halaman

- `/daftar/[token]`
- `/peserta-luar`
- `/peserta-luar/[id]`
- `/tiket/[id]`

### Prosedur tRPC

| Router | Membaca | Mengubah |
| --- | --- | --- |
| `guestEvent` | `list`, `access`, `publicEvent`, `ticket` | `save`, `setRegistration`, `cancelEvent`, `addGuest`, `scan`, `correctAttendance`, `removeGuest`, `register`, `cancelTicket` |
| `activity` | tidak ada | `register`, `create`, `configure` |

Belum dipakai layar: `activity.register`, `activity.create`, `activity.configure`.

### Tabel database

`activity_registration_configs`, `activity_registrations`, `activity_registration_sessions`, `guest_events`, `guest_participants`, `guest_participant_audits`

### Kode galat

| Kode dari server | Kalimat di layar |
| --- | --- |
| `ALREADY_REGISTERED` | pesan umum layarnya |
| `CAPACITY_BELOW_REGISTRATIONS` | pesan umum layarnya |
| `CONFIRMATION_REQUIRES_LIMITED_CAPACITY` | pesan umum layarnya |
| `EMAIL_SUDAH_ADA` | Email ini sudah terdaftar di kegiatan ini. Buka tiketnya dari perangkat yang kamu pakai mendaftar, atau minta tautannya ke panitia. |
| `KUOTA_KURANG` | Kuotanya lebih kecil dari jumlah yang sudah mendaftar. |
| `LAPORAN_BERUBAH` | Ada yang baru mengubah datanya. Muat ulang, lalu coba lagi, ya. |
| `LAPORAN_BUKAN_HAK` | Akunmu belum punya akses untuk ini. |
| `LAPORAN_TIDAK_ADA` | Datanya nggak ketemu atau sudah dihapus. Muat ulang halaman, ya. |
| `PENDAFTARAN_PENUH` | Yah, kuotanya baru saja penuh. |
| `PENDAFTARAN_TUTUP` | Pendaftarannya sudah ditutup. |
| `PERANGKAT_SUDAH_DAFTAR` | Perangkat ini sudah dipakai mendaftar di kegiatan ini. Minta panitia menambahkan orang lain. |
| `PESERTA_DI_DAFTAR` | Email atau NIM ini sudah terdaftar. Cari orangnya di daftar peserta. |
| `PESERTA_SUDAH_ADA` | NIM atau nomor identitas ini sudah terdaftar di kegiatan ini. |
| `REGISTRATION_FULL` | pesan umum layarnya |
| `REGISTRATION_NOT_AUTHORIZED` | pesan umum layarnya |
| `SCAN_BUKAN_HARINYA` | Scan hanya bisa pada hari kegiatan. |

### Berkas dan isinya

**`apps/web/src/features/activity`**

| Berkas | Yang diekspor |
| --- | --- |
| `atur.tsx` | `FormulirAcara`, `TambahPeserta` |
| `bagian.tsx` | `STATUS`, `jam`, `hari`, `hariJam`, `jadwal`, `tautan`, `salin`, `GambarQr`, dan 1 lagi |
| `halaman-daftar.tsx` | `HalamanDaftar` |
| `halaman-peserta-luar.tsx` | `HalamanPesertaLuar` |
| `halaman-tiket.tsx` | `HalamanTiket` |
| `isian.tsx` | `EMAIL`, `periksaPeserta`, `IsianPeserta` |
| `public.ts` | meneruskan ekspor atau tipe saja |
| `publik.tsx` | `HalamanPublik`, `WaktuKegiatan`, `tandaPerangkat` |
| `scan.tsx` | `useScanTamu`, `PanelScanTamu`, `LembarKodeTiket` |

**`packages/api/src/application`**

| Berkas | Yang diekspor |
| --- | --- |
| `activity-participants.ts` | `registerParticipant`, `isEligibleInternalParticipant`, `canSelfRegister`, `selfRegisterForEvent` |
| `activity-registration.ts` | `registrationDepartment`, `createRegistrationEvent`, `scopedConfig`, `configureEventRegistration` |

**`packages/api/src/modules/activity`**

| Berkas | Yang diekspor |
| --- | --- |
| `activity.contracts.ts` | `registrationConfigSchema` |
| `activity.public.ts` | `createRegistrationConfig`, `readRegistrationConfig`, `updateRegistrationConfig` |
| `participant-registrations.ts` | `registrationCapacity`, `readOwnRegistration`, `insertParticipantRegistration` |
| `registration-facts.ts` | `evaluateRegistrationFacts` |

**`packages/api/src/modules/guest-event`**

| Berkas | Yang diekspor |
| --- | --- |
| `guest-event.contracts.ts` | `SCAN_METHODS`, `guestIdSchema`, `guestReasonSchema`, `publicEventSchema`, `registerGuestSchema`, `addGuestSchema`, `saveGuestEventSchema`, `setRegistrationSchema`, dan 2 lagi |
| `guest-event.policy.ts` | `canCreateGuestEvent`, `canManageGuestEvent`, `registrationStatus`, `isEventDay`, `isPastEvent`, `canCancelTicket`, `readTicketQuery` |
| `guest-event.public.ts` | `readGuestAggregate` |
| `guest-event.router.ts` | `guestEventRouter` |
| `guest-event.service.ts` | `listGuestEvents`, `readGuestEventAccess`, `saveGuestEvent`, `setRegistration`, `cancelGuestEvent`, `addGuest`, `scanGuest`, `correctAttendance`, dan 5 lagi |

**`packages/api/src/transport`**

| Berkas | Yang diekspor |
| --- | --- |
| `activity.router.ts` | `activityRouter` |

### Tes

- `packages/api/src/modules/activity/activity.test.ts`
- `packages/api/src/modules/activity/tests/integration/activity.integration.test.ts`
- `packages/api/src/modules/guest-event/tests/integration/guest-event.integration.test.ts`
<!-- OTOMATIS:SELESAI -->
