# Dashboard Ditmawa — PRD modul & status implementasi backend

Status: **backend dan frontend dasar implemented (lokal, diuji)**; assignment, ekspor, permission granular, dan integrasi kalender **belum**.
Branch: `feat/ditmawa-dashboard`. Sumber kebutuhan: PRD Ditmawa Dashboard V1.1 (PM baseline).

## 1. Prinsip

Dashboard Ditmawa adalah *institutional oversight dashboard*: read-only, agregat, tanpa angka dummy.
Visibilitas ditentukan oleh kewenangan institusi, cakupan, dan sensitivitas data — bukan sekadar
adanya akun Ditmawa. Modul sumber memiliki data dan aturan bisnisnya; dashboard hanya
mengorkestrasi dan mengagregasi lintas modul lewat `*.public.ts`.

## 2. Arsitektur (modular monolith + public interface + aggregation layer)

```
Browser ──tRPC dashboard.ditmawa.*──► dashboard.router (ditmawaProcedure)
                                         │  protectedProcedure → live identity
                                         │  canAccessDitmawaDashboard(identity)
                                         ▼
                                  dashboard.service (agregasi, state per seksi)
                                         ▼  DitmawaSources (satu-satunya seam)
   identity.public ─ events.public ─ attendance.public ─ penilaian.public
   violations.public ─ clean-dorm.public ─ daily-log.public
```

- Lokasi: `packages/api/src/modules/dashboard/` (`contracts`, `policy` di Identity, `service`, `sources`, `router`).
- Tidak ada tabel, migrasi, database, atau microservice baru. Dashboard tidak mengimpor tabel/ORM modul lain
  (ditegakkan `scripts/check-architecture.ts`).
- Setiap modul sumber menambah operasi baca agregat sempit (`*-oversight.ts` → `*.public.ts`) yang
  mengembalikan DTO, bukan baris mentah:

| Modul | Operasi publik baru | Isi |
| --- | --- | --- |
| Identity | `canAccessDitmawaDashboard`, `readOrganizationSummary` | gerbang akses; jumlah SR aktif & per departemen |
| Events | `readEventOversight` | kegiatan PUBLISHED/CLOSED non-HIDDEN: judul, status, penyelenggara, waktu |
| Attendance | `readAttendanceAggregate` | hadir/tidak hadir/poin agregat dan per departemen (tanpa baris per orang) |
| Penilaian | `readFinalEvaluationAggregate` | hanya periode **FINAL**: rata-rata, kelengkapan, ambang, per departemen |
| Violations | `readViolationAggregate` | total aktif per jenis & gedung (tanpa pelanggar/pelapor/narasi) |
| Clean-Dorm | `readCleanlinessAggregate` | inspeksi **final** per periode & gedung: skor rata-rata, kamar terinspeksi |
| Daily-log | `readPublishedDailyLogs` | berita acara SUBMITTED non-restricted: tanggal, jenis, konteks, ringkasan |

## 3. Identitas & akses

- `DITMAWA` sudah ada di enum `actor_type`, tetapi `getActiveIdentity` sebelumnya mengembalikan `null`
  sehingga akun Ditmawa tidak dapat lolos autentikasi. Kini mengembalikan identitas `{ actor: "DITMAWA" }`
  (aktif, bukan superadmin, tanpa profil SR). Semua modul lain tetap menolaknya karena mengharuskan `SR`/`DT`/superadmin.
- Gerbang: akun aktif, bukan `passwordResetRequired`/wajib ganti password. Dibaca ulang dari DB tiap request.
- Seluruh endpoint adalah `query` (tidak ada mutasi). Role lain (SR, DT, SYSTEM_ADMIN) → `FORBIDDEN`.
- Permission code granular PRD §7 (mis. `dormitory_violation.summary.read`) **belum diimplementasikan**:
  katalog permission saat ini hanya `ATTENDANCE_MANUAL_MANAGE` dan tidak mengenal Ditmawa. V1 memberi
  setiap akun Ditmawa aktif akses *ringkasan agregat* sesuai matriks §5; akses detail ditolak karena tidak ada endpoint detail.

