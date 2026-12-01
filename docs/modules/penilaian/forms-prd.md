# PRD — Formulir Penilaian SR (P3-01 Sesama SR + P3-02 Maba ke SR)

**Modul induk:** P1-01 Penilaian & Analitik (`penilaian`) — kapabilitas baru `forms`  
**Sumber:** tab `P3-01 Penilaian Sesama SR` (`FR-PEER-001`–`024`) dan `P3-02 Penilaian Maba ke SR` (`FR-MABA-001`–`024`) pada [FR Modul Sistem](https://docs.google.com/spreadsheets/d/1oDqX5oEaxT7wscJVUJHIsRL_y6rlSXeiVOiDTx2hr2Y/edit), dibaca 29 November 2026; [PRD Penilaian](prd.md); [Architecture](../../architecture.md); [ADR 0006](../../decisions/0006-modular-monolith.md); [spesifikasi mobile-native](../../design/mobile-native-spec.md).  
**Status dokumen:** **Draft — arah disetujui pengguna 29 November 2026 (D-F1, D-F2, D-F6); D-F3–D-F5 default sementara, akan disesuaikan.** Baris P3 di spreadsheet masih **Pending** sampai PM memperbarui sumbernya. Dokumen ini bukan bukti implementasi, UAT, migrasi remote, atau rilis.

---

## 1. Latar belakang dan arahan

Arahan pengguna (29 November 2026):

1. P3-01 (Sesama SR) dan P3-02 (Maba ke SR) **digabung menjadi satu modul**.
2. HCO dapat **membuat formulir penilaian secara custom** (seperti Google Form) yang **terintegrasi dengan modul Penilaian**.
3. Formulir dapat ditujukan **khusus SR (login)** atau **pihak eksternal tanpa login** (Maba/penghuni, dan pihak lain).
4. Kerjakan **MVP** dulu, dengan UI/UX **mobile-native** dan gaya visual yang ada.

### 1.1 Konflik dengan keputusan yang sudah disetujui (wajib diputuskan PM)

| ID | Konflik | Usulan |
| --- | --- | --- |
| **K1** | PRD Penilaian §3 butir 2 dan `FR-EVAL-033` (Approved): respons GForm SR/Maba masuk lewat **impor file, bukan form in-app**; P3 berstatus Pending. | Formulir in-app menjadi **jalur tambahan**, bukan pengganti. Impor file GForm tetap berlaku. Kedua jalur menulis ke tabel respons yang sama dengan deduplikasi yang sama. |
| **K2** | PRD Penilaian §3 butir 6: jangan membangun autentikasi baru untuk mahasiswa/pihak eksternal. | Responden eksternal **tidak login dan tidak punya akun**. Tidak ada autentikasi baru. Integritas dijaga lewat tautan rahasia per formulir, rate limit, dan pengecualian respons oleh HCO (lihat D-F2). |

---

## 2. Tujuan

1. HCO membuat instrumen penilaian SR sendiri tanpa bergantung pada Google Form dan tanpa impor manual.
2. SR menilai rekan dan pihak eksternal menilai SR langsung dari ponsel, satu target per layar, dalam waktu singkat.
3. Respons dari formulir yang ditautkan ke komponen penilaian **langsung masuk** ke perhitungan Penilaian (komponen GForm SR/Maba 50% atau Evaluasi Eksternal), dengan aturan yang sama dengan impor: lengkap, non-self, dan tanpa duplikat.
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
- **CLOSED:** ditutup manual oleh HCO atau otomatis saat `closesAt` lewat. Tidak menerima respons.
- Formulir pada periode evaluasi berstatus `FINAL` tidak menerima respons dan tidak bisa dipublikasikan ulang, mengikuti aturan finalisasi P1-01.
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

"HCO aktif" mengikuti pemetaan PRD Penilaian §4.1. Seluruh pemeriksaan dilakukan di server.

### 5.2 Validasi respons (server)

1. Formulir `PUBLISHED`, dalam jendela waktu, dan periode evaluasinya tidak `FINAL`.
2. Audiens cocok: `SR` wajib login sebagai SR aktif. `EKSTERNAL` dipanggil lewat token publik formulir.
3. Target adalah SR aktif pada roster periode SR yang terikat periode evaluasi, termasuk dalam cakupan target, dan bukan responden sendiri.
4. Setiap pertanyaan wajib terjawab. Nilai sesuai jenisnya (skala 1–5, opsi valid, batas panjang teks).
5. Satu respons per `(formulir, responden, target)`, dan untuk formulir tertaut juga per `(periode, sumber, siklus, responden, target)` sesuai deduplikasi P1-01. Pelanggaran ditolak dengan pesan "sudah pernah menilai SR ini".
6. Penyimpanan respons dan salinannya ke komponen tertaut terjadi dalam **satu transaksi**.

### 5.3 Privasi

- Identitas responden disimpan untuk deduplikasi dan audit, tetapi hanya diproyeksikan ke HCO dan SUPERADMIN.
- Endpoint publik hanya mengembalikan judul, deskripsi, pertanyaan, daftar gedung, dan nama SR per gedung untuk formulir yang sedang terbuka.
- Token publik formulir acak dan tidak dapat ditebak. Menutup formulir langsung mematikan seluruh endpoint publiknya.

### 5.4 Keamanan endpoint publik

- Rate limit per IP pada pengiriman dan pembacaan daftar target. Saat ini belum ada rate limiter tRPC umum (hanya Better Auth); MVP menambahkan limiter sederhana khusus endpoint ini.
- Honeypot field anti-bot. Tanpa CAPTCHA pihak ketiga.
- Batas ukuran input dan jumlah jawaban mengikuti §3.1.

---

## 6. Desain UX mobile-native (ringkas)

Mengikuti [mobile-native-spec](../../design/mobile-native-spec.md) dan **gaya visual yang ada** (token MaterialM, komponen existing). Hanya tata letak dan interaksi yang dirancang untuk ponsel.

| Layar | Pola |
| --- | --- |
| **Penilaian SR** (`/penilaian/isi`) | Daftar formulir terbuka (baris: judul, sisa waktu, progres "3/8"). Ketuk → daftar target dengan status titik (sudah/belum) dan tombol "Nilai" pada baris belum dinilai. |
| **Isi formulir** (SR & publik) | Header berisi nama target. Pertanyaan berurutan, skala sebagai 5 tombol bulat besar (target sentuh ≥ 44px) dengan label ujung "Sangat Kurang / Sangat Baik". Bar bawah sticky: progres "14/20 terjawab" + tombol **Kirim**. Kirim dengan jawaban kurang → gulir ke pertanyaan kosong pertama dan beri penanda merah. Sukses → kembali ke daftar target dengan pesan singkat dan target berikutnya disorot. |
| **Kelola formulir** (HCO, di workspace `/penilaian`) | Tab "Formulir": daftar per periode + FAB **Buat formulir**. Detail formulir memakai segmen **Pertanyaan · Hasil · Respons**. Pertanyaan diedit lewat bottom sheet per pertanyaan; urutan dengan tombol naik/turun (tanpa drag, agar aman di layar sentuh). Aksi status (Publikasikan/Tutup/Salin tautan) di app bar. |
| **Publik** (`/f/[token]`) | Di luar shell aplikasi, tanpa navbar. Langkah: identitas → gedung → pilih SR → isi. Satu kolom, ringan, bisa dipakai di ponsel murah. |

Desktop memakai komponen yang sama dengan lebar konten maksimal.

---

## 7. Di luar MVP

`FR-PEER-008` draft respons · `FR-PEER-011` edit setelah kirim · `FR-PEER-023` / `FR-MABA-021` ekspor khusus formulir (ekspor rekap P1-01 tetap berlaku) · `FR-MABA-016` ambang minimum responden · `FR-MABA-010` integrasi Aspirasi Anonim (P4-02) · notifikasi/pengingat · logika bercabang · unggah file · formulir umum di luar penilaian SR.

---

## 8. Arsitektur dan data (keputusan teknis — didelegasikan ke Nafi/Codex)

- **Kepemilikan:** tetap di modul `penilaian` sebagai kapabilitas `packages/api/src/modules/penilaian/forms/` dan `apps/web/src/features/penilaian/forms/`. Tidak ada modul atau domain baru.
- **Tabel baru (prefiks `evaluation_` sesuai PRD Penilaian §6):**
  - `evaluation_forms` (periode, judul, deskripsi, audiens, cakupan, komponen, siklus, status, jendela waktu, token publik, pembuat).
  - `evaluation_form_questions` (formulir, urutan, jenis, judul, deskripsi, wajib, opsi).
  - `evaluation_form_responses` (formulir, kunci responden, identitas responden, target, gedung, jawaban jsonb, total skala, status dikecualikan + alasan).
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
| **D-F4** | Respons SR dan Maba digabung dalam satu komponen 50% (seperti GForm saat ini) atau dipisah? (`FR-MABA-018`) | **Default sementara** (akan disesuaikan): digabung, sama dengan perilaku impor saat ini. |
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
