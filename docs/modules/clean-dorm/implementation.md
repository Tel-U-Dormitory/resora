# Implementasi Modul `clean-dorm` (Kebersihan Kamar)

> **Phase 0 checkpoint (16 December 2026).** Current schema includes target inventory, inspection drafts, finalization and private evidence uploads. The period policy recognizes `CLEAN_DORM_PERIOD_MANAGE`; the Identity grant catalog is the remaining integration gap. Administrative inventory/detail parity is tracked separately. The dated notes below retain their original scope.

> **Status:** Modul baru di `resora-v2` (tidak ada di `resora` v1).  
> **Lingkup:** Manajemen lantai & kamar gedung (default 4 lantai / 94 kamar, custom CRUD, aktivasi/nonaktivasi beserta alasan), pengelolaan periode inspeksi (`ADAPTIF` `KADEP` / `SUPERADMIN`), pengisian draf & finalisasi inspeksi (3 aspek rating 1–5), dan unggah bukti foto/video privat ke Cloudflare R2.

---

## 1. Perbandingan dengan RESORA v1 & Penambahan Stack

- **RESORA v1:** Tidak memiliki modul kebersihan kamar.
- **RESORA v2:** Menambahkan `@resora/storage` (`@aws-sdk/client-s3@3.1175.0`, `@aws-sdk/s3-request-presigner@3.1175.0`) untuk presigned PUT/GET Cloudflare R2 dan `sharp@0.35.5` untuk validasi byte/dimensi gambar di server, plus validasi header kontainer video MP4/MOV/WebM.

---

## 2. Artefak yang Dibuat

Daftar file sumber (tanpa file tes), diambil dari repository. Path dikelompokkan per folder.

**Skema database**

- `packages/db/src/schema/`: `clean-dorm.ts`

**API (logika domain)**

- `packages/api/src/modules/clean-dorm/`: `clean-dorm-oversight.ts`, `clean-dorm.contracts.ts`, `clean-dorm.policy.ts`, `clean-dorm.public.ts`, `clean-dorm.router.ts`, `clean-dorm.service.ts`, `inspection-draft.ts`, `inspection-scoring.ts`, `media-validation.ts`, `room-order.ts`

**Halaman & route Next.js**

- `apps/web/src/app/(authenticated)/kebersihan-kamar/inspeksi/[periodId]/[roomId]/`: `page.tsx`
- `apps/web/src/app/(authenticated)/kebersihan-kamar/`: `page.tsx`
- `apps/web/src/app/(authenticated)/kebersihan-kamar/periode/`: `page.tsx`

**Komponen UI**

- `apps/web/src/features/clean-dorm/`: `inspection-form.tsx`, `period-management.tsx`, `presentation.tsx`, `public.ts`, `workspace.tsx`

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

- **Paket internal:** `@resora/api`, `@resora/db`, `@resora/storage`, `@resora/ui`
- **Bawaan Node:** `node:crypto`

---

## 4. Alur UI/UX & Desain

1. **Workspace SR (`/kebersihan-kamar` — `CleanDormWorkspace`):**
   - Memilih periode inspeksi (`OPEN` terpilih otomatis) dan menampilkan progres inspeksi gedung penempatan SR.
   - Daftar kamar dikelompokkan per lantai; tiap kartu menampilkan status (`Belum diperiksa`, `Draf`, `Terkirim`) atau badge `Nonaktif · <alasan>`.
   - Toggle pill `Tampilkan nonaktif (N)` (default aktif) sejajar dengan tombol ikon `Tambah / Default` di mobile.
   - Menu titik 3 pada kartu kamar: **Nonaktifkan kamar** membuka `BottomSheet` alasan (default `"Staf"`, preset `Staf` / `Renovasi` / `Kosong` / `Gudang`, atau input bebas) dengan optimistic update & rollback otomatis jika gagal; kamar nonaktif menyediakan **Aktifkan kembali** dan **Ubah alasan nonaktif...**.
   - Sheet dari tombol `Tambah / Default` memungkinkan SR membuat 4 lantai default (`101–122`, `201–224`, `301–324`, `401–424`), menambah kamar baru, atau rename kamar.
