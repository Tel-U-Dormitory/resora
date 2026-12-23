# Audit Sistem Penilaian vs Pedoman HCO

> **Revisi 22 Desember 2026 (A-11).** Jika dokumen ini berbeda dari [`pedoman-penilaian-by-hco.md`](./pedoman-penilaian-by-hco.md), pedoman yang berlaku. Audit ini memakai pedoman sebelum revisi, jadi temuan tentang bobot terkunci, transaksi poin, Sikap, dan jumlah soal perlu dibaca sebagai riwayat. Status pengerjaan: [`rencana-revisi-pedoman.md`](./rencana-revisi-pedoman.md).

**Tanggal:** 11 Desember 2026 · **Branch:** `fix/penilaian-pedoman-alignment` (basis `dev` @ `e97e230`)
**Sumber kebenaran tunggal:** [`pedoman-penilaian-by-hco.md`](./pedoman-penilaian-by-hco.md). Jika PRD/kode berbeda dari pedoman, pedoman yang dipakai.
**Status:** temuan + rencana. Belum ada perubahan kode.

Bukti: pembacaan kode + skrip uji terhadap `calculatePeriodEvaluations` (kasus 1–3 di bawah dijalankan dan hasilnya sesuai yang tertulis).

---

## 1. Yang sudah sesuai pedoman

| Pedoman | Implementasi |
| --- | --- |
| §3.2 Nilai penilai = rata-rata 4 indikator 0–100 | `indicatorMean`, constraint DB 0–100 |
| §3.3 Nilai event = rata-rata penilai | kalkulator (tapi lihat B2) |
| §2, §3.4–3.6 Bobot per event, dijumlah, tanpa rata-rata antar-event | `byCategory` → `sumNullable` |
| §10 Total tidak di-clamp 100 | tidak ada clamp |
| §5–6 GForm skala 1–5 dengan jumlah soal fleksibel (1–40), dikonversi ke skala 100; eksternal tidak masuk total | validasi formulir/impor/Sheets, constraint DB, kolom turunan `normalized_score` |
| §7.3 Delapan status kehadiran 10/8/7/6/5/4/3/0, faktor 0,6 | `attendancePoints`, `ATTENDANCE_STATUS_BASE_10` |
| §7.4 Poin kehadiran akumulatif, terpisah dari nilai berbobot | `attendancePointsTotal` di luar `totalWeightedScore` |
| §8 Poin bersih = tambahan − pengurangan (hanya APPROVED), tidak mengubah komponen | `penilaian-points.service.ts` |
| §13.10 Cegah penilaian ganda, tidak boleh menilai diri sendiri | unique index + check DB |

---

## 2. Absensi kepanitiaan: bagaimana sistemnya sekarang

- Event kepanitiaan = `events.organizationContext = 'COMMITTEE'`. Roster event = anggota panitia (snapshot undangan).
- **Tidak ada sistem penilaian khusus.** Absensi panitia masuk ke rekap poin kehadiran yang sama (`attendance/points-recap.ts`) bersama event SR lain. Penilaian kinerja event (4 indikator) terpisah dan memakai routing jabatan panitia.
- Poin maksimal hanya ditentukan `eventMaximumPoints` (`attendance/points-policy.ts:4`): 10 jika event SR untuk semua SR tanpa pengecualian, **selain itu 6**.

Kesesuaian dengan pedoman §7:

| Kegiatan (pedoman) | Maks pedoman | Sistem sekarang | Status |
| --- | --- | --- | --- |
| Event seluruh SR | 10 | 10 | ✅ |
| Event sebagian SR (panitia) | 6 | 6 | ✅ |
| **Rapat All Panitia** | **10** | **6** (dianggap event sebagian) | ❌ B6 |
| **Rapat divisi** | **tidak dihitung** | dihitung 6 kalau HCO set `INCLUDED` | ❌ B6 |
| Sidak | diatur Admin | event Sidak di RESORA dapat 10/6; `sidakMaxPoints` hanya berlaku di input fallback | ❌ B6 |

> **Pembaruan 22 Des 2026:** temuan Sidak (B6) dan usulan K3 digantikan A-11: batas Sidak diatur per periode dan berlaku untuk event RESORA.

Kolom `events.activityClassification` (`REGULAR_EVENT`/`RAPAT_ALL_PANITIA`/`RAPAT_DEPARTEMEN`/`SIDAK`) sudah ada di DB, tetapi **tidak dipakai perhitungan dan tidak bisa diisi dari API/UI** (hanya dipakai seed).