## 4. API (`dashboard.ditmawa.*`, tRPC query)

`overview`, `periods`, `organization`, `activities`, `attendance`, `points`, `performance`, `violations`,
`cleanliness`, `dailyMinutes`, `socialIssues`, `timeline`, `externalEvaluation`.

- Input: `periodId?` (periode menjabat SR; default = periode yang mencakup hari ini di Asia/Jakarta, lalu terbaru);
  daftar panjang menerima `page` (≥1) dan `pageSize` (≤50). Periode tak dikenal ditolak, tidak diganti diam-diam.
- Setiap seksi mengembalikan `SectionResult`: `ready | empty | unavailable | coming_soon | error`.
  Satu sumber gagal hanya menurunkan seksinya menjadi `error` (pesan generik; detail hanya di log server).
- `overview` menjalankan seksi secara paralel (tanpa N+1; setiap seksi adalah satu transaksi baca `repeatable read`).
- KPI kehadiran dihitung sebagai rasio hitungan hadir/(hadir+tidak hadir), bukan poin; null bila penyebut 0.

## 5. Matriks sumber data (hasil verifikasi repositori)

| Fitur PRD | Status | Perilaku |
| --- | --- | --- |
| FR-01 Organisasi, FR-02 Departemen | Sebagian | jumlah SR & per departemen; nama ketua/anggota **tidak** ditampilkan (Restricted); progres program kerja: tidak ada sumber |
| FR-03 Kegiatan | Sebagian | tanpa lokasi (tidak ada kolom lokasi di Events) dan tanpa dokumentasi |
| FR-04 Timeline Google Calendar | Belum | `coming_soon` (tidak ada OAuth/sync/kalender) |
| FR-05 Kehadiran | Ada (agregat) | detail individu ditunda hingga model assignment |
| FR-06 Penilaian | Ada (agregat FINAL) | draft, komentar rahasia, GForm mentah tidak pernah keluar |
| FR-07 Evaluasi eksternal | Belum | `coming_soon`; butuh tabel assignment (EVENT/SR/DEPARTMENT/PERIOD) + audit |
| FR-08 Isu sosial | Belum | `coming_soon`; modul backend belum ada, tidak ada data tiruan |
| FR-09 Berita acara | Ada | hanya SUBMITTED & tidak restricted; **isi (`body`) tidak dikirim** — lihat keputusan PM |
| FR-10 Pelanggaran MABA | Ada (agregat) | status penanganan tidak ada di modul sumber; detail individu tidak diekspos |
| FR-11 Kebersihan kamar | Ada (agregat per gedung) | label kamar & identitas penghuni tidak diekspos |
| FR-12 Poin | Ada (agregat kehadiran) | tanpa riwayat transaksi personal |
| FR-13 Ekspor PDF/Excel | Belum | butuh izin ekspor, audit, dan format file |

## 6. Verifikasi

- `bun --no-env-file test packages/api/src/modules/dashboard`: 9 unit test (policy, state seksi, kegagalan sumber, periode, paginasi).
- Integrasi terjaga `DASHBOARD_TEST_DATABASE_URL` (`dashboard/tests/integration`): identitas Ditmawa aktif/nonaktif dan seluruh query sumber
  dieksekusi pada PostgreSQL lokal sintetis (3 lulus). Data non-kosong belum diuji (lihat "Belum diverifikasi").
- `scripts/check-architecture.ts`, typecheck `packages/api` dan `apps/web`, serta biome pada file yang diubah lulus.

## 6a. Akun, login, dan frontend

- **Pembuatan akun:** SUPERADMIN membuat akun Ditmawa di `/admin/users/ditmawa`
  (`identity.createDitmawaAccount`, audit `ACCOUNT_CREATED`); password sementara hanya tampil sekali.
  `identity.resetDitmawaPassword` tersedia di backend (audit `PASSWORD_RESET`, sesi dicabut); UI reset belum ada karena belum ada daftar akun Ditmawa.