2. **Pengelolaan Periode (`/kebersihan-kamar/periode` — `CleanDormManagement`):**
   - Diakses oleh `ADAPTIF` `KADEP`, pemegang grant `CLEAN_DORM_PERIOD_MANAGE`, atau `SUPERADMIN` (juga tampil di grup **Senior Resident** untuk `SUPERADMIN`).
   - Saat periode dibuat, hanya kamar berstatus `is_active = true` yang disalin menjadi `clean_dorm_room_targets`.
3. **Form Inspeksi (`/kebersihan-kamar/inspeksi/[periodId]/[roomId]` — `InspectionDraftForm`):**
   - Penilaian bintang 1–5 untuk **Kondisi kebersihan toilet** (`bathroom`), **Kondisi kebersihan kamar tidur** (`room`), dan **Aroma ruangan** (`odor`) + deskripsi opsional + status konflik penghuni (`Tidak`/`Iya`).
   - Unggah maks 2 foto/video per kategori, masing-masing maks 10 MiB; jika ada konflik penghuni, deskripsinya wajib (toilet & kamar tidur wajib minimal 1 media saat finalisasi). Simpan draf memakai optimistic concurrency `version`, lalu `Kirim laporan` (`finalizeInspection`) mengunci laporan permanen.

---

## 5. ERD Modul `clean-dorm`

Dibuat langsung dari skema Drizzle: 7 tabel, semua kolom dan foreign key. Entitas tanpa kolom (`buildings`, `sr_profiles`) milik modul lain. Check constraint dan trigger ada di file skema serta migrasi.

```mermaid
erDiagram
    buildings ||--o{ clean_dorm_floors : "building_id"
    sr_profiles ||--o{ clean_dorm_inspections : "inspector_user_id"
    clean_dorm_room_targets ||--o{ clean_dorm_inspections : "period_id, room_id"
    sr_profiles ||--o{ clean_dorm_media : "uploader_user_id"
    clean_dorm_inspections |o--o{ clean_dorm_media : "inspection_id"
    clean_dorm_periods ||--o{ clean_dorm_room_targets : "period_id"
    clean_dorm_rooms ||--o{ clean_dorm_room_targets : "room_id"
    buildings ||--o{ clean_dorm_room_targets : "building_id"
    clean_dorm_floors ||--o{ clean_dorm_rooms : "floor_id"
    sr_profiles ||--o{ clean_dorm_upload_intents : "uploader_user_id"
    clean_dorm_media |o--o{ clean_dorm_upload_intents : "result_media_id"
    clean_dorm_floors {
        uuid id PK
        uuid building_id FK
        text label
    }
    clean_dorm_inspections {
        uuid id PK
        uuid period_id FK
        uuid room_id FK
        text inspector_user_id FK
        integer bathroom "nullable"
        text bathroom_description "nullable"
        integer room "nullable"
        text room_description "nullable"
        integer odor "nullable"
        text odor_description "nullable"
        boolean has_resident_conflict "nullable"
        text conflict_description "nullable"
        integer version
        timestamptz created_at
        timestamptz updated_at
        timestamptz finalized_at "nullable"
    }
    clean_dorm_media {
        uuid id PK
        text uploader_user_id FK
        uuid inspection_id FK "nullable"
        text section "nullable"
        integer position "nullable"
        text media_kind
        text private_object_key UK
        text content_type
        bigint size_bytes
        integer width "nullable"
        integer height "nullable"
        timestamptz created_at
    }
    clean_dorm_periods {
        uuid id PK
        text name
        timestamptz starts_at
        timestamptz ends_at
        integer version
    }
    clean_dorm_room_targets {
        uuid period_id PK,FK
        uuid room_id PK,FK
        uuid building_id FK
        text building_name
        uuid floor_id
        text floor_label
        text room_label
    }
    clean_dorm_rooms {
        uuid id PK
        uuid floor_id FK
        text label
        boolean is_active
        text inactive_reason "nullable"
    }
    clean_dorm_upload_intents {
        uuid id PK
        text uploader_user_id FK
        text temporary_object_key UK
        text content_type
        uuid result_media_id FK "nullable"
        timestamptz expires_at
        timestamptz consumed_at "nullable"
        timestamptz created_at
    }
```