---

## 3. Temuan

### Kritis — bug yang mengubah nilai akhir (terbukti)

**B1. SR tanpa penilai wajib → "lengkap" tapi total `null`, lalu tersimpan `0` saat finalisasi.**
- `penilaian-calculator.ts`: event dengan `expectedEvaluators === 0` diberi `isComplete: true` + `weightedScore: null`, lalu ikut dijumlah lewat `sumNullable` → kategori `null` → `totalWeightedScore = null`, padahal `missingComponents` kosong.
- Readiness tetap `SIAP_DIFINALISASI`; `finalizeEvaluationPeriod` menulis `totalWeightedScore ?? 0` (`penilaian-recap.service.ts`).
- **Terjadi secara default:** dengan katalog bawaan, tidak ada jabatan yang menilai **PIC** (PIC = `ALL_COMMITTEE`, Kadiv = divisinya, anggota = divisinya; `kadivEvaluatesPeers` default `false`).
- Skrip uji: `PIC isComplete=true total=null readiness=SIAP_DIFINALISASI`.
- Melanggar §13.9 (belum lengkap ≠ 0) dan §10.

**B2. Kelengkapan event dihitung dari jumlah baris, bukan dari penilai wajib; rata-rata memakai semua baris.**
- `submitted.length >= expectedEvaluators` → satu baris dari orang di luar matriks bisa "menutupi" penilai wajib yang belum mengisi.
- Rata-rata memakai semua baris, termasuk yang bukan penilai sah untuk target itu.
- Skrip uji: penilai wajib E1, E2, E3; masuk E1=90, E2=90, HCO=40 → `isComplete=true`, nilai event 73,33 (seharusnya belum lengkap; E3 belum mengisi).
- Melanggar §3.3 ("rata-rata nilai dari seluruh penilai yang **valid**").

**B3. "Input manual/override" HCO menambah penilai, bukan mengoreksi.**
- `upsertManualEvaluationScore` menyimpan baris dengan `evaluatorUserId = HCO`, sehingga HCO jadi penilai tambahan yang ikut dirata-rata (memicu B2).
- Fungsi ini juga tidak mengecek target ada di roster/matriks event.
- Yang benar-benar mengoreksi adalah `correctEvaluationScore`; dua fitur dengan nama mirip berperilaku sangat berbeda.

**B4. Penilaian departemen bisa punya dua penilai yang dirata-rata.**
- `departmentEvaluatorRole` mengembalikan `"manager"` untuk KADEP HCO atas semua anggota non-HCO. Jika KADEP departemen dan KADEP HCO sama-sama mengisi, nilainya dirata-rata.
- Skrip uji: 80 (KADEP) + 40 (KADEP HCO) → rata-rata 60.
- §4.1: penilai adalah "pihak yang ditetapkan" (satu).

**B5. Triwulan departemen bebas dipilih di dalam periode triwulanan → nilai bisa melebihi 25.**
- `quarterNumber` 1–4 dipilih bebas di UI (`penilaian-input-panel.tsx`), padahal periode sudah per triwulan (`generateQuarterlyPeriods`). Kalkulator menjumlah per triwulan.
- Skrip uji: Q1 + Q2 dalam satu periode → departemen berbobot **35** (maksimal pedoman 25 per periode, §4.3).
- Kelengkapan hanya mengecek "ada ≥1 baris", bukan triwulan yang seharusnya. Pola yang sama berlaku untuk `cycleNumber` GForm (D04 masih TBD).

**B6. Poin kehadiran tidak membedakan jenis kegiatan pedoman.** Lihat §2: Rapat All Panitia dapat 6 (seharusnya 10), rapat divisi bisa terhitung, Sidak RESORA tidak memakai `sidakMaxPoints`.

### Sedang — logika menyimpang atau rawan

