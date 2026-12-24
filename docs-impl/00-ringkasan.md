# Ringkasan Konteks — Modul Pertama (RBAC, Absensi/Scan QR, Penilaian SR & Formulir)

> **Arsip.** Pemetaan layar di dokumen ini menggambarkan versi sebelum 3.1.0. Kondisi sekarang: [rilis 3.1.0](../docs/rilis-3.1.0.md).

> **Pembaruan 20 Des 2026:** Design system kini diselaraskan dengan implementasi yang disetujui PM (`packages/ui/src/styles/tokens.css`, skala `.rs-text-*` + `pnpm check:type`, kaca 50% tanpa `border`, palet Soft Coral, komponen reusable — semuanya dirangkum di `docs/design-system.md`, acuan UI satu-satunya; rujukan "05 §…" di bawah menunjuk versi arsip). Di backend absensi, kode kehadiran 6 digit berputar tiap 60 detik (`qr.ts`) dan kategori absen manual (`manualExcuse`) sudah ditambahkan (belum ada rate-limit percobaan kode).

---

## 1. Peran, Jabatan & Hak Akses per Modul

Aktor login backend: **`SR`**, **`DT`**, **`DITMAWA`**, **`SYSTEM_ADMIN`** (+ **`Publik`** tanpa sesi). `MABA`/`ASUS` tidak punya akun login. Jabatan SR bisa bertumpuk (mis. `KADEP HCO` = `KADEP` + `HCO`). **Sumber kebenaran UI**: selalu baca flag `identity.session` dan `*.myCapabilities` dari backend, bukan menghitung jabatan di klien.

**Izin tambahan per akun** (diberikan `SUPERADMIN` di `/admin/akun/[id]`): `ATTENDANCE_MANUAL_MANAGE` (HCO non-KADEP), `EVALUATION_MANUAL_MANAGE` (HCO non-KADEP), `CLEAN_DORM_PERIOD_MANAGE` (belum ada di `permissionCatalog`, lihat `B-4`).

| Modul / Area | SR dasar | KADEP | INTI | HCO | KADEP HCO | ADAPTIF | MEDIA | DT | DITMAWA | SUPERADMIN |
|---|---|---|---|---|---|---|---|---|---|---|
| **Beranda / Shell** | ● | ● +manaj. | ● +manaj. | ● +manaj. | ● +manaj. | ● | ● | ● Portal DT | Ringkasan agregat | ● |
| **Akun, Profil & Kartu QR** | ● +QR | ● +QR | ● +QR | ● +QR | ● +QR | ● +QR | ● +QR | ● +QR +riwayat DT | ◐ tanpa QR | ◐ tanpa QR + Admin penuh |
| **Absensi & Scan QR** | ● scan/riwayat/izin | ● | ● | ● +rekap/izin/poin | ● +manual/scoring | ● +rekap DT | ● | ● scan/riwayat* | — | ● kelola/manual/audit (tanpa scan) |
| **Penilaian SR** | ● Saya/Tugas/Gelar, Poin (FINAL) | ● +dept, ajukan poin, Analitik FINAL | ● +dept, setujui poin, Analitik pra-FINAL | ● +rutin/impor/moderasi/komentar | ● +tata kelola/finalisasi/koreksi | ● (SR) | ● (SR) | — | Agregat FINAL | ● semua (tidak dinilai) |
| **Formulir Penilaian** | ● isi (`/penilaian/isi`) | ● isi | ● isi | ● kelola penuh | ● kelola penuh | ● isi | ● isi | — | — | ● kelola penuh (Publik: `/f/[token]`) |

*\*Catatan privasi (08 & PRD-Amendments):* Ditmawa hanya agregat tanpa identitas; `n < 5` disembunyikan; identitas penilai & komentar mentah hanya HCO/SA (tidak pernah untuk diri sendiri); data peserta luar di OLTP dibatasi ke INTI/KADEP/SA dan dipseudonimkan di OLAP (`B-11`).

---

## 2. Daftar Layar (ID) Modul Pertama & Pemetaan Prosedur tRPC