**Keunikan gabungan**

- `clean_dorm_floors`: unik (building_id, label)
- `clean_dorm_inspections`: unik (period_id, room_id, inspector_user_id)
- `clean_dorm_media`: unik (inspection_id, section, position)
- `clean_dorm_rooms`: unik (floor_id, label)

---

## 6. Use Case Diagram

```mermaid
flowchart LR
    SR(["SR aktif di gedungnya"])
    M(["KADEP ADAPTIF / SUPERADMIN / grant CLEAN_DORM_PERIOD_MANAGE"])

    P["Buat & ubah periode inspeksi"]
    R["Buat default, tambah, ubah, nonaktifkan kamar"]
    D["Isi draf + unggah foto/video"]
    F["Kirim (finalisasi) laporan"]

    M --> P
    SR --> R
    SR --> D
    SR --> F
```

Inspeksi dan pengelolaan kamar mensyaratkan akun `SR` aktif pada gedung yang sama (`requireInspector`); SUPERADMIN non-SR tidak bisa mengisinya.

---

## 7. Class Diagram

> Catatan: kotak non-Router pada diagram mewakili **file/modul TypeScript** berisi fungsi, bukan `class` sungguhan.

```mermaid
classDiagram
    class CleanDormRouter {
        +workspace()
        +periodTargets()
        +management()
        +createPeriod()
        +updatePeriod()
        +initDefaultRooms()
        +createRoom()
        +updateRoom()
        +inspectionDraft()
        +uploadIntent()
        +completeUpload()
        +saveInspectionDraft()
        +finalizeInspection()
    }
    class CleanDormPolicy {
        +requireInspector()
        +isKadepAdaptif()
    }
    class CleanDormService {
        +workspace()
        +periodTargets()
        +management()
        +createPeriod()
        +updatePeriod()
        +initDefaultRooms()
        +createRoom()
        +updateRoom()
        +readInspectionDraft()
        +createCleanDormUploadIntent()
        +completeCleanDormUpload()
        +saveInspectionDraft()
        +finalizeInspection()
    }
    class MediaValidation {
        +validateCleanDormMedia()
    }
    CleanDormService --> CleanDormPolicy : authorizes
    CleanDormRouter --> CleanDormService : executes
    CleanDormService --> MediaValidation : verifies R2 uploads
```

---

## 8. Panduan Troubleshooting ("Kalo Kenapa-napa Harus Apa")

| Gejala / Masalah | Kemungkinan Penyebab | Langkah Penanganan |
| --- | --- | --- |
| Gagal simpan periode karena gedung belum punya kamar aktif | Semua kamar di gedung tersebut belum diinisialisasi atau berstatus `is_active = false` | Minta SR gedung membuka `/kebersihan-kamar` -> tombol `Tambah / Default` -> buat kamar default 4 lantai, atau aktifkan kembali kamar. |
| Upload foto/video gagal saat `completeUpload` | Kredensial R2 belum lengkap (`R2_*` di `apps/server/.env`) atau CORS R2 menolak header `If-None-Match` | Cek `R2_*` di `apps/server/.env` dan pastikan CORS bucket dev/prod mengizinkan `PUT` dengan `Content-Type` dan `If-None-Match`. |
| Konflik versi saat `Simpan draf` | Tab lain atau request sebelumnya sudah menaikkan `version` draf | Klik `Muat ulang draf` pada pesan konflik untuk mengambil `version` terbaru dari server. |
| Nonaktif/aktifkan kamar gagal dan UI balik lagi | Error jaringan atau kamar bukan milik gedung penempatan SR | Periksa toast error dan pastikan SR berada di gedung yang sama dengan kamar (`updateRoom`). |
| `Kirim laporan` ditolak | Penilaian belum lengkap, status konflik belum dipilih (atau deskripsinya kosong), media toilet/kamar tidur belum ada, atau periode tidak `OPEN` | Lengkapi sesuai pesan; teks pesan persisnya ada di tabel kode error. |

