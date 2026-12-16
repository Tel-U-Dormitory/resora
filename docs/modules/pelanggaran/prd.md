# PRD — Pencatatan dan Analitik Pelanggaran Maba

**Modul:** P1-03 Pelanggaran · **Epic:** RSA-7
**Baseline requirement:** 25 November 2026 (WIB); audit Phase 0: 16 Desember 2026 WIB, `main@4b8dea71d99b60d250ec24f06856e60656f5c046`
**Pemilik keputusan:** Fariza (PM), dengan Nafi untuk keputusan teknis
**Status dokumen:** Turunan keputusan PM pada spreadsheet; bukan bukti implementasi, ACC desain teknis, UAT, atau rilis. Detail bertanda TBD belum disetujui.

## 1. Sumber dan batas dokumen

- [Spreadsheet backlog PM](https://docs.google.com/spreadsheets/d/1qIdHqQZ2JpArt4z6eV3AEasj8RuWvy0c2Zxggqg0TVU/edit): `FR!A1:G28` untuk keputusan FR, `Backlog!A1:J18` untuk cakupan/acceptance criteria, dan `'Pembagian Tugas'!A1:F18` untuk kontribusi serta target kerja.
- [FR Modul Sistem](https://docs.google.com/spreadsheets/d/1oDqX5oEaxT7wscJVUJHIsRL_y6rlSXeiVOiDTx2hr2Y/edit#gid=102) adalah sumber FR Pelanggaran; tab [P1-04 Dashboard RESORA](https://docs.google.com/spreadsheets/d/1oDqX5oEaxT7wscJVUJHIsRL_y6rlSXeiVOiDTx2hr2Y/edit#gid=103) menentukan kontrak pemakaian ringkasan lintas modul. Keduanya dibaca saat dokumen ini disusun.
- [PRD sistem](../../prd.md), [Architecture](../../architecture.md), dan [ADR 0006](../../decisions/0006-modular-monolith.md) tetap berlaku untuk identitas, keamanan dan batas modul.
- [RSA-22](https://telkomdormitory.atlassian.net/browse/RSA-22), [RSA-23](https://telkomdormitory.atlassian.net/browse/RSA-23), [RSA-24](https://telkomdormitory.atlassian.net/browse/RSA-24), [RSA-25](https://telkomdormitory.atlassian.net/browse/RSA-25), dan [RSA-26](https://telkomdormitory.atlassian.net/browse/RSA-26) adalah referensi item backlog saja. Arahan terbaru PM: spreadsheet menjadi backlog/status kerja, koordinasi dan persetujuan melalui WA. Status Jira tidak menentukan status pelaksanaan atau persetujuan PM.

PRD menjelaskan perilaku dan batas persetujuan. Rencana fase, kontribusi tim, dan prompt Codex berada di [roadmap historis](https://github.com/Tel-U-Dormitory/resora/blob/96cd6fcdaf5e0e09ecd64cafa48aa7367239cac0/docs/modules/pelanggaran/roadmap.md). Bentuk tabel, endpoint, transaksi, dan desain storage final dicatat di Architecture/ADR yang relevan setelah review; tidak ditetapkan diam-diam oleh PRD ini. Nama folder ini tidak menetapkan NEED ID baru.

**Batas dengan Dashboard RESORA:** P1-04 adalah satu modul **frontend** untuk overview utama RESORA. Frontend itu mengonsumsi ringkasan dari API modul sumber dan menautkan pengguna ke modul tujuan. Ia tidak membuat backend dashboard agregator dan tidak menggantikan analitik detail di modul Pelanggaran. RSA-26 tetap membutuhkan statistik/tren Pelanggaran; API itu menjadi sumber ringkasan Pelanggaran untuk kartu P1-04. Integrasi frontend P1-04 bukan assignment backend Nafi di RSA-22–RSA-26.

UI target untuk modul ini mengikuti [Design System RESORA](../../design-system.md). PRD modul ini tetap menguasai scope, permission, perilaku bisnis dan kontrak API; perubahan visual tidak mengubah aturan server. API baru harus melalui review Architecture/PRD sebelum implementasi.

## 2. Tujuan dan hasil yang diharapkan

SR aktif dapat mencatat pelanggaran penghuni secara manual, melihat catatan lintas gedung, mengoreksi atau menghapus catatan sendiri dengan alasan, dan membaca analitik berdasarkan laporan aktif. SUPERADMIN sah memiliki akses penuh lintas periode sesuai gate identitas existing.

Alur demo PM: **buat → daftar/detail → edit/hapus dengan alasan dan audit → dashboard/filter**. Tidak ada target numerik performa atau adopsi yang disetujui dalam sumber; jangan mengarang SLA atau KPI produk.

## 3. Cakupan dan traceability FR

Kolom Keputusan PM menjadi acuan, termasuk ketika kolom Status Sumber masih menyebut Proposed. Total: **20 Approved, 1 Pending, 6 Rejected**.

| FR-VIOL | Perilaku yang disetujui | Issue |
| --- | --- | --- |
| 001 | SR aktif membuat laporan pelanggaran penghuni | RSA-22 |
| 002 | Nama dan NIM diinput manual; tanpa direktori mahasiswa | RSA-22 |
| 003 | Nama, NIM, tanggal, keterangan, dan tepat satu foto KTM wajib | RSA-22 |
| 004 | Kesalahan validasi ditampilkan kepada pelapor | RSA-22 |
| 005 | Nomor laporan unik dan waktu pencatatan otomatis ditampilkan setelah sukses | RSA-22 |
| 010 | Riwayat berdasarkan mahasiswa, gedung pencatat, dan periode kejadian | RSA-23 |
| 011 | Daftar seluruh laporan sesuai akses | RSA-23 |
| 012 | Pencarian nama/NIM serta filter gedung dan tanggal | RSA-23 |
| 013 | Detail laporan dan informasi pencatat | RSA-23 |
| 014 | Pelapor mengedit miliknya dengan alasan; SUPERADMIN dapat mengedit semua | RSA-24 |
| 017 | Dashboard analitik pelanggaran | RSA-26 |
| 018 | Jumlah laporan per gedung SR pencatat pada periode tertentu | RSA-26 |
| 019 | Tren jumlah laporan menurut waktu dan gedung | RSA-26 |
| 021 | Filter dashboard berdasarkan periode, gedung dan tanggal | RSA-26 |
| 022 | Statistik lintas gedung dan akses detail; nama/NIM dapat dilihat SR aktif | RSA-23, RSA-26 |
| 023 | Statistik laporan aktif sesuai gedung dan rentang tanggal; hapus dikecualikan | RSA-26 |
| 024 | Modal konfirmasi gedung SR sebelum penyimpanan | RSA-22 |
| 025 | Hapus laporan sendiri dengan alasan dan konfirmasi; SUPERADMIN semua | RSA-25 |
| 026 | Informasi penghapusan memuat kode, nama penghapus, alasan dan waktu | RSA-25 |
| 027 | Riwayat koreksi/penghapusan sesuai peran; audit penuh untuk SUPERADMIN | RSA-24, RSA-25 |

**Di luar scope implementasi:**

- FR-VIOL-006 (kategori): **disetujui 2026-12-02** untuk keperluan analitik dan supervisi, dengan enam jenis tetap — Merokok, Mabuk, Mencuri, Pulang malam, Gaduh, Lainnya ([RSA-31](https://telkomdormitory.atlassian.net/browse/RSA-31)). Jenis wajib saat membuat laporan; nilai lain atau jenis tambahan tetap memerlukan persetujuan baru.
- FR-VIOL-007/008/009 Rejected: status dan workflow verifikasi/validator beserta riwayat status. Audit koreksi yang disetujui FR-014/027 tetap wajib; penolakan FR-009 tidak menghapus kewajiban tersebut.
- FR-VIOL-015/016/020 Rejected: pembatalan laporan final oleh validator, validasi eligibility penghuni terhadap master, dan metrik menunggu verifikasi.
- Tidak ada master mahasiswa, sanksi/poin pelanggaran, ekspor, restore laporan terhapus, atau portal mahasiswa yang disetujui pada baseline ini. **Notifikasi: pending (ditunda 2026-12-02), jangan diimplementasikan.** Persentase terhadap jumlah penghuni: UI tersedia tetapi angka tidak ditampilkan sampai data penghuni per periode kepengurusan SR dari sistem data warehouse asrama/SR (input SUPERADMIN, dikonsumsi lewat API) tersedia.

## 4. Aktor dan akses

Semua pemeriksaan akses dilakukan server-side pada laporan maupun KTM. Reuse Identity, auth, eligibility/tenure dan gate password existing; jangan membuat login atau role baru. SUPERADMIN adalah privilege eksplisit, bukan jabatan/departemen. Dedicated SYSTEM_ADMIN tidak diberi assignment SR fiktif.

| Operasi | SR aktif pelapor | SR aktif lain, termasuk lintas gedung | SUPERADMIN sah |
| --- | --- | --- | --- |
| Buat laporan | Ya, dengan gedung assignment dan konfirmasi | Ya untuk laporan yang dibuat sendiri | Full access; cara menentukan gedung bagi SYSTEM_ADMIN tanpa assignment masih TBD |
| Daftar/detail laporan aktif dan KTM | Ya | Ya | Ya, lintas periode |
| Edit/hapus | Milik sendiri, alasan wajib | Ditolak | Semua laporan, alasan wajib |
| Riwayat koreksi | Laporan sendiri | Tidak ada persetujuan untuk audit penuh laporan SR lain | Audit penuh |
| Riwayat penghapusan | Tombstone saja; tanpa detail payload laporan | Tombstone saja; tanpa detail payload laporan | Detail laporan terhapus dan audit penuh |
| Dashboard/filter/detail terkait | Ya | Ya | Ya |

Akun tidak aktif, sesi tidak sah, atau akses yang gagal gate Identity ditolak. Akses penuh lintas periode bukan pembebasan dari gate aktif, privilege dan password existing. SR aktif dapat membaca histori lintas gedung tanpa batas umur data, tetapi hanya melihat tombstone laporan yang dihapus; SUPERADMIN dapat melihat detail terhapus dan audit penuh.

## 5. Alur dan aturan bisnis

### 5.1 Buat laporan — RSA-22

1. Server memeriksa identitas dan hak akses, lalu memperoleh gedung dari assignment SR pelapor; jangan mempercayai gedung kiriman klien sebagai authority.
2. Pelapor mengisi nama, NIM, tanggal kejadian, keterangan dan satu foto KTM. Identitas mahasiswa dimasukkan manual, bukan dicocokkan ke master penghuni.
3. Untuk SR, tampilkan modal **“Apakah pelanggar adalah penghuni Gedung X?”** dengan X dari assignment aktif SR. Untuk SYSTEM_ADMIN/SUPERADMIN tanpa assignment SR, pilih gedung aktif secara eksplisit sebelum konfirmasi. Ya melanjutkan penyimpanan; Tidak membatalkan tanpa record laporan. Penanganan upload yang sudah telanjur terjadi mengikuti lifecycle file yang direview.
4. Server memvalidasi input, konfirmasi dan foto yang benar-benar tersedia/valid. Assignment SR kosong atau ambigu ditolak; gedung tidak ditebak. Tanggal kejadian masa depan ditolak.
5. Penyimpanan sukses menghasilkan satu laporan dengan kode unik, aktor pencatat dan timestamp server. Retry/double submit tidak boleh membuat duplikat. Upload gagal atau KTM belum valid tidak menghasilkan laporan lengkap.

Gedung berarti **gedung pencatat yang dikonfirmasi**, bukan bukti terverifikasi gedung asal mahasiswa. Jangan menggunakan aturan NIM akun SR untuk NIM mahasiswa.

### 5.2 Daftar, pencarian dan detail — RSA-23

Semua SR aktif dapat melihat lintas gedung, termasuk nama/NIM, pencatat dan kode laporan. Pencarian/filter mencakup nama/NIM, gedung pencatat serta tanggal; hasil kosong ditampilkan dengan benar. Detail dan akses foto memerlukan otorisasi backend yang sama. Filter jenis pelanggaran tersedia; jangan menambahkan filter status verifikasi. Setiap laporan menampilkan jenis, ID pelanggar (`PLR-…`) dan jumlah laporan aktif atas mahasiswa yang sama.

### 5.3 Edit — RSA-24

Pelapor hanya mengedit miliknya; SUPERADMIN dapat mengedit semua sesuai gate existing. Alasan wajib. Nama, NIM, jenis pelanggaran, tanggal kejadian dan keterangan dapat diedit; KTM dapat diganti. Kode, aktor pencatat dan snapshot gedung tidak dapat diubah. Laporan terhapus tidak dapat diedit atau dipulihkan. Simpan aktor, waktu, alasan serta nilai sebelum/sesudah agar koreksi dapat ditelusuri. Koreksi dan audit tidak boleh terpisah sehingga salah satunya berhasil sendiri.

### 5.4 Hapus dan histori — RSA-25

Hapus memerlukan konfirmasi dan alasan serta pemeriksaan ownership/privilege di server. Gunakan soft delete agar data tetap dapat diaudit. SR aktif hanya dapat melihat riwayat/tombstone **“Laporan [kode] dihapus oleh [nama SR] karena [alasan]”** beserta waktu; mereka tidak dapat membuka detail payload laporan atau KTM terhapus. SUPERADMIN dapat melihat detail laporan terhapus, audit penuh, dan KTM melalui URL privat berjangka pendek. Laporan terhapus tidak dihitung statistik aktif dan tidak dapat dipulihkan. KTM di object storage dipertahankan setidaknya sampai periode kepengurusan SR baru dimulai. Kebijakan purge setelah perpindahan periode dan retensi objek upload yatim belum ditentukan; tidak ada purge otomatis sebelum kebijakan itu jelas.

`violations.history` menolak akses SR ke payload audit laporan terhapus, termasuk pelapornya, dengan `FORBIDDEN` / `VIOLATION_HISTORY_ACCESS_DENIED`. Tombstone tetap tersedia melalui list/detail; hanya SUPERADMIN sah yang dapat mengambil audit penuh laporan terhapus.

### 5.5 Analitik modul Pelanggaran — RSA-26

RSA-26 menyediakan **API statistik sumber**: jumlah laporan aktif dan tren/perbandingan gedung pencatat. Filter periode/gedung/tanggal harus konsisten dengan daftar. Hitungan adalah **jumlah laporan**, bukan jumlah mahasiswa unik atau tingkat pelanggaran terverifikasi. Koreksi/hapus harus tercermin pada hitungan. Definisi periode, acuan tanggal, batas rentang, zona waktu dan interval tren harus dikunci agar UI dan backend tidak menghitung dengan makna berbeda.

Dashboard umum RESORA mengonsumsi API statistik Pelanggaran langsung. Halaman rekap domain `/violations/dashboard` juga tersedia. Agregator BE khusus Ditmawa terpisah menggunakan `readViolationAggregate` melalui `violations.public.ts`; tidak mengubah ownership data Pelanggaran dan tidak memberikan akses detail PII kepada Ditmawa.

### 5.6 Kontrak statistik Pelanggaran untuk Dashboard RESORA

P1-04 Dashboard umum adalah frontend yang mengonsumsi API statistik sumber; halaman rekap Pelanggaran menggunakan API yang sama. Dashboard Ditmawa memiliki aggregator backend terpisah (lihat [PRD Ditmawa](../dashboard/ditmawa-prd.md)). Setiap prosedur memeriksa sesi dan identitas live sendiri. Kontrak tRPC yang tersedia:

```ts
violations.statistics({ dateFrom: "YYYY-MM-DD", dateTo: "YYYY-MM-DD", buildingId?, violationType? }) => {
  totalActive: number;
  byBuilding: Array<{ buildingId: string; buildingName: string; count: number }>;
  byType: Array<{ violationType: ViolationType; count: number }>;
  trend: Array<{ date: "YYYY-MM-DD"; buildingId: string; buildingName: string; count: number }>;
  appliedFilters: { dateFrom: string; dateTo: string; buildingId: string | null; violationType: ViolationType | null; dateField: "incidentDate"; bucket: "day"; dateSemantics: "calendar-date-inclusive" };
}
```

Tanggal inklusif diinterpretasikan sebagai tanggal kalender tanpa konversi zona waktu; tren harian dikelompokkan menurut tanggal kejadian dan gedung pencatat snapshot. Hanya laporan aktif yang dihitung. API list memakai `violations.list({ query?, buildingId?, violationType?, view="ACTIVE"|"DELETED", dateFrom?, dateTo?, limit=20, offset=0 })`; detail memakai `violations.detail({ reportId })`. Delete menggunakan `violations.remove({ reportId, reason })`. Edit menggunakan `violations.update({ reportId, expectedVersion, reason, studentName?, studentNim?, violationType?, incidentDate?, description?, uploadIntentId? })`; kirim hanya field yang berubah, minimal satu. Ganti KTM melalui upload intent privat dan unggahan baru. Respons list/detail menyertakan `version` terkini; klien mengirim nilai yang dibaca sebagai `expectedVersion` saat edit dan memuat ulang detail setelah konflik. Versi mencegah overwrite diam-diam; perubahan dan audit disimpan dalam satu transaksi. KTM lama tetap di object storage sesuai keputusan retensi. Untuk membuat laporan, klien meminta `violations.createUploadIntent({ contentType })`, mengunggah bytes ke URL privat, lalu memanggil `violations.create({ studentName, studentNim, violationType, incidentDate, description, uploadIntentId, idempotencyKey, confirmedBuildingId })`. SYSTEM_ADMIN/SUPERADMIN tanpa assignment SR memilih dari `violations.activeBuildings({}) => Array<{ id: string; code: string; name: string }>`; backend memvalidasi pilihan melalui public contract Identity dan menyimpan snapshot gedung di laporan Pelanggaran. Detail aktif mengembalikan KTM sebagai signed URL privat berumur 60 detik. Tanggal kejadian masa depan ditolak berdasarkan tanggal kalender `Asia/Jakarta`. Error tRPC memakai kode standar; pesan stabil Pelanggaran meliputi `VIOLATIONS_ACCESS_DENIED`, `VIOLATIONS_BUILDING_UNAVAILABLE`, `VIOLATION_NOT_FOUND`, `VIOLATION_KTM_INVALID`, `VIOLATION_UPLOAD_INTENT_INVALID`, `VIOLATION_IDEMPOTENCY_CONFLICT`, dan `VIOLATION_VERSION_CONFLICT`.

### Frontend terimplementasi — 8 Desember 2026

Menu **Pelanggaran** di workspace RESORA mengarah ke `/violations` (**Laporan aktif** sebagai halaman utama; submenu: **Laporan aktif** `/violations`, **Riwayat hapus** `/violations/history`, dan **Dashboard rekap** `/violations/dashboard`) untuk SR dan SUPERADMIN. Seluruh halaman `/violations/*` sudah terhubung langsung ke tRPC `violations.*`, kompresi gambar KTM di browser (`ktm-upload.ts`), unggah privat ke Cloudflare R2, form catat dengan validasi inline RESORA, detail/edit/hapus berversi, dan analitik rekap. Route `/pelanggaran` merupakan preview sintetis yang hanya tersedia pada NODE_ENV development/test; production mengembalikan notFound, bukan alias kompatibilitas live.

Rekap statistik ditampilkan di `/violations/dashboard` dan ringkasan overview Dashboard RESORA (P1-04). Kontrak statistik menerima rentang tanggal kejadian, gedung pencatat, dan `violationType`.

### Implementasi lokal — 25 November 2026

`packages/api/src/modules/violations` menyediakan pilihan gedung aktif admin, upload intent, create, list, detail, history, edit berversi, soft-delete, dan statistik. Kontrak tipe router tersedia melalui `AppRouter`; validasi input berada di `violations.contracts.ts`. Identity mengekspor kontrak server sempit `getActiveSrCandidate`, `getActiveBuilding`, dan `getActiveBuildings`; Pelanggaran tidak mengimpor tabel Identity secara langsung atau memuat seluruh direktori SR saat memproses satu laporan. Browser mengompresi gambar sebelum PUT langsung ke private R2; presigned URL menandatangani Content-Type dan `If-None-Match: *` untuk mencegah overwrite selama objek masih ada. Backend tetap memeriksa size, signature, format, dimensi/pixel dan decode penuh dengan Sharp; ia tidak mengompresi atau mengunggah ulang byte. Sesudah validasi, R2 melakukan copy internal ke key final. Batas foto JPEG/PNG/WebP dan 10 MiB. Frontend perlu mengizinkan `If-None-Match` pada R2 CORS. Text API dibatasi panjang/format, karakter kontrol ditolak, dan input object menolak field tak dikenal; UI harus tetap me-render teks sebagai text node. Database menyimpan metadata dan key, bukan URL signed permanen. Migrasi telah diterapkan ke Development DB, 0 pending, dan skema lolos verifikasi read-only; uji integrasi API+R2 end-to-end masih berjalan. Tidak ada aksi ke Production.

## 6. Data dan foto KTM

Konsep minimum: laporan (identitas manual, tanggal, keterangan, pencatat, gedung, kode, timestamp), referensi satu KTM tervalidasi, audit koreksi, dan metadata penghapusan. Ini kebutuhan data, bukan persetujuan bentuk tabel atau migrasi.

- Cloudflare R2 **private** adalah provider yang dipilih PM. PostgreSQL menyimpan object key dan metadata, bukan binary atau signed URL permanen. Credential hanya di server; lingkungan development/staging dan production diisolasi.
- Pelanggaran hanya memiliki tabel domain `violations_*`. Identitas SR, assignment/gedung, status aktif, dan kewenangan dibaca lewat public contract server-side milik Identity (misalnya `getLiveOperationalIdentity`, `getActiveSrCandidate`, `getActiveBuildings`); Pelanggaran tidak menduplikasi tabel referensi itu atau membaca implementasi/tabel privat Identity secara langsung. Simpan snapshot gedung pencatat pada laporan untuk menjaga histori.
- Browser mengompresi gambar secara lokal, lalu mengunggah langsung ke R2 private memakai presigned PUT; transfer file tidak melewati API server. URL mensyaratkan header bertanda tangan `If-None-Match: *` agar satu key hanya dapat dibuat sekali selama objek ada. Backend tetap memeriksa permission, intent/tujuan dan keterikatan ke laporan, lalu membaca serta mendekode gambar untuk validasi format/ukuran/isi aktual. Backend tidak mengompresi atau mengunggah ulang byte. Validasi klien tidak menggantikan validasi server.
- Pertahankan invariant satu KTM valid saat laporan dibuat, retry aman, serta cleanup orphan. Jangan mengarang TTL, kuota, periode retensi atau hak purge.
- Ikuti desain upload/validation/binding di Architecture setelah review skema dan kontrak. Status teknis file tidak menciptakan status approval laporan.
- Backup file terpisah dari DB dan pemulihan perlu rencana serta bukti uji. Jangan menyalin KTM/NIM asli, signed URL atau credential ke fixture, log, Git atau laporan tes.

## 7. Keputusan yang harus dikunci

### 7.1 Arahan PM terbaru — 25 November 2026

PM mendelegasikan solusi best practice untuk keputusan teknis yang tidak mengubah proses bisnis. Koordinasi melalui WA, backlog/status melalui spreadsheet, dan Jira hanya referensi item. Tidak perlu komentar Jira untuk memberlakukan arahan PM yang disampaikan user.

**Jenis dan identitas pelanggar (2026-12-02):** `violation_type` wajib (enum tetap, data lama diberi `LAINNYA`). Satu mahasiswa memiliki satu identitas pelanggar `violations_offenders` yang dikunci oleh NIM ternormalisasi (NFKC, tanpa spasi, huruf besar) dan memiliki kode `PLR-` + 10 karakter Crockford Base32, sehingga laporan berulang memakai identitas yang sama dan "N kali tercatat" dihitung dari laporan aktif (terhapus dikecualikan; tombstone tidak menampilkan identitas). Ini bukan master mahasiswa: tidak ada validasi terhadap data kampus, hanya kunci identitas turunan. Mengubah NIM saat edit memindahkan laporan ke identitas yang sesuai; nama pada laporan tetap snapshot yang diketik. Statistik menambah rincian per jenis.

Keputusan teknis yang diterapkan: tabel domain `violations_*`, kode unik `PLG-` + 10 karakter Crockford Base32, snapshot gedung/nama SR, batas upload JPEG/PNG/WebP 10 MiB, kompresi klien memakai `createImageBitmap` + canvas browser (orientasi dari metadata, maksimum 1600x1600, JPEG quality 0.82), lalu pemeriksaan signature, format, ukuran, resolusi dan decode penuh oleh backend memakai Sharp. Backend tidak mengompresi atau mengunggah ulang byte; setelah validasi, R2 menyalin objek secara internal ke key final yang tidak pernah diberikan ke browser. Presigned PUT 300 detik mensyaratkan `If-None-Match: *`; browser CORS harus mengizinkan header ini. Tidak ditemukan library kompresi gambar React yang sudah terpasang, jadi tidak perlu dependency baru. Presigned download berlaku 60 detik; create tetap idempotent dan audit atomik. Lihat [Architecture](../../architecture.md).

**Status lokal historis (25 November 2026):** skema, API, kontrak, serta UI frontend (kompresi KTM, unggah privat R2, form, daftar, detail, riwayat hapus, dan dashboard rekap) sudah terimplementasi pada source. Migrasi telah diterapkan ke Development DB.

**Keputusan PM terbaru:** D02—assignment SR kosong/ambigu ditolak; admin tanpa assignment boleh memilih gedung aktif. D03—tanggal kejadian masa depan ditolak. D05—soft delete mempertahankan data untuk audit; SR aktif hanya melihat riwayat/tombstone, SUPERADMIN dapat melihat detail terhapus dan audit; KTM R2 disimpan setidaknya sampai periode kepengurusan SR baru dimulai. D07—SR aktif dapat melihat seluruh histori lintas gedung tanpa batas umur. D08—SR pelapor boleh mengedit nama, NIM, tanggal, keterangan dan mengganti KTM; record terhapus tidak dapat diedit/dipulihkan. D09—Nafi adalah reviewer, pemberi go/no-go, serta penentu lingkungan dan data UAT. Retensi data audit/PII selain KTM, purge setelah periode SR baru, dan cleanup file yatim masih perlu kebijakan sebelum penghapusan fisik otomatis. Statistik memakai tanggal kejadian inklusif per hari sebagai pilihan teknis.

Koneksi Development DB melalui konfigurasi khusus Development lolos `SELECT 1`; tiga migrasi telah diterapkan dan pemeriksaan read-only sesudahnya menunjukkan 0 pending. Uji R2 Development mencakup signed PUT, metadata, baca object, signed GET, penolakan replay HTTP 412 dan cleanup objek sintetis. Pemeriksaan konfigurasi CORS read-only ditolak `AccessDenied` oleh kredensial storage-scoped; karena itu belum terkonfirmasi apakah header `If-None-Match` diizinkan dari origin web. Pemilik/admin bucket perlu memastikan allowlist header ini sebelum browser UAT. Tidak ada aksi ke Production.

### 7.2 Paket usulan terdahulu — baca bersama arahan terbaru

Bagian teknis pada tabel/paket berikut telah digantikan oleh §7.1 dan Architecture. Bagian proses bisnis tetap **TBD**; angka/aturan usulan bukan otomatis Approved. Tidak diperlukan ACC PM tambahan untuk keputusan teknis non-bisnis dalam delegasi tersebut.

| ID | Keputusan yang diperlukan | Bagian yang bergantung |
| --- | --- | --- |
| D01 | Skema laporan/audit/file, kontrak minimum dan rencana migrasi | Coding skema dan API terkait; penerapan DB remote perlu izin terpisah |
| D02 | Respons/pemulihan assignment kosong/ambigu; create oleh SYSTEM_ADMIN tanpa gedung | Konteks create dan konfirmasi gedung; jangan menebak atau mencabut full access secara permanen |
| D03 | Format kode, batas nama/NIM/keterangan/alasan, validasi tanggal | Validasi input dan identitas laporan |
| D04 | Snapshot gedung/pencatat historis dan efek perubahan assignment | Histori, audit dan agregasi lintas waktu |
| D05 | Retensi PII/KTM/audit, akses payload/KTM terhapus, cleanup orphan dan purge authority | Read terhapus, penggantian file, cleanup/penghapusan fisik |
| D06 | Format/ukuran foto, pemeriksaan isi, TTL/kuota dan kebijakan proses gambar | Upload/KTM dan uji R2 |
| D07 | Definisi periode, cakupan periode SR biasa, acuan tanggal/zona waktu, inklusivitas dan granularitas tren | Daftar/filter/dashboard/drilldown |
| D08 | Field editable, penggantian KTM, edit record terhapus dan hasil retry/konflik edit–hapus | Edit/audit/lifecycle file; strategi concurrency adalah desain teknis untuk direview |
| D09 | Lingkungan UAT, data sintetis, backup/rollback, reviewer dan persetujuan konfigurasi/release | Uji live, staging, production; perubahan eksternal harus diotorisasi |

### Paket keputusan awal — konteks historis

Tabel ini adalah paket usulan sebelum jawaban PM terbaru. D02, D03, D05, D07, D08, dan D09 telah diperbarui menurut §7.1; bila isi tabel historis berbeda, keputusan terbaru pada §7.1 yang berlaku.

| ID | Usulan keputusan yang diminta | Alasan dan dampak |
| --- | --- | --- |
| D01 — model data/API minimum | Domain `violations` memiliki `violations_reports` (UUID internal, kode publik unik, nama/NIM manual, tanggal kejadian, keterangan, user pelapor, gedung pencatat, metadata satu KTM, timestamp, soft-delete metadata) dan `violations_audits` append-only (laporan, aktor, aksi, alasan, perubahan sebelum/sesudah, waktu). Mutasi laporan dan audit berada dalam satu transaksi. Object key/metadata disimpan di PostgreSQL; binary dan signed URL tidak. Migrasi additive dan dimiliki domain Pelanggaran; tidak diterapkan ke DB remote oleh keputusan ini. | Mendukung FR-003/005/014/025–027, audit atomik, satu KTM wajib, dan batas pemilik data. Nama tabel/kolom final tetap disesuaikan dengan konvensi Drizzle sesudah review teknis. |
| D02 — assignment gedung | SR aktif hanya membuat laporan bila Identity memberi tepat satu gedung aktif; gedung berasal dari server dan modal konfirmasi tetap wajib. Assignment kosong/ambigu ditolak tanpa record. SYSTEM_ADMIN/SUPERADMIN tanpa assignment harus memilih gedung aktif secara eksplisit dari pilihan server sebelum konfirmasi; simpan aktor admin sebenarnya, jangan membuat assignment SR palsu. Jika PM tidak ingin admin memilih gedung, alternatifnya admin tidak dapat membuat laporan tanpa assignment yang sah. | Menjaga arti “gedung SR pencatat” dan tidak menebak gedung. PM perlu memilih apakah opsi pemilihan gedung untuk admin diterima; akses penuh untuk baca/edit/hapus tidak otomatis menentukan gedung saat create. |
| D03 — kode dan batas input | Kode publik server-generated `PLG-` + 10 karakter Crockford Base32 acak; unik di DB dan retry bila konflik. Batas input terimplementasi (`violations.contracts.ts`): `studentName` 200 karakter, `studentNim` 40 karakter, `description` 5.000 karakter, alasan edit/hapus 1.000 karakter. Tanggal kejadian memakai `YYYY-MM-DD` valid dan menolak tanggal masa depan. | Kode tidak membocorkan urutan/volume laporan dan tidak memuat PII. |
| D04 — snapshot historis | Saat create, simpan `reporterUserId` dan snapshot `recordedBuildingId`/nama gedung dari assignment yang dikonfirmasi. Assignment yang berubah kemudian tidak mengubah atribusi laporan atau statistik lama; query tren memakai snapshot gedung ini. | Membuat laporan historis konsisten dengan gedung pencatat ketika laporan dibuat dan mencegah statistik bergeser setelah perpindahan SR. |
| D05 — deleted, retensi, dan orphan | Soft-deleted tetap menyimpan record dan audit serta dikecualikan dari statistik. Semua SR aktif melihat tombstone yang disetujui FR-026; SUPERADMIN melihat audit penuh. Usulan: KTM tidak dapat diunduh setelah soft delete oleh role mana pun. Tidak ada restore atau purge otomatis. PM menetapkan masa retensi numerik untuk PII, KTM, audit, dan object upload yatim; sebelum nilai itu disepakati, tidak ada purge permanen. | Memisahkan jejak penghapusan yang perlu tampil dari akses payload sensitif dan mencegah penghapusan irreversibel tanpa kebijakan retensi. Nilai masa retensi dan akses KTM setelah hapus masih perlu dipilih PM. |
| D06 — file KTM | Usulan format JPEG/PNG saja, maksimum 10 MiB per file. Server memeriksa ukuran, signature bytes dan keberhasilan decode gambar; MIME/ekstensi klien saja ditolak sebagai bukti. Pertahankan URL upload R2 300 detik dan URL download 60 detik yang saat ini menjadi default adapter, kecuali PM meminta TTL lain. Tambahkan inspeksi bytes server-side karena adapter sekarang hanya menyediakan HEAD metadata. | Memenuhi foto wajib/private dan mencegah file palsu/berlebih. Limit format/ukuran adalah pilihan produk-operasional yang perlu ACC. TTL di adapter adalah default teknis saat ini, bukan batas produk yang telah disetujui. |
| D07 — statistik/periode/akses | Tanggal statistik adalah `incidentDate`; `periodStart` dan `periodEnd` wajib berupa tanggal kalender inklusif `YYYY-MM-DD` di zona `Asia/Jakarta`. Gedung agregasi mengikuti snapshot D04. Usulan bucket tren otomatis: harian untuk rentang ≤31 hari, mingguan untuk 32–366 hari, bulanan untuk >366 hari. Semua SR aktif dapat mencari riwayat lintas gedung tanpa pembatasan periode tambahan; list tetap berpaginasi. Usulan rentang awal Dashboard Pelanggaran: 30 hari terakhir. Dashboard utama menerima ringkasan berizin dari API ini dan membuka Pelanggaran dengan filter yang sama. | Menghasilkan hitungan yang konsisten antara statistik dan drilldown serta tidak menambahkan cutoff akses yang tidak tercantum di FR. Granularitas bucket, rentang awal, dan akses rentang historis perlu ACC karena mengubah tampilan/perilaku pengguna. |
| D08 — edit dan konflik konkuren | SR pelapor dapat mengedit nama, NIM, tanggal kejadian, dan keterangan; kode, pencatat, waktu pencatatan, dan snapshot gedung tidak dapat diubah. Penggantian KTM diperbolehkan dengan validasi RSA-22 dan hanya satu KTM aktif; file lama tetap privat dan mengikuti retensi D05. Record terhapus tidak dapat diedit atau dipulihkan. Setiap perubahan data/file + alasan + audit terjadi atomik. Update menyertakan versi yang dibaca; versi stale ditolak sebagai konflik tanpa menimpa perubahan lain atau menambah audit, lalu klien memuat ulang sebelum mencoba lagi. | Memastikan koreksi tidak mengubah identitas historis, tidak memulihkan laporan yang dihapus tanpa fitur restore, dan mencegah lost update. Penggantian KTM bergantung pada retensi D05; model concurrency final mengikuti pola repository. |
| D09 — UAT, backup dan rollback | Jalankan UAT hanya di staging yang disetujui, memakai akun dan data mahasiswa sintetis serta KTM dummy; reviewer Fariza (PM) dan Imba (QA), Nafi menyiapkan bukti backend. Sebelum migrasi staging, buat backup PostgreSQL dan bukti restore yang berhasil; backup/restore objek R2 diuji terpisah tanpa data nyata. Rilis memakai migrasi additive dan kompatibel; rollback aplikasi boleh dilakukan tanpa drop tabel/kolom atau menghapus data baru. Perubahan schema remote, konfigurasi/credential R2, staging dan deployment tetap memerlukan otorisasi eksplisit per lingkungan. | Menjaga UAT aman dan membuat pemulihan dapat diverifikasi. Persetujuan rencana tidak sama dengan izin untuk mengubah database, secret store, storage, atau deploy. |

Persetujuan desain/migrasi pada D01 tidak memberi izin menerapkan migrasi ke database remote, mengisi credential R2, mengubah layanan eksternal, atau deploy. D09 menentukan rekomendasi kontrolnya; setiap tindakan eksternal tetap menunggu otorisasi tindakan/lingkungan secara eksplisit.

TBD hanya menahan pekerjaan yang bergantung padanya. Inspeksi, rancangan, kontrak usulan, fixture sintetis dan tes kebijakan yang sudah jelas tetap dapat dikerjakan. Keputusan minimum tidak boleh ditunda dengan alasan BA/SA as-built menyusul.

## 8. Acceptance criteria dan bukti minimum

| ID | Skenario yang harus dibuktikan | FR / issue |
| --- | --- | --- |
| AC01 | SR aktif create dengan seluruh input valid + satu KTM + konfirmasi Ya menghasilkan satu kode unik dan timestamp; retry paralel tidak ganda | 001–005, 024 / RSA-22 |
| AC02 | Field wajib hilang, KTM invalid/gagal, konfirmasi Tidak atau gedung tak dapat ditentukan tidak menghasilkan laporan lengkap; pesan validasi benar | 003–004, 024 / RSA-22 |
| AC03 | SR aktif gedung lain dapat list/detail/KTM; pencarian nama/NIM, gabungan filter dan hasil kosong benar | 010–013, 022 / RSA-23 |
| AC04 | Sesi tidak sah/inactive/revoked ditolak pada API data dan file; tebakan ID/key atau lampiran milik intent lain tidak membuka akses | 003, 011, 013 / RSA-22–23 |
| AC05 | Pelapor edit miliknya dengan alasan; SR lain ditolak; SUPERADMIN sah lintas periode berhasil; before/after/aktor/waktu/alasan tersimpan bersama mutasi | 014, 027 / RSA-24 |
| AC06 | Hapus memerlukan konfirmasi/alasan; owner/admin saja; jejak penghapusan terlihat SR aktif; audit tetap utuh | 025–027 / RSA-25 |
| AC07 | Akses audit membedakan pelapor, SR lain dan SUPERADMIN; tidak membocorkan audit penuh melalui list/detail | 014, 026–027 / RSA-24–25 |
| AC08 | Dashboard/tren/perbandingan gedung sesuai fixture; deleted dikecualikan; klik statistik dan daftar konsisten untuk filter sama | 017–019, 021–023 / RSA-26 |
| AC09 | Kegagalan transaksi tidak meninggalkan koreksi/hapus tanpa audit; retry dan edit–hapus bersamaan mengikuti kontrak yang telah disetujui | RSA-22, RSA-24–26 |
| AC10 | Tidak ada workflow/status verifikasi, validator, validasi master mahasiswa atau notifikasi yang tersisip; kategori hanya enam jenis yang disetujui | Seluruh scope |
| AC11 | Jenis wajib saat create dan nilai di luar enam jenis ditolak; filter/statistik per jenis konsisten dengan daftar; NIM sama (spasi/lebar karakter berbeda) berbagi satu ID pelanggar dan hitungan; laporan terhapus dikecualikan dan tidak membocorkan identitas | 2026-12-02 |

CLI unit/integration, typecheck, lint dan build sesuai perubahan adalah bukti engineering. Tes integrasi menggunakan database lokal terisolasi dan data sintetis; tes offline memakai fake storage. Uji live DB/R2, staging, browser/manual UAT dan release memiliki izin/bukti terpisah. Tes yang dilewati atau gate belum terpenuhi dilaporkan, bukan dihitung lulus.

## 9. Target penerimaan

Target historis PM adalah **Jumat, 27 November 2026, development/staging siap UAT**, bukan komitmen rilis production atau bukti semua fase selesai. Penerimaan membutuhkan alur demo di atas, hasil tes akses/audit/statistik, PR yang direview, hasil build, daftar bug dan keputusan go/no-go PM. Staging/deployment dan migrasi remote tidak diotorisasi oleh target tanggal. Tidak ada pengurangan KTM wajib, audit atau akses server demi mengejar jadwal.

## 10. User flow frontend terimplementasi (6 Desember 2026)

Inventaris ini berasal dari penelusuran statis kode `resora-v2` (snapshot historis) dan dikoreksi pada Phase 0 terhadap `main@4b8dea7`, bukan pengujian browser, DB/R2, UAT atau bukti rilis. Terdapat dua jalur berbeda: `/violations/*` menggunakan tRPC aktual, sedangkan `/pelanggaran` adalah preview sintetis development/test. Catatan historis §5 mengenai integrasi yang belum dipasang dan belum adanya UI rekap tidak menggambarkan seluruh kode frontend saat ini; route/API yang ditemukan di bawah merupakan bukti implementasi, bukan persetujuan baru atas konflik persyaratan tersebut.

### 10.1 Masuk modul dan navigasi

1. Layout `/violations/*` memeriksa sesi, kewajiban ganti password, lalu aktor SR atau SUPERADMIN. Tanpa sesi menuju `/login?reason=session`, kewajiban password menuju `/change-password`, dan aktor lain menuju `/dashboard`.
2. Pengguna masuk **Laporan aktif** (`/violations`), **Riwayat hapus** (`/violations/history`) atau **Rekap** (`/violations/dashboard`). Di layar ringkas ketiganya tersedia sebagai navigasi bagian; pada desktop tujuan sama tersedia melalui menu bertingkat.
3. Daftar aktif menampilkan **Buat laporan** ke `/violations/new` untuk SR/SUPERADMIN. Pemegang role tersebut mendapat kontrol filter gedung. Gate hanya mengatur presentasi; kelayakan aktif, ownership, bukti privat dan data hasil tetap harus ditentukan API.
4. Detail `/violations/[reportId]` meneruskan ID, user ID dan privilege ke komponen; route ini tidak mempunyai pemeriksaan format UUID lokal seperti beberapa modul lain. ID invalid/tidak ditemukan ditangani melalui error detail API.

Sumber: [layout akses](../../../apps/web/src/app/(authenticated)/violations/layout.tsx), [route daftar](../../../apps/web/src/app/(authenticated)/violations/page.tsx), [navigasi bagian](../../../apps/web/src/features/violations/violations-section-nav.tsx), [route detail](../../../apps/web/src/app/(authenticated)/violations/[reportId]/page.tsx).

### 10.2 Membuat laporan dan mengonfirmasi gedung

1. `/violations/new` memuat gedung aktif. Loading menampilkan skeleton; gagal menampilkan **Pilihan gedung tidak dapat dimuat** dengan **Coba lagi**.
2. SR melihat gedung penugasan dari sesi sebagai informasi tetap **Otomatis dari penugasan SR**, bukan select bebas. Pengguna non-SR yang berhak (misalnya SYSTEM_ADMIN dengan SUPERADMIN) memilih gedung aktif; jika hanya ada satu pilihan, otomatis dipilih. ID gedung tetap dikonfirmasi kembali dalam request, bukan menjadi otorisasi klien.
3. Isi manual nama mahasiswa (1–200 karakter), NIM (1–40), satu dari enam jenis (Merokok, Mabuk, Mencuri, Pulang malam, Gaduh, Lainnya), tanggal kejadian dan kronologi (1–5.000). Tidak ada pencarian master mahasiswa atau verifikasi penghuni.
4. Ambil/pilih satu foto KTM JPG/PNG/WebP maksimum 10 MiB. Preview lokal menampilkan gambar, nama dan ukuran berkas; **Ganti foto** mengosongkan pilihan agar dapat memilih lagi. Foto wajib diperiksa ketika lanjut, bukan otomatis diunggah saat dipilih.
5. **Simpan laporan** menjalankan validasi field native/form, foto wajib, gedung tersedia dan tanggal tidak di masa depan (hari WIB). Isian teks di-trim saat membuat draft konfirmasi. Gagal menampilkan pesan tanpa menyimpan laporan.
6. Sheet **Konfirmasi gedung pelanggar** menyebut nama/NIM dan gedung, disertai peringatan gedung tidak bisa diubah sesudah simpan. **Periksa ulang** menutup sheet dan mempertahankan form; **Ya, simpan** memulai upload dan create. **Batal** di form memakai navigasi kembali browser.
7. Saat konfirmasi, foto diproses/dikompresi menjadi JPEG, upload intent diminta dan bytes dikirim ke penyimpanan privat. Setelah upload sukses, `violations.create` membawa data, `uploadIntentId`, `idempotencyKey` dan `confirmedBuildingId`.
8. UI mempertahankan pasangan payload/foto dan key pengiriman dalam memori komponen untuk retry payload yang sama; upload intent yang sudah diperoleh digunakan lagi. Mengubah payload/foto menghasilkan key baru. Ini bukan antrean offline atau pemulihan setelah reload.
9. Selama proses, UI menampilkan **Mengirim laporan… / Menyimpan…**, mengabaikan pengiriman ulang, dan tidak membolehkan menutup konfirmasi melalui handler biasa. Sukses dengan `reportId` memperbarui cache dan mengganti URL ke detail; kode/waktu laporan terlihat di sana.
10. Gagal upload/create menutup sheet, melepas busy, memberi toast dan mempertahankan isian. Pesan khusus mencakup foto invalid, upload kedaluwarsa, storage belum tersedia, penugasan gedung berubah, gedung nonaktif, konflik retry dan tanggal masa depan. Flow tidak mengklaim sukses hanya karena upload selesai.

Sumber: [form aktual dan konfirmasi](../../../apps/web/src/features/violations/violation-form.tsx), [upload KTM](../../../apps/web/src/features/violations/ktm-upload.ts), [helper gambar](../../../apps/web/src/utils/image-upload.ts), [pesan kegagalan](../../../apps/web/src/features/violations/violations-ui.ts).

### 10.3 Daftar aktif, pencarian, filter dan pagination

1. `/violations` mengambil `violations.list({view: "ACTIVE"})` sebanyak 20 item per halaman. Baris menampilkan kode/jenis, nama/NIM, gedung, tanggal, cuplikan kronologi, penanda Aktif dan jumlah berulang bila mahasiswa tercatat lebih dari sekali. Ketuk baris membuka detail.
2. Ketik nama/NIM maksimal 160 karakter; pencarian di-trim dan di-debounce. Chip **Semua jenis** atau salah satu enam jenis langsung mengubah query.
3. Filter tambahan adalah gedung serta tanggal mulai/akhir. Desktop ≥1.200 px menggunakan panel dengan perubahan langsung. Mobile membuka sheet dengan salinan filter aktif; **Hapus** hanya mereset draft, **Terapkan** menyimpan dan menutup, sedangkan menutup sheet tanpa menerapkan mempertahankan filter lama.
4. Input tanggal saling membatasi min/max dan **Terapkan** nonaktif saat mulai > akhir. **Reset filter** mengosongkan pencarian, jenis, gedung dan tanggal; **Hapus** pada panel hanya mengosongkan filter tambahan.
5. **Muat lagi** menambahkan 20 item berikutnya hingga total terpenuhi. Skeleton, error dengan **Coba lagi**, **Belum ada laporan**, dan **Tidak ada laporan yang cocok** menjadi cabang loading/gagal/kosong.
6. Pilihan gedung diminta terpisah; jika belum tersedia, daftar tetap dapat dibaca dengan opsi gedung yang ada. Filter periode SR terpisah tidak tersedia pada daftar live ini; rentang tanggal kejadian menjadi filter waktunya.

Sumber: [daftar dan draft filter](../../../apps/web/src/features/violations/violations-list.tsx).

### 10.4 Membaca detail, bukti KTM dan audit

1. Detail memuat kode, status Aktif/Dihapus, nama/NIM dan jenis, waktu/pelapor, kronologi, serta aksi **Rincian laporan** dan **Bukti KTM**. Data yang tidak dikirim API memakai placeholder **Data disamarkan** atau **Informasi laporan disamarkan**.
2. **Rincian laporan** membuka sheet nama, NIM, jenis, ID pelanggar `PLR-…`, jumlah kali tercatat, gedung dan tanggal. Tidak ada tindakan koreksi gedung dari sheet ini.
3. Jika API memberi `ktm.url`, **Bukti KTM** membuka sheet gambar; ketuk gambar membuka URL privat pada tab baru. Tanpa URL, tertulis **Bukti tidak tersedia** dan baris tidak dapat dibuka. Tidak ada perpanjangan otomatis URL KTM atau galeri publik yang dinyatakan oleh komponen ini.
4. Menu **Riwayat perubahan** tersedia bagi SUPERADMIN, atau pelapor jika laporan belum dihapus. Query audit diaktifkan berdasarkan kondisi tersebut. Sheet menampilkan aksi, tanggal, aktor dan alasan; tidak merender seluruh payload sebelum/sesudah meskipun API mungkin memilikinya.
5. Audit mempunyai loading, error dan **Coba lagi**, serta **Belum ada catatan perubahan**. Detail sendiri memakai skeleton dan retry untuk kegagalan load. Tombol edit/hapus tidak muncul bagi SR lain atau laporan terhapus.

Sumber: [detail, bukti dan audit](../../../apps/web/src/features/violations/violation-detail.tsx).

### 10.5 Mengoreksi laporan

1. Pelapor laporan aktif atau SUPERADMIN memilih menu **Edit laporan**. Sheet diisi ulang dari detail terbaru: nama, NIM, jenis, tanggal dan kronologi; alasan kosong dan foto baru kosong. Gedung, kode dan pelapor tidak menjadi field edit.
2. Koreksi field yang diperlukan, pilih pengganti KTM bila perlu dan isi alasan wajib maksimal 1.000 karakter. Batas nama/NIM/kronologi tetap 200/40/5.000; input tanggal dibatasi sampai hari WIB saat ini.
3. **Simpan perubahan** nonaktif tanpa alasan atau ketika busy. Handler menolak jika tidak ada field berubah/foto baru. Hanya field berubah yang dikirim bersama ID, versi detail dan alasan; foto pengganti diunggah dahulu melalui flow KTM yang sama.
4. Sukses menginvalidasi query, menutup edit, membersihkan alasan/foto dan mengambil ulang detail/audit. Tidak ada toast sukses edit khusus dalam handler; hasil tampak melalui detail yang diperbarui.
5. Gagal memberi toast dan mempertahankan sheet/isian; busy dilepas. Konflik versi meminta memuat ulang sebelum simpan, tanpa merge otomatis. **Batal** menutup tanpa update dan membuang pilihan foto baru; membuka edit lagi mengisi ulang dari detail.

Sumber: [openEdit/saveEdit dan sheet edit](../../../apps/web/src/features/violations/violation-detail.tsx).

### 10.6 Menghapus dan membaca riwayat hapus

1. Pelapor atau SUPERADMIN pada laporan aktif memilih **Hapus laporan**. Sheet meminta alasan maksimal 1.000 karakter; **Konfirmasi hapus** nonaktif jika kosong setelah trim atau selama busy.
2. **Batal** menutup sheet dan mengosongkan alasan. Konfirmasi mengirim `violations.remove` dengan ID dan alasan; penegakan ownership tetap di server. Handler hapus ini tidak mengirim `expectedVersion` seperti edit.
3. Sukses menutup sheet, membersihkan alasan, memperbarui cache dan mengambil ulang detail. Pengguna tetap di URL detail, melihat penanda Dihapus, nama penghapus/alasan/tanggal; hak edit/hapus hilang. Audit diambil ulang hanya untuk SUPERADMIN. Gagal menampilkan toast dan melepas busy.
4. `/violations/history` mengambil `view: "DELETED"` dengan pagination 20 item dan **Muat lagi**. Tidak ada pencarian, chip jenis, filter gedung atau tanggal pada UI riwayat hapus ini. Empty state **Belum ada riwayat hapus** dan error retry tersedia.
5. Baris arsip menampilkan kode dan metadata penghapusan; payload nama/NIM/tanggal/kronologi dapat disamarkan sesuai API. Baris tetap menautkan detail, tetapi kemampuan melihat payload/KTM/audit terhapus ditentukan server dan privilege. UI tidak menyediakan restore atau hapus permanen.

Sumber: [hapus dan detail terhapus](../../../apps/web/src/features/violations/violation-detail.tsx), [list arsip](../../../apps/web/src/features/violations/violations-list.tsx), [route arsip](../../../apps/web/src/app/(authenticated)/violations/history/page.tsx).

### 10.7 Rekap, tren, perbandingan gedung, dan drill-down

1. `/violations/dashboard` adalah halaman rekap aktual yang ditemukan dalam kode. Filter awal adalah bulan kalender saat ini (WIB), tanggal pertama–terakhir bulan, semua gedung. Opsi cepat berisi bulan ini dan lima bulan sebelumnya; **Rentang kustom** mempertahankan tanggal untuk diedit.
2. Mengubah tanggal otomatis mengubah mode menjadi kustom. Pilih gedung dari gabungan gedung aktif dan gedung yang ada pada statistik agar gedung historis tetap dapat dipilih. Reset mengembalikan bulan berjalan dan semua gedung. Filter responsif memakai field langsung pada layar lebar/sheet pada mobile, dengan perubahan langsung ke state query.
3. Query statistik dan lima laporan terbaru hanya aktif bila kedua tanggal terisi dan mulai ≤ akhir. Rentang terbalik menampilkan error dan tidak memuat hasil. Loading rekap memakai skeleton; error statistik memberi **Coba lagi**.
4. UI membaca total laporan aktif, jenis terbanyak/top tiga, tren harian (hari tanpa laporan diisi nol), hari puncak dan rata-rata mingguan. Perhitungan rata-rata lokal membagi total ke empat kelompok pekan; untuk rentang kustom panjang/pendek UI tetap memakai empat kelompok tersebut, bukan durasi kalender aktual.
5. Kartu **Gedung terbanyak**, **Gedung terdampak**, lima gedung teratas dan **Perbandingan Pelanggaran Antar-Gedung** memakai statistik lintas gedung pada rentang terpilih. Memilih satu gedung mengubah total/jenis/tren/laporan terbaru, tetapi komponen perbandingan lintas gedung tersebut tetap memakai overview seluruh gedung.
6. **Persentase dari Penghuni** tetap menampilkan dash dengan penjelasan data penghuni belum tersedia; tidak ada angka persentase rekaan. Grafik/daftar top mempunyai pesan kosong bila belum ada laporan; tidak ada status menunggu verifikasi.
7. **Pelanggaran Terbaru** memuat lima laporan aktif sesuai tanggal/gedung terpilih. Ketuk baris menuju detail. **Lihat Semua** menuju `/violations` tanpa meneruskan parameter filter rekap, sehingga daftar tujuan kembali memakai state awalnya. Grafik/bar perbandingan tidak mempunyai handler klik drill-down dalam komponen halaman ini. **CF-21:** AC08 mengharuskan filter statistik dan daftar konsisten; alur drill-down/transfer filter UI belum memenuhi requirement tersebut. Target: tautan/grafik yang relevan membawa rentang tanggal, gedung, dan kategori yang diterapkan ke daftar; uji hitungan dan reset filter, jangan menyatakan drill-down tersedia sebelum verifikasi.
8. Kegagalan query laporan terbaru tidak mempunyai cabang pesan error khusus pada panel tersebut; setelah tidak pending dan tanpa items, panel dapat menampilkan pesan kosong. Jangan menafsirkan setiap panel kosong sebagai bukti API berhasil mengembalikan nol.
9. Tidak ada ekspor, sanksi/poin, verifikasi pelanggaran atau notifikasi pada flow rekap ini. Catatan kebijakan §5 yang menyatakan satu UI dashboard merupakan perbedaan dokumentasi historis terhadap route ini dan memerlukan penyelarasan keputusan tersendiri bila perilaku akan diubah; penelusuran ini hanya mencatat implementasi.

Sumber: [halaman rekap](../../../apps/web/src/features/violations/violations-dashboard.tsx), [periode, tren dan opsi gedung](../../../apps/web/src/features/violations/violations-dashboard-data.ts), [filter responsif](../../../apps/web/src/components/native/filter.tsx).

### 10.8 Preview sintetis development/test `/pelanggaran`

1. Route ini mengembalikan not found di luar `development`/`test`, lalu memeriksa sesi, kewajiban password dan SR/SUPERADMIN. Workspace menerima `fixedAdmin` dari sesi sehingga pemilih peran simulasi bawaan komponen tidak muncul dari route ini.
2. Banner menyebut **Preview sintetis** dan menjelaskan perubahan hilang ketika reload. Daftar menggunakan fixtures dalam state React, bukan query tRPC aktual.
3. Pengguna dapat berganti tab laporan aktif/riwayat hapus, mencari nama/NIM pada tab aktif dan menyaring gedung/periode/tanggal. Filter diterapkan lokal; rentang tidak valid tidak menghasilkan hasil. Reset mengosongkan semua filter.
4. **Buat laporan** membuka modal form nama, NIM, tanggal, keterangan dan foto sintetis wajib. Gedung tetap untuk SR simulasi/pilihan untuk admin; setelah validasi dan pemrosesan gambar, konfirmasi gedung memungkinkan kembali ke form atau menyimpan laporan `PLG-DEMO-…` di memori.
5. Detail modal menampilkan identitas/gedung/periode/pencatat/waktu/keterangan dan preview KTM bila ada. Pemilik/admin dapat edit dengan alasan dan foto pengganti opsional, atau hapus dengan alasan; aksi hanya mengubah state lokal dan memberi toast simulasi. Hapus berpindah ke tab riwayat.
6. Riwayat koreksi dapat diperluas untuk melihat aktor/waktu/alasan dan nilai sebelum → sesudah serta indikasi foto diganti. Detail laporan terhapus hanya dapat dibuka admin simulasi. Tidak ada persistence, upload object storage, request create/update/remove, atau statistik API pada preview ini; jangan memakai hasil simulasinya sebagai bukti flow live berhasil.

Sumber: [gate preview](../../../apps/web/src/app/(authenticated)/pelanggaran/page.tsx), [workspace simulasi](../../../apps/web/src/features/violations/workspace.tsx), [form simulasi](../../../apps/web/src/features/violations/report-form.tsx).

## 11. Phase 0 — Rekonsiliasi current baseline dan acceptance tambahan

- **Aktor:** `violations-policy.ts` mengizinkan SR eligible dan SUPERADMIN sah; ordinary DT/Ditmawa ditolak pada prosedur operasional. Dedicated SYSTEM_ADMIN dapat create dengan memilih gedung aktif eksplisit, membaca dan mengoreksi laporan lintas gedung sesuai lifecycle. Backend `violations.service.ts:280–288` menggunakan gedung assignment untuk aktor SR (termasuk SR dengan grant admin), dan `confirmedBuildingId` untuk aktor non-SR yang berhak. Jangan membuat assignment SR palsu. `canSelectViolationBuilding` lebih luas (SUPERADMIN), sehingga dokumentasi flow create harus tetap membedakan aktor SR dan SYSTEM_ADMIN; cek konsistensi helper/kontrak ini pada audit kode, tanpa mengubah aturan create secara sepihak.
- **Kategori dan identitas:** `violations.contracts.ts:5–27` menetapkan enam kategori resmi dan normalisasi NIM NFKC, hapus whitespace, uppercase; pertahankan FR-VIOL-006 sebagai approved sejak 2 Desember 2026, bukan pending historis. Ini kunci pengelompokan laporan, bukan verifikasi identitas mahasiswa. Statistik adalah jumlah laporan aktif berdasarkan `incidentDate` inklusif dan snapshot gedung, bukan persentase penghuni atau jumlah pelanggar terverifikasi.
- **Media dan audit:** pertahankan satu KTM wajib, private object storage, upload intent, validasi server, idempotency create, version check edit, alasan edit/hapus, soft delete dan audit. Kebijakan retensi KTM minimal sampai periode SR baru, retensi lain serta purge/orphan cleanup belum final; tidak mengizinkan penghapusan fisik baru. Bukti development lama tidak membuktikan CORS/DB/R2 production.
- **CF-21 (Medium):** rekap aktual `/violations/dashboard` menyediakan link `Lihat Semua` ke `/violations` tanpa filter serta tidak ada handler drill-down grafik; AC08 tetap target. Bukti `apps/web/src/features/violations/violations-dashboard.tsx:492–508`. Audit seluruh entry point dan uji kesamaan filter/rentang/kategori.
- **Ditmawa:** hanya agregat melalui public operation `readViolationAggregate` (filter `deletedAt IS NULL`, tanggal inklusif, byType/byBuilding); tidak ada nama/NIM, KTM, pelapor, narasi atau audit. Full access administratif SYSTEM_ADMIN berbeda dari role Ditmawa.
- **Scope tetap:** tidak menambahkan verifikasi, notifikasi, master mahasiswa, restore, ekspor, sanksi atau poin. Denominator penghuni menunggu sumber sah. Entri `/pelanggaran` development/test saja, live memakai `/violations/*`.
- **Desain:** PM-01–03 mengikuti Plus Jakarta Sans, shell 1200px dan token v2. Rekonsiliasi design system terpisah dari audit ini.
- `implementation.md` tetap tidak diubah hingga P0.3. Audit source tidak menjalankan browser, API live, migrasi, DB/R2 atau pengujian runtime baru.