### A. Shell, Beranda & Gerbang Akses
| ID | Layar / Rute | Prosedur tRPC / Endpoint Backend |
|---|---|---|
| `SHL-01..05` | Shell (top bar, bottom nav 4 tab, Menu cepat, rail, sidebar, Hub Layanan, 403) | `identity.session`, `penilaian.myCapabilities`, `broadcast.latest` (spec `SHL-01..05` rinci belum dibuat di 09 §4) |
| `BRD-01` | Beranda (`/beranda`) | `attendance.ownDashboardSummary`, `attendance.list`, `penilaian.dashboardSummary`, `penilaian.forms.myOpenForms`, `penilaian.myEventTasks`, `penilaian.myDepartmentTasks`, `penilaian.listPointTransactions`, `penilaian.completenessStatus`, `broadcast.latest`, `committee.ownMemberships`, `cleanDorm.workspace`, `dailyLog.feed`, `aspiration.summary`, `dt.list`, `dt.myPortal` · **Agregat Perlu tindakan (`B-7`), kebersihan manajemen (`B-13`), podium (`B-16`): belum ada di backend** |
| `DTM-01` | Ringkasan Ditmawa (`/ditmawa`) | `dashboard.ditmawa.{overview,periods,organization,activities,attendance,points,performance,violations,cleanliness,dailyMinutes,socialIssues,timeline,externalEvaluation}` · **Data isu sosial (`B-12`): belum ada di backend** |

### B. Akun, Autentikasi, Profil & Administrasi (`AKN`)
| ID | Layar / Rute | Prosedur tRPC / Endpoint Backend |
|---|---|---|
| `AKN-01` | Masuk (`/masuk`) | Better Auth `POST /api/auth/sign-in/username`, `identity.session` |
| `AKN-02` | Lupa password (`/lupa-password`) | Better Auth `POST /api/auth/request-password-reset` |
| `AKN-03` | Buat password baru (`/reset-password`) | Better Auth `POST /api/auth/reset-password` |
| `AKN-04` | Ganti password wajib (`/saya/ganti-password?wajib=1`) | Better Auth `POST /api/auth/change-password`, `identity.session` |
| `AKN-05` | Saya (`/saya`) | `identity.profile`, `identity.session`, `dt.myPortal` (DT; `/saya/keanggotaan-dt`) |
| `AKN-06` | Kartu identitas (`/saya/kartu`) | `identity.identityCard` |
| `AKN-07` | Ganti password (`/saya/ganti-password`) | Better Auth `POST /api/auth/change-password`, `POST /api/auth/revoke-other-sessions` |
| `AKN-08` | Tampilan / tema (sheet) | Lokal perangkat (`localStorage`), tidak butuh tRPC |
| `AKN-09` | Verifikasi identitas publik (`/i/[token]`) | `identity.publicIdentityCard` (publik) |
| `AKN-10` | Direktori akun + detail (`/admin/akun`, `/admin/akun/[id]`) | `identity.{listAccounts,accountSnapshot,permissionCatalog,accountPermissions,setAccountPermission}`, `dt.adminListAccounts` · **Grant `CLEAN_DORM_PERIOD_MANAGE` (`B-4`) & tab Riwayat akun: belum ada di backend** |
| `AKN-11` | Buat / ubah akun (`/admin/akun/baru`, `/admin/akun/[id]/ubah`) | `identity.{accountReferences,createAccount,createDitmawaAccount,updateAccount}`, `dt.{adminCreateAccount,adminUpdateAccount}` |
| `AKN-12` | Password sementara (modal) | Hasil mutasi `identity.{createAccount,createDitmawaAccount,resetAccountPassword,resetDitmawaPassword}` / `dt.{adminCreateAccount,adminResetPassword}` |
| `AKN-13` | Konfirmasi arsip / reset / cabut izin (modal) | `identity.{archiveAccount,resetAccountPassword,resetDitmawaPassword,setAccountPermission}`, `dt.{adminArchiveAccount,adminResetPassword}` |
| `AKN-14` | Periode menjabat (`/admin/periode`) | `identity.listPeriods` |
| `AKN-15` | Tetapkan anggota periode (`/admin/periode/[id]/tetapkan`) | `identity.{listAccounts,assignPeriod}` |
| `AKN-16` | Buat / perpanjang periode (sheet) | `identity.{createPeriod,extendPeriod}` |
| `AKN-17` | Backup data (`/admin/backup`) | REST `POST /api/admin/database-backup` |
| `AKN-18` | Keluar (modal) | Better Auth `POST /api/auth/sign-out` |