### Kode error yang dilempar server

Cari kode yang muncul di respons/log, lalu buka lokasinya untuk melihat syarat yang gagal. `api:` = `packages/api/src/`, `auth:` = `packages/auth/src/`, `server:` = `apps/server/src/`. Nomor baris sesuai kondisi saat dokumen dibuat.

| Kode | Dilempar di |
| --- | --- |
| `Akses gedung tidak diizinkan.` | `api:modules/clean-dorm/clean-dorm.policy.ts:15` |
| `Akses kelola periode diperlukan.` | `api:modules/clean-dorm/clean-dorm.service.ts:61` |
| `CLEAN_DORM_MEDIA_INVALID` | `api:modules/clean-dorm/media-validation.ts:63`, `api:modules/clean-dorm/media-validation.ts:74`, `api:modules/clean-dorm/media-validation.ts:83` (+15) |
| `Draf hanya dapat disimpan selama periode berlangsung.` | `api:modules/clean-dorm/inspection-draft.ts:512` |
| `Draf sudah berubah. Muat ulang draf sebelum mengirim.` | `api:modules/clean-dorm/inspection-draft.ts:642` |
| `Draf sudah berubah. Muat ulang draf sebelum menyimpan.` | `api:modules/clean-dorm/inspection-draft.ts:518` |
| `File foto atau video tidak valid atau melebihi batas 10 MB.` | `api:modules/clean-dorm/inspection-draft.ts:385` |
| `Finalisasi hanya dapat dilakukan selama periode berlangsung.` | `api:modules/clean-dorm/inspection-draft.ts:624` |
| `Format file tidak valid. Unggah foto (JPG/PNG/WebP) atau video (MP4/WebM/MOV) yang utuh.` | `api:modules/clean-dorm/inspection-draft.ts:404` |
| `Isi deskripsi kendala yang terjadi jika terdapat konflik antar penghuni.` | `api:modules/clean-dorm/inspection-draft.ts:671` |
| `Kamar tidak berada di gedung Anda.` | `api:modules/clean-dorm/clean-dorm.service.ts:441` |
| `Kamar tidak terdaftar dalam periode ini.` | `api:modules/clean-dorm/inspection-draft.ts:93` |
| `Lampiran media tidak valid atau bukan milik Anda.` | `api:modules/clean-dorm/inspection-draft.ts:226` |
| `Lantai tidak berada di gedung Anda.` | `api:modules/clean-dorm/clean-dorm.service.ts:387` |
| `Laporan ini sudah dikirim dan dikunci.` | `api:modules/clean-dorm/inspection-draft.ts:636` |
| `Lengkapi ketiga penilaian (toilet, kamar tidur, aroma ruangan) sebelum mengirim laporan.` | `api:modules/clean-dorm/inspection-draft.ts:654` |
| `Media unggahan tidak ditemukan.` | `api:modules/clean-dorm/inspection-draft.ts:361` |
| `Muat ulang draf sebelum mengirim laporan.` | `api:modules/clean-dorm/inspection-draft.ts:704` |
| `Muat ulang draf sebelum menyimpan.` | `api:modules/clean-dorm/inspection-draft.ts:565` |
| `Nama kamar sudah ada di lantai ini.` | `api:modules/clean-dorm/clean-dorm.service.ts:402`, `api:modules/clean-dorm/clean-dorm.service.ts:457` |
| `Periode sudah berubah. Muat ulang sebelum menyimpan.` | `api:modules/clean-dorm/clean-dorm.service.ts:311` |
| `Periode tidak ditemukan.` | `api:modules/clean-dorm/clean-dorm.service.ts:307` |
| `Periode tidak tersedia untuk gedung ini.` | `api:modules/clean-dorm/clean-dorm.service.ts:150` |
| `Perubahan kamar diperlukan.` | `api:modules/clean-dorm/clean-dorm.contracts.ts:176` |
| `Pilih status konflik antar penghuni sebelum mengirim laporan.` | `api:modules/clean-dorm/inspection-draft.ts:661` |
| `Sesi unggah sudah tidak berlaku.` | `api:modules/clean-dorm/inspection-draft.ts:432` |
| `Sesi unggah telah kedaluwarsa. Unggah ulang file Anda.` | `api:modules/clean-dorm/inspection-draft.ts:347` |
| `Sesi unggah tidak ditemukan.` | `api:modules/clean-dorm/inspection-draft.ts:341` |
| `Setiap gedung harus aktif dan memiliki daftar kamar.` | `api:modules/clean-dorm/clean-dorm.service.ts:250` |
| `Simpan draf terlebih dahulu sebelum mengirim laporan.` | `api:modules/clean-dorm/inspection-draft.ts:630` |
| `Unggah minimal 1 foto atau video kebersihan toilet dan 1 foto atau video kamar tidur sebelum mengirim laporan.` | `api:modules/clean-dorm/inspection-draft.ts:688` |
| `Waktu selesai harus setelah waktu mulai.` | `api:modules/clean-dorm/clean-dorm.contracts.ts:17` |

