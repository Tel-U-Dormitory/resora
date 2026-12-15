# PRD — Formulir Penilaian SR (P3-01 Sesama SR + P3-02 Maba ke SR)

**Modul induk:** P1-01 Penilaian & Analitik (`penilaian`) — kapabilitas baru `forms`  
**Sumber:** tab `P3-01 Penilaian Sesama SR` (`FR-PEER-001`–`024`) dan `P3-02 Penilaian Maba ke SR` (`FR-MABA-001`–`024`) pada [FR Modul Sistem](https://docs.google.com/spreadsheets/d/1oDqX5oEaxT7wscJVUJHIsRL_y6rlSXeiVOiDTx2hr2Y/edit), dibaca 29 November 2026; [PRD Penilaian](prd.md); [Architecture](../../architecture.md); [ADR 0006](../../decisions/0006-modular-monolith.md); [spesifikasi mobile-native](../../design/mobile-native-spec.md).  
**Versi:** Phase 0 — Batch 3, revisi 1 (15 Desember 2026).  
**Status dokumen:** MVP memiliki skema `evaluation_forms`, `evaluation_form_questions`, `evaluation_form_responses`, `public_form_rate_limits`, route `/penilaian/isi` dan `/f/[token]`, serta API `penilaian.forms.*`/`penilaianPublicForm.*` pada `main@4b8dea71d99b60d250ec24f06856e60656f5c046`. Persetujuan MVP D-F1/D-F2 tidak mengubah seluruh FR P3 menjadi Approved; status kode bukan bukti migrasi remote, UAT atau rilis.

---

## 1. Latar belakang dan arahan

Arahan pengguna (29 November 2026):

1. P3-01 (Sesama SR) dan P3-02 (Maba ke SR) **digabung menjadi satu modul**.
2. HCO dapat **membuat formulir penilaian secara custom** (seperti Google Form) yang **terintegrasi dengan modul Penilaian**.
3. Formulir dapat ditujukan **khusus SR (login)** atau **pihak eksternal tanpa login** (Maba/penghuni, dan pihak lain).
4. Kerjakan **MVP** dulu, dengan UI/UX **mobile-native** dan gaya visual yang ada.

### 1.1 Konflik historis dan penyelesaian MVP (29 November 2026)

| ID | Konflik | Usulan |
| --- | --- | --- |
| **K1** | PRD Penilaian §3 butir 2 dan `FR-EVAL-033` (Approved): respons GForm SR/Maba masuk lewat **impor file, bukan form in-app**; P3 berstatus Pending. | **D-F1 disetujui:** Formulir in-app menjadi **jalur tambahan**, bukan pengganti. Impor file GForm tetap berlaku. Kedua jalur menulis ke tabel respons yang sama dengan deduplikasi yang sama. |
| **K2** | PRD Penilaian §3 butir 6: jangan membangun autentikasi baru untuk mahasiswa/pihak eksternal. | **D-F2 disetujui:** Responden eksternal **tidak login dan tidak punya akun**. Tidak ada autentikasi baru. Integritas dijaga lewat tautan rahasia per formulir, rate limit, dan pengecualian respons oleh HCO (lihat D-F2). |

---

## 2. Tujuan

1. HCO membuat instrumen penilaian SR sendiri tanpa bergantung pada Google Form dan tanpa impor manual.
2. SR menilai rekan dan pihak eksternal menilai SR langsung dari ponsel, satu target per layar, dalam waktu singkat.
3. Respons valid dari formulir yang ditautkan ke komponen penilaian **langsung masuk** ke perhitungan Penilaian (komponen GForm SR/Maba 50% atau Evaluasi Eksternal), dengan aturan yang sama dengan impor: lengkap, non-self, dan tanpa duplikat.
4. Privasi responden mengikuti D07: identitas dan komentar hanya untuk HCO dan SUPERADMIN.

**Bukan tujuan MVP:** survei umum di luar penilaian SR, editor bercabang/logika lompat, draft respons, edit setelah kirim, notifikasi, akun baru untuk eksternal, CAPTCHA pihak ketiga.

---

## 3. Konsep

| Konsep | Arti |
| --- | --- |
| **Formulir** | Instrumen milik satu periode evaluasi. Berisi judul, deskripsi, audiens, cakupan target, jendela waktu, daftar pertanyaan, dan opsional tautan komponen. |
| **Audiens** | `SR` — responden adalah SR aktif yang login. `EKSTERNAL` — responden siapa pun pemegang tautan publik, tanpa login. |
| **Target** | SR yang dinilai. Satu respons = satu responden menilai satu target SR. |
| **Cakupan target** | Daftar SR yang boleh dinilai: `SEGEDUNG` (gedung responden; untuk eksternal, gedung yang dipilih responden), `SEDEPARTEMEN` (khusus audiens SR), atau `SEMUA_SR`. Diri sendiri selalu dikecualikan. |
| **Komponen tertaut** | `TIDAK_ADA` (hanya dikumpulkan dan direkap), `GFORM_SR_MABA` (komponen 50%), atau `EKSTERNAL` (evaluasi eksternal terpisah). |

### 3.1 Jenis pertanyaan (MVP)

| Jenis | Isi |
| --- | --- |
| `SKALA_5` | Skala 1–5 (1 Sangat Kurang … 5 Sangat Baik). Satu-satunya jenis yang dihitung ke skor. |
| `PILIHAN` | Pilihan tunggal, 2–10 opsi. |
| `TEKS_PENDEK` | Teks maksimal 200 karakter. |
| `PARAGRAF` | Teks maksimal 2.000 karakter. Dipakai sebagai komentar/masukan. |

Setiap pertanyaan punya judul, deskripsi opsional, dan tanda wajib. Maksimal 40 pertanyaan per formulir.

### 3.2 Aturan formulir yang ditautkan ke komponen

Agar hasilnya sama dengan Pedoman dan rumus P1-01 tidak berubah:

- `GFORM_SR_MABA`: tepat **20** pertanyaan `SKALA_5`, semuanya wajib. Total respons 20–100.
- `EKSTERNAL`: tepat **10** pertanyaan `SKALA_5`, semuanya wajib. Total respons 10–50.
- Pertanyaan jenis lain boleh ada, tetapi **tidak dihitung** ke skor. Isi `PARAGRAF` diperlakukan sebagai komentar (D07).
- Server menolak publikasi bila aturan ini tidak terpenuhi.
- Saat dikirim, respons valid ditulis ke `evaluation_gform_responses` dengan `cycleNumber` milik formulir, sehingga rekap, kelengkapan, finalisasi, dan ekspor P1-01 bekerja tanpa perubahan rumus.

### 3.3 Siklus hidup

`DRAFT` → `PUBLISHED` → `CLOSED`.

- **DRAFT:** HCO bebas mengubah semuanya. Belum bisa diisi.
- **PUBLISHED:** bisa diisi selama `opensAt ≤ sekarang < closesAt`. Pertanyaan, audiens, cakupan, dan komponen **terkunci**. Judul, deskripsi, dan `closesAt` masih bisa diubah.
- **CLOSED:** ditutup manual oleh HCO atau berstatus efektif CLOSED saat `closesAt` lewat (`effectiveFormStatus` tidak menulis status DB hanya karena waktu habis). Tidak menerima respons.
- Formulir pada periode evaluasi berstatus `FINAL` tidak menerima respons dan tidak bisa dipublikasikan ulang. Gate create/update/questions/publish/exclusion memblokir FINAL. Close PUBLISHED dan delete DRAFT tanpa respons masih tersedia di backend; keduanya tidak mengubah nilai final, tetapi batas lifecycle perlu konsisten dengan target governance. Saat REVISING pengiriman masih diizinkan oleh kode form (CF-10), berbeda dari event/departemen. Jangan menganggap kebijakan revisi sudah seragam.
- Draft dapat dihapus. Formulir yang sudah memiliki respons tidak dapat dihapus.

---

## 4. Kebutuhan fungsional MVP

Traceability ke tab P3 dicantumkan di kolom terakhir. Baris P3 yang tidak tercantum di sini berada di luar MVP (§7).

### 4.1 HCO — kelola formulir

| ID | Kebutuhan | Asal FR |
| --- | --- | --- |
| `FORM-01` | Lihat daftar formulir per periode evaluasi dengan status, audiens, jumlah respons, dan jendela waktu. | PEER-001, MABA-001 |
| `FORM-02` | Buat formulir: judul, deskripsi, audiens, cakupan target, komponen tertaut, siklus, `opensAt`/`closesAt`. | PEER-013, MABA-011 |
| `FORM-03` | Susun pertanyaan: tambah, ubah, hapus, urutkan, tandai wajib. Tersedia kerangka cepat **"20 skala (GForm SR/Maba)"** dan **"10 skala (Eksternal)"** berisi pertanyaan kosong untuk diisi HCO (pertanyaan resmi belum tersedia, `FR-MABA-004`). | MABA-023, PEER-006 |
| `FORM-04` | Pratinjau formulir sebagaimana dilihat responden. | — |
| `FORM-05` | Publikasikan, ubah tanggal tutup, tutup formulir. | PEER-012, MABA-009 |
| `FORM-06` | Salin tautan publik (audiens eksternal) dan bagikan lewat share sheet ponsel. | MABA-001 |
| `FORM-07` | Pantau progres: jumlah respons, jumlah responden, dan jumlah respons per target. | PEER-015, MABA-013 |
| `FORM-08` | Lihat hasil per target: jumlah respons valid, rata-rata total, rata-rata per pertanyaan, dan distribusi pilihan. | PEER-016–018, MABA-014–016 |
| `FORM-09` | Lihat respons individual beserta identitas responden dan komentar — **hanya HCO dan SUPERADMIN** (D07). | PEER-018, MABA-022 |
| `FORM-10` | Kecualikan respons tidak sah dengan alasan wajib. Respons dikeluarkan dari rekap (termasuk dari komponen tertaut) dan tercatat di audit. Pengecualian dapat dibatalkan. | PEER-019, MABA-017 |

### 4.2 Responden SR (login)

| ID | Kebutuhan | Asal FR |
| --- | --- | --- |
| `FORM-11` | Lihat daftar formulir yang sedang terbuka untuk SR, dengan batas waktu dan progres pribadi ("3 dari 8 SR dinilai"). | PEER-001, 010, 012 |
| `FORM-12` | Lihat daftar target sesuai cakupan, tanpa diri sendiri, dengan status sudah/belum dinilai. | PEER-002–005 |
| `FORM-13` | Isi dan kirim satu respons per target. Pertanyaan wajib yang belum dijawab ditandai dan tombol kirim memandu ke pertanyaan pertama yang kosong. | PEER-006, 007, 009 |
| `FORM-14` | Pengiriman ulang untuk pasangan responden–target yang sama pada formulir yang sama ditolak. | PEER-020 |

### 4.3 Responden eksternal (tanpa login)

| ID | Kebutuhan | Asal FR |
| --- | --- | --- |
| `FORM-15` | Buka formulir dari tautan publik di luar shell aplikasi, tanpa login. | MABA-001 |
| `FORM-16` | Isi identitas responden sesuai D-F2, lalu pilih gedung. | MABA-002 |
| `FORM-17` | Pilih SR target dari gedung tersebut. Yang ditampilkan hanya **nama dan gedung** SR, cukup agar target tidak tertukar. | MABA-002, 003 |
| `FORM-18` | Isi dan kirim respons. Setelah terkirim, dapat langsung menilai SR lain di gedung yang sama. | MABA-004–007 |
| `FORM-19` | Lihat status formulir belum dibuka, sudah ditutup, atau tidak ditemukan dengan pesan yang jelas. | MABA-009 |

### 4.4 Integrasi Penilaian

| ID | Kebutuhan | Asal FR |
| --- | --- | --- |
| `FORM-20` | Respons valid pada formulir tertaut tercatat sebagai respons komponen yang sama dengan impor GForm. Rekap, kelengkapan, finalisasi, dan dashboard P1-01 membacanya tanpa logika baru. | PEER-022, MABA-020 |
| `FORM-21` | Respons yang dikecualikan (`FORM-10`) dihapus dari komponen tertaut secara atomik. Pengecualian dibatalkan → respons dikembalikan. Diblokir bila periode `FINAL` (harus lewat `openRevision`). | PEER-019, 021 |
| `FORM-22` | Hasil di sisi SR target tetap mengikuti P1-01: hanya setelah `FINAL`, tanpa identitas responden, komentar, atau respons individual. | PEER-024, MABA-024 |

---

## 5. Akses dan aturan bisnis

### 5.1 Matriks akses

| Operasi | HCO aktif | SUPERADMIN | SR aktif | Publik (tanpa login) |
| --- | --- | --- | --- | --- |
| Kelola formulir, lihat progres & hasil agregat (`FORM-01`–`08`) | Ya | Ya | Tidak | Tidak |
| Lihat respons individual, identitas, komentar (`FORM-09`) | Ya | Ya (D07) | Tidak | Tidak |
| Kecualikan respons (`FORM-10`) | Ya | Ya | Tidak | Tidak |
| Isi formulir audiens `SR` | Bila SR aktif | Bila SR aktif (bukan `SYSTEM_ADMIN`) | Ya | Tidak |
| Isi formulir audiens `EKSTERNAL` | Lewat tautan publik | Lewat tautan publik | Lewat tautan publik | Ya, selama terbuka |

"HCO aktif" mengikuti pemetaan PRD Penilaian §4.1 dan capability routine. SYSTEM_ADMIN memiliki hak administratif penuh pada pengelolaan formulir dan laporan; tidak memperoleh hak submit sebagai SR atau memalsukan responden. Tautan publik tanpa login tetap jalur responden eksternal, bukan impersonasi administratif. Seluruh pemeriksaan dilakukan di server.

### 5.2 Validasi respons (server)

1. Formulir `PUBLISHED`, dalam jendela waktu, dan periode evaluasinya tidak `FINAL`.
2. Audiens cocok: `SR` wajib login sebagai SR aktif. `EKSTERNAL` dipanggil lewat token publik formulir.
3. Target adalah SR aktif pada roster periode SR yang terikat periode evaluasi, termasuk dalam cakupan target, dan bukan responden sendiri.
4. Setiap pertanyaan wajib terjawab. Nilai sesuai jenisnya (skala 1–5, opsi valid, batas panjang teks).
5. Satu respons per `(formulir, responden, target)`, dan untuk formulir tertaut juga per `(periode, sumber, siklus, responden, target)` sesuai deduplikasi P1-01. Pelanggaran ditolak dengan pesan "sudah pernah menilai SR ini".
6. Penyimpanan respons dan salinannya ke komponen tertaut terjadi dalam **satu transaksi**.

### 5.3 Privasi

- Identitas responden disimpan untuk deduplikasi dan audit, tetapi hanya diproyeksikan ke HCO dan SUPERADMIN.
- Endpoint publik untuk form terbuka mengembalikan informasi instrumen, pilihan gedung dan identitas tampilan target SR beserta identifier teknis yang diperlukan untuk submit. Tidak boleh mengekspos NIM target, komentar, identitas responden lain atau data nilai. D-F3 (publikasi nama/gedung) masih default sementara; verifikasi DTO dan cakupan pada Phase 1.
- Token publik formulir acak dan tidak dapat ditebak. Menutup formulir langsung mematikan seluruh endpoint publiknya.

### 5.4 Keamanan endpoint publik

- Rate limiter khusus publik sudah tersedia di `forms/public-rate-limit.ts` dan dipanggil oleh `penilaianPublicForm.get`, `targets`, `submit`. Budget read bersama 60/menit, submit 20/menit per client IP; IP tak diketahui memakai bucket `unknown`. Penyimpanan PostgreSQL `public_form_rate_limits` dengan batas 10.000 bucket per jenis dan pembersihan expired; admission diserialisasi per jenis dengan advisory lock. Audit kapasitas/contension SEC-03 tetap terbuka. Ini bukan klaim limiter tRPC universal atau verifikasi produksi.
- Honeypot field anti-bot: field terisi menghasilkan respons sukses semu tanpa menyimpan jawaban pada server (`submitPublicForm`). Tanpa CAPTCHA pihak ketiga. NIM/nama adalah identitas yang diklaim responden, bukan verifikasi kepemilikan identitas; deduplikasi dan pengecualian HCO tidak menghilangkan risiko penyalahgunaan.
- Batas ukuran input dan jumlah jawaban mengikuti §3.1.

---

## 6. Desain UX mobile-native (ringkas)

Mengikuti [mobile-native-spec](../../design/mobile-native-spec.md), [Design System v2](../../design/design-system-v2.md) sebagai baseline teknis PM-01–03, dan **gaya visual yang ada** (Plus Jakarta Sans, shell 1200px, token/komponen existing). Rute publik tetap di luar shell. Hanya tata letak dan interaksi yang dirancang untuk ponsel.

| Layar | Pola |
| --- | --- |
| **Penilaian SR** (`/penilaian/isi`) | Daftar formulir terbuka (baris: judul, sisa waktu, progres "3/8"). Ketuk → daftar target dengan status titik (sudah/belum) dan tombol "Nilai" pada baris belum dinilai. |
| **Isi formulir** (SR & publik) | Header berisi nama target. Pertanyaan berurutan, skala sebagai 5 tombol bulat besar (target sentuh ≥ 44px) dengan label ujung "Sangat Kurang / Sangat Baik". Bar bawah sticky: progres "14/20 terjawab" + tombol **Kirim**. Kirim dengan jawaban kurang → gulir ke pertanyaan kosong pertama dan beri penanda merah. Sukses → kembali ke daftar target dengan pesan singkat dan target berikutnya disorot. |
| **Kelola formulir** (HCO, di workspace `/penilaian`) | Tab "Formulir": daftar per periode + FAB **Buat formulir**. Detail formulir memakai segmen **Pertanyaan · Hasil · Respons**. Pertanyaan diedit lewat bottom sheet per pertanyaan; urutan dengan tombol naik/turun (tanpa drag, agar aman di layar sentuh). Aksi status (Publikasikan/Tutup/Salin tautan) di app bar. |
| **Publik** (`/f/[token]`) | Di luar shell aplikasi, tanpa navbar. Langkah: identitas → gedung → pilih SR → isi. Satu kolom, ringan, bisa dipakai di ponsel murah. |

Desktop memakai komponen yang sama dengan lebar konten maksimal.

---

## 7. Di luar MVP

`FR-PEER-008` draft respons · `FR-PEER-011` edit setelah kirim · `FR-PEER-023` / `FR-MABA-021` ekspor khusus formulir (ekspor rekap P1-01 tetap berlaku) · `FR-MABA-016` pengaturan ambang minimum responden pada fitur formulir (di luar MVP ini; requirement minimum persentase kelengkapan GForm P1-01 tetap menunggu angka/denominator HCO, lihat D04 dan FG-EVAL-01) · `FR-MABA-010` integrasi Aspirasi Anonim (P4-02) · notifikasi/pengingat · logika bercabang · unggah file · formulir umum di luar penilaian SR.

---

## 8. Arsitektur dan data (keputusan teknis — didelegasikan ke Nafi/Codex)

- **Kepemilikan:** tetap di modul `penilaian` sebagai kapabilitas `packages/api/src/modules/penilaian/forms/` dan `apps/web/src/features/penilaian/forms/`. Tidak ada modul atau domain baru.
- **Tabel kapabilitas yang ditemukan pada schema (lihat PRD Penilaian §6/§11):**
  - `evaluation_forms` (periode, judul, deskripsi, audiens, cakupan, komponen, siklus, status, jendela waktu, token publik, pembuat).
  - `evaluation_form_questions` (formulir, urutan, jenis, judul, deskripsi, wajib, opsi).
  - `evaluation_form_responses` (formulir, kunci responden, identitas responden, target, gedung, jawaban jsonb, `gform_response_id` untuk deduplikasi impor GForm, total skala, status dikecualikan + alasan, serta kolom moderasi komentar `comment_moderation_status` / `comment_moderated_by_user_id` / `comment_moderated_at` / `comment_moderation_reason`).
  - `public_form_rate_limits` menyimpan bucket rate limit publik lintas instance.
  - Audit memakai `evaluation_audits` yang ada.
- **Integrasi komponen:** respons tertaut ditulis ke `evaluation_gform_responses` dengan `sourceReference = form:<id>`. Kolom asal (`IMPORT`/`FORM`) ditambahkan, dan `imported_by_user_id` menjadi nullable untuk asal `FORM`. Migrasi lokal saja; penerapan ke database remote butuh ACC terpisah (D10).
- **Identitas:** roster, gedung, dan nama SR dibaca lewat `identity.public.ts` (`readSrPeriodEvaluationRoster`, `getActiveBuildings`, `getLiveOperationalIdentity`). Tanpa query langsung ke tabel Identity.
- **Transport:** prosedur terautentikasi di bawah `penilaian.forms.*`. Prosedur publik `penilaianPublicForm.*` memakai `publicProcedure` + rate limit.
- **Uji:** unit untuk validasi jawaban, aturan publikasi, cakupan target, dan deduplikasi; integrasi PostgreSQL lokal untuk transaksi respons ke komponen tertaut; verifikasi browser lokal mobile 375px dan desktop dengan data sintetis.

---

## 9. Keputusan

| ID | Pertanyaan | Keputusan (29 Nov 2026) |
| --- | --- | --- |
| **D-F1** | Setujui formulir in-app sebagai **jalur tambahan** untuk komponen GForm SR/Maba dan Eksternal (konflik K1)? | **Disetujui:** jalur tambahan; impor file tetap ada. |
| **D-F2** | Bagaimana mengenali responden eksternal tanpa login? (a) isian **NIM + nama** wajib, deduplikasi berdasarkan NIM yang dinormalisasi; (b) tautan unik per responden yang dibagikan HCO; (c) anonim penuh tanpa deduplikasi. | **Disetujui: (a) NIM + nama.** Risiko: NIM orang lain bisa dipakai; mitigasi lewat pengecualian HCO (`FORM-10`). |
| **D-F3** | Nama SR per gedung boleh tampil di tautan publik selama formulir terbuka? | **Default sementara** (akan disesuaikan): ya, hanya nama + gedung. |
| **D-F4** | Respons SR dan Maba digabung dalam satu komponen 50% (seperti GForm saat ini) atau dipisah? (`FR-MABA-018`) | **Default sementara**: digabung untuk siklus yang sama; kode publikasi menolak form komponen sama yang tumpang tindih waktu dengan siklus berbeda, agar SR/Maba tidak dihitung dua kali. Agregasi lintas siklus dijumlahkan mengikuti D04 PRD induk. |
| **D-F5** | Cakupan target penilaian sesama SR: segedung, sedepartemen, atau dipilih per formulir? (`FR-PEER-002`–`004`) | **Default sementara** (akan disesuaikan): dipilih HCO per formulir. |
| **D-F6** | Branch kerja: lanjut di `feat/modul-penilaian-sr` atau branch lain? | **Disetujui:** branch baru `feat/form-penilaian` dari `dev-local`. |

---

## 10. Acceptance criteria MVP

| ID | Skenario |
| --- | --- |
| **AC-F1** | HCO membuat formulir, menyusun pertanyaan, memublikasikan, dan menutupnya. Non-HCO ditolak di server. Formulir tertaut tidak bisa dipublikasikan tanpa tepat 20/10 pertanyaan skala wajib. |
| **AC-F2** | SR mengisi formulir audiens SR hanya untuk target dalam cakupannya. Menilai diri sendiri, target di luar cakupan, jawaban wajib kosong, nilai di luar rentang, dan pengiriman ganda ditolak. |
| **AC-F3** | Pengguna tanpa login dapat mengisi formulir eksternal lewat tautan saat formulir terbuka. Tautan formulir draft/tutup/tidak dikenal tidak membocorkan isi. Rate limit berlaku. |
| **AC-F4** | Respons tertaut muncul di rekap P1-01 dengan total dan rata-rata yang sama seperti bila diimpor. Pengecualian respons mengubah rekap secara atomik dan tercatat di audit. Respons ditolak bila periode `FINAL`. |
| **AC-F5** | Identitas responden dan komentar hanya terlihat oleh HCO dan SUPERADMIN. Tidak ada di DTO SR, dashboard, maupun endpoint publik. |
| **AC-F6** | Layar isi formulir dan kelola formulir lolos verifikasi browser lokal pada 375px dan desktop: target sentuh, navigasi ke pertanyaan kosong, state kosong/memuat/error, dan gaya visual existing tidak berubah. |


## 11. User flow frontend terimplementasi (6 Desember 2026)

Snapshot ini berasal dari penelusuran statis frontend historis `resora-v2` (6 Desember), dengan anotasi Phase 0 terhadap `main@4b8dea7`. Status Draft/Pending di luar MVP yang disetujui tetap berlaku; keberadaan UI/API tidak mengubah persetujuan P3, tidak membuktikan UAT atau rilis. Komponen pengelola, pengisian SR dan pengisian publik terhubung ke query/mutasi tRPC. Hanya **Pratinjau** pengelola merupakan simulasi lokal yang tidak mengirim respons.

### 11.1 Titik masuk dan daftar formulir pengelola

**Aktor:** pengguna dengan capability `canManageRoutine`; **rute:** `/penilaian?tab=forms`, setelah guard sesi/password dan pemilihan periode pada [PRD induk §10.1](prd.md#101-masuk-memilih-periode-dan-navigasi-workspace).

1. Buka **Formulir**; UI memuat daftar untuk periode terpilih dengan judul, audiens, jumlah soal/respons, dan status Draft/Terbuka/Ditutup.
2. Loading tampil sebagai skeleton; error memiliki **Coba lagi**. Jika belum ada formulir, empty state menawarkan **Buat formulir** saat periode belum FINAL; saat FINAL pengguna diminta memilih periode terbuka.
3. Pada daftar berisi data, **Buat formulir** berada di bagian atas bila bukan FINAL. Pilih satu baris untuk membuka detail internal pada workspace yang sama; tidak ada rute detail formulir terpisah.
4. Detail memiliki tab **Pertanyaan**, **Hasil**, dan **Respons** serta tombol kembali ke daftar. Jika pemuatan detail gagal, tampil pesan dan **Kembali ke daftar**.

**Sumber:** [workspace](../../../apps/web/src/features/penilaian/workspace.tsx), [pengelola formulir](../../../apps/web/src/features/penilaian/forms/forms-manager-panel.tsx).

### 11.2 Membuat dan mengubah informasi formulir

1. **Buat formulir** membuka bottom sheet. Isi judul (maksimum 160 karakter), deskripsi opsional (1.000), audiens SR login atau eksternal publik, peran responden, cakupan target, siklus 1–12, komponen tertaut, waktu buka dan tutup. Default formulir baru: SR, segedung, tidak ditautkan, siklus pertama, jendela sekitar tujuh hari.
2. Audiens SR mengunci peran menjadi SR. Eksternal menyediakan Maba/ASUS/Ditmawa dan tidak menyediakan cakupan sedepartemen. Memilih komponen SR/Maba menyesuaikan cakupan segedung dan peran SR/Maba; komponen eksternal menyesuaikan audiens/peran ASUS atau Ditmawa.
3. Aturan kombinasi serta waktu tutup setelah waktu buka ditampilkan sebagai pesan validasi. Judul kosong ditolak saat submit; tombol simpan nonaktif saat validasi kombinasi gagal atau sedang menyimpan.
4. Setelah API sukses, sheet tutup, daftar dimuat ulang, dan detail formulir baru dibuka untuk menambah pertanyaan. Error menampilkan toast dan sheet tetap dapat diperbaiki.
5. Pada detail **Edit info** tersedia selama status bukan CLOSED dan periode bukan FINAL. Untuk DRAFT seluruh pengaturan dapat diubah. Untuk PUBLISHED, UI mengunci audiens/peran/cakupan/siklus/komponen/waktu buka; judul, deskripsi dan waktu tutup masih bisa diubah. **Batal** menutup tanpa mengirim mutasi.

**Sumber:** [editor info](../../../apps/web/src/features/penilaian/forms/form-settings-sheet.tsx), [aturan yang dipakai editor](../../../packages/api/src/modules/penilaian/forms/forms.contracts.ts).

### 11.3 Menambah, mengedit, mengurutkan dan menghapus pertanyaan

**Prasyarat UI:** formulir DRAFT.

1. Pada **Pertanyaan**, **Tambah pertanyaan** membuka sheet dengan jenis Skala 1–5, Pilihan tunggal, Teks pendek, atau Paragraf/komentar. Isi pertanyaan (maksimum 300), keterangan opsional (500) dan opsi wajib.
2. Jenis Pilihan menyediakan dua opsi awal, tambah sampai sepuluh, dan penghapusan opsi. Saat menyimpan, judul wajib nonkosong dan pilihan perlu minimal dua opsi nonkosong; pelanggaran menghasilkan toast, tanpa penyimpanan.
3. **Simpan Pertanyaan** menambah atau mengganti item lalu mengirim seluruh daftar pertanyaan ke API. Sheet editor ditutup setelah menyerahkan draft ke handler; jika mutasi gagal toast ditampilkan, tanpa klaim perubahan sudah tersimpan.
4. Tombol naik/turun memindah satu posisi dan langsung menyimpan daftar; batas pertama/terakhir dan pending menonaktifkan arah terkait. **Edit** memuat nilai item ke sheet. **Hapus pertanyaan** langsung menyimpan daftar tanpa item itu, tanpa konfirmasi kedua.
5. Tombol **20 skala (GForm SR/Maba)** atau **10 skala (Eksternal)** mengganti seluruh daftar dengan kerangka skala wajib, bukan menambahkan ke daftar lama. Judul indikator pada kerangka merupakan teks awal yang dapat diedit.
6. Sukses penyimpanan menampilkan toast dan refresh data. Jika daftar kosong, UI mengarahkan untuk menambah manual atau memakai kerangka. Saat bukan DRAFT, kontrol perubahan pertanyaan tidak ditampilkan. Kontrol pertanyaan memeriksa DRAFT; penguncian FINAL tidak diterapkan seragam pada semua tombol editor ini, sehingga validasi server tetap menentukan penerimaan.

**Sumber:** [pengelola pertanyaan](../../../apps/web/src/features/penilaian/forms/forms-manager-panel.tsx), [sheet pertanyaan](../../../apps/web/src/features/penilaian/forms/question-editor-sheet.tsx), [kerangka skala](../../../apps/web/src/features/penilaian/forms/forms-ui.ts).

### 11.4 Pratinjau, publikasi, tutup dan hapus draft

1. **Pratinjau** membuka sheet dengan contoh target SR dan pertanyaan saat ini. Jawaban dimulai kosong; **Uji Validasi Kirim** menggunakan aturan pertanyaan wajib, lalu hanya menampilkan toast simulasi valid. Tidak ada respons yang dikirim ke server.
2. Pada DRAFT, UI menampilkan **Syarat sebelum publikasi** bila belum valid. Minimal satu pertanyaan dan pilihan minimal dua opsi diperlukan. Komponen SR/Maba perlu tepat 20 skala wajib; komponen eksternal tepat 10 skala wajib, selain validasi pengaturan.
3. **Publikasikan** hanya muncul pada DRAFT dan periode bukan FINAL; nonaktif bila syarat belum terpenuhi atau pending. Setelah API sukses, status/detail dimuat ulang dan toast menyatakan formulir siap diisi.
4. PUBLISHED menawarkan **Tutup formulir**. Klik pertama membuka peringatan bahwa formulir tidak dapat dibuka kembali; **Ya, tutup** mengirim mutasi, **Batal** membatalkan. Tidak ada flow buka ulang pada UI.
5. DRAFT tanpa respons menawarkan **Hapus draft** dengan konfirmasi permanen **Ya, hapus**. Sukses menghapus pilihan detail dan kembali ke daftar. Tombol konfirmasi nonaktif selama mutasi.
6. FINAL mengunci pembuatan/publikasi serta pengecualian respons. Namun tombol lifecycle tutup/hapus memeriksa status/keberadaan respons tanpa kondisi FINAL eksplisit. `closeForm`/`deleteForm` pada backend juga tidak memeriksa status periode FINAL; close hanya untuk PUBLISHED, delete hanya DRAFT tanpa respons. Jangan menganggap semua aksi detail terkunci; evaluasi apakah lifecycle administratif non-skoring ini memang boleh saat final, tanpa mengubah snapshot nilai.

**Sumber:** [lifecycle dan pratinjau](../../../apps/web/src/features/penilaian/forms/forms-manager-panel.tsx), [validasi publikasi](../../../packages/api/src/modules/penilaian/forms/forms.contracts.ts).

### 11.5 Menyalin dan membagikan tautan publik

1. Untuk formulir eksternal yang mempunyai `publicToken`, detail menampilkan path `/f/[token]` serta **Salin tautan** dan **Bagikan**. Alamat penuh memakai origin browser saat ini.
2. **Salin tautan** mencoba clipboard; jika tidak tersedia, toast menampilkan tautan untuk disalin manual.
3. **Bagikan** mencoba dialog berbagi bawaan perangkat. Bila dibatalkan/gagal/tidak tersedia, UI beralih ke clipboard, lalu menampilkan tautan jika clipboard gagal. Ini merupakan kemampuan UI pengguna; penelusuran dokumentasi ini tidak membagikan tautan atau menghubungi pihak lain.

**Sumber:** [aksi tautan](../../../apps/web/src/features/penilaian/forms/forms-manager-panel.tsx).

### 11.6 Pengisian SR: daftar formulir → target → isi → kembali ke target

**Rute:** `/penilaian/isi`; guard mengharuskan aktor SR, sesi valid, dan lolos `requiresPasswordChange`; rotasi awal SR biasa sukarela sesuai keputusan 14 Oktober, rotasi wajib yang berlaku tetap ditegakkan. SUPERADMIN non-SR tidak mendapatkan jalur ini hanya dari grant admin.

1. SR membuka halaman langsung atau melalui **Buka Formulir** di tab Input Penilaian. UI memuat formulir terbuka, progres target sudah dinilai/total, sisa waktu dan status Selesai. Loading, error dengan **Coba lagi**, dan belum ada formulir terbuka dibedakan.
2. Pilih formulir untuk memuat tugas/target. UI menampilkan progres, tanggal tutup, segmen **Belum / Sudah**, kelompok departemen dan penanda target berikutnya. Jika target lebih dari sepuluh, tersedia pencarian nama; pencarian melintasi kedua segmen dan mendahulukan target belum selesai.
3. Target kosong, nama tidak cocok, semua selesai, atau belum ada yang dinilai mempunyai pesan masing-masing. Jika formulir tidak lagi `open`, tampil banner ditutup/FINAL dan target tidak dapat dibuka untuk mengisi.
4. Pilih target belum dinilai untuk membuka layar **Isi Penilaian**, identitas target, pertanyaan dan bar progres. Target yang sudah selesai menjadi informasi tanpa aksi mengirim ulang.
5. Isi jawaban lalu **Kirim Penilaian** dengan validasi §11.8. Selama submit tombol menampilkan Mengirim; kegagalan API ditampilkan melalui toast dan jawaban tetap di state agar dapat dicoba lagi.
6. Sukses menampilkan nama target pada toast, menghapus jawaban, kembali ke daftar target dan menandai target belum selesai berikutnya. Query di-refresh untuk progres terbaru; pengguna memilih target selanjutnya sendiri.
7. Tombol kembali dari pengisian menghapus jawaban lokal dan kembali ke target. Kembali dari target menghapus pilihan formulir/filter. Tidak ada draft tersimpan lintas reload, dialog pemulihan draft, atau editor respons setelah kirim pada flow ini.

**Sumber:** [guard SR](../../../apps/web/src/app/(authenticated)/penilaian/isi/page.tsx), [workspace pengisian SR](../../../apps/web/src/features/penilaian/forms/sr-forms-workspace.tsx).

### 11.7 Pengisian eksternal: token → identitas → gedung → SR → isi → terkirim

**Rute publik:** `/f/[token]`, di luar layout login. Pemegang tautan tidak membuat akun eksternal dalam flow ini.

1. Saat dibuka, UI meminta formulir berdasarkan token. Loading, error dengan retry, `NOT_FOUND` (tautan tidak valid/belum terbit), `NOT_YET` (jadwal buka), dan formulir ditutup memiliki layar khusus. Hanya `OPEN` meneruskan pengisian.
2. Responden mengisi **NIM** 3–32 karakter dan **Nama lengkap** 2–120; **Lanjut Pilih Gedung** memvalidasi panjang dan menampilkan pesan pada area identitas bila gagal. Ini validasi input, bukan verifikasi identitas kampus. Field honeypot tersembunyi ikut diteruskan hanya bila terisi.
3. Pilih salah satu gedung dari API. **Ubah identitas** kembali ke tahap pertama; tanpa gedung tampil pesan belum ada data.
4. UI memuat target SR pada gedung. Loading, error dengan retry dan tidak ada SR ditampilkan; **Ganti gedung** kembali ke pilihan gedung. Daftar menunjukkan nama target dan gedung, tanpa menambahkan NIM SR ke tampilan target.
5. Pilih SR untuk membuka pertanyaan, kemudian kirim melalui validasi bersama. Payload membawa token, identitas yang diketik, gedung, target, dan jawaban. Error melalui toast mempertahankan layar pengisian; sukses membuka **Penilaian Terkirim** dengan nama responden dan target.
6. Layar selesai menawarkan **Nilai SR lain di gedung ini** atau **Ganti gedung**. Identitas tetap dipakai; jawaban/target dibersihkan. Target yang telah dikirim dalam sesi komponen ditandai Terkirim dan tidak dapat dipilih lagi.
7. Penanda terkirim hanya state sesi halaman, bukan riwayat permanen di browser; setelah reload frontend tidak mengklaim sudah mengetahui semua kiriman terdahulu. Deduplikasi/kelayakan sebenarnya tetap tanggung jawab API. Tidak ada verifikasi akun, CAPTCHA atau draft publik yang ditambahkan oleh flow frontend ini.

**Sumber:** [route publik](../../../apps/web/src/app/f/[token]/page.tsx), [flow publik](../../../apps/web/src/features/penilaian/forms/public-form-flow.tsx).

### 11.8 Pola pertanyaan, validasi wajib dan feedback kirim bersama

1. UI menampilkan target dan pertanyaan berurutan; tipe skala berupa pilihan 1–5, pilihan tunggal berupa opsi, teks pendek maksimum 200 karakter, dan paragraf maksimum 2.000. Teks memperlihatkan penghitung karakter; pertanyaan wajib diberi penanda.
2. Bar bawah menampilkan jumlah terjawab/total, jumlah wajib, progres, dan **Kirim Penilaian**. Tombol nonaktif saat tidak ada pertanyaan atau ketika submit pending.
3. Jika pertanyaan wajib belum lengkap, submit berhenti, pesan menyebut jumlah yang kurang, setiap pertanyaan ditandai beserta pesan wajib, dan halaman menggulir ke pertanyaan pertama yang kurang. Mengisi pertanyaan menghapus penanda kekurangannya.
4. Handler lokal menggunakan daftar `missing` dari kontrak bersama untuk mencegah kirim; tidak menampilkan seluruh kemungkinan `invalid` dari kontrak sebagai validasi UI terpisah. Validasi API tetap dibutuhkan meskipun kontrol pilihan membatasi input normal.
5. Jawaban hanya state komponen. Tombol kirim dikunci saat pending, tetapi semua field jawaban tidak secara seragam dikunci oleh `isSubmitting`; tidak ada klaim autosave atau penyimpanan jawaban sampai API sukses.

**Sumber:** [komponen pengisian](../../../apps/web/src/features/penilaian/forms/form-fill-section.tsx), [kontrak jawaban](../../../packages/api/src/modules/penilaian/forms/forms.contracts.ts).

### 11.9 Hasil per target, respons individual, pengecualian dan pemulihan

1. Pengelola membuka tab **Hasil** atau **Respons**. Ringkasan memuat jumlah respons valid, responden, target dinilai, serta dikecualikan. Pilih target untuk meminta rinciannya; target pertama dipilih otomatis bila belum memilih.
2. **Hasil** menampilkan rata-rata total skala pada daftar dan rincian tiap pertanyaan: jumlah jawaban, rata-rata/distribusi skala 1–5, atau distribusi opsi pilihan. Tidak ada angka/distribusi fiktif untuk target kosong.
3. **Respons** hanya menampilkan identitas/komentar ketika `canViewComments`; tanpa capability tampil Akses dibatasi. Untuk respons yang diberikan API, UI memperlihatkan nama/kunci responden, waktu, skor skala, status aktif/dikecualikan, alasan pengecualian, dan jawaban per pertanyaan.
4. Klik **Kecualikan** atau **Pulihkan respons** membuka bottom sheet alasan. Alasan wajib (maksimum 500) dan tombol nonaktif ketika kosong/pending; **Batal** menutup tanpa mutasi. FINAL menonaktifkan tombol pembuka aksi.
5. Konfirmasi memanggil mutasi pengecualian/pemulihan sesuai kondisi respons. Sukses menutup sheet, membersihkan alasan, memberikan toast dan memuat ulang rekap; error menampilkan toast tanpa mengubah status menjadi berhasil.
6. Ringkasan memiliki loading/error dengan retry; detail target memiliki loading/error; target tidak ada atau respons belum ada memiliki empty state. Pembatasan UI ini bukan bukti bahwa server selalu menghapus data sensitif dari DTO; penelusuran tidak melakukan audit keamanan atau transaksi nyata.

**Sumber:** [hasil dan respons](../../../apps/web/src/features/penilaian/forms/form-results-panel.tsx).


---

## 12. Phase 0 — Anotasi implementasi dan gap (15 Desember 2026)

**Baseline:** `main@4b8dea71d99b60d250ec24f06856e60656f5c046`. Sumber: `packages/api/src/modules/penilaian/forms/{forms.service.ts,forms.contracts.ts,forms.router.ts,public-rate-limit.ts}`, schema `penilaian.ts`, dan [PRD induk §11](prd.md#11-phase-0--baseline-implementasi-dan-register-gap-15-desember-2026).

- **Lifecycle:** public form status OPEN hanya saat PUBLISHED dan dalam jendela waktu, periode bukan FINAL. DRAFT/closed/not-yet tidak memberi jalur submit. Waktu habis merupakan effective CLOSED, bukan bukti cron. Periode FINAL menolak respons; penutupan/penghapusan draft memiliki gate terpisah seperti §3.3.
- **Integrasi:** form tertaut mensyaratkan 20/10 skala wajib; `scaleTotal` null ditolak untuk respons tertaut. Penyimpanan respons dan data komponen dilakukan dalam transaksi. Deduplikasi lintas form/impor memakai sumber, siklus, responden dan target sesuai kontrak induk. Jangan menyamakan satu siklus dengan seluruh periode multi-siklus.
- **Scope:** public identity NIM/nama belum terverifikasi kampus. D-F3–D-F5 tetap default sementara; jangan mengklaim validasi stakeholder selesai. Admin dapat mengelola, mengecualikan, memulihkan dan membaca hasil sesuai capability; tidak boleh membuat submission palsu atas nama SR.
- **CF-10:** submit SR/publik menerima periode REVISING selama form terbuka, berbeda dengan penilaian event/departemen yang menolak submit rutin saat REVISING. Rekomendasi konsistensi: revisi administratif teraudit, kecuali kebijakan buka kembali instrumen secara eksplisit disetujui PM/HCO.
- **FG-EVAL-01:** minimum responden belum menjadi blocker yang terverifikasi; threshold/denominator ditetapkan HCO. Konfirmasi scope form-specific threshold vs completeness P1-01, tanpa angka buatan.
- **SEC-03:** rate limiter telah tersedia; advisory lock per jenis dan kuota bucket dapat menjadi titik contention. Uji kapasitas, konfigurasi client IP, error handling dan fail-closed behavior. Belum ada pengukuran produksi dari audit ini.
- **Acceptance tambahan:** uji no-self dan deduplikasi lintas impor/form, kombinasi audience/scope/role/cycle, publish overlap, close/expiry, exclusion/restore atomik, privacy DTO, SR vs SYSTEM_ADMIN, FINAL/REVISING, dan error/refresh UI. Audit sumber tidak menjalankan test, browser, DB, atau deployment.