- **Login:** memakai form login yang sama (username). Akun Ditmawa **wajib ganti password** pada login pertama
  (`requiresPasswordChange` memasukkan `DITMAWA`; berbeda dengan SR biasa), dan `change-password` kini mengizinkan aktor `DITMAWA`.
- **UI (Beranda):** `/dashboard` merender `DitmawaDashboard` bila aktor `DITMAWA`: ringkasan KPI yang bisa diklik,
  grafik dengan tautan "Lihat detail", kegiatan dan berita acara terbaru, serta satu kartu "Segera hadir".
- **Halaman detail** (`/ditmawa/<halaman>`, dijaga layout server: hanya aktor `DITMAWA`; selain itu dialihkan ke `/dashboard`,
  slug tak dikenal 404): `organisasi`, `kegiatan` (berhalaman), `kehadiran`, `kinerja`, `pelanggaran`, `kebersihan`,
  `berita-acara` (berhalaman). Tiap halaman memuat breadcrumb, penjelasan isi dan batas privasi, KPI, grafik, dan tabel rincian.
  Periode SR yang dipilih diingat per tab browser (sessionStorage) dan dipakai semua halaman berperiode; Kinerja dan
  Kebersihan memakai periode modulnya sendiri dan menyatakannya di halaman.
- **Navigasi:** rail tiga grup: Umum (Beranda), Organisasi SR (struktur, kegiatan, kehadiran & poin, kinerja; timeline dan
  evaluasi eksternal "Segera"), Kemahasiswaan & Asrama (pelanggaran, kebersihan, berita acara; isu sosial "Segera").
  Di mobile semua halaman tersedia lewat menu Apps. Inbox dan Portal DT disembunyikan.
- Halaman SR lain (mis. `/events`) tidak ditautkan untuk Ditmawa dan tetap dijaga backend; belum ada pengalihan otomatis di sisi route.

## 7. Belum diverifikasi / di luar cakupan implementasi ini

- Verifikasi browser baru pada data sintetis parsial (pelanggaran, kebersihan, berita acara, SR); kegiatan, kehadiran, dan penilaian final belum terlihat dengan data. Perangkat fisik, pembaca layar, dan UAT belum.
- Pemeriksaan visual dilakukan di Chrome headless pada 1440px dan 390px (terang) serta gelap pada desktop; bukan perangkat nyata.
- Perhitungan dengan data non-kosong terhadap dataset resmi (konsistensi dengan hasil modul sumber, DIT-AC-26).
- Audit log akses terbatas dan ekspor: tidak relevan hingga ada endpoint detail/ekspor.

## 8. Keputusan PM yang dibutuhkan

1. Apakah isi (`body`) berita acara boleh dibaca Ditmawa? Narasi dapat memuat data penghuni (modul sumber sengaja mengecualikannya dari ekspor).
2. Apakah "dipublikasikan/difinalisasi" = status `SUBMITTED` non-restricted, atau perlu `publication_candidate`/review tertentu?
3. Model permission granular Ditmawa (kode PRD §7) vs gerbang peran tunggal; tempat penyimpanan (grant per akun atau katalog baru).
4. Skema assignment (EVENT/SR/DEPARTMENT/PERIOD) dan siapa yang membuatnya (DIT-02).
5. Apakah nama ketua departemen/anggota boleh ditampilkan, dan untuk cakupan apa.
6. Definisi status penanganan pelanggaran yang akan diekspos (belum ada di Violations).
7. Penyimpangan migrasi: lihat catatan di bawah.

## 9. Temuan di luar cakupan

Migrasi `20261202003825_clean_dorm_recording_and_media` gagal pada database baru: `DROP COLUMN "mattress"`
sudah menghapus constraint `clean_dorm_inspections_ratings_range`, sehingga `DROP CONSTRAINT` berikutnya error.
Ini sudah ada di `dev-local` sebelum branch ini dan tidak diubah di sini (migrasi terapan tidak boleh diedit);
verifikasi lokal memakai salinan yang ditambal (`IF EXISTS`) di luar repo. Perlu migrasi perbaikan oleh pemilik Clean-Dorm.