### C. Absensi & Scan QR (`ABS`) + Pendaftaran Peserta Luar
| ID | Layar / Rute | Prosedur tRPC / Endpoint Backend |
|---|---|---|
| `ABS-01` | Pemindai QR (`/scan`) | `attendance.checkIn` (QR penuh **atau** kode 6 digit berputar 60 detik dari `qr.ts`) · **Pindai QR peserta luar (`B-2`), antrean offline, dan rate limit percobaan kode: belum ada di backend** |
| `ABS-02` | Hasil hadir (overlay) | Respons `attendance.checkIn` |
| `ABS-03` | Hasil belum berhasil (overlay) | Error terstruktur `attendance.checkIn` |
| `ABS-04` | Detail teknis / diagnosis (sheet) | Metadata klien (GPS, error code) dari `attendance.checkIn`, tanpa tRPC tambahan |
| `ABS-05` | Ajukan / perbarui izin (`/kegiatan/[id]/izin`) | `attendance.{submitExcuseRequest,excuseUploadIntent,completeExcuseUpload,excuseDetail}` (backend: khusus SR) |
| `ABS-06` | Riwayat kehadiran & izin (`/kegiatan?segmen=riwayat`) | `attendance.{ownHistory,listMyExcuseRequests}` |
| `ABS-07` | Detail kehadiran / izin saya (`?segmen=riwayat&id=`) | `attendance.{ownHistory,excuseDetail}` |
| `ABS-08` | Tab Peserta & kehadiran + tab Izin (`/kegiatan/[id]?tab=kehadiran\|izin`) | `attendance.{detail,recap,exportCsv,listEventExcuseRequests,excuseDetail,reviewExcuseRequest}` |
| `ABS-09` | Input / koreksi manual (sheet) | `attendance.{manualInsert,manualCorrect,manualExcuse}` (mendukung kategori Pedoman HCO §7.4; konfirmasi kebijakan bukti foto/video terbuka) |
| `ABS-10` | Audit peserta (sheet) | `attendance.auditHistory` |
| `ABS-11` | Viewer bukti izin (modal) | `attendance.excuseDetail` (URL streaming privat R2) |
| `ABS-12` | Matriks poin kehadiran (`/penilaian/poin`) | `attendance.{pointsPeriods,pointsRecap,exportPointsCsv}` |
| `ABS-13` | Pra-izin kamera & lokasi (sheet) | Browser Permissions / Geolocation API, tanpa tRPC |
| `PDF-*` | Daftar publik `/daftar/[token]`, tiket `/tiket/[kode]`, pindai peserta luar | **Belum ada di backend** (`B-1`, `B-2`, `B-3`, `B-11`; `activity.*` saat ini terautentikasi) |

