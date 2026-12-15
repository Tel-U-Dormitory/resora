# PRD — Sistem Penilaian dan Analitik Kinerja Senior Resident (SR)

**Modul:** P1-01 Penilaian & Analitik · **Epic:** [RSA-5](https://telkomdormitory.atlassian.net/browse/RSA-5)  
**Baseline sumber diperiksa:** 27 November 2026 (WIB)  
**Pemilik keputusan:** Fariza (PM) & HCO, dengan Nafi untuk keputusan teknis  
**Baseline kode audit:** `main@4b8dea71d99b60d250ec24f06856e60656f5c046` (15 Desember 2026); branch historis `feat/modul-penilaian-sr`.
**Versi:** Phase 0 — Batch 3, revisi 1 (15 Desember 2026).  
**Status dokumen:** Baseline requirement dan rekonsiliasi statis atas kode, pedoman HCO, serta keputusan PM terbaru. Fitur berstatus terimplementasi berarti ditemukan pada kode, bukan bukti migrasi remote, UAT atau rilis. Ketentuan historis yang disupersesi ditandai; gap implementasi dicatat di §11. Detail bisnis yang belum ditetapkan tetap TBD.

---

## 1. Sumber dan batas dokumen

- [FR Modul Sistem — Tab P1-01 Penilaian & Analitik](https://docs.google.com/spreadsheets/d/1oDqX5oEaxT7wscJVUJHIsRL_y6rlSXeiVOiDTx2hr2Y/edit#gid=0): `A1:G38` (diperbarui 27 November 2026) sebagai sumber keputusan `FR-EVAL-001` s.d. `FR-EVAL-037` (**36 Approved, 1 Pending, 0 Rejected**).
- [Pedoman Pembuatan Website Penilaian Senior Resident (SR)](https://docs.google.com/document/d/1u197d9Oc9rMYkhFSkvo6Gv_DOCrQfMyiJhn9FeKyg8o/edit) (27 November 2026): acuan resmi rumus perhitungan, bobot komponen, indikator, aturan kehadiran, penambahan/pengurangan poin, evaluasi eksternal, dan struktur rekapitulasi yang dirujuk oleh kolom *Catatan Review PM*.
- [FR Modul Sistem — Tab P1-04 Dashboard RESORA](https://docs.google.com/spreadsheets/d/1oDqX5oEaxT7wscJVUJHIsRL_y6rlSXeiVOiDTx2hr2Y/edit#gid=103) (`FR-DASH-001` s.d. `FR-DASH-009`, khususnya `FR-DASH-003`) dan [PRD Dashboard](../dashboard/prd.md) untuk batas penyediaan ringkasan penilaian ke Dashboard Utama RESORA.
- [FR Modul Sistem — Tab P3-01 Penilaian Sesama SR & P3-02 Penilaian Maba ke SR](https://docs.google.com/spreadsheets/d/1oDqX5oEaxT7wscJVUJHIsRL_y6rlSXeiVOiDTx2hr2Y/edit#gid=301): seluruh baris berstatus **Pending** (scope P3). Pada baseline 27 November, kuesioner in-app bukan scope P1-01 dan GForm masuk melalui **impor file respons GForm**. PM kemudian menyetujui MVP formulir sebagai jalur tambahan (D-F1, 29 November; lihat [PRD Formulir](forms-prd.md)); persetujuan itu tidak mengubah seluruh baris P3 Pending menjadi Approved (`FR-EVAL-015`, `FR-EVAL-033`).
- [PRD sistem](../../prd.md), [Technical Architecture](../../architecture.md), [Data Ownership](../../module-data-ownership.md), [ADR 0006](../../decisions/0006-modular-monolith.md), dan [Design System RESORA](../../design-system.md) dan [Design System v2](../../design/design-system-v2.md) berlaku penuh untuk autentikasi, otorisasi server-side, isolasi tabel domain, dan standar UI/UX.
- Referensi backlog Jira: Epic [RSA-5](https://telkomdormitory.atlassian.net/browse/RSA-5) beserta item terkait yang tercatat pada arsitektur/dokumen proyek ([RSA-11](https://telkomdormitory.atlassian.net/browse/RSA-11) impor penilaian, [RSA-13](https://telkomdormitory.atlassian.net/browse/RSA-13) analitik/ringkasan penilaian, [RSA-15](https://telkomdormitory.atlassian.net/browse/RSA-15) ekspor penilaian, serta [RSA-27](https://telkomdormitory.atlassian.net/browse/RSA-27) dan [RSA-28](https://telkomdormitory.atlassian.net/browse/RSA-28) untuk keputusan ambang batas & hak akses HCO). Sesuai arahan PM 25 November 2026, sumber kebenaran keputusan persyaratan adalah spreadsheet PM dan koordinasi WA; Jira berfungsi sebagai referensi item backlog.

PRD ini mendefinisikan perilaku bisnis, rumus perhitungan yang telah disahkan, matriks hak akses, dan batas persetujuan.

**Rekonsiliasi Phase 0:** gunakan [PRD Master](../../prd.md), [Identity](../identity/prd.md), [NEED-001](../need-001/prd.md), [Formulir Penilaian](forms-prd.md) dan [pedoman HCO yang disimpan di repository](pedoman-penilaian-by-hco.md). Snapshot FR 27 November dan pedoman asli tetap dipertahankan sebagai sumber historis. Keputusan PM 29 November, 11 Desember dan 15 Desember memperbarui bagian yang terkait; tidak mengubah dokumen sumber stakeholder. Design System v2 menjadi baseline teknis sesuai PM-01–03, dengan Plus Jakarta Sans, shell breakpoint 1200px, dan rekonsiliasi token masih ditindaklanjuti.

---

## 2. Tujuan dan hasil yang diharapkan

Modul Penilaian & Analitik (`penilaian`) menyediakan pengelolaan dan evaluasi kinerja Senior Resident (SR) secara terstruktur, dapat diaudit, dan terikat pada periode evaluasi serta masa kepengurusan (*tenure*) SR:

1. **Periode evaluasi & jadwal (`FR-EVAL-001`, `013`):** HCO membuka/menutup periode evaluasi dan mengatur jadwal evaluasi per jenis penilaian, terikat ke periode evaluasi dan tenure SR tanpa mencampur histori antarperiode.
2. **Nilai kinerja berbobot tanpa batas maksimum 100 (`FR-EVAL-002`–`007`, `031`–`033`):**
   - **Event Tahunan:** bobot **25%** per event (4 indikator 0–100: *Komitmen, Teamwork, Sikap, Kontribusi*).
   - **Event Bulanan:** bobot **10%** per event (4 indikator 0–100).
   - **Event Mingguan:** bobot **10%** per event (4 indikator 0–100).
   - **Penilaian Departemen:** bobot **25%** per periode triwulanan (penilai mengikuti D03; 4 indikator 0–100).
   - **GForm SR dan Maba:** bobot **50%** per periode triwulanan (20 pertanyaan skala 1–5; impor, sinkronisasi sumber Sheets, atau formulir tertaut; target SR segedung kecuali diri sendiri).
   - Setiap event dibobotkan secara individual lalu dijumlahkan bersama nilai berbobot Departemen dan GForm; sistem **dilarang** merata-ratakan seluruh event sebelum dikalikan bobot, dan total nilai berbobot **tidak dibatasi maksimum 100**.
3. **Komponen terpisah dari nilai kinerja berbobot (`FR-EVAL-002`, `008`–`010`, `034`–`035`):**
   - **Poin Kehadiran:** akumulatif tanpa batas total dan tanpa konversi persentase, menggunakan modul Attendance RESORA sebagai sumber utama serta input manual/impor sebagai fallback untuk data historis atau kegiatan di luar modul.
   - **Poin Tambahan & Pengurangan:** diajukan oleh Kadiv/KADEP dan diverifikasi/disetujui oleh HCO/Inti; menghasilkan `Total Poin Bersih = Total Poin Tambahan − Total Poin Pengurangan`.
   - **Evaluasi Eksternal ASUS & Ditmawa:** diimpor oleh HCO dari GForm 10 pertanyaan skala 1–5 (skor 10–50 per respons), disimpan dan ditampilkan tersendiri tanpa masuk ke nilai akhir berbobot.
4. **Integritas kelengkapan, finalisasi, revisi berversi, dan privasi (`FR-EVAL-011`–`012`, `019`–`021`, `029`–`030`, `037`):**
   - Penilaian wajib yang belum masuk membuat status menjadi **belum lengkap** dan **tidak boleh dianggap bernilai 0**.
   - Finalisasi periode oleh HCO **diblokir** selama masih ada komponen/penilaian wajib yang belum lengkap.
   - Hasil pra-final hanya dapat dilihat oleh **HCO dan Inti** (serta penilai atas penilaian yang dikirimnya sendiri); aktor lain hanya dapat melihat hasil sesuai cakupan setelah berstatus **final**.
   - Identitas pemberi penilaian dan komentar tidak ditampilkan pada rekap, grafik, tampilan SR target, maupun ekspor di luar role yang secara eksplisit berwenang (HCO).
   - Koreksi nilai wajib menyertakan alasan dan jejak audit sebelum/sesudah; perubahan setelah final wajib melalui **pembukaan revisi** oleh HCO dengan alasan, menghasilkan **versi hasil baru** dan audit perubahan.

---

## 3. Cakupan dan traceability FR

Berdasarkan tab `P1-01 Penilaian & Analitik` yang diperbarui PM pada **27 November 2026**, terdapat **37 FR** dengan rincian snapshot awal **36 Approved**, **1 Pending** (`FR-EVAL-036`), dan **0 Rejected**. Pembaruan terpisah pada 27 November menyetujui akses komentar HCO/SUPERADMIN; jangan mengartikan approval parsial itu sebagai persetujuan fitur komentar anonim mandiri. Tabel mempertahankan jejak sumber; keputusan terkini di §4–§7 dan §11 mengatasi catatan historis yang bertentangan.

| FR ID | Perilaku yang disetujui / dicatat | Aktor & akses sumber | Status PM | Referensi Jira / Catatan |
| --- | --- | --- | --- | --- |
| `FR-EVAL-001` | Kelola periode evaluasi SR (buka/tutup periode dan jadwal tiap jenis penilaian) | HCO (kelola); HCO/Inti (lihat status sesuai kewenangan) | **Approved** | RSA-5 · Jadwal: tahunan/bulanan/departemen/GForm tiap 3 bulan; mingguan tiap 2 minggu; eksternal TBD |
| `FR-EVAL-002` | Lihat rekap penilaian SR: nilai berbobot, poin kehadiran, poin tambahan/pengurangan, dan evaluasi eksternal secara terpisah | HCO/Inti/KADEP/Pimpinan SR sesuai matriks; SR (hasil sendiri setelah final); Kadiv/Sekdep (penilaian yang dikirim sendiri); Ditmawa (agregat final) | **Approved** | RSA-5 · Pra-final hanya HCO/Inti; identitas penilai & komentar disembunyikan |
| `FR-EVAL-003` | Lihat nilai event berdasarkan 4 indikator: Komitmen, Teamwork, Sikap, Kontribusi (0–100) | HCO/Inti/KADEP; Pimpinan SR (per anggota & komponen); SR (hasil sendiri setelah final); penilai (kiriman sendiri) | **Approved** | RSA-5 · Penilai: PIC, Kadiv, Wakadiv, anggota terlibat; target mengikuti routing evaluator D02 terkini; non-self |
| `FR-EVAL-004` | Lihat nilai rata-rata setiap event dari seluruh penilaian evaluator eligible yang valid | HCO/Inti/KADEP; Pimpinan SR; SR (hasil sendiri setelah final) | **Approved** | RSA-5 · Nilai penilai = rata-rata 4 indikator; belum masuk = belum lengkap (bukan 0) |
| `FR-EVAL-005` | Lihat hasil penilaian event tahunan (25%/event), bulanan (10%/event), dan mingguan (10%/event) | HCO/Inti/KADEP; Pimpinan SR; SR (setelah final); Ditmawa (agregat final) | **Approved** | RSA-5 · Bobot per event individual lalu dijumlahkan; dilarang rata-rata lintas event sebelum bobot |
| `FR-EVAL-006` | Lihat nilai penilaian departemen (25%) dan GForm SR/Maba (50%) | HCO/Inti/KADEP; Pimpinan SR; SR (setelah final); Ditmawa (agregat final) | **Approved** | RSA-5 · Departemen menurut D03; GForm 20 soal (1–5) tiap 3 bln; agregasi per siklus dijumlahkan (D04) |
| `FR-EVAL-007` | Lihat total nilai kinerja berbobot tanpa batas maksimum 100 | HCO/Inti/KADEP/Pimpinan SR; SR (setelah final); Ditmawa (agregat final) | **Approved** | RSA-5 · Total = Σ(event berbobot) + departemen berbobot + GForm berbobot |
| `FR-EVAL-008` | Lihat akumulasi poin kehadiran terpisah dari nilai kinerja berbobot | HCO/Inti/KADEP; SR (poin pribadi); Pimpinan SR sesuai cakupan | **Approved** | RSA-5 · Attendance RESORA sumber utama; fallback manual/impor; definisi 5K masih pending |
| `FR-EVAL-009` | Lihat rekap transaksi poin tambahan/pengurangan dan total poin bersih SR | HCO/Inti/KADEP; Pimpinan SR; SR (poin bersih sendiri); Kadiv (pengajuan sendiri) | **Approved** | RSA-5 · Disetujui PM 27/11; Total bersih = tambahan − pengurangan |
| `FR-EVAL-010` | Simpan dan tampilkan evaluasi eksternal ASUS/Ditmawa terpisah dari KPI berbobot | HCO (impor/kelola); HCO/Inti (lihat sesuai kewenangan) | **Approved** | RSA-5 · Disetujui PM 27/11; GForm 10 soal (1–5), skor 10–50; belum ada bobot resmi |
| `FR-EVAL-011` | Lihat status data penilaian: belum tersedia, belum lengkap, siap difinalisasi, atau final | HCO/Inti (pra-final); role lain hanya status/hasil final; SR (sendiri setelah final) | **Approved** | RSA-5 · Nilai kosong dilarang dianggap 0 |
| `FR-EVAL-012` | Lihat rincian nilai per komponen, indikator, event, sumber penilaian, dan periode sesuai matriks | HCO/Inti/KADEP; Pimpinan SR; SR (sendiri setelah final); Kadiv/Sekdep (kiriman sendiri); Ditmawa (agregat final) | **Approved** | RSA-5 · Rincian penilai & komentar dibatasi |
| `FR-EVAL-013` | Lihat riwayat nilai dan poin SR berdasarkan periode evaluasi serta tenure kepengurusan | HCO/Inti/KADEP/Pimpinan SR; SR (sendiri setelah final); Ditmawa (agregat final) | **Approved** | RSA-5 · Histori tidak tercampur antarperiode/tenure |
| `FR-EVAL-014` | Input data nilai komponen secara manual sesuai sumber data dan kewenangan | HCO (fallback manual yang diizinkan); Kadiv (penilaian departemen); evaluator event (penilaian event) | **Approved** | RSA-5 · Tidak menggantikan Attendance RESORA atau impor GForm |
| `FR-EVAL-015` | Impor data penilaian dari file, termasuk respons GForm SR/Maba dan evaluasi eksternal ASUS/Ditmawa | HCO (pengimpor/pengelola) | **Approved** | RSA-11 · Simpan respons individual lengkap |
| `FR-EVAL-016` | Lihat kesalahan validasi saat input atau impor data penilaian | HCO (penginput/pengimpor); penilai terkait pada pengiriman sendiri | **Approved** | RSA-11 · Validasi identitas, target, periode, eligibility, rentang, kelengkapan, format, referensi |
| `FR-EVAL-017` | Pratinjau data valid dan bermasalah sebelum mengonfirmasi impor | HCO (pengimpor) | **Approved** | RSA-11 · Ringkasan valid/invalid/duplikat per baris; tolak partial import tak terkontrol |
| `FR-EVAL-018` | Deteksi dan cegah duplikasi data penilaian saat input atau impor ulang | HCO; penilai terkait pada pengiriman sendiri | **Approved** | RSA-11 · Deduplikasi berdasarkan sumber, periode, responden, target, event, konteks |
| `FR-EVAL-019` | Koreksi nilai penilaian dengan alasan perubahan dan riwayat sebelum/sesudah | HCO berwenang | **Approved** | RSA-5 · Audit wajib; pasca-final wajib lewat pembukaan revisi & versi baru |
| `FR-EVAL-020` | Validasi dan tampilkan status kelengkapan seluruh komponen wajib sebelum finalisasi | HCO (kelola); HCO/Inti (lihat pra-final); role lain hanya hasil final | **Approved** | RSA-5 · Finalisasi diblokir bila ada komponen wajib belum lengkap |
| `FR-EVAL-021` | Ekspor rekap penilaian sesuai data yang boleh dibaca oleh masing-masing role | Semua role yang memiliki hak baca sesuai scope & field tampilan | **Approved** | RSA-15 · Filter server-side; tanpa identitas penilai/komentar untuk role tak berwenang |
| `FR-EVAL-022` | Akses dashboard analitik penilaian sesuai kewenangan dan status hasil | HCO/Inti/KADEP; Pimpinan SR (KPI anggota per komponen, setelah final) | **Approved** | RSA-13 · Pra-final hanya HCO/Inti; Ditmawa hanya agregat final |
| `FR-EVAL-023` | Lihat jumlah SR, kelengkapan penilaian, dan ringkasan perkembangan sesuai scope akses | HCO/Inti/KADEP; Pimpinan SR sesuai penugasan | **Approved** | RSA-13 · Agregasi mengikuti matriks izin |
| `FR-EVAL-024` | Filter dashboard berdasarkan periode, departemen, dan gedung sesuai scope akses | HCO/Inti/KADEP/Pimpinan SR sesuai scope; Ditmawa hanya agregat final | **Approved** | RSA-13 · Validasi filter di server; parameter UI tidak boleh memperluas scope |
| `FR-EVAL-025` | Lihat grafik distribusi dan perbandingan hasil penilaian sesuai scope akses | HCO/Inti/KADEP; Pimpinan SR; Ditmawa (agregat final) | **Approved** | RSA-13 · Tanpa identitas penilai atau komentar |
| `FR-EVAL-026` | Buka detail hasil penilaian individual sesuai matriks akses yang disahkan PM | HCO/Inti/KADEP (seluruh SR detail); Pimpinan SR (per anggota/komponen); SR (milik sendiri); Kadiv/Sekdep (kiriman sendiri); Ditmawa (agregat saja) | **Approved** | RSA-5, RSA-28 · Pimpinan SR = INTI dan KADEP sesuai D06; tidak membuat role baru |
| `FR-EVAL-027` | Buka dashboard rekap nilai penilaian pribadi | SR aktif (data diri sendiri setelah final) | **Approved** | RSA-5 · Detail komponen & total; tanpa respons individual/identitas penilai |
| `FR-EVAL-028` | Lihat status kinerja pribadi jika ambang penilaian resmi telah ditetapkan | SR aktif (diri sendiri); HCO (mengelola ambang) | **Approved** | RSA-27 · Fitur disetujui, namun angka ambang belum ditetapkan (jangan buat label/angka otomatis) |
| `FR-EVAL-029` | Lihat komponen penilaian yang belum lengkap pada rekap | HCO/Inti (pra-final); SR (milik sendiri setelah final); role lain hanya status final | **Approved** | RSA-5 · Menampilkan komponen wajib yang menahan finalisasi |
| `FR-EVAL-030` | Lihat data penilaian sesuai hak akses, role, periode, dan cakupan penugasan | Matriks penuh HCO/Inti/KADEP/Pimpinan SR/SR/Kadiv/Sekdep/Ditmawa/SUPERADMIN | **Approved** | RSA-28 · Identitas/komentar dibatasi HCO dan SUPERADMIN sesuai D07 |
| `FR-EVAL-031` | Kirim penilaian event untuk setiap SR yang tercantum pada roster event | PIC, Kadiv, Wakadiv, dan anggota yang terlibat sebagai evaluator eligible | **Approved** | RSA-5 · Wajib menilai target yang ditetapkan routing evaluator, selain diri sendiri; 4 indikator 0–100 |
| `FR-EVAL-032` | Kirim penilaian departemen untuk anggota departemen pada periode triwulanan | Kadiv (penilai); anggota departemen terkait (target); HCO (pengelola periode) | **Approved** | RSA-5 · Penilai sesuai D03; Sekdep bukan penilai; 4 indikator 0–100 |
| `FR-EVAL-033` | Impor dan rekap respons GForm SR/Maba untuk penilaian SR dalam gedung yang sama | HCO (impor/kelola); SR dan Maba (responden eksternal); SR (target) | **Approved** | RSA-11 · 20 soal skala 1–5 tiap 3 bln; simpan respons individual lengkap; impor file tetap berlaku; formulir in-app tambahan sesuai D-F1 |
| `FR-EVAL-034` | Gunakan Attendance RESORA dan izin 5K/Non-5K/Terlambat terverifikasi sebagai sumber poin kehadiran otomatis | HCO (verifikasi izin & input manual di Kelola Event); modul Attendance RESORA (sumber utama); SR (subjek) | **Approved (Diperbarui 8 Des 2026)** | Pedoman §7.4 · Rapat All Panitia/Event seluruh SR (maks 10), sebagian panitia (maks 6; faktor 0,6), Sidak RESORA maks 10; fallback historis terpisah. Input kehadiran event RESORA hanya di Kelola Event; Penilaian membaca hasil otomatis & izin `APPROVED` (izin ditolak/pending tetap dihitung tidak hadir/terlambat tanpa izin). |
| `FR-EVAL-035` | Ajukan dan setujui transaksi penambahan atau pengurangan poin SR | Kadiv (pengaju); HCO/Inti (verifikator & penyetuju); SR (penerima) | **Approved** | RSA-5 · Hanya transaksi APPROVED masuk total poin bersih; pengaju/target tidak boleh memutuskan transaksi sendiri; SUPERADMIN termasuk otoritas sesuai matriks |
| `FR-EVAL-036` | Kirim dan kelola komentar/masukan penilaian yang anonim terhadap SR yang dinilai | SR/responden (pemberi); HCO & SUPERADMIN (lihat identitas & isi); SR target (tidak melihat) | **Approved parsial (27/11); komentar anonim mandiri Pending** | Akses baca komentar & identitas penilai disetujui untuk **HCO aktif dan SUPERADMIN** (D07); moderasi komentar anonim mandiri tetap tidak dibuka. |
| `FR-EVAL-037` | Finalisasi hasil penilaian KPI per periode dan kelola pembukaan revisi | HCO (finalisasi & buka revisi); Inti (lihat pra-final); role lain (hasil final sesuai matriks) | **Approved** | RSA-5 · Finalisasi diblokir jika belum lengkap; revisi pasca-final wajib alasan, versi baru, dan audit |

### Batas scope, pembaruan implementasi, dan guardrails

1. **`FR-EVAL-036` (Komentar Penilaian — Terimplementasi):** HCO aktif dan `SUPERADMIN` berhak membaca/memoderasi komentar (`listCommentsForModeration`, `moderateComment`), dan pemberi komentar melihat komentar anonim yang dikirimnya (`ownAnonymousComments`). SR target tetap tidak melihat komentar atau identitas penilai.
2. **Kuesioner In-App P3-01 & P3-02 (`evaluation_forms` — Terimplementasi):** Formulir penilaian in-app (`/penilaian/isi`, `/f/[token]`, `penilaian.forms.*`) sudah terimplementasi di DB dan API sebagai jalur pelengkap di samping impor Google Form / Google Sheets (`evaluation_sheet_sources`).
3. **Ambang kinerja pribadi (`FR-EVAL-028` / `RSA-27`):** Nilai ambang (*threshold*) "memenuhi standar / perlu peningkatan" dikonfigurasi per periode; bila belum ditetapkan, sistem tidak mengarang angka default atau melabeli status kinerja SR secara otomatis.
4. **Definisi & Tata Kelola Izin 5K (`FR-EVAL-008`, `FR-EVAL-034`, Diperbarui 8 Des 2026):** Pengajuan izin (`LATE_EXCUSED`, `ABSENT_5K`, `ABSENT_NON_5K`) dilakukan SR di modul Absensi (`/attendance/history` atau via tombol **Izin** di `/scan`) dan Detail Event (`/events/[eventId]`); izin pasca-event (`CLOSED` atau melewati `endsAt`) dibatasi khusus `ABSENT_5K` kategori darurat/kemalangan (`Kecelakaan / Kemalangan`, `Keluarga / Kedukaan`, `Kesehatan / Sakit`, `Kondisi Darurat`). Verifikasi Setujui/Tolak oleh HCO dilakukan **hanya** di **Kelola Event → Tab Kehadiran**. Daftar label 5K dapat disesuaikan HCO di Konfigurasi Awal Penilaian. **Pembaruan 11 Des 2026:** setiap pengajuan wajib melampirkan 1–3 bukti foto/video (object storage privat, dikompres di perangkat; tautan opsional), form otomatis memilih kegiatan terdekat berikutnya, label jenis/kategori tidak menampilkan poin, dan rekap kehadiran HCO menampilkan status `Izin` beserta detail bukti — rincian di [PRD NEED-001 §Perizinan kehadiran dengan bukti](../need-001/prd.md).
5. **Pemisahan Modul & Pembaruan Otomatisasi (8 Des 2026):**
   - **Orkestrator Penilaian:** Modul Penilaian tidak menyediakan approval izin maupun input kehadiran manual baru (keduanya ditangani di Kelola Event / Absensi); Penilaian menangani konfigurasi periode/triwulan (`generateQuarterlyPeriods` otomatis mengisi jadwal default 6 instrumen), master jabatan `committee_position_catalog`, relasi penilai otomatis, transaksi poin, input/edit nilai manual (`EVALUATION_MANUAL_MANAGE`), moderasi komentar, dan rekap periode/tahunan.
   - **Penutupan Event (`CLOSED`):** Event yang ditutup HCO (`CLOSED`) langsung membuka jendela penilaian rekan event (`eventEnded = true`), dan indikator langkah 3 **Alur & Pantau** hanya berstatus `Lengkap` bila `upcomingEvents === 0`.
6. **Pembobotan Evaluasi Eksternal (`FR-EVAL-010`):** Belum ada bobot resmi untuk evaluasi ASUS/Ditmawa; nilainya (rentang 10–50) wajib tetap terpisah dan tidak boleh dimasukkan ke total nilai kinerja berbobot.
7. **Login Aktor Eksternal (`MAHASISWA`, `ASUS`, `DITMAWA`):** Mahasiswa umum dan ASUS tetap belum memiliki onboarding akun dalam scope ini. Ditmawa sudah memiliki akun dan dashboard oversight tersendiri; konsumsi agregat sesuai [PRD Ditmawa](../dashboard/ditmawa-prd.md), bukan akses workspace Penilaian. Responden eksternal dapat mengisi formulir melalui token tanpa login. Jangan membangun autentikasi eksternal baru dalam modul ini.

---

## 4. Aktor dan matriks akses

Semua pemeriksaan hak akses wajib ditegakkan di server (*server-enforced authorization*) pada setiap prosedur tRPC menggunakan identitas live dari kontrak publik Identity (`getLiveOperationalIdentity` / `readOperationalIdentity`). Menyembunyikan menu atau tombol di UI bukan kontrol keamanan.

### 4.1 Pemetaan aktor sistem terhadap istilah Pedoman / FR

| Istilah di FR / Pedoman | Pemetaan pada Identity & Organisasi RESORA | Catatan & batas |
| --- | --- | --- |
| **HCO** | `actor = 'SR'` aktif, tenure `ACTIVE`, `departmentCode = 'HCO'` (`KADEP`, `SEKDEP`, `ANGGOTA`) dengan assignment valid | Pengelola rutin; konfigurasi, manual score, koreksi, aktivasi periode, finalisasi dan revisi mengikuti pemisahan permission D01. |
| **Inti** | `actor = 'SR'` aktif, tenure `ACTIVE`, `departmentCode = 'INTI'` (`KETUM`, `WAKETUM`, `SEKRETARIS`, `BENDAHARA`) | Melihat status dan hasil pra-final maupun final lintas SR (tanpa identitas penilai/komentar), serta menyetujui transaksi poin tambahan/pengurangan (`FR-EVAL-035`). |
| **KADEP / Kadiv** | `actor = 'SR'` aktif, tenure `ACTIVE`, `positionCode = 'KADEP'` pada departemen non-INTI (atau `committeePosition = 'KADEP'` pada konteks kepanitiaan event) | Sesuai keputusan PM di [PRD Sistem §3](../../prd.md#3-primary-actors-and-permission-model), `KADEP` menggantikan istilah lama `KADIV` untuk jabatan struktural departemen. Sebagai penilai departemen (`FR-EVAL-032`) dan pengaju poin (`FR-EVAL-035`), hanya `KADEP` struktural yang berwenang; `SEKDEP` tidak menjadi penilai departemen. |
| **Sekdep** | `actor = 'SR'` aktif, tenure `ACTIVE`, `positionCode = 'SEKDEP'` | Tidak menilai evaluasi departemen (`FR-EVAL-006`, `032`). Hanya dapat melihat penilaian event yang dikirimnya sendiri serta hasil akhir pribadinya sebagai SR setelah final. |
| **Evaluator Event (`PIC, Kadiv, Wakadiv, Anggota terlibat`)** | Peserta aktif dalam snapshot roster event (`event_participants`) sesuai peran kepanitiaan/keterlibatan | Menilai target sah yang dihasilkan routing evaluator D02 (`FR-EVAL-003`, `031`) dan melihat penilaian yang dikirimnya sendiri. Master jabatan kepanitiaan dikelola di `committee_position_catalog` (`PIC`, `KADIV`, `WAKADIV`, `SEKRE`, `BENDAHARA`, `ANGGOTA`) dengan `evaluationScope` (`ALL_COMMITTEE` / `OWN_DIVISION` / `PEER_DIVISION` / `NONE`). |
| **Pimpinan SR** | Disebut pada `FR-EVAL-002`–`009`, `012`–`013`, `022`–`026`, `030` | `FR-EVAL-026` menetapkan: *"Pemetaan role Pimpinan SR ke MOD-07 harus diverifikasi"*. Tidak ada kode jabatan/aktor `PIMPINAN_SR` di database Identity. Keputusan PM: gunakan `INTI` dan `KADEP` existing sesuai D06, tanpa role/privilege baru. |
| **SR Aktif** | `actor = 'SR'` aktif dengan assignment valid | Melihat rekap dan detail komponen **diri sendiri hanya setelah periode berstatus `FINAL`** (`FR-EVAL-002`, `027`), tanpa identitas penilai, tanpa komentar, dan tanpa respons individual. |
| **Ditmawa / ASUS** | `DITMAWA`: akun oversight tersedia; `ASUS`: onboarding akun belum tersedia | Hasil Penilaian agregat final sesuai scope; tidak diberikan akses workspace Penilaian/detail respons individu. Ditmawa membaca ringkasan melalui dashboard khusus; evaluasi eksternal tetap jalur impor/formulir tersendiri (D06). |
| **SUPERADMIN** | Akun aktif (`SR` atau `SYSTEM_ADMIN`) dengan grant eksplisit `SUPERADMIN` (SA-01 / SA-03) | Memiliki akses operasional dan baca lintas departemen/periode sesuai baseline global, **termasuk** akses terhadap isi/identitas komentar evaluasi (`FR-EVAL-030`, `036`, disetujui 27/11/2026). Dedicated `SYSTEM_ADMIN` bukan subjek penilaian SR dan tidak masuk roster SR yang dinilai. |

### 4.2 Matriks operasi dan visibilitas data

| Operasi / Data | HCO | Inti | KADEP (Struktural) | Sekdep / Evaluator Event | SR Aktif (Subjek) | SUPERADMIN Sah |
| --- | --- | --- | --- | --- | --- | --- |
| Kelola periode evaluasi, jadwal, dan ambang batas (`FR-EVAL-001`, `028`) | KADEP HCO atau grant `EVALUATION_MANUAL_MANAGE` untuk konfigurasi; aktivasi periode hanya KADEP HCO | Lihat status saja | Lihat status final | Lihat jadwal pengiriman sendiri | Lihat status pribadi setelah final | **Ya** |
| Kirim penilaian event (`FR-EVAL-031`) | Jika ditetapkan evaluator sah (D02) | Jika ditetapkan evaluator sah (D02) | Jika ditetapkan evaluator sah (D02) | Jika ditetapkan evaluator sah (D02) | Jika ditetapkan evaluator sah (D02) | Tidak untuk `SYSTEM_ADMIN` (bukan SR) |
| Kirim penilaian departemen triwulanan (`FR-EVAL-032`) | KADEP HCO untuk anggota HCO; pengganti resmi (D03) | Menilai KADEP dan sesama INTI non-self | **Ya**, untuk anggota departemennya | **Ditolak** (`Sekdep` bukan penilai) | **Ditolak** | Tidak sebagai penilai SR bagi SYSTEM_ADMIN; input manual teraudit sesuai D01/D03 |
| Impor & pratinjau GForm SR/Maba & Eksternal (`FR-EVAL-015`–`018`, `033`) | **Ya** | Ditolak (hanya lihat hasil) | Ditolak | Ditolak | Ditolak | **Ya** |
| Ajukan transaksi poin tambahan/pengurangan (`FR-EVAL-035`) | Lihat & verifikasi (atau ajukan jika KADEP HCO) | Lihat & verifikasi | **Ya** (ajukan; lihat pengajuan sendiri) | Ditolak | Ditolak | **Ya** |
| Setujui / tolak transaksi poin tambahan/pengurangan (`FR-EVAL-035`) | **Ya** | **Ya** | Ditolak (kecuali KADEP HCO) | Ditolak | Ditolak | **Ya** |
| Lihat hasil & kelengkapan **Pra-Final** (`FR-EVAL-002`, `011`, `020`, `029`, `037`) | **Ya** (seluruh SR) | **Ya** (seluruh SR, tanpa identitas penilai/komentar) | **Ditolak** (hanya kiriman penilaian yang dibuat sendiri) | **Ditolak** (hanya kiriman penilaian yang dibuat sendiri) | **Ditolak** | **Ya** |
| Lihat hasil, rincian komponen, & dashboard analitik **Setelah Final** (`FR-EVAL-002`, `012`, `022`–`027`, `030`) | **Ya** (seluruh SR detail) | **Ya** (seluruh SR detail, tanpa identitas penilai/komentar) | **Ya** (seluruh SR detail sesuai `FR-EVAL-026`/`030`, tanpa identitas penilai/komentar) | Hanya kiriman sendiri & hasil pribadi sebagai SR | **Hanya hasil pribadi sendiri** (tanpa identitas penilai, komentar, atau respons individual) | **Ya** (lintas periode) |
| Lihat identitas mentah pemberi penilaian / responden & isi/moderasi komentar (`FR-EVAL-002`, `030`, `033`, `036`) | **Ya** | **Ditolak** | **Ditolak** | **Ditolak** | **Ditolak** (hanya lihat komentar anonim yang dikirim sendiri) | **Ya** |
| Koreksi nilai dengan alasan, finalisasi periode, & buka revisi berversi (`FR-EVAL-019`, `020`, `037`) | KADEP HCO atau grant untuk koreksi; finalisasi/revisi hanya KADEP HCO | Ditolak | Ditolak | Ditolak | Ditolak | **Ya** (dengan alasan & audit atomik) |
| Ekspor rekap penilaian (`FR-EVAL-021`) | Sesuai scope baca HCO | Sesuai scope baca Inti (tanpa identitas penilai/komentar) | Sesuai scope baca KADEP setelah final (tanpa identitas penilai/komentar) | Sesuai scope baca sendiri | Hanya rekap pribadi setelah final | Sesuai scope baca SUPERADMIN |

---

## 5. Alur dan aturan bisnis

### 5.1 Pengelolaan periode evaluasi, tenure SR, dan jadwal — `FR-EVAL-001`, `FR-EVAL-013`

1. Setiap periode evaluasi wajib terikat secara eksplisit ke satu periode kepengurusan SR (`sr_periods` milik modul Identity). Roster SR yang dievaluasi pada periode tersebut berasal dari keanggotaan periode (`sr_period_memberships`) sehingga histori nilai dan poin tidak pernah tercampur antarperiode atau antartenure.
2. HCO dapat membuat, membuka, dan menutup periode evaluasi serta mengatur jadwal pembukaan/penutupan masing-masing instrumen penilaian sesuai Pedoman:
   - **Event Tahunan:** dievaluasi setiap **3 bulan** sekali (rencana 5–10 event).
   - **Event Bulanan:** dievaluasi setiap **3 bulan** sekali (rencana 3–6 event).
   - **Event Mingguan:** dievaluasi setiap **2 minggu** sekali (rencana 2–3 event).
   - **Penilaian Departemen:** dievaluasi setiap **3 bulan** sekali.
   - **GForm SR dan Maba:** dievaluasi setiap **3 bulan** sekali.
   - **Evaluasi Eksternal ASUS dan Ditmawa:** jadwal belum ditentukan (**TBD**); tetap dapat diimpor oleh HCO pada periode evaluasi terkait tanpa memblokir komponen berbobot.
3. Siklus hidup status data penilaian pada suatu periode (`FR-EVAL-011`):
   - `BELUM_TERSEDIA`: periode evaluasi belum memiliki konfigurasi komponen/data penilaian.
   - `BELUM_LENGKAP`: sebagian komponen/penilaian wajib belum masuk.
   - `SIAP_DIFINALISASI`: seluruh komponen dan penilaian wajib untuk seluruh SR target pada periode tersebut telah lengkap dan valid, tetapi belum difinalisasi oleh HCO.
   - `FINAL`: telah difinalisasi oleh HCO; hasil terbuka bagi role selain HCO/Inti sesuai matriks akses.

### 5.2 Penilaian Event (Tahunan 25%, Bulanan 10%, Mingguan 10%) — `FR-EVAL-003`–`005`, `014`, `031`

1. **Kategori & Bobot Event:**
   - **Event Tahunan:** bobot **25%** (`0.25`) untuk **setiap** event tahunan.
   - **Event Bulanan:** bobot **10%** (`0.10`) untuk **setiap** event bulanan.
   - **Event Mingguan:** bobot **10%** (`0.10`) untuk **setiap** event mingguan.
2. **Empat Indikator Wajib (`0–100`):**
   - `Komitmen` (0–100): tanggung jawab dan konsistensi dalam menjalankan tugas.
   - `Teamwork` (0–100): kemampuan bekerja sama dengan anggota lain.
   - `Sikap` (0–100): perilaku, kedisiplinan, dan etika selama kegiatan.
   - `Kontribusi` (0–100): keaktifan dan kontribusi terhadap keberhasilan kegiatan.
   - Penilai memberikan skor langsung dalam rentang integer/numerik `0–100` untuk masing-masing indikator (bukan pengurangan dari 100).
3. **Evaluator & Target:**
   - Penilai event ditentukan berdasarkan `committee_position_catalog.evaluationScope` (default: `PIC`, `KADIV`, `WAKADIV`, `SEKRE`, `BENDAHARA`, `ANGGOTA`) pada roster kepanitiaan event (`FR-EVAL-003`, `031`).
   - **Pembaruan 11 Des 2026 (keputusan PM):** **PIC dinilai oleh Inti SR** (anggota departemen `INTI` aktif), bukan oleh panitia lain. Inti SR otomatis menjadi penilai PIC walau tidak tercantum di roster event. `WAKADIV` menilai anggota divisinya pada event Tahunan/Bulanan dan **tidak menilai** pada event Mingguan (Pedoman §3.4–§3.6).
   - Target yang tidak memiliki penilai sah berstatus **"tanpa penilai"** dan memblokir finalisasi (Pedoman §13.9); hanya nilai dari penilai sah yang dihitung.
   - **Input nilai manual HCO (Pembaruan 11 Des 2026, keputusan PM):** tujuannya melengkapi nilai yang belum masuk dari **data backup HCO** agar seluruh perhitungan ada di RESORA. Nilai event dicatat **atas nama penilai sahnya** (bukan menambah HCO sebagai penilai baru); nilai departemen satu per target per triwulan. Semua tercatat di audit log dengan `enteredByUserId` HCO.
   - Target penilaian adalah seluruh SR yang tercantum dalam roster event tersebut.
   - Setiap evaluator eligible **wajib** menilai seluruh target yang ditetapkan untuknya oleh routing D02, **kecuali dirinya sendiri** (*self-evaluation* ditolak server).
   - Pengiriman ganda untuk kombinasi `(periode, event, evaluator, target)` yang sama ditolak (`FR-EVAL-018`, `031`).
4. **Rumus Perhitungan Event:**
   - Nilai dari satu penilai ke satu target SR pada satu event:
     $$\text{Nilai Penilai} = \frac{\text{Komitmen} + \text{Teamwork} + \text{Sikap} + \text{Kontribusi}}{4}$$
   - Nilai satu event untuk satu target SR dari $m$ penilai valid:
     $$\text{Nilai Event} = \frac{\sum_{i=1}^{m} \text{Nilai Penilai}_i}{m}$$
   - Nilai berbobot satu event:
     $$\text{Nilai Berbobot Event} = \text{Nilai Event} \times \text{Bobot Kategori Event}$$
     dengan $\text{Bobot Kategori Event} \in \{0.25, 0.10\}$.
   - Total nilai berbobot per kategori event (Tahunan / Bulanan / Mingguan) adalah **penjumlahan seluruh nilai berbobot masing-masing event** dalam kategori tersebut:
     $$\text{Total Kategori} = \sum_{k=1}^{n} (\text{Nilai Event}_k \times \text{Bobot})$$
   - **Larangan keras:** Sistem **tidak boleh** menghitung rata-rata beberapa event terlebih dahulu sebelum mengalikan bobot (`FR-EVAL-005`, Pedoman §2, §3.5, §13.3).
   - Apabila masih ada evaluator wajib yang belum mengirim penilaian pada suatu event, event tersebut berstatus **belum lengkap** (`BELUM_LENGKAP`), bukan bernilai `0` (`FR-EVAL-004`).

### 5.3 Penilaian Departemen (25%) — `FR-EVAL-006`, `014`, `032`

1. Dilakukan setiap **3 bulan** sekali dengan bobot **25%** (`0.25`).
2. **Satu nilai per target per triwulan:** KADEP struktural menilai anggota departemennya; INTI menilai KADEP dan sesama INTI non-self; KADEP HCO menjadi penilai anggota HCO atau pengganti resmi bila dibutuhkan. SEKDEP/ANGGOTA non-INTI bukan penilai departemen. Input backup/override dicatat dengan identitas penilai sah dan operator sebenarnya, sesuai D03. Gap pembuktian penggantian dan atribusi manual dicatat di §11.
3. Menggunakan empat indikator yang sama dengan rentang `0–100`: **Komitmen**, **Teamwork**, **Sikap**, dan **Kontribusi**.
4. **Rumus Perhitungan Departemen:**
   $$\text{Nilai Departemen} = \frac{\text{Komitmen} + \text{Teamwork} + \text{Sikap} + \text{Kontribusi}}{4}$$
   $$\text{Nilai Akhir Departemen} = \text{Nilai Departemen} \times 0.25$$
   (Maksimal `25` poin untuk satu periode penilaian departemen). Jika terdapat beberapa periode penilaian yang digabungkan, setiap hasil periode dijumlahkan sesuai periode yang ditetapkan (`Pedoman §4.3`).
5. Jika Kadiv/KADEP belum mengirim penilaian untuk seorang anggota, komponen departemen anggota tersebut berstatus **belum lengkap** (`BELUM_LENGKAP`) dan menahan finalisasi (`FR-EVAL-020`, `032`).

### 5.4 Impor GForm SR/Maba (50%) dan Evaluasi Eksternal ASUS/Ditmawa — `FR-EVAL-006`, `010`, `015`–`018`, `033`

1. **Alur Impor Terkontrol (`FR-EVAL-015`–`018`):**
   - Hanya **HCO** (dan `SUPERADMIN` sah) yang dapat mengunggah/mengimpor file penilaian.
   - Sebelum data disimpan (*commit*), backend memproses file untuk menghasilkan **pratinjau (*preview*)** yang menampilkan ringkasan baris valid, baris bermasalah (*invalid*), dan baris duplikat beserta pesan kesalahan spesifik per baris (`FR-EVAL-016`, `017`).
   - Validasi memeriksa identitas responden/referensi sumber, keberadaan dan kelayakan target SR pada periode terkait, kesesuaian gedung (untuk GForm SR/Maba), kelengkapan seluruh butir pertanyaan, dan rentang nilai tiap pertanyaan.
   - **Dilarang melakukan partial import tak terkontrol:** penyimpanan impor bersifat atomik dalam satu transaksi database. File impor bersifat input transien tervalidasi dan tidak memerlukan penyimpanan arsip file permanen di R2 (`docs/prd.md` §6.4).
2. **Aturan Khusus GForm SR dan Maba (`FR-EVAL-006`, `033`):**
   - Diselenggarakan setiap **3 bulan** sekali melalui GForm eksternal atau formulir tertaut yang berisi **20 pertanyaan** dengan skala integer **1–5** (`1 = Sangat Kurang`, `2 = Kurang`, `3 = Cukup`, `4 = Baik`, `5 = Sangat Baik`).
   - Setiap responden menilai seluruh SR di **gedungnya sendiri** kecuali dirinya sendiri.
   - Seluruh 20 pertanyaan **wajib** terjawab; respons yang tidak lengkap dikecualikan/ditolak dan tidak dimasukkan ke perhitungan.
   - Sistem menyimpan data respons individual secara lengkap: ID/identitas responden, target SR, jawaban masing-masing dari 20 pertanyaan, feedback/komentar, periode evaluasi, gedung, dan referensi sumber impor (`FR-EVAL-033`).
   - Deduplikasi menolak pengiriman/impor ganda untuk kombinasi `(periode, konteks/sumber, siklus, responden, target SR)` yang sama (`FR-EVAL-018`, `033`).
   - **Rumus Perhitungan GForm SR/Maba:**
     - Total satu respons valid:
       $$\text{Total Respons}_j = \sum_{q=1}^{20} \text{Jawaban}_{j,q} \quad (\text{rentang } 20\text{--}100)$$
     - Rata-rata dari $r$ responden valid untuk satu SR:
       $$\text{Nilai GForm} = \frac{\sum_{j=1}^{r} \text{Total Respons}_j}{r}$$
     - Nilai berbobot GForm (bobot **50%** per siklus; hasil siklus dalam periode gabungan dijumlahkan sesuai D04):
       $$\text{Nilai Akhir GForm} = \text{Nilai GForm} \times 0.50 \quad (\text{maksimal } 50\text{ per hasil periode GForm})$$
3. **Aturan Khusus Evaluasi Eksternal ASUS dan Ditmawa (`FR-EVAL-010`, `015`):**
   - Berasal dari GForm eksternal berisi **10 pertanyaan** dengan skala integer **1–5** (fokus pada komunikasi, koordinasi, dan kerja sama SR dengan pihak eksternal).
   - Total satu respons valid:
     $$\text{Nilai Evaluasi Eksternal} = \sum_{q=1}^{10} \text{Jawaban}_q \quad (\text{rentang } 10\text{--}50)$$
   - Disimpan dan ditampilkan pada bagian tersendiri; **tidak dikalikan bobot dan tidak dimasukkan ke dalam `Nilai Total` kinerja berbobot** sampai ada keputusan pembobotan resmi dari PM/HCO.

### 5.5 Rumus rekapitulasi total nilai kinerja berbobot — `FR-EVAL-005`, `007`, `028`

1. Setelah seluruh komponen wajib pada periode evaluasi lengkap, sistem menghitung `Nilai Total` kinerja berbobot:
   $$\text{Nilai Total} = \text{Total Nilai Event Tahunan} + \text{Total Nilai Event Bulanan} + \text{Total Nilai Event Mingguan} + \text{Nilai Akhir Departemen} + \text{Nilai Akhir GForm}$$
2. **Presisi penuh internal (`Pedoman §13.14`):** Seluruh perhitungan rata-rata dan pembobotan internal menggunakan nilai presisi penuh (tanpa pembulatan bertingkat di tengah perhitungan); pembulatan hanya dilakukan pada lapisan presentasi/tampilan.
3. **Tanpa batas 100 (`FR-EVAL-005`, `007`, `Pedoman §10.2`):** Karena setiap event tahunan (25%), bulanan (10%), dan mingguan (10%) dijumlahkan secara akumulatif, `Nilai Total` dapat melebihi `100` (contoh pada Pedoman §10.2 menghasilkan `158,5`). Sistem dilarang memotong (*clamp*) nilai total ke 100.
4. Poin kehadiran (`FR-EVAL-008`), poin tambahan/pengurangan (`FR-EVAL-009`), dan evaluasi eksternal ASUS/Ditmawa (`FR-EVAL-010`) ditampilkan berdampingan pada profil rekapitulasi SR tetapi **tidak pernah dijumlahkan ke dalam `Nilai Total` kinerja berbobot**.

### 5.6 Akumulasi poin kehadiran & batas integrasi dengan Attendance RESORA — `FR-EVAL-008`, `014`, `034`

1. **Sumber Utama vs Fallback:**
   - Modul Attendance RESORA (`packages/api/src/modules/attendance`) adalah **sumber utama** poin kehadiran SR (`FR-EVAL-008`, `014`, `034`).
   - Input manual atau impor pada modul Penilaian hanya diizinkan sebagai **fallback** oleh HCO untuk data kehadiran historis atau kegiatan yang berlangsung di luar modul Attendance RESORA (misalnya Sidak atau kegiatan sebelum sistem presensi aktif), dengan pencatatan sumber dan audit yang jelas.
2. **Ketentuan Poin pada Pedoman §7 & `FR-EVAL-034`:**
   - Jenis kegiatan yang dihitung:
     - `Rapat All Panitia`: maksimal **10 poin** (khusus rapat seluruh panitia, bukan rapat divisi).
     - `Event besar seluruh SR`: maksimal **10 poin**.
     - `Event sebagian panitia`: maksimal **6 poin** (menggunakan faktor pengali `0,6`).
     - `Sidak`: poin maksimal **dapat diatur oleh Admin/HCO**. **Pembaruan 11 Des 2026 (keputusan PM):** Sidak adalah kegiatan **seluruh SR**, sehingga event Sidak di RESORA bernilai maksimal **10 poin**; fallback Sidak manual memakai `sidakMaxPoints` periode (default 10).
   - Jenis kegiatan disimpan di `events.activityClassification` dan diatur HCO di **Kelola Event → Penilaian Kehadiran** (`REGULAR_EVENT`, `RAPAT_ALL_PANITIA`, `SIDAK`, `RAPAT_DEPARTEMEN`). Rapat divisi/departemen tidak pernah dihitung. Event yang diarsipkan tetap dihitung dalam penilaian.
   - Fallback manual ditolak bila kegiatan yang sama (tanggal & jenis) sudah tercatat lewat absensi RESORA untuk anggota tersebut, supaya tidak terhitung dua kali.
   - Tabel skor kehadiran pada Pedoman §7.3 (untuk kegiatan poin maksimal 10; dikalikan `0,6` untuk kegiatan poin maksimal 6):
     - Hadir tepat waktu: `10` (atau `6`)
     - Terlambat maksimal 15 menit setelah grace dengan izin sah: `8` (atau `4,8`)
     - Terlambat tanpa izin, maksimal 15 menit setelah grace: `7` (atau `4,2`)
     - Terlambat melebihi 15 menit setelah grace dengan izin sah: `6` (atau `3,6`)
     - Terlambat melebihi 15 menit setelah grace tanpa izin: `5` (atau `3,0`)
     - Izin dengan alasan 5K: `4` (atau `2,4`) — aktif memakai `ABSENT_5K` + `custom5kCategories` yang dapat dikonfigurasi HCO.
     - Izin di luar alasan 5K: `3` (atau `1,8`)
     - Alfa tanpa keterangan: `0`
   - Total poin kehadiran bersifat akumulatif ($\sum \text{Poin Kegiatan}$), tanpa batas maksimal total, tidak dikonversi ke persentase, dan terpisah dari nilai berbobot.
3. **Implementasi teramati (8–15 Desember 2026):** PM-07 menetapkan basis LATE sejak akhir grace; EARLY/ON_TIME mendapat maksimum. Izin PENDING/REJECTED tidak menambah skor; konfirmasi HCO tetap gate validasi. Penilaian menggunakan public interface `readPeriodAttendancePoints` dari Attendance, bukan memanggil endpoint UI tRPC secara internal.
   - Modul `attendance` & `events` mengelola `events.attendanceScoringMode` (`INCLUDED` | `EXCLUDED` | `null`), pengajuan izin (`attendance_excuse_requests`: `LATE_EXCUSED`, `ABSENT_5K`, `ABSENT_NON_5K`; bukti di `attendance_excuse_media` sejak 11 Des 2026), verifikasi izin + input kehadiran manual oleh HCO di **Kelola Event → Tab Kehadiran**, serta `attendance.pointsRecap` & `exportPointsCsv`.
   - Modul `penilaian` membaca `attendance.pointsRecap` & izin terverifikasi (`APPROVED`) dari Attendance sebagai sumber utama poin kehadiran otomatis, serta mendukung input/koreksi skor manual teraudit (`upsertManualScore` dengan izin `EVALUATION_MANUAL_MANAGE`), `generateQuarterlyPeriods`, sinkronisasi Google Sheets (`evaluation_sheet_sources`), dan rekap tahunan (`annualRecap`).

### 5.7 Transaksi penambahan dan pengurangan poin SR — `FR-EVAL-009`, `035`

1. **Alur Pengajuan & Persetujuan:**
   - **Pengaju:** `Kadiv` (`KADEP` struktural) mengajukan transaksi penambahan atau pengurangan poin untuk SR berdasarkan kontribusi tambahan, form keluhan/komentar yang terverifikasi, atau pelanggaran/permasalahan yang telah diverifikasi (`Pedoman §8.1`, `FR-EVAL-035`).
   - **Verifikator & Penyetuju:** **HCO, Inti atau SUPERADMIN sah** memeriksa dan menyetujui (`APPROVED`) atau menolak (`REJECTED`) pengajuan tersebut. Pengaju dan SR target dilarang memutuskan transaksi yang sama, termasuk jika pengaju adalah SYSTEM_ADMIN; full access tidak menghapus maker-checker.
2. **Atribut Wajib Transaksi:**
   - Target SR (`targetUserId`), periode evaluasi (`periodId`), jenis transaksi (`ADDITION` / `DEDUCTION`), jumlah poin (`points > 0`), kategori, alasan/keterangan, tanggal kejadian/pengajuan, status persetujuan (`PENDING`, `APPROVED`, `REJECTED`), identitas pengaju (`proposedByUserId`), identitas penyetuju/penolak (`decidedByUserId`), waktu keputusan, dan riwayat audit.
3. **Perhitungan Poin Bersih:**
   - Hanya transaksi yang berstatus **`APPROVED`** yang dihitung ke dalam rekap poin bersih SR:
     $$\text{Total Poin Bersih} = \text{Total Poin Tambahan}_{\text{APPROVED}} - \text{Total Poin Pengurangan}_{\text{APPROVED}}$$
   - Transaksi berstatus `PENDING` atau `REJECTED` tetap tercatat dalam riwayat transaksi sesuai hak akses (`HCO`, `Inti`, `KADEP` sesuai cakupan/pengajuan sendiri), tetapi tidak mengubah `Total Poin Bersih` yang dilihat SR.

### 5.8 Status kelengkapan, koreksi beralasan, finalisasi, dan pembukaan revisi — `FR-EVAL-011`, `019`, `020`, `029`, `037`

1. **Pemeriksaan Kelengkapan Sebelum Finalisasi (`FR-EVAL-011`, `020`, `029`):**
   - Sistem memvalidasi kelengkapan seluruh komponen wajib untuk setiap SR dalam roster periode evaluasi:
     - Seluruh event wajib pada periode tersebut telah memiliki penilaian lengkap dari seluruh evaluator eligible dalam roster event terkait.
     - Penilaian departemen triwulanan dari Kadiv/KADEP telah masuk.
     - Hasil GForm SR/Maba triwulanan untuk SR tersebut telah tersedia dan valid.
   - Nilai komponen yang belum masuk **dilarang dianggap `0`** dan harus ditandai eksplisit sebagai `BELUM_LENGKAP`.
   - Selama masih terdapat satu saja komponen wajib yang belum lengkap, tombol/operasi **Finalisasi** oleh HCO **diblokir** oleh backend (`FR-EVAL-020`, `037`).
2. **Finalisasi Periode (`FR-EVAL-037`):**
   - Hanya **KADEP HCO** (dan `SUPERADMIN` sah) yang dapat memfinalisasi hasil penilaian KPI suatu periode evaluasi setelah statusnya `SIAP_DIFINALISASI`.
   - Saat difinalisasi, sistem membekukan versi hasil (`version = 1`, `status = 'FINAL'`, `finalizedAt`, `finalizedByUserId`) dan mencatat audit finalisasi.
   - Sebelum `FINAL`, setiap permintaan baca rekap/detail/analitik oleh role selain **HCO dan Inti** (serta penilai atas kirimannya sendiri) wajib ditolak atau hanya mengembalikan status belum final tanpa membocorkan angka pra-final (`FR-EVAL-002`, `011`, `012`, `022`, `026`, `029`, `030`, `037`).
3. **Koreksi Nilai & Pembukaan Revisi Berversi (`FR-EVAL-019`, `037`):**
   - Setiap koreksi nilai oleh HCO berwenang wajib menyertakan `reason` (alasan non-kosong) dan menyimpan `beforeState`, `afterState`, `actorUserId`, serta `createdAt` secara atomik dalam tabel audit append-only.
   - Ketika periode sudah berstatus **`FINAL`**, segala mutasi/koreksi nilai langsung **ditolak**.
   - Untuk melakukan koreksi pasca-final, KADEP HCO atau SUPERADMIN sah wajib menjalankan operasi **Buka Revisi (`openRevision`)** dengan mencantumkan alasan pembukaan revisi.
   - Pembukaan revisi mengubah status periode ke mode revisi (`REVISING` / pra-final versi berikutnya) dengan tetap mempertahankan snapshot/riwayat versi final sebelumnya, mengizinkan koreksi administratif teraudit; pengiriman rutin event/departemen ditolak oleh kode saat REVISING, sedangkan gate formulir masih mengizinkan periode non-FINAL (gap konsistensi §11). Saat difinalisasi kembali akan menerbitkan **versi hasil baru (`version + 1`)** beserta jejak audit lengkap.

### 5.9 Analitik, rekap pribadi, ekspor, dan kontrak sumber Dashboard RESORA — `FR-EVAL-002`, `012`, `021`–`030`, `FR-DASH-003`

1. **Dashboard Analitik Modul Penilaian (`FR-EVAL-022`–`025`):**
   - Menampilkan jumlah SR, status/persentase kelengkapan penilaian, ringkasan perkembangan, grafik distribusi nilai, serta perbandingan hasil penilaian berdasarkan filter **periode evaluasi, departemen, dan gedung**.
   - Seluruh filter divalidasi di server sesuai scope akses pemanggil (`FR-EVAL-024`); manipulasi parameter query oleh klien tidak boleh memperluas cakupan data.
   - Grafik dan agregasi tidak boleh memuat identitas penilai atau isi komentar (`FR-EVAL-025`).
2. **Halaman Rekapitulasi Pribadi SR (`FR-EVAL-027`, `028`, `Pedoman §14`):**
   - Hanya dapat diakses oleh SR aktif untuk melihat datanya sendiri **setelah periode berstatus `FINAL`**.
   - Menampilkan secara terpisah:
     - `Poin Kehadiran` (total akumulasi poin dan rincian kehadiran)
     - `Event Tahunan` (total nilai berbobot seluruh event tahunan & nilai tiap event/indikator)
     - `Event Bulanan` (total nilai berbobot seluruh event bulanan & nilai tiap event/indikator)
     - `Event Mingguan` (total nilai berbobot seluruh event mingguan & nilai tiap event/indikator)
     - `Departemen` (nilai berbobot 25% & rincian 4 indikator)
     - `GForm SR dan Maba` (nilai berbobot 50% dari rata-rata responden valid, **tanpa** menampilkan respons individual, identitas responden, atau komentar)
     - `Total Nilai` (jumlah seluruh nilai berbobot)
     - `Poin Tambahan/Pengurangan` (total poin bersih dan riwayat transaksi yang disetujui)
     - `Evaluasi Eksternal` (rekapitulasi ASUS/Ditmawa jika tersedia dan diizinkan)
     - `Status Kinerja Pribadi` (hanya ditampilkan jika ambang penilaian resmi `FR-EVAL-028` telah ditetapkan oleh HCO).
3. **Ekspor Rekap Penilaian (`FR-EVAL-021`, `RSA-15`):**
   - Setiap role yang memiliki hak baca dapat mengekspor rekap penilaian **hanya untuk cakupan baris (SR) dan kolom (field) yang identik dengan hak baca tampilan role tersebut**.
   - Server melakukan pemfilteran baris dan proyeksi kolom sebelum membentuk file ekspor (requirement CSV/XLSX; endpoint ekspor CSV ditemukan, dukungan XLSX belum terverifikasi); identitas penilai, ID responden mentah, dan komentar anonim dilarang masuk ke file ekspor untuk role selain yang berwenang.
4. **Kontrak Sumber untuk P1-04 Dashboard Utama RESORA (`FR-DASH-003`):**
   - Sesuai arsitektur P1-04 ([PRD Sistem §2](../../prd.md#2-governance-and-sources-of-truth)), Dashboard Utama RESORA adalah satu modul **frontend** yang mengonsumsi ringkasan berizin dari API modul sumber dan **tidak menghitung ulang skor atau persentase kelengkapan di frontend**.
   - Modul Penilaian menyediakan endpoint ringkasan sumber yang mengembalikan:
     - **Mode Personal (SR aktif):** `finalScore` (nilai akhir pribadi jika periode aktif sudah `FINAL`; status `not_assessed` / `unavailable` jika belum final) dan `completionPercentage` untuk periode evaluasi aktif.
     - **Mode Manajemen (HCO, Inti, KADEP, SUPERADMIN sesuai aturan pra-final/final):** `averageScore` (rata-rata nilai SR), `completionPercentage` (persentase kelengkapan), `assessedCount` (jumlah SR sudah lengkap dinilai), `unassessedCount` (jumlah SR belum lengkap dinilai), serta label `periodName` periode evaluasi aktif.

---

## 6. Prinsip data, batas modul, dan privasi

1. **Kepemilikan Tabel Domain (`module-data-ownership.md` & `architecture.md`):**
   - Modul `penilaian` memiliki dan mengakses langsung tabel-tabel berawalan `evaluation_*` serta `public_form_rate_limits` milik kapabilitas formulir publik pada skema Drizzle `packages/db/src/schema/penilaian.ts` (atau nama skema yang disepakati pada F1).
   - `penilaian` **dilarang** mengimpor atau menjalankan query SQL langsung ke tabel privat milik `identity` (`user`, `user_profiles`, `sr_profiles`, `departments`, `positions`, `buildings`, `sr_periods`, `sr_period_memberships`), `events` (`events`, `event_participants`), `attendance` (`attendance_sessions`, `attendance_records`), maupun `committee` (`committees`, `committee_divisions`, `committee_members`).
   - Seluruh pembacaan identitas live, direktori/roster periode SR, daftar gedung/departemen, daftar event/snapshot peserta event, dan rekap poin kehadiran wajib melalui operasi server-only pada `*.public.ts` masing-masing modul pemilik dalam transaksi yang sama.
2. **Isolasi Histori & Snapshot:**
   - Setiap penilaian dan hasil akhir periode menyimpan referensi `evaluationPeriodId`, `srPeriodId` (tenure), serta snapshot atribut organisasi SR (departemen, jabatan, gedung) saat periode evaluasi berlangsung/difinalisasi, sehingga mutasi jabatan atau perpindahan gedung di masa depan tidak merusak atribusi penilaian historis (`FR-EVAL-001`, `013`).
3. **Privasi Identitas Penilai & Komentar (`FR-EVAL-002`, `012`, `021`, `025`–`027`, `030`, `033`, `036`):**
   - Identitas pemberi penilaian (user ID evaluator event/departemen maupun ID responden GForm) wajib disimpan di database untuk penegakan deduplikasi, validasi *no-self-evaluation*, dan jejak audit.
   - Namun proyeksi DTO pada layer presenter/service untuk seluruh prosedur yang tidak berwenang (di luar HCO/SUPERADMIN; kecuali kiriman sendiri yang secara eksplisit diizinkan) wajib membuang (*strip*) field identitas penilai individual dan isi komentar sebelum data dikirim ke klien.
4. **Impor & Ekspor Tanpa Arsip Permanen R2 (`docs/prd.md` §6.4, `docs/architecture.md` §10.3):**
   - Pemrosesan impor GForm (`FR-EVAL-015`–`018`) melakukan parsing terstruktur dengan batas ukuran input dan jumlah baris yang ketat, menghasilkan pratinjau validasi, dan menyimpan baris respons terstruktur ke PostgreSQL secara atomik saat dikonfirmasi. Tidak dibuat objek media permanen di R2 untuk setiap file impor/ekspor.

---

## 7. Keputusan yang harus dikunci (Decision Gates D01–D10)

Sesuai arahan PM 25–27 November 2026:
- **Keputusan teknis non-bisnis** (struktur tabel `evaluation_*`, kontrak prosedur tRPC, aritmetika presisi penuh, penguncian transaksi/optimistic concurrency, format pratinjau impor, dan RLS/trigger audit append-only) didelegasikan kepada **Nafi/Codex** sesuai Architecture.
- **Keputusan proses bisnis yang belum jelas atau berkonflik dengan aturan modul existing** tetap berstatus **TBD / Butuh Konfirmasi PM/HCO** dan diisolasi agar tidak dikarang oleh tim implementasi.

| ID | Keputusan / Konflik yang diidentifikasi | Status | Usulan teknis / Opsi keputusan PM & Dampak isolasi |
| --- | --- | --- | --- |
| **D01** | **Model data `evaluation_*`, versi revisi, dan pembagian wewenang internal HCO** (`FR-EVAL-001`, `019`, `037`) | **Terkunci (27/11/2026)** | **Teknis (Nafi/Codex):** Tabel domain berawalan `evaluation_*` dengan RLS dan trigger audit append-only; `version` integer pada periode evaluasi (`1` saat finalisasi pertama, bertambah saat `openRevision` + re-finalisasi).<br>**Keputusan Akses:** Seluruh anggota struktural HCO aktif dapat membaca rekap dan mengelola input/impor rutin, sedangkan operasi sensitif **finalisasi, pembukaan revisi, koreksi nilai beralasan, dan konfigurasi periode/ambang** dibatasi khusus untuk **`KADEP HCO` + `SUPERADMIN`**.<br>**Pembaruan:** `EVALUATION_MANUAL_MANAGE` dapat mendelegasikan konfigurasi/manual score/koreksi yang secara eksplisit diizinkan. `canManagePeriodGovernance` (KADEP HCO/SUPERADMIN) tetap gate aktivasi, finalisasi dan pembukaan revisi. Flag `canManageGovernance` yang juga memuat grant bukan izin universal; CF-09. Audit append-only merupakan requirement; implementasi trigger diverifikasi terpisah. |
| **D02** | **Pemetaan kategori event penilaian (`Tahunan`/`Bulanan`/`Mingguan`) serta jabatan evaluator (`PIC, Kadiv, Wakadiv, Anggota`) terhadap modul `Events` & `Committee` existing** (`FR-EVAL-003`, `005`, `031`) | **Terkunci (Default disetujui 27/11/2026)** | HCO mendaftarkan/mengaitkan event `PUBLISHED`/`CLOSED` dari modul Events ke periode evaluasi dengan kategori (`ANNUAL` 25%, `MONTHLY` 10%, `WEEKLY` 10%). Aturan all-to-all non-self awal tetap untuk event SR non-kepanitiaan. Pembaruan PM 11 Desember: untuk event kepanitiaan gunakan routing katalog/divisi, PIC dinilai INTI (termasuk INTI di luar roster), WAKADIV tidak menilai pada WEEKLY, target tanpa evaluator sah memblokir finalisasi. Self-evaluation dan duplikat ditolak. |
| **D03** | **Penilai pada komponen Penilaian Departemen (25%) untuk anggota, `KADEP`, `HCO`, dan `INTI`** (`FR-EVAL-006`, `032`) | **Terkunci (27/11/2026)** | Menggabungkan arahan user dan panduan `FR-EVAL-032` (*Kadiv menilai; Sekdep tidak menjadi penilai*):<br>1. **Anggota & Sekdep departemen non-HCO/non-INTI:** dinilai oleh **KADEP departemennya** (sesuai `FR-EVAL-032`) dan dapat diisi oleh **KADEP HCO sebagai pengganti resmi** bila penilai departemen belum tersedia/berhalangan; bukan penilai tambahan atau pengambilalihan otomatis.<br>2. **Anggota & Sekdep departemen HCO:** dinilai oleh **KADEP HCO**.<br>3. **Seluruh `KADEP` (termasuk `KADEP HCO`):** dinilai oleh **`INTI`** (`KETUM`/`WAKETUM`/`SEKRETARIS`/`BENDAHARA`).<br>4. **Anggota `INTI`:** dinilai oleh **`INTI`** non-self (`KETUM` atau sesama `INTI` selain diri sendiri).<br>5. `SEKDEP` dan `ANGGOTA` tidak pernah menjadi penilai departemen.<br>CF-08: jalur submit biasa masih menerima role manager tanpa bukti penggantian, dan fallback identitas manual dapat memakai operator bila evaluator utama kosong. |
| **D04** | **Format kolom template impor GForm (20 soal SR/Maba & 10 soal Eksternal) serta agregasi lintas beberapa GForm triwulanan** (`FR-EVAL-006`, `010`, `015`–`018`, `033`) | **Agregasi disetujui; threshold responden TBD HCO** | **Catatan Sheet `FR-EVAL-006`/`033`:** *"Agregasi lintas beberapa periode GForm masih perlu keputusan"*. Untuk satu siklus GForm triwulanan, rumus `Rata-rata responden valid × 50%` sudah final; bila >1 siklus GForm digabungkan dalam satu periode, jumlahkan nilai berbobot setiap siklus. QUARTERLY memakai satu siklus; CUSTOM/tahunan menjumlah per siklus. HCO menetapkan minimum persentase responden; belum ada angka resmi dan enforcement minimum belum ditemukan pada kalkulator yang diaudit. Requirement format **CSV/XLSX**; UI yang diperiksa mendukung CSV; XLSX belum terbukti dengan kolom standar: `respondent_id`, `target_nim`, `building_code`, `q1`..`q20` (atau `q1`..`q10` untuk eksternal), dan `comment` opsional. |
| **D05** | **Rekonsiliasi aturan Poin Kehadiran Pedoman §7 (`FR-EVAL-008`, `034`) dengan `attendance.pointsRecap` F1–F3 yang sudah berjalan** | **Terkunci (27/11/2026)** | Modul Penilaian mengonsumsi poin kehadiran dari kontrak publik `attendance` sebagai sumber utama untuk event RESORA (tanpa mengubah atau merusak aturan `attendance.pointsRecap` F1–F3), ditambah pencatatan fallback manual/impor teraudit oleh HCO untuk kegiatan di luar modul (Rapat All Panitia historis, Sidak dengan `maxPoints` terkonfigurasi, dan penyesuaian status izin non-5K sesuai Pedoman §7.3). Izin `ABSENT_5K`/`ABSENT_NON_5K`/`LATE_EXCUSED` dan kategori konfigurabel telah tersedia; hanya APPROVED memengaruhi skor. Definisi resmi 5K tetap TBD HCO; tidak dianggap selesai. PM-07 memakai waktu setelah grace; HCO validation pending. |
| **D06** | **Pemetaan role Pimpinan SR (`FR-EVAL-026`) dan oversight Ditmawa** (`FR-EVAL-002`, `022`, `025`, `026`, `030`) | **Terkunci (arah PM); integrasi terpisah** | Pimpinan SR memakai INTI (pra-final/final) dan KADEP (final) existing, tanpa aktor baru. Ditmawa memiliki login dan dashboard read-only; agregat final Penilaian mengikuti public contract dan cakupan dashboard, tanpa akses workspace Penilaian atau respons individual. ASUS onboarding belum tersedia. |
| **D07** | **Visibilitas komentar evaluasi bagi `SUPERADMIN` dan visibilitas ID responden mentah di luar HCO** (`FR-EVAL-030`, `033`, `036`) | **Terkunci (27/11/2026)** | Identitas responden/penilai dan komentar disimpan di database serta hanya dapat dibaca oleh **HCO aktif dan SUPERADMIN** (disetujui pada konfirmasi rilis 27/11/2026). Moderasi komentar yang berasal dari penilaian/formulir telah memiliki kode; fitur pengiriman komentar anonim mandiri tetap ditunda. |
| **D08** | **Nilai ambang batas (*threshold*) status kinerja pribadi (`FR-EVAL-028` / `RSA-27`)** | **Terkunci (Default `NULL`, 27/11/2026)** | Kolom/pengaturan ambang opsional (`nullable`) pada konfigurasi periode evaluasi dapat diatur oleh Kadep HCO / SUPERADMIN per periode. Default periode baru dibiarkan `NULL` sehingga UI/API tidak melabeli kinerja SR sebelum ambang resmi diisi. |
| **D09** | **Denominator persentase kelengkapan (`completionPercentage`) dan pemilihan periode evaluasi aktif untuk kartu Dashboard Utama RESORA (`FR-DASH-003`)** | **Butuh Konfirmasi Teknis/PM** | Pedoman tidak mendefinisikan denominator persentase kelengkapan pada kartu Dashboard.<br>**Usulan:**<br>- Untuk satu SR (Mode Personal): persentase komponen wajib yang telah lengkap untuk SR tersebut pada periode evaluasi aktif.<br>- Untuk organisasi (Mode Manajemen): `assessedCount / totalPeriodSrRoster * 100` (proporsi SR dalam roster periode evaluasi aktif yang seluruh komponen wajibnya telah lengkap), dengan `assessedCount` = jumlah SR lengkap dan `unassessedCount` = jumlah SR belum lengkap. |
| **D10** | **Lingkungan UAT, data sintetis, dan otorisasi migrasi database remote** | **Gate Operasional** | Seluruh pengujian unit dan integrasi menggunakan data SR/penilaian sintetis. Penerapan migrasi Drizzle ke database Development/Staging atau deployment Production tetap memerlukan otorisasi eksplisit per tindakan/lingkungan sesuai `AGENTS.md` §3. |

---

## 8. Acceptance criteria dan bukti minimum

| ID | Skenario yang harus dibuktikan | FR / Issue terkait |
| --- | --- | --- |
| **AC01** | HCO dapat membuat, membuka, dan menutup periode evaluasi yang terikat ke `sr_periods` (tenure SR) serta mengatur jadwal tiap jenis penilaian; nilai dan poin tidak tercampur lintas periode/tenure. | `FR-EVAL-001`, `013` / RSA-5 |
| **AC02** | Evaluator event eligible dapat mengirim nilai 4 indikator (`0–100`) untuk target SR dalam roster event; percobaan menilai diri sendiri (*self-evaluation*), target di luar roster, nilai di luar `0–100`, atau pengiriman ganda ditolak server. | `FR-EVAL-003`, `014`, `016`, `018`, `031` / RSA-5 |
| **AC03** | Kadiv (`KADEP`) dapat mengirim penilaian departemen triwulanan (4 indikator `0–100`) untuk anggota departemennya; percobaan pengiriman oleh `SEKDEP`, `ANGGOTA`, atau KADEP departemen lain tanpa jalur pengganti resmi ditolak server (`FORBIDDEN`); INTI menilai KADEP/sesama INTI non-self sesuai D03, satu nilai per target per triwulan. | `FR-EVAL-006`, `014`, `016`, `032` / RSA-5 |
| **AC04** | Perhitungan nilai event merata-ratakan 4 indikator per penilai, merata-ratakan seluruh penilai valid per event, lalu mengalikan bobot pada **setiap event secara individual** (Tahunan 25%, Bulanan 10%, Mingguan 10%) dan menjumlahkannya bersama Departemen (25%) dan GForm (50%) dengan presisi penuh tanpa batas maksimum 100 (contoh uji Pedoman §10.2 menghasilkan `158,5`). | `FR-EVAL-004`–`007`, Pedoman §2–§10 / RSA-5 |
| **AC05** | Impor GForm SR/Maba (20 soal skala 1–5, target segedung, non-self) dan Evaluasi Eksternal ASUS/Ditmawa (10 soal skala 1–5, skor 10–50 terpisah) menampilkan pratinjau baris valid/invalid/duplikat sebelum konfirmasi; menolak respons tidak lengkap (<20 atau <10 jawaban), menolak duplikat, dan tidak menyimpan partial import tak terkontrol. | `FR-EVAL-006`, `010`, `015`–`018`, `033` / RSA-11 |
| **AC06** | Poin kehadiran mengambil sumber utama dari Attendance RESORA dan mendukung fallback manual/impor teraudit untuk kegiatan historis/di luar modul; poin bersifat akumulatif tanpa batas total, tidak dikonversi ke persentase, tidak masuk ke nilai kinerja berbobot, serta hanya menerapkan izin APPROVED; definisi kategori resmi 5K tetap memerlukan validasi HCO. | `FR-EVAL-008`, `014`, `034` / RSA-5 |
| **AC07** | Kadiv (`KADEP`) dapat mengajukan penambahan/pengurangan poin dengan kategori dan alasan; transaksi baru memengaruhi `Total Poin Bersih = Tambahan − Pengurangan` hanya setelah disetujui oleh **HCO, Inti atau SUPERADMIN sah**; pengaju dan target tidak dapat memutuskan transaksi sendiri; seluruh transaksi menyimpan jejak pengaju, penyetuju, status, dan audit. | `FR-EVAL-009`, `035` / RSA-5 |
| **AC08** | Penilaian wajib yang belum masuk menandai komponen dan periode sebagai `BELUM_LENGKAP` (tidak pernah dianggap `0`); percobaan finalisasi periode oleh HCO saat masih ada komponen wajib yang belum lengkap ditolak server. | `FR-EVAL-004`, `011`, `020`, `029`, `037` / RSA-5 |
| **AC09** | Sebelum periode berstatus `FINAL`, hanya **HCO, Inti dan SUPERADMIN sah** (serta penilai atas kirimannya sendiri) yang dapat membaca angka penilaian; permintaan rekap, detail, dashboard analitik, atau ekspor hasil oleh SR biasa, KADEP, atau role lain sebelum `FINAL` ditolak atau tidak mengekspos angka pra-final. | `FR-EVAL-002`, `011`, `012`, `020`, `022`, `026`–`030`, `037` / RSA-5, RSA-28 |
| **AC10** | Koreksi nilai oleh HCO wajib menyertakan alasan dan mencatat `beforeState`/`afterState` secara atomik; perubahan setelah `FINAL` ditolak kecuali HCO membuka revisi (`openRevision`) dengan alasan yang menghasilkan versi hasil baru (`version + 1`) dan jejak audit lengkap. | `FR-EVAL-019`, `037` / RSA-5 |
| **AC11** | Identitas pemberi penilaian, ID responden mentah, dan komentar tidak pernah bocor pada DTO rekap, detail SR target, grafik analitik, maupun file ekspor untuk role yang tidak berwenang (HCO/SUPERADMIN adalah pengecualian untuk akses yang sah); ambang status kinerja (`FR-EVAL-028`) tidak menampilkan label otomatis bila threshold belum ditetapkan; fitur komentar anonim mandiri (`FR-EVAL-036`) tetap di luar scope; moderasi komentar dari penilaian/formulir tidak disamakan dengannya. | `FR-EVAL-002`, `012`, `021`, `025`–`028`, `030`, `033`, `036` / RSA-15, RSA-27, RSA-28 |
| **AC12** | Endpoint analitik modul (`FR-EVAL-022`–`025`) dan kontrak ringkasan Dashboard RESORA (`FR-DASH-003`) memvalidasi filter periode/departemen/gedung di server sesuai scope akses pemanggil tanpa menghitung ulang skor di frontend. | `FR-EVAL-022`–`025`, `FR-DASH-003` / RSA-13 |

---

## 9. Target penerimaan & tata kelola rilis

1. Rencana historis pengerjaan bertahap memakai branch **`feat/modul-penilaian-sr`**. Phase 0 memeriksa `main` dan tidak mengubah kode; roadmap lama bukan bukti status rilis. Rencana fase baru mengikuti register PM.
2. Bukti engineering setiap fase mencakup pemeriksaan batas arsitektur (`pnpm check:architecture`), pemeriksaan tipe TypeScript (`check-types`), lint Biome pada file yang disentuh, serta unit/integration test terfokus dengan fixture sintetis.
3. Untuk fase frontend yang berdampak visual, verifikasi browser lokal dengan data sintetis wajib dijalankan mengikuti otorisasi tetap PM (2026-11-26) dan kontrak verifikasi [Design System RESORA](../../design-system.md).
4. Struktur navigasi & titik masuk UI (28/11/2026): workspace `/penilaian` ditempatkan pada grup sidebar `Departemen · <kode>` bagi aktor berwenang (`HCO`, `INTI`, `KADEP`, `SUPERADMIN`) dan menggabungkan `Rekap poin kehadiran` (`/events/points` → `/penilaian?tab=points`); pengisian penilaian peer event (`FR-EVAL-031`) tersemat langsung pada halaman `/events/[eventId]`; SR non-HCO membaca rincian skor, grafik komponen, dan mengunduh rekap CSV pribadi setelah `FINAL` melalui Dashboard Personal (`/dashboard`).
5. Dokumen PRD ini tidak mengotorisasi penerapan migrasi ke database remote (Development/Staging/Production) atau deployment tanpa persetujuan eksplisit untuk tindakan dan lingkungan terkait.


## 10. User flow frontend terimplementasi (6 Desember 2026)

Bagian ini merekam perilaku kode frontend `resora-v2` pada saat penelusuran statis, bukan perubahan keputusan bisnis, hasil UAT, atau klaim rilis. Nama capability di bawah merupakan respons API yang dipakai UI; menyembunyikan kontrol di frontend bukan pengganti otorisasi server. Seluruh query/mutasi yang disebut terhubung ke tRPC, bukan data demonstrasi. Browser, pengiriman nilai, impor, dan perubahan data tidak dijalankan dalam penelusuran ini.

### 10.1 Masuk, memilih periode, dan navigasi workspace

**Aktor/titik masuk:** SR atau SUPERADMIN melalui `/penilaian`. [Guard halaman](../../../apps/web/src/app/(authenticated)/penilaian/page.tsx) mengarahkan tanpa sesi ke `/login?reason=session`, akun wajib ganti password ke `/change-password`, dan aktor selain SR tanpa SUPERADMIN ke `/dashboard`.

1. Pengguna membuka halaman; UI mengambil capability dan daftar periode. Selama keduanya dimuat tampil skeleton; bila salah satunya gagal tampil “Modul penilaian gagal dimuat” beserta pesan kesalahan.
2. Periode pilihan pengguna dipakai jika masih ada dalam daftar; jika belum memilih, UI menggunakan periode aktif, lalu periode pertama, lalu keadaan tanpa periode. Pemilih menampilkan nama dan penanda Aktif; badge menampilkan status dan versi.
3. Tab `recap` **Rekap Pribadi** dan `input` **Input Penilaian** hanya ada untuk `isSr`; **Poin & Kehadiran** selalu ada dalam workspace. **Analitik & Rekap SR** tersedia jika ada periode dan `canViewPreFinal`, atau `canViewAllFinal` ketika periode FINAL. **Formulir** memerlukan `canManageRoutine`; **Kelola & Impor** memerlukan `canManageGovernance` atau `canManageRoutine`. Tab tersinkron dengan parameter URL `tab`.
4. Pengguna mengetuk **Jadwal penilaian** untuk membuka bottom sheet berisi lima komponen, bobot, rentang tanggal atau catatan frekuensi. Tanpa periode, selain pada tab kelola tampil petunjuk agar Kadep HCO/SUPERADMIN membuat periode.
5. Pergantian periode mengubah parameter pengambilan data panel. Panel kelola dan Formulir diinisialisasi ulang untuk periode terpilih.

**Sumber:** [workspace](../../../apps/web/src/features/penilaian/workspace.tsx).

### 10.2 Membaca rekap pribadi dan mencetak

1. SR memilih **Rekap Pribadi**; UI meminta rekap dirinya pada periode terpilih. Loading mempunyai pesan tersendiri; error menawarkan **Muat ulang**.
2. `BELUM_TERSEDIA` menampilkan arahan menghubungi HCO. `BELUM_FINAL` menampilkan periode/versi dan pemberitahuan hasil masih diproses; angka rekap tidak dirender. FINAL tanpa snapshot untuk pengguna menampilkan “Belum ada rekap untukmu” dan saran memilih periode lain/menghubungi HCO.
3. Jika snapshot FINAL tersedia, pengguna membaca identitas/departemen/gedung, total nilai berbobot, poin kehadiran, poin penyesuaian bersih, evaluasi eksternal, lima komponen, status kelengkapan dan komponen yang kurang. Label standar hanya tampil jika threshold dan status tersedia.
4. Rincian dari respons API memperlihatkan riwayat event dan indikatornya, penilaian departemen per triwulan, fallback kehadiran, serta transaksi penambahan/pengurangan poin. Komponen yang belum tersedia tidak dibuat menjadi angka nol oleh flow ini.
5. **Cetak / Simpan PDF** memanggil dialog cetak browser (`window.print`); penyimpanan PDF mengikuti kemampuan browser. Panel ini tidak menyediakan tombol unduh CSV pribadi; flow Dashboard Personal didokumentasikan di modul Dashboard.

**Sumber:** [panel rekap](../../../apps/web/src/features/penilaian/penilaian-recap-panel.tsx).

### 10.3 Mengisi nilai peer event

**Titik masuk:** **Input Penilaian** pada `/penilaian?tab=input`, atau kartu “Penilaian Kinerja Rekan Event” di `/events/[eventId]`.

1. Pada workspace, UI memuat tugas event, judul/kategori/bobot, wajib atau tidak, dan jumlah rekan yang sudah dinilai. Daftar kosong menyatakan belum ada event yang menugaskan pengguna; loading/error ditampilkan pada area tugas.
2. Pengguna memilih rekan pada daftar. Bila target lebih dari lima, tersedia pencarian nama/NIM/subjudul dan filter **Semua / Belum dinilai / Sudah**; daftar dibagi sepuluh target per halaman. Pencarian/filter mengembalikan halaman pertama; hasil tidak cocok memiliki pesan tersendiri.
3. Bottom sheet target yang belum dinilai memuat Komitmen, Teamwork, Sikap, Kontribusi dengan nilai awal masing-masing **85**, serta catatan opsional. Perubahan angka dibulatkan dan dibatasi UI ke 0–100; catatan kosong tidak dikirim.
4. Pengguna menekan **Kirim Nilai Event**. Kontrol dikunci saat pending atau `canSubmit` false. Hasil sukses memunculkan toast dan memuat ulang query Penilaian; target berubah menjadi Sudah. Sheet target yang telah memiliki submission menampilkan empat nilai tersimpan tanpa tombol kirim/edit.
5. Penolakan API tampil melalui toast; draft masih berada pada state komponen. Tidak ada penyimpanan draft respons ke storage atau dialog konfirmasi kedua sebelum kirim.
6. Pada detail event, kartu hanya dirender ketika respons menyatakan `isEvaluatable` dan memiliki target. Loading, data tidak tersedia, atau event tidak dapat dinilai tidak menampilkan kartu; kegagalan query ini tidak mempunyai panel error khusus. `canSubmit` false diberi badge Terkunci (FINAL) dan input/kirim dinonaktifkan.

**Sumber:** [input](../../../apps/web/src/features/penilaian/penilaian-input-panel.tsx), [daftar dan sheet target](../../../apps/web/src/features/penilaian/penilaian-target-list.tsx), [kartu detail event](../../../apps/web/src/features/penilaian/event-evaluation-card.tsx).

### 10.4 Mengisi nilai departemen dan menuju formulir

1. Area **Penilaian Departemen (25%)** hanya dirender untuk `canEvaluateDepartment`. Pengguna memilih Triwulan 1–4; UI memuat target untuk periode dan triwulan tersebut, disertai keadaan loading/error.
2. Pengguna memilih target yang diberikan API lalu mengisi empat indikator dan catatan dengan mekanisme sheet, pencarian, status, serta pembatasan yang sama seperti §10.3. Draft dibedakan berdasarkan triwulan dan target.
3. **Kirim Nilai Departemen** mengirim target, periode, triwulan, indikator dan catatan opsional. Sukses memperbarui query dan menampilkan status terkirim; kegagalan tampil melalui toast. Tanpa target berwenang tampil penjelasan bahwa tidak ada target departemen untuk pengguna.
4. Jika query formulir terbuka menghasilkan data, bagian atas tab input menampilkan jumlah formulir dan **Buka Formulir** menuju `/penilaian/isi`. Flow pengisian kustom lengkap ada di [PRD Formulir §11](forms-prd.md#11-user-flow-frontend-terimplementasi-6-desember-2026).

**Sumber:** [input penilaian](../../../apps/web/src/features/penilaian/penilaian-input-panel.tsx).

### 10.5 Poin kehadiran dan matriks per kegiatan

1. Pengguna memilih **Poin & Kehadiran**. Ringkasan semua anggota diminta bila `canViewPreFinal` atau periode FINAL; selain itu UI menjelaskan kapan rekap tersedia.
2. Loading, kesalahan, dan belum ada poin dibedakan. Data tersedia dapat dicari berdasarkan nama/NIM dan dipaginasi 15 anggota per halaman; baris menampilkan total, sumber RESORA/fallback, serta jumlah hadir/event.
3. **Flow historis:** pengelola rutin membuka/menutup **Matriks per kegiatan**, menyematkan komponen rekap Attendance. Flow filter dan ekspor mengikuti Attendance. **Phase 0 / CF-05:** `/events/points` redirect ke `/penilaian?tab=points`, tetapi `PenilaianPointsPanel` yang diperiksa hanya menampilkan ringkasan, tidak merender `PointsRecap`. Komponen dan API matriks tetap ada. Requirement F3 dipertahankan; keterjangkauan dari UI aktif harus diverifikasi pada Phase 1.

**Sumber:** [panel poin](../../../apps/web/src/features/penilaian/penilaian-points-panel.tsx).

### 10.6 Mencatat kehadiran fallback manual

**Prasyarat UI:** `canManageRoutine` dan periode bukan FINAL.

1. Pilih anggota, kategori kegiatan (Rapat All Panitia, Event Besar, Event Sebagian, atau Sidak), status kehadiran, judul, tanggal, dan alasan fallback.
2. UI menampilkan estimasi poin menurut kategori/status dan maksimum Sidak periode. Status yang tersedia mencakup tepat waktu, ragam keterlambatan/izin, izin di luar 5K, dan alfa; opsi izin 5K belum dibuka.
3. **Simpan Kehadiran Fallback** nonaktif tanpa anggota, judul, alasan, atau saat pending. Tombol mengirim `MANUAL_FALLBACK`; sukses membersihkan judul/alasan dan memperbarui query. Error tampil melalui toast; isian tetap dapat diperbaiki.
4. Walaupun copy menyebut “manual/impor”, panel ini menyediakan formulir manual; tidak ada unggahan file fallback pada frontend yang ditelusuri.

**Sumber:** [fallback](../../../apps/web/src/features/penilaian/penilaian-points-panel.tsx).

### 10.7 Mengajukan, membaca, dan memutuskan transaksi poin

1. `canProposePoints` pada periode bukan FINAL membuka **Ajukan Poin Baru**. Pilih SR, penambahan/pengurangan, jumlah poin, tanggal, kategori dan justifikasi. Jika opsi roster belum tersedia, UI menyediakan isian User ID SR, bukan pemilih akun baru.
2. **Kirim Usulan Poin** nonaktif ketika target/kategori/justifikasi kosong, jumlah tidak positif, atau pending. Atribut angka memberi rentang 0,5–1.000 dan langkah 0,5; validasi akhir tetap pada API.
3. Sukses menampilkan toast, membersihkan kategori/justifikasi, dan menyegarkan query. Daftar transaksi memuat target, tanda +/- dan poin, status, kategori, alasan, pengaju dan tanggal. Loading, error, kosong, atau belum boleh membaca transaksi memiliki tampilan sendiri.
4. Daftar diminta untuk pembaca pra-final, pengaju, atau saat FINAL. `canApprovePoints` dapat mengetuk **Setujui** atau **Tolak** hanya pada PENDING dan periode bukan FINAL. Aksi langsung mengirim keputusan tanpa dialog alasan tambahan; kedua kontrol nonaktif selama pending.
5. Setelah API berhasil, daftar dimuat ulang dan toast keputusan ditampilkan. Tidak ada flow edit atau pembatalan usulan pada panel ini.

**Sumber:** [transaksi poin](../../../apps/web/src/features/penilaian/penilaian-points-panel.tsx).

### 10.8 Analitik, filter, detail SR, audit dan ekspor

1. Pembaca yang mendapat tab **Analitik & Rekap SR** membuka panel analitik periode. Query analitik/rekap secara konkret memakai `canViewAllFinal` sebagai kondisi enabled; visibilitas tab sendiri juga mempertimbangkan `canViewPreFinal` (§10.1). UI bergantung pada kombinasi capability API, tidak menentukan sendiri bahwa setiap role selalu menerima data.
2. Pengguna membaca rata-rata/minimum/maksimum, kelengkapan, distribusi skor, perbandingan departemen dan tabel rekap. Pilihan filter departemen/gedung berasal dari agregat tanpa filter agar opsinya tidak menyusut. Pencarian nama/NIM dan filter departemen/gedung menjadi input query server; daftar hasil dibagi 15 baris per halaman.
3. Ketuk baris pada mobile atau **Lihat detail** pada tabel untuk membuka dialog SR. Dialog memuat identitas, komponen berbobot, total, threshold bila tersedia, riwayat indikator event/departemen, fallback, transaksi dan komponen belum lengkap. Loading dan error detail tampil di dialog.
4. Detail identitas evaluator dan komentar hanya dirender jika `evaluatorDetails` dikirim API. Pembaca pra-final juga mendapat daftar audit terbaru, maksimum 15 entri, jika data tersedia, berisi waktu WIB, aksi, pelaku/target dan alasan.
5. **Ekspor CSV** menawarkan **Ekspor Rekap CSV** dan **Ekspor Agregat Departemen**. Keduanya meminta file API dengan filter aktif, kemudian memicu unduhan; error menghasilkan toast. **Cetak / Simpan PDF** membuka dialog cetak browser, bukan generator PDF server.
6. Loading/error analitik atau rekap mengganti panel dengan pesan; bila respons belum tersedia panel mengembalikan tampilan kosong. Error query audit dan opsi filter tidak memiliki panel pemulihan khusus pada komponen ini.

**Sumber:** [panel analitik](../../../apps/web/src/features/penilaian/penilaian-analytics-panel.tsx).

### 10.9 Membuat, mengaktifkan dan mengonfigurasi periode evaluasi

**Prasyarat UI:** **Kelola & Impor → Periode**, `canManageGovernance`. Flag ini menggabungkan KADEP HCO/SUPERADMIN dan grant manual; backend aktivasi periode tetap memakai governance intrinsik. Lihat CF-09.

1. Pengguna memilih periode menjabat SR dari API, mengisi nama periode evaluasi, maksimum Sidak (awal 10), ambang opsional, dan opsi aktifkan langsung (awal dicentang).
2. **Buat Periode Evaluasi** nonaktif sebelum tenure/nama ada atau selama pending. Sukses mengosongkan nama, memilih periode yang baru dibuat dan menyegarkan data. Nilai ambang kosong dikirim `null`.
3. Untuk periode yang belum aktif, **Tetapkan sebagai Periode Aktif** mengirim aksi langsung dan dinonaktifkan selama pending. Sukses memperbarui penanda aktif.
4. Pengguna mengubah maksimum Sidak/ambang dan menulis alasan konfigurasi. **Atur Jadwal Instrumen** membuka editor tanggal mulai/selesai serta catatan frekuensi untuk Tahunan, Bulanan, Mingguan, Departemen, dan GForm.
5. **Simpan Konfigurasi & Jadwal Periode** memerlukan alasan nonkosong dan tidak pending. Sukses membersihkan alasan; gagal menampilkan toast. Kontrol konfigurasi ini tidak disembunyikan berdasarkan FINAL pada frontend; hasil penerimaan perubahan tetap ditentukan API.

**Sumber:** [panel kelola](../../../apps/web/src/features/penilaian/penilaian-admin-panel.tsx).

### 10.10 Mengategorikan event penilaian

1. Pengelola rutin membuka **Kelola & Impor → Kategori event** untuk periode terpilih. Pengguna menyaring **Belum** (default) atau **Semua**; UI menampilkan judul/status event dan kategori yang sudah terpasang.
2. Pilih Tahunan 25%, Bulanan 10%, atau Mingguan 10%, lalu atur **Wajib**. Event baru secara lokal mulai dari Bulanan dan Wajib.
3. **Simpan** per event mengirim kategori/wajib dan periode. Pilihan/tombol nonaktif saat FINAL, dan tombol simpan juga saat pending. Sukses menyegarkan data dan memberikan toast; filter Belum dapat menghilangkan event yang baru selesai dikategorikan. Jika semuanya sudah terpasang tampil pesan “Semua event sudah dikategorikan”.

**Sumber:** [kategori event](../../../apps/web/src/features/penilaian/penilaian-admin-panel.tsx).

### 10.11 Impor GForm CSV melalui pratinjau dan konfirmasi

1. Pengelola rutin memilih **Kelola & Impor → Impor**, jenis **SR & Maba (20 soal)** atau **Eksternal ASUS/Ditmawa (10 soal)**, siklus 1–12, serta referensi sumber.
2. **Unduh Template CSV** menghasilkan template sesuai sumber. Pengguna memilih file `.csv` atau menempelkan isi CSV; frontend membaca file sebagai teks. Pemilihan/penyuntingan konten atau jenis sumber menghapus pratinjau sebelumnya. Tidak ada pemilih XLSX pada implementasi ini.
3. **Preview Validasi CSV** nonaktif ketika teks kosong atau pending. Parser lokal membuat baris; jika tidak terbaca tampil toast yang menyebut header template. API mengembalikan jumlah valid/invalid/duplikat dan alasan tiap baris; tabel menampilkan maksimum 50 baris pratinjau.
4. Pengguna memeriksa hasil dan dapat mencentang **Lewati baris duplikat saat impor**. **Konfirmasi & Simpan Impor** hanya tampil setelah pratinjau; nonaktif pada FINAL, ada invalid, duplikat belum disetujui untuk dilewati, atau pending.
5. Konfirmasi mengirim baris hasil parsing, sumber/siklus/referensi dan pilihan duplikat. Sukses menampilkan jumlah tersimpan/dilewati, membersihkan teks/baris/pratinjau, dan menyegarkan jumlah respons tersimpan. Error melalui toast mempertahankan konteks untuk perbaikan.

**Sumber:** [impor frontend](../../../apps/web/src/features/penilaian/penilaian-admin-panel.tsx).

### 10.12 Memeriksa kelengkapan, finalisasi, membuka revisi dan koreksi

1. Pada **Periode**, pengelola governance dengan data kelengkapan membaca jumlah SR lengkap/belum lengkap dan status kesiapan; rincian dapat dibuka untuk maksimum delapan SR belum lengkap beserta komponen yang kurang.
2. Jika periode belum FINAL, **Finalisasi Periode** hanya aktif ketika API menyatakan `SIAP_DIFINALISASI` dan tidak pending. Alasan kosong diganti catatan default oleh frontend. Aksi langsung dikirim; tidak ada dialog konfirmasi kedua. Sukses menampilkan toast snapshot dibekukan dan memperbarui status.
3. Pada FINAL, tombol berubah menjadi **Buka Revisi (Versi Berikutnya)**; alasan nonkosong wajib dan tombol nonaktif saat pending. Sukses menampilkan versi dari API dan menyegarkan data.
4. Saat bukan FINAL, area **Koreksi Skor Ber-Audit** memuat pilihan record event/departemen. Memilih record mengisi otomatis empat skor sebelumnya; pengguna mengubah indikator 0–100 dan menulis alasan.
5. **Terapkan Koreksi Skor** memerlukan record dan alasan, serta tidak pending; sukses menghapus pilihan record/alasan dan memperbarui query. Kesalahan seluruh mutasi governance ditampilkan lewat toast. Tidak ada editor koreksi skor GForm di panel ini.

**Sumber:** [governance dan koreksi](../../../apps/web/src/features/penilaian/penilaian-admin-panel.tsx).

### 10.13 Batas bukti dan pemulihan state

Flow di atas membuktikan keterhubungan kontrol/handler pada sumber, bukan keberhasilan transaksi, kepatuhan privasi DTO, tampilan responsif, aksesibilitas, atau status produksi. Mayoritas draft input berada dalam state React dan dapat hilang setelah reload/unmount; tidak ada flow pemulihan draft penilaian yang dinyatakan terimplementasi di sini. Error query yang tidak mempunyai tampilan khusus tidak dicatat sebagai fitur retry. Requirement CSV/XLSX, batas approval MVP P3, definisi 5K, dan keputusan bisnis TBD tetap dibaca pada bagian persyaratan masing-masing. Snapshot 6 Desember bersifat historis; anotasi Phase 0 dan §11 mengoreksi bagian yang berubah.


---

## 11. Phase 0 — Baseline implementasi dan register gap (15 Desember 2026)

**Sumber:** repository `Tel-U-Dormitory/resora`, commit `4b8dea71d99b60d250ec24f06856e60656f5c046`; `audit-pedoman.md` §7 adalah laporan historis 11 Desember, bukan status branch saat ini. PRD ini tidak mengubah audit teknis/pedoman stakeholder.

### 11.1 Inventaris dan status

- Skema `packages/db/src/schema/penilaian.ts` memuat 14 tabel: `evaluation_periods`, `evaluation_period_events`, `evaluation_event_scores`, `evaluation_department_scores`, `evaluation_gform_responses`, `evaluation_attendance_fallbacks`, `evaluation_point_transactions`, `evaluation_result_snapshots`, `evaluation_audits`, `evaluation_forms`, `evaluation_form_questions`, `evaluation_form_responses`, `evaluation_sheet_sources`, `public_form_rate_limits`. Ini inventaris kode, bukan verifikasi DB remote.
- Kode `penilaian-policy.ts`/`penilaian-calculator.ts`/`penilaian-scoring.service.ts` memuat routing PIC/INTI/divisi/WAKADIV, expected evaluator set, status TANPA_PENILAI, bobot tetap, deadline event, triwulan terkunci, dan penolakan kiriman rutin saat REVISING. `penilaian-recap.service.ts` memuat periodBlockers untuk event belum diklasifikasikan dan finalisasi berdasarkan readiness; event arsip tetap masuk kalkulasi sesuai audit sebelumnya. Jangan mengklaim seluruh temuan audit 11 Desember lulus regression.
- GForm CSV dan sumber Google Sheets: `penilaian-import.service.ts` dan `penilaian-sheets.service.ts` memuat preview/commit, konfigurasi sumber Sheets, pembacaan CSV dan sync. Integrasi tertaut form melalui `evaluation_gform_responses` adalah jalur tambahan; tidak menggantikan impor. Ekspor CSV tersedia di router; XLSX dan operasional sync eksternal belum diverifikasi.
- SYSTEM_ADMIN memiliki full administrative access lintas modul/departemen sesuai SA-01/SA-03 dan PM 15 Desember: kelola periode, konfigurasi, input/koreksi administratif, impor, formulir, komentar, finalisasi/revisi, laporan dan ekspor sesuai lifecycle. Tidak menjadi evaluator/subjek SR atau responden palsu. Hak administrator tidak meniadakan audit, deadline yang berlaku, integritas, no-self, eligibility, ataupun maker-checker.
- PM-07: scoring LATE berdasarkan durasi setelah grace. Pemetaan izin resmi 5K dan nilai ambang kinerja HCO tetap belum tervalidasi. Bobot dihitung per event/siklus; contoh 158,5 dari pedoman adalah contoh, bukan nilai default.

### 11.2 Register temuan untuk Phase 1 (belum diperbaiki)

| ID | Bukti statis / kondisi kode | Target dan batas keputusan |
| --- | --- | --- |
| CF-05 | `events/points/page.tsx` redirect dan `penilaian-points-panel.tsx` tidak merender matriks pada jalur yang diperiksa. | Verifikasi seluruh entry point; pertahankan matriks/filter/CSV F3, bukan hapus requirement. |
| CF-08 | `penilaian-policy.ts:116–157` mengizinkan role manager KADEP HCO; `penilaian-scoring.service.ts:865–929` menerima submit tanpa bukti penggantian resmi jika belum ada nilai; `:1300–1357` dapat memakai `live.userId` sebagai evaluator manual saat primary evaluator tidak tersedia. | Penggantian resmi dan atribusi evaluator/enteredBy terpisah harus dapat ditelusuri; cegah pengambilalihan penilai utama dan nilai tanpa atribusi sah. Definisi mekanisme penggantian harus disepakati HCO; jangan mengubah nilai historis diam-diam. |
| CF-09 | `penilaian-periods.service.ts:543–545` menggabungkan grant dengan governance; `:481–490` dan `penilaian-recap.service.ts:323–329,416–422` mensyaratkan governance intrinsik untuk aktivasi/finalisasi/revisi. `penilaian-comments.service.ts:193–195` juga mengizinkan routine HCO memoderasi. | Audit capability per aksi dan visibilitas UI; bedakan konfigurasi/manual/correction, moderation, dan aktivasi/finalisasi/revisi. Jangan memperluas grant menjadi otoritas finalisasi. Moderasi routine HCO dicatat sebagai perilaku aktual, bukan perluasan privilege baru. |
| CF-10 | Event/departemen menolak kiriman saat REVISING (`penilaian-scoring.service.ts:622–623,871–872`); formulir SR/publik hanya memblokir FINAL (`forms.service.ts:1034,1081,1153`). | Tetapkan keseragaman lifecycle. Rekomendasi: REVISING untuk koreksi administratif teraudit, bukan kiriman rutin baru, kecuali PM/HCO menetapkan kebijakan buka kembali. Perlu konfirmasi scope formulir revisi. |
| FG-EVAL-01 | Kalkulator `:279–331,409–415` mengecek keberadaan baris departemen/GForm dan kelengkapan event; threshold minimum responden serta siklus wajib yang hilang pada CUSTOM belum terlihat sebagai blocker pada jalur ini. | HCO menetapkan denominator/persentase dan daftar siklus wajib; uji periode gabungan kehilangan satu siklus. Jangan menganggap satu respons selalu cukup atau mengarang ambang. |
| SEC-03 (existing) | `forms/public-rate-limit.ts:18–39` serialisasi admission per jenis dengan advisory lock global dan cleanup/count. | Audit kapasitas dan contention rate limiter dengan load test terkontrol; tidak ada bukti outage dari audit statis. |

**Gate verifikasi:** uji golden calculation, expected evaluator set, missing component/cycle, exact grace boundaries, duplicate fallback, grant-vs-intrinsic, valid substitution, self-decision, OPEN/FINAL/REVISING, projection privasi dan regression UI sebelum sign-off. Audit ini membaca sumber dan test yang tersedia; tidak menjalankan test, transaksi, migrasi atau browser.