| ID | Temuan | Lokasi | Dampak |
| --- | --- | --- | --- |
| M1 | Bobot bisa diubah per periode (`weightsConfig` editable); pedoman §2 menetapkan bobot tetap | `updateEvaluationPeriodConfigSchema` | Total bisa tidak sesuai pedoman tanpa disadari |
| M2 | `evaluationClosesAt` tidak ditegakkan saat submit; nilai yang masuk setelah hitung parsial mengubah hasil | `submitEventEvaluation` | Hasil tidak stabil |
| M3 | Event `ARCHIVED` dikeluarkan dari rekap poin kehadiran | `readPeriodAttendancePoints` | Mengarsip event menghapus poin SR (§15.8) |
| M4 | Event `scoringMode = null` (belum diklasifikasi) tidak dihitung dan tidak memblokir finalisasi | `aggregateAttendancePoints`, kalkulator | Poin hilang permanen di snapshot final |
| M5 | Tidak ada deduplikasi antara fallback manual dan absensi RESORA | `recordAttendanceFallback` | Kegiatan sama bisa terhitung 2× |
| M6 | Batas 15 menit dihitung **setelah** toleransi (default 15) → efektif 30 menit dari jam mulai | `attendancePoints` | Perlu konfirmasi tafsiran §7.3 |
| M7 | Katalog bawaan tanpa **WAKADIV**; aturan penilai Mingguan (tanpa Wakadiv, §3.6) tidak dibedakan | `committee.ts` default catalog | Wakadiv diperlakukan seperti anggota |
| M8 | Saat `REVISING`, SR biasa masih bisa submit nilai baru (hanya `FINAL` yang diblok) | `submitEventEvaluation` / departemen | Revisi seharusnya koreksi teraudit oleh HCO |

### Rendah

- **L1.** Pembulatan di tengah perhitungan: `scaleFromTen` (1 desimal) dan `calculateFallbackAttendancePoints` (2 desimal). Dengan `sidakMaxPoints` bebas, hasilnya bisa meleset; §13.14 mewajibkan presisi penuh.
- **L2.** `totalScore: scaleTotal ?? 0` di `forms.service.ts`. Saat ini ditahan constraint DB (gagal, bukan jadi 0), tetapi niat kodenya salah. Lebih baik tolak eksplisit.
- **L3.** Rekap tahunan menampilkan `averageWeightedScore`, yang tidak ada di pedoman. Boleh sebagai info, tetapi jangan jadi angka utama.
- **L4.** Deduplikasi GForm per `respondentKey`: kanal formulir (login) dan impor (NIM/email) bisa memakai kunci berbeda untuk orang yang sama.

---

## 4. Keputusan yang dibutuhkan dari PM/HCO sebelum implementasi

Sesuai `AGENTS.md` §1, ini tidak boleh dikarang tim teknis.

| ID | Pertanyaan | Usulan default |
| --- | --- | --- |
| K1 | Siapa yang menilai **PIC** (dan target lain yang tidak punya penilai menurut katalog)? | Kadiv semua divisi menilai PIC (scope `KADIV` → divisinya + PIC). Jika tetap 0 penilai: status **"tanpa penilai"** yang memblokir finalisasi, bukan dianggap lengkap |
| K2 | Rapat All Panitia dan Sidak ditandai lewat `activityClassification` oleh HCO saat membuat event? | Ya: `RAPAT_ALL_PANITIA` → 10, `SIDAK` → maks diatur, `RAPAT_DEPARTEMEN` → otomatis tidak dihitung |
| K3 | Maks poin Sidak disimpan per periode evaluasi (sekarang) atau per event Sidak? | Per event, disimpan saat publish supaya bisa ditelusuri dan sesuai batas modul (attendance tidak membaca tabel penilaian) |
| K4 | "Terlambat maksimal 15 menit": dari jam mulai atau setelah toleransi? | Dari jam mulai acara (lebih harfiah dengan pedoman) |
| K5 | Penilai departemen tunggal: KADEP HCO hanya **pengganti** jika KADEP departemen tidak ada/berhalangan? | Ya. Satu nilai per target per periode; isian KADEP HCO dicatat "atas nama", bukan dirata-rata |
| K6 | Periode triwulanan = satu nilai departemen dan satu siklus GForm? | Ya. Triwulan dikunci ke `period.quarterNumber`; periode CUSTOM/tahunan menjumlah per triwulan (§4.3) |
| K7 | Bobot dikunci sesuai pedoman? | Ya. Hapus pengubahan bobot dari UI/API; bobot dibaca dari konstanta pedoman |
| K8 | Event diarsipkan tetap dihitung poinnya? | Ya. Arsip hanya urusan tampilan |
| K9 | Apakah Wakadiv punya scope yang sama dengan Kadiv (Tahunan/Bulanan) dan tidak menilai di Mingguan? | Ikuti pedoman §3.4–§3.6 |

---

## 5. Rencana perbaikan (urutan + best practice)