### D. Penilaian Kinerja SR (`PNL`) & Formulir Penilaian (`FRM`)
| ID | Layar / Rute | Prosedur tRPC / Endpoint Backend |
|---|---|---|
| `PNL-01` | Penilaian › Saya (`/penilaian`) | `penilaian.{myCapabilities,listPeriods,ownRecap,annualRecap,ownAnonymousComments,exportRecapCsv}` |
| `PNL-02` | Pemilih periode evaluasi (popover/sheet) | `penilaian.listPeriods` |
| `PNL-03` | Input — daftar target (`/penilaian/input`) | `penilaian.{myEventTasks,eventEvaluationTask,myDepartmentTasks}` |
| `PNL-04` | Sheet nilai target (`/penilaian/input?target=`) | `penilaian.{submitEventScore,submitDepartmentScore}` · **Draf sisi server: belum ada di backend** |
| `PNL-05` | Poin & kehadiran + transaksi (`/penilaian/poin`) | `penilaian.{attendancePointsSummary,listPointTransactions}`, `attendance.{pointsPeriods,pointsRecap,exportPointsCsv}` |
| `PNL-06` | Ajukan transaksi poin (sheet) | `penilaian.{listPointProposalTargets,proposePointTransaction}` |
| `PNL-07` | Keputusan transaksi poin (modal) | `penilaian.decidePointTransaction` |
| `PNL-08` | Analitik & rekap (`/penilaian/analitik`) | `penilaian.{analytics,recapList,annualRecap,exportRecapCsv,auditHistory}` · **Deteksi penilai janggal (`B-14`): belum ada di backend** |
| `PNL-09` | Kelola — siklus periode (`/penilaian/kelola`) | `penilaian.{listPeriods,srTenureOptions,completenessStatus,setActivePeriod,createPeriod,generateQuarterlyPeriods}` |
| `PNL-10` | Konfigurasi periode (`?bagian=konfigurasi`) | `penilaian.{updatePeriodConfig,createPeriod,generateQuarterlyPeriods,setActivePeriod}` |
| `PNL-11` | Impor GForm CSV (`/penilaian/kelola/impor`) | `penilaian.{previewGformImport,confirmGformImport,listGformImports}` |
| `PNL-12` | Finalisasi / buka revisi (`?bagian=finalisasi`) | `penilaian.{completenessStatus,finalizePeriod,openRevision}` |
| `PNL-13` | Sumber Google Spreadsheet (`/penilaian/kelola/sumber`) | `penilaian.{listSheetSources,upsertSheetSource,deleteSheetSource,previewSheetSource,syncSheetSource}` |
| `PNL-14` | Kehadiran fallback manual (sheet) | `penilaian.recordAttendanceFallback` (opsi izin 5K fallback belum dibuka) |
| `PNL-15` | Moderasi komentar (`?bagian=moderasi`) | `penilaian.{listCommentsForModeration,moderateComment}` |
| `PNL-16` | Kategori event penilaian (`?bagian=kategori`) | `penilaian.{candidateEvents,configurePeriodEvent}`, `attendance.setScoringMode` |
| `PNL-17` | Koreksi skor / Input backup (sheet) | `penilaian.{listCorrectableScores,correctScore,manualEvaluatorOptions,upsertManualScore}` |
| `PNL-18` | Detail SR (`/penilaian/analitik?sr=`) | `penilaian.{memberDetail,auditHistory}` |
| `PNL-19` | Monitoring pengisian (`?segmen=monitoring`) | `penilaian.monitoring` |
| `PNL-GLR` | Penilaian › Gelar (`/penilaian/gelar`, tanpa ID resmi di ideate) | **Belum ada di backend** (`B-16` podium gelar) |
| `FRM-01..07,12` | Kelola formulir (`/penilaian/formulir`, `/baru`, `/[id]`, `/ubah`, pratinjau, terbit/tutup, kecualikan, bagikan) | `penilaian.forms.{list,get,create,update,saveQuestions,publish,close,remove,results,targetResult,excludeResponse,restoreResponse}` · **Tipe pertanyaan voting gelar (`B-15`): belum ada di backend** |
| `FRM-08..09` | Formulir saya & isi (`/penilaian/isi`) | `penilaian.forms.{myOpenForms,myTask,submit}` |
| `FRM-10..11` | Formulir eksternal & status (`/f/[token]`) | `penilaianPublicForm.{get,targets,submit}` (publik, rate-limited) |

---

## 3. Hal yang Belum Ada di Backend (`Backend-Backlog`)

