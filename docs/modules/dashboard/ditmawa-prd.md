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

## 10. User flow frontend terimplementasi (6 Desember 2026)

Bagian ini adalah observasi statis kode `resora-v2`, melengkapi status/kebutuhan di atas tanpa mengubah keputusan PM. Tidak dilakukan browser, akses database, login akun, ekspor, atau UAT pada penelusuran ini. Bukti lama di §6–7 tetap bukti historis, bukan pengujian yang dijalankan ulang.

Sumber: [pemilihan dashboard](../../../apps/web/src/features/identity/server/sr-dashboard.tsx), [Beranda Ditmawa](../../../apps/web/src/features/dashboard/ditmawa-dashboard.tsx), [halaman detail](../../../apps/web/src/features/dashboard/ditmawa-pages.tsx), [periode dan komponen state](../../../apps/web/src/features/dashboard/ditmawa-ui.tsx), [layout khusus Ditmawa](../../../apps/web/src/app/(authenticated)/ditmawa/layout.tsx), [slug route](../../../apps/web/src/app/(authenticated)/ditmawa/[halaman]/page.tsx).

### DIT-FE-01 — Masuk dan membaca Beranda

1. Ditmawa memakai `/login` bersama dan mengganti password ketika diwajibkan. Pembuatan akun dilakukan SUPERADMIN; detail ada pada [PRD Identitas](../identity/prd.md).
2. Buka `/dashboard`; server membaca aktor sesi dan merender dashboard Ditmawa. Tidak ada switch Personal/Manajemen pada dashboard ini.
3. Baca salam dan badge `Ditmawa · Pengawas Institusi`, lalu pilih periode SR bila tersedia. Overview diambil setelah state pilihan periode siap pada browser.
4. Tile menampilkan SR aktif, kegiatan pada periode, rasio kehadiran, rata-rata nilai final SR, pelanggaran aktif dan skor kebersihan terbaru. Klik tile membuka halaman agregat terkait; tidak membuka editor modul sumber.
5. Grafik Beranda menampilkan kehadiran per departemen, pelanggaran per jenis, kinerja final per departemen dan kebersihan per gedung. `Lihat detail` membuka halaman rincian masing-masing.
6. `Kegiatan terbaru` dan `Berita acara terbaru` menampilkan ringkasan; `Lihat semua` membuka daftar agregat. Itemnya sendiri bukan tautan ke detail kegiatan/berita acara operasional.
7. Saat memuat tampil skeleton; nilai belum tersedia tampil kosong/`—`, bukan dianggap nol. SectionResult non-ready menjelaskan empty/unavailable/coming_soon/error per sumber. Kegagalan request overview menampilkan alert `Ringkasan tidak dapat dimuat` dengan instruksi reload, bukan tombol retry khusus.

### DIT-FE-02 — Navigasi, periode, dan gerbang akses

1. Dari rail desktop atau Apps mobile pilih Organisasi, Kegiatan SR, Kehadiran & poin, Kinerja SR, Pelanggaran MABA, Kebersihan kamar, atau Berita acara harian. Profil tetap tersedia; Inbox/Portal DT tidak ditampilkan untuk Ditmawa.
2. `/ditmawa/<halaman>` memeriksa sesi dan rotasi password; selain aktor DITMAWA kembali `/dashboard`. Slug di luar tujuh halaman yang dikenal menghasilkan 404.
3. Setiap halaman memiliki breadcrumb Beranda, judul, penjelasan cakupan/privasi dan badge `Hanya baca · data agregat`. Tidak ada aksi simpan/edit/hapus data operasional.
4. Pilihan `Periode SR` disimpan pada sessionStorage per tab browser dan dipakai lintas halaman periodik. Jika id tersimpan tak lagi ditemukan pada daftar periode yang berhasil dimuat, frontend menghapus pilihan itu dan kembali mengikuti periode current dari API.
5. Picker memakai skeleton saat loading; bila daftar kosong atau tidak mendapat data ready, picker dapat tidak tampil. Tidak ada date-range bebas atau pencarian periode.
6. Organisasi menggunakan keanggotaan saat ini; Kinerja memakai periode evaluasi dari modul; Kebersihan memakai periode inspeksi sendiri. Ketiganya tidak mengikuti picker periode SR. Perbedaan ini ditulis pada scope note halaman.

### DIT-FE-03 — Struktur organisasi (`/ditmawa/organisasi`)

1. Pilih tile SR aktif atau menu Struktur organisasi.
2. Baca jumlah SR aktif, jumlah departemen, serta jumlah ketua departemen tercatat. Ini hitungan, bukan daftar nama ketua.
3. Bandingkan grafik SR aktif per departemen dan tabel departemen/jumlah SR aktif/jumlah ketua.
4. Tidak ada drill-down identitas anggota, pengelolaan jabatan, pencarian orang, atau daftar program kerja. Jika section tidak ready, area data menampilkan state sumber.

### DIT-FE-04 — Kegiatan SR (`/ditmawa/kegiatan`)

1. Pilih tile kegiatan atau `Lihat semua`, lalu pilih periode SR.
2. Baca total kegiatan, selesai dan berjalan/terjadwal. Tabel memuat judul, waktu mulai WIB, status dan penyelenggara (atau `—`).
3. Gunakan Sebelumnya/Berikutnya bila lebih dari satu halaman; permintaan menggunakan 10 item per halaman. Tombol batas dan tombol selama query fetching disabled.
4. Jika periode pilihan berbeda dari periode pada state pagination terakhir, halaman efektif menjadi 1. Jika pengguna kembali ke periode pada state pagination itu tanpa memakai pager pada periode lain, nomor halaman lama dapat muncul kembali (misalnya A halaman 3 → B halaman 1 → A halaman 3). `placeholderData` mempertahankan data query sebelumnya saat permintaan baru berlangsung; jangan menganggap baris langsung sudah sesuai periode baru sebelum respons diterima.
5. Baris tabel tidak membuka event detail, peserta, QR, lokasi atau dokumentasi; tidak ada CTA buat event. Kembali lewat breadcrumb/menu.