### Fase 1 — Kalkulator (pure function, tanpa migrasi)
1. **Golden test dari pedoman dulu, baru perbaiki.** Setiap contoh angka di pedoman dijadikan tes: §3.2 (90), §3.3 (90), §3.4 (67,5), §3.5 (29), §3.6 (27), §4 (22,5), §5 (42,5), §7.4 (32,2), §8 (15), §10.2 (**158,5**). Tes ini jadi kontrak permanen.
2. Tambah tes regresi untuk B1, B2, B4, B5 (skenario dari skrip uji di atas).
3. Perbaikan:
   - Hanya baris dari **penilai sah** (anggota `expectedEvaluatorsByTarget`) yang dirata-rata. Baris lain diabaikan dan ditandai di breakdown.
   - Kelengkapan = himpunan penilai wajib ⊆ himpunan pengirim (bukan perbandingan jumlah).
   - `expectedEvaluators === 0` → status eksplisit `TANPA_PENILAI`, masuk `missingComponents`, memblokir finalisasi.
   - Kembalikan status per komponen (`LENGKAP`/`BELUM_LENGKAP`/`TANPA_PENILAI`), bukan sekadar `null`.
4. **Finalisasi menolak total `null`.** Hapus semua `?? 0` di snapshot. Best practice: invariant `isComplete ⇒ total !== null` di-assert di kalkulator dan dicek ulang di `finalizeEvaluationPeriod`.

### Fase 2 — Semantik input HCO
- Pisahkan dua operasi yang jelas:
  1. **Koreksi** baris penilai yang sudah ada (`correctEvaluationScore`, sudah ada; tetap wajib alasan + audit before/after).
  2. **Input atas nama** penilai tertentu yang berhalangan: `evaluatorUserId` = penilai sah, `enteredByUserId` = HCO, `isManualOverride = true`, alasan wajib.
- Hapus jalur yang membuat HCO menjadi penilai tambahan.
- Validasi target ada di roster dan di matriks penilai event.

### Fase 3 — Departemen & triwulan
- Satu nilai per (periode, triwulan, target). Penilai = primary; KADEP HCO hanya mengisi "atas nama" primary bila diizinkan (K5).
- Periode `QUARTERLY`: `quarterNumber` diambil dari periode, bukan dipilih user. UI tidak menampilkan pemilih triwulan.
- Kelengkapan dicek per triwulan yang diharapkan. Hal yang sama untuk `cycleNumber` GForm setelah D04 diputuskan.
- Constraint DB: unique `(evaluation_period_id, quarter_number, target_user_id)` (butuh migrasi, ACC terpisah).

### Fase 4 — Kehadiran (modul attendance + events)
- Buka `activityClassification` di input buat/edit event (HCO), dibekukan saat publish seperti field lain.
- Tentukan maks poin dari klasifikasi, sesuai §7.2:
  - `RAPAT_ALL_PANITIA` → 10
  - `REGULAR_EVENT` → 10 jika seluruh SR, 6 jika sebagian
  - `SIDAK` → maks yang dikonfigurasi (K3)
  - `RAPAT_DEPARTEMEN` → tidak dihitung (paksa `EXCLUDED`)
- Event `ARCHIVED` tetap dihitung (M3).
- Event belum diklasifikasi di rentang periode → tampil sebagai peringatan dan memblokir finalisasi, atau wajib diklasifikasi saat close (M4).
- Fallback: tolak jika tanggal + jenis sudah tercakup event RESORA untuk target yang sama (M5).
- Presisi penuh internal, pembulatan hanya di presenter (L1).

### Fase 5 — Konfigurasi & tata kelola
- Kunci bobot ke konstanta pedoman (M1). Kolom `weights_config` dibiarkan read-only supaya data historis tetap terbaca.
- Tegakkan `evaluationClosesAt` saat submit; setelah lewat hanya HCO lewat jalur "atas nama" (M2).
- Status `REVISING`: hanya operasi koreksi HCO (M8).
- Tambah `WAKADIV` ke katalog bawaan dan aturan penilai per kategori event (M7/K9).
- Perbarui `prd.md` §5 dan `implementation.md` agar sesuai pedoman.

### Best practice lintas fase
- **Satu sumber aturan:** semua angka pedoman (bobot, maks poin, skor status, jumlah soal) ada di satu modul konstanta yang dirujuk kalkulator, attendance, validasi, dan UI. Tidak ada duplikat angka di frontend.
- **Status eksplisit, bukan `null`/`0`:** setiap komponen punya status kelengkapan; angka hanya ada jika lengkap.
- **Data historis:** perubahan aturan tidak boleh diam-diam mengubah periode `FINAL`. Periode final hanya berubah lewat `openRevision`. Siapkan skrip read-only untuk membandingkan hasil lama vs baru pada periode yang masih `OPEN` sebelum rilis.
- **Migrasi additive saja**, diuji lokal; penerapan ke DB remote butuh ACC eksplisit (`AGENTS.md` §3).
- Setiap fase = PR kecil sendiri dengan tes, typecheck, dan lint; UI diverifikasi di browser lokal dengan data sintetis.