- **P0 (Pendaftaran & Scan Peserta Luar):** `B-1` pendaftaran publik tanpa login + Turnstile + rate limit; `B-2` QR personal peserta + endpoint pindai oleh SR aktif; `B-3` kebijakan pembuat pendaftaran = INTI/KADEP & operasi kelola terbuka untuk semua SR aktif.
- **P1 (Hak Akses, Gelar, Analitik, Verifikasi):** `B-4` tambah `CLEAN_DORM_PERIOD_MANAGE` ke `permissionCatalog` (multi-departemen); `B-15` tipe pertanyaan voting gelar di Formulir; `B-16` endpoint podium gelar per periode; `B-11` lapisan analitik peserta pseudonim (OLAP); `B-12` sumber data `dashboard.ditmawa.socialIssues`; `B-5` & `B-6` uji E2E BA/Aspirasi/Pendaftaran/DT.
- **P2 (Optimasi & Cadangan):** `B-7` agregat ringan *Perlu tindakan* Beranda; `B-8` kode cadangan scan 5 karakter berputar; `B-13` ringkasan kebersihan manajemen; `B-14` statistik deteksi penilai janggal; `B-9` status baca pengumuman server-side; `B-10` BA untuk DT.
- **Gap non-backlog tercatat:** draf isian skor sisi server, antrean scan offline, tab Riwayat akun admin, notifikasi/2FA/riwayat login, opsi izin 5K pada fallback penilaian, dan eksekusi CLI-only (`sr:provision`, `system-admin:bootstrap`).

---

## 4. Pertentangan Antar Dokumen (Dilaporkan, Tidak Diselesaikan Sendiri)

1. **Bottom nav SR (diselesaikan di kode):** memakai **4 tab + tombol bulat Menu cepat** di Lapis 1 (aktif merah `--rs-nav-active-fg`). Referensi dokumen lama yang menyebut 5 tab/Scan tengah sudah usang.
2. **Urutan item #1 Menu cepat & cakupan halaman:** `05 §10.6` mengunci **Scan** di posisi #1 (`tidak bisa dilepas`) dan `05 §10.1` menyebut isi tidak berganti antar halaman; bertentangan dengan `05 §10.9` dan `04 §7` yang menempatkan aksi **Buat** kontekstual sebagai item #1 di dalam modul. `01 §P8` & `04 §6` menyebut "Aksi cepat Beranda", sedangkan `03 §1–2` menampilkannya di semua Lapis 1.
3. **Akses `Kegiatan` bagi `SYSTEM_ADMIN`:** `AI §11` memberi `SUPERADMIN` akses penuh `Kegiatan › Kelola` & `Evaluasi` (dan menyembunyikan `Scan`), tetapi `AI §5.4` & `§6` tidak menaruh tab `Kegiatan` di bottom nav maupun Hub Layanan HP — membuat kedua halaman itu tak punya jalur navigasi di HP; `AI §6` juga menulis "+ 3 item tab di sidebar desktop" yang mengimplikasikan `Scan QR` tampil untuk SA.
4. **Akses `DT` pada Izin Kehadiran (`ABS-05`) & `ADAPTIF` pada Tab Izin (`ABS-08`):** `fitur-absensi-scan-qr` dan `ideate-absensi-scan-qr` mendaftarkan `DT` pada `ABS-05`, sedangkan kode backend aktual (`attendance.submitExcuseRequest`, `listMyExcuseRequests`) mengunci `canAccessPersonalSr` (hanya SR). `ideate-absensi-scan-qr:86` mencantumkan `ADAPTIF` pada `ABS-08` (gabungan tab Kehadiran + Izin), sedangkan `fitur-absensi-scan-qr:50-60` membatasi tab Izin ke `HCO` & `SUPERADMIN`.
5. **Batas akses SR biasa pada Pendaftaran eksternal (`D-3`):** `PRD-Amendments A-1/A-2` dan `Backend-Backlog B-3` menyebut operasi kelola event pendaftaran terbuka untuk semua SR aktif; `AI §8.2` & `§11` menyembunyikan `Kegiatan › Kelola` dari SR dasar (hanya tampil di `Agenda`) dan membatasi NIM/kontak/ekspor/koreksi manual ke `INTI/KADEP/SA`.
6. **Penilaian SR — segmen `Gelar`, peran `SA`, bobot 120%, & draf lokal:**
   - `ideate-penilaian-sr:14` menyebut segmen `Gelar` dan "SR melihat Saya · Tugas · Gelar", tetapi inventaris `PNL-01..19` tidak punya layar `Gelar`, memakai label `Input` (bukan `Tugas`), dan memberi `SR` akses `PNL-05 (Poin)` pasca-FINAL.
   - `fitur-penilaian-sr:79` memberi `SUPERADMIN` semua hak, tetapi `ideate-penilaian-sr:110-123` menghilangkan `SA` dari `PNL-06, 07, 11, 13–16, 19`.
   - Bobot komponen di `fitur-penilaian-sr:14` & `ideate-penilaian-sr:20` berjumlah **120%** (Tahunan 25% + Bulanan 10% + Mingguan 10% + Departemen 25% + GForm 50%).
   - `fitur-penilaian-sr:88` menandai pemetaan "Pimpinan SR" belum terverifikasi PM (`INTI` + `KADEP`); `PRD-Amendments A-6` & `ideate-penilaian-sr:33` menetapkannya ke `INTI`.
   - `ideate-penilaian-sr:38` menyebut draf hanya di memori, namun `L76, 174, 222` merancang pemulihan draf lokal lintas reload. Unduh CSV pribadi ada di Beranda (`fitur-penilaian-sr:35`) vs di `PNL-01` (`ideate-penilaian-sr:82`).