### DIT-FE-05 — Kehadiran dan poin (`/ditmawa/kehadiran`)

1. Pilih tile Rasio kehadiran atau menu Kehadiran & poin, lalu periode SR.
2. Baca jumlah kegiatan berpoin, peserta, rasio hadir beserta jumlah hadir/tidak, dan poin terkumpul dibanding maksimum.
3. Bandingkan grafik hadir/tidak hadir per departemen dan tabel departemen, hadir, tidak hadir, rasio serta poin. Rasio memakai hadir/(hadir+tidak hadir); pembagi nol tampil `—`.
4. Tidak ada detail individu, koreksi presensi manual, transaksi penyesuaian poin, scan QR, atau ekspor pada halaman ini. Flow operasional tersebut milik modul sumber.

### DIT-FE-06 — Kinerja SR (`/ditmawa/kinerja`)

1. Pilih tile rata-rata final atau menu Kinerja; baca periode evaluasi dan tanggal finalisasi yang diberikan sumber. Tidak ada picker periode SR pada halaman.
2. Baca rata-rata final, SR dinilai dibanding anggota, jumlah memenuhi standar dan perlu peningkatan.
3. Lihat grafik serta tabel rata-rata per departemen dan jumlah dinilai.
4. Hanya hasil final agregat yang dibaca; tidak ada daftar nilai individu, komentar rahasia, respons formulir mentah, input penilai atau finalisasi periode di sini. Belum ada final/data → state sumber, bukan angka contoh.

### DIT-FE-07 — Pelanggaran MABA (`/ditmawa/pelanggaran`)

1. Pilih tile/menu Pelanggaran, lalu periode SR.
2. Baca total laporan aktif, jenis terbanyak dan gedung terbanyak. Frontend mengurutkan data per jenis/gedung menurut jumlah menurun.
3. Lihat donut per jenis, bar per gedung dan tabel jenis/jumlah/porsi. Porsi dihitung dari jumlah jenis terhadap total aktif; pembagi nol tampil `—`.
4. Halaman tidak menyediakan pencarian pelanggar, identitas pelapor/pelanggar, kronologi, foto KTM, status penanganan atau aksi laporan. Detail pada `/violations/*` bukan tujuan klik baris agregat ini.

### DIT-FE-08 — Kebersihan kamar (`/ditmawa/kebersihan`)

1. Pilih tile/menu Kebersihan; frontend memilih periode inspeksi pertama yang dikembalikan sumber, terlepas dari picker periode SR.
2. Jika terdapat lebih dari satu periode inspeksi, pilih melalui dropdown lokal. Pilihan mengganti data yang ditampilkan dari response yang sama; tidak disimpan lintas halaman oleh hook periode SR.
3. Baca kamar target, terinspeksi beserta cakupan, dan rata-rata skala 1–5.
4. Grafik hanya memuat gedung dengan averageScore bukan null. Tabel tetap memuat semua gedung target, jumlah kamar, jumlah terinspeksi, cakupan dan skor; gedung belum dinilai ditulis `Belum dinilai`.
5. Jika belum ada gedung berskor, tampil pemberitahuan skor muncul setelah inspeksi final. Tidak ada label kamar, identitas penghuni, media inspeksi atau tombol isi/ubah laporan.

### DIT-FE-09 — Berita acara harian (`/ditmawa/berita-acara`)

1. Pilih `Lihat semua` berita acara atau menu terkait, lalu pilih periode SR.
2. Baca arsip berisi tanggal kegiatan WIB, konteks gedung/departemen, jenis kegiatan dan ringkasan.
3. Gunakan paginasi 10 item; tombol batas/fetching disabled. Periode yang berbeda dari state pagination terakhir memakai halaman efektif 1; kembali ke periode tersimpan tanpa memakai pager periode lain dapat memulihkan nomor halaman lama, sama seperti daftar kegiatan. Data sebelumnya dapat tetap tampak selama query baru berlangsung.
4. Tidak ada tautan baca body lengkap, nama penulis, lampiran atau komentar dari item arsip ini. Pembatasan tersebut berbeda dari feed operasional SR.

### DIT-FE-10 — Fitur mendatang dan batas error aktual

- Timeline Google Calendar, Isu sosial MABA dan Evaluasi eksternal tampil `Segera hadir`; menu disabled dan panel Beranda hanya menjelaskan status. Tidak ada flow OAuth kalender, assignment evaluator, input nilai eksternal atau pengelolaan isu sosial.
- Ekspor PDF/Excel, izin granular dan assignment pengawasan belum mempunyai kontrol pada UI ini. Keberadaan endpoint query atau kebutuhan PRD tidak menjadi bukti flow ekspor tersedia.
- `SectionNotice` menangani state yang **dikembalikan** API. Halaman detail belum mempunyai cabang `query.isError` atau retry sendiri; jika request transport gagal sebelum memberi data, `SectionNotice` dengan section undefined dapat tetap menampilkan skeleton. Ini batas implementasi yang perlu dibedakan dari state error per sumber pada respons sukses.
- Nilai KPI null ditampilkan `—`; nol yang datang sebagai nilai ready tetap nol. Tabel/grafik dibentuk dari response aktual, bukan fixture preview Dashboard RESORA.