---

## 9. Daftar Endpoint tRPC (diambil dari kode)

**`cleanDorm.*`** — `packages/api/src/modules/clean-dorm/clean-dorm.router.ts`

- query (`protectedProcedure`): `inspectionDraft`, `workspace`, `periodTargets`, `management`
- mutation (`protectedProcedure`): `uploadIntent`, `completeUpload`, `saveInspectionDraft`, `finalizeInspection`, `createPeriod`, `updatePeriod`, `initDefaultRooms`, `createRoom`, `updateRoom`

---

## 10. Cara Mengerjakan Modul Ini

**Letak kode**

- Skema DB: `packages/db/src/schema/clean-dorm.ts`
- Logika API: `packages/api/src/modules/clean-dorm/`
- UI: `apps/web/src/features/clean-dorm/`

**Urutan perubahan**

1. Ubah skema, lalu `pnpm db:generate` dan tinjau SQL-nya. Jangan mengedit migrasi yang sudah pernah diterapkan. Terapkan ke DB lokal dengan `pnpm db:migrate:local`.
2. Ubah policy/service di API (otorisasi wajib di server), lalu router.
3. Ubah UI di folder feature; ikuti `docs/design-system.md`.
4. Verifikasi: tes di bawah, `pnpm check-types`, `pnpm build`. Hati-hati: `pnpm check` menulis ulang file (`biome --write`).

**Migrasi yang membuat/mengubah tabel modul ini** (`packages/db/src/migrations/`)

- `20261130120000_clean_dorm_foundation`
- `20261201064947_clean_dorm_inspection_drafts`
- `20261202003825_clean_dorm_recording_and_media`
- `20261208095441_clean_dorm_room_is_active_and_defaults`
- `20261208105828_clean_dorm_room_inactive_reason`

**Tes unit/UI**

```bash
bun --no-env-file test packages/api/src/modules/clean-dorm/clean-dorm.test.ts packages/api/src/modules/clean-dorm/inspection-draft.test.ts packages/api/src/modules/clean-dorm/media-validation.test.ts packages/api/src/modules/clean-dorm/room-order.test.ts
```

**Tes integrasi** (butuh Postgres uji lokal; baca `docs/setup.md` dulu, jangan arahkan ke DB remote)

- `packages/api/src/modules/clean-dorm/tests/integration/clean-dorm.integration.test.ts`

**Dokumen terkait:** `docs/setup.md`, `docs/architecture.md`, `docs/module-data-ownership.md`, dan PRD di folder ini (PRD = rencana; dokumen ini = yang terimplementasi).