7. **Akun & Profil (`AKN`):** `ideate-akun-autentikasi-profil:91` mencantumkan `ADAPTIF` pada `AKN-12` (padahal modul hanya `SUPERADMIN`); `AKN-06` merancang kartu nonaktif in-app walau SR/DT nonaktif diblokir login (`fitur-akun:23`); `AKN-10` menyebut tab `Riwayat` (`L60, 163`) tetapi wireframe hanya `Profil | Hak akses` (`L138`); lokasi riwayat absensi ada di Profil (`fitur-akun:54`) vs `Kegiatan › Riwayat` (`ideate-absensi:84`).
8. **Spesifikasi Visual, Gerak & Glosarium (`01–11`):**
   - Material kaca pada kartu konten: `02 §15` (adopsi penuh) & `11 §1` vs `05 §1.4` (dilarang pada kartu konten) — terbuka di `11 §3 P-2`.
   - Nilai `--rs-glass-bg` terang di `05`: `rgba(255,255,255,.55)` (`§1.4`) vs `rgba(255,255,255,.82)` (`§10.2`).
   - Ikon tab aktif: outline (`02 §8`) vs Fill (`05 §8`); tombol primer maks. 1 (`01 §P3`) vs 1–2 (`05 §7`); kontras teks besar 4,5:1 semua ukuran (`01 §P10`) vs 3:1 untuk ≥18px bold (`06 §5`); status keputusan terbuka "tidak ada" (`09 §11`) vs masih ada (`09 §1`, `10 §9`, `11 §3`).
   - Istilah terlarang glosarium `06 §2` (`Event`, `keluhan`, `rating`, `evaluasi`) masih dipakai di `01`, `07`, `08`.
9. **Ketidaksesuaian `resora-v2/docs` vs kode aktual:**
   - Akurasi GPS maksimal: `ADR-0003` menyebut **20 m**, kode aktual (`check-in-policy.ts:1`) **40 m**.
   - Aktor login: `ADR-0002` menyebut hanya `SR`/`SYSTEM_ADMIN`, kode aktual mendukung `SR`, `DT`, `DITMAWA`, `SYSTEM_ADMIN`.
   - Prosedur tidak tercatat di `implementation.md §9`: `identity.identityCard`, `identity.publicIdentityCard`, dan `penilaian.manualEvaluatorOptions` ada di router namun hilang dari daftar §9; `dashboard/implementation.md §7` tidak memuat 3 endpoint baru (`socialIssues`, `timeline`, `externalEvaluation`).