---

## 6. Prioritas

1. **Fase 1** (B1, B2): tanpa migrasi; mencegah nilai 0 palsu dan rata-rata yang salah. Paling mendesak.
2. **Fase 2 + 3** (B3, B4, B5): butuh keputusan K1, K5, K6.
3. **Fase 4** (B6, M3–M5): butuh K2, K3, K4, K8. Menyentuh modul attendance dan events.
4. **Fase 5**: hardening.

---

## 7. Status implementasi (11 Des 2026, branch `fix/penilaian-pedoman-alignment`, belum di-commit)

Keputusan PM yang dipakai: **K1** PIC dinilai Inti SR · **K2/K3** Sidak = kegiatan seluruh SR (maks 10) · **input manual HCO** = melengkapi dari data backup HCO, dicatat atas nama penilai asli · K5–K9 mengikuti usulan default di §4.

| Temuan | Status | Perubahan |
| --- | --- | --- |
| B1 tanpa penilai → 0 | ✅ | Status `TANPA_PENILAI` memblokir finalisasi; finalisasi menolak nilai kosong (`EVALUATION_INCOMPLETE_CANNOT_FINALIZE`) |
| B2 kelengkapan via jumlah baris | ✅ | Kelengkapan dicek per himpunan penilai sah; nilai dari non-penilai diabaikan |
| B3 HCO jadi penilai tambahan | ✅ | Input manual event wajib memilih "atas nama penilai" yang sah (dipilih dari daftar `missingScores` sejak 22 Des 2026) |
| B4 KADEP HCO dirata-rata | ✅ | Satu nilai departemen per target per triwulan; pengisian kedua ditolak |
| B5 triwulan bebas | ✅ | Periode QUARTERLY mengunci triwulan; UI menyembunyikan pilihan triwulan |
| B6 klasifikasi kegiatan tak dipakai | ✅ | `activityClassification` bisa diatur di Kelola Event; menentukan poin maks; rapat departemen tidak dihitung |
| M1 bobot bisa diubah | ✅ | Server menolak bobot non-pedoman (`EVALUATION_WEIGHTS_LOCKED`); UI hanya menampilkan; kalkulator selalu memakai konstanta pedoman |
| M2 tenggat tidak ditegakkan | ✅ | Kirim setelah `evaluationClosesAt` ditolak (`EVENT_EVALUATION_CLOSED`) |
| M3 event arsip hilang | ✅ | Penilaian ikut menghitung event ARCHIVED; halaman absensi tetap menyembunyikannya secara default |
| M4 `scoringMode` null tak memblokir | ✅ | Masuk `periodBlockers` → status BELUM_LENGKAP; ditampilkan di Monitoring |
| M5 dobel fallback + RESORA | ✅ | Fallback ditolak bila event RESORA sejenis pada tanggal sama sudah mengundang anggota itu |
| M6 dasar 15 menit | ⏸ TBD | Belum diubah: dengan toleransi default 15 menit, status 7/8 poin tidak akan pernah tercapai bila dihitung dari jam mulai. Perlu keputusan HCO (K4) |
| M7 WAKADIV tidak ada | ✅ | Ditambah ke katalog default + migrasi data `20261211090000_committee_wakadiv_position` (belum dijalankan ke DB mana pun) |
| M8 SR kirim saat REVISING | ✅ | Ditolak (`EVALUATION_PERIOD_IN_REVISION`) |
| GForm `?? 0` | ✅ | Respons formulir tertaut tanpa jawaban skala ditolak, bukan disimpan 0 |
| Presisi fallback | ✅ | Poin fallback disimpan presisi penuh (§13.14) |

**Pembaruan 22 Des 2026:** temuan audit ulang (hak kehadiran cadangan, identitas penilai, event batal, periode tanpa tanggal, layar lengkapi nilai dan moderasi, delegasi KADEP HCO, KKA/Help Desk) sudah diperbaiki di lokal. Rinciannya di [`rencana-revisi-pedoman.md`](./rencana-revisi-pedoman.md) bagian "Perbaikan setelah audit".

Golden test pedoman: `packages/api/src/modules/penilaian/penilaian-pedoman.test.ts` (§3.2–§10.2, termasuk total 158,5).
