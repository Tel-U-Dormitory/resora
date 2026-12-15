# PRD — Modul Aspirasi Anonim (PX-02)

**Baseline sumber diperiksa:** 30 November 2026 (WIB), tab `PX-02 Aspirasi Anonim` (gid 402) pada [FR Modul Sistem](https://docs.google.com/spreadsheets/d/1oDqX5oEaxT7wscJVUJHIsRL_y6rlSXeiVOiDTx2hr2Y/edit?gid=402#gid=402) — FR-ASP-001 s.d. 021, semua berstatus *Approved* oleh PM.
**Status (Phase 0, 16 Desember 2026):** FR-ASP-001 s.d. 021 memiliki implementasi pada `main@4b8dea71d99b60d250ec24f06856e60656f5c046` sesuai batas dan gap di bawah. Verifikasi lokal (CLI + browser, data sintetis) merupakan catatan historis; audit ini tidak mengulang pengujian, tidak memeriksa migration pada environment aktif, UAT atau rilis. Menu pengirim reguler tetap `Segera hadir`; pengelolaan dan API publik sudah memiliki jalur kode. [PRD utama](../../prd.md) dan [PRD Identity](../identity/prd.md) mengatur kebijakan lintas modul.

## 1. Keputusan desain (30 November 2026)

Sheet menandai beberapa aktor/kebijakan sebagai "perlu ACC". Atas arahan pengguna (30 Nov 2026) keputusan diambil berdasarkan best practice dan dicatat di sini; PM tetap dapat mengubahnya; kebijakan full administrative access SYSTEM_ADMIN terbaru berlaku tanpa bypass maker-checker atau hak partisipasi. Aturan aktor terisolasi di `packages/api/src/modules/identity/identity-policy.ts`.

| # | Topik | Keputusan | Alasan (best practice) |
| --- | --- | --- | --- |
| D1 | Pengirim (FR-ASP-001) | `canSubmitAspiration`: SR aktif dan DT aktif. Maba/penghuni lain ikut **setelah** mereka memiliki akun RESORA; tidak ada formulir publik tanpa login. | Kanal tanpa autentikasi tidak bisa dibatasi per orang (spam/serangan); login hanya dipakai untuk eligibility dan rate limit, bukan disimpan bersama aspirasi. |
| D2 | Pengelola & moderator (FR-ASP-006..011, 017..020) | `canManageAspiration`: seluruh SR aktif Departemen HCO dan `SUPERADMIN` sah, termasuk dedicated `SYSTEM_ADMIN`. Administrator dapat mengelola tanpa assignment SR/DT, tetapi tidak dapat mengirim sebagai SR/DT fiktif. | Konsisten dengan kewenangan HCO lain; satu departemen bertanggung jawab, akses diperiksa live di server. |
| D3 | Publikasi (FR-ASP-012..015) | **Maker-checker:** penerbit harus berbeda dari orang yang terakhir menyimpan teks publik (`ASPIRATION_SELF_PUBLISH`; juga CHECK DB). Teks yang sedang terbit tidak disunting langsung: tarik → sunting → diterbitkan pengelola lain. Penarikan cukup satu orang. | Four-eyes untuk konten publik yang berisiko privasi; tindakan pengamanan (take-down) tidak boleh terhambat persetujuan kedua. |
| D4 | Kategori (FR-ASP-002) | `SARAN`, `KRITIK`, `APRESIASI`, `KELUHAN` (kode + CHECK DB). | Sesuai usulan FR. |
| D5 | Tujuan (FR-ASP-003) | Seluruh asrama (umum) atau satu gedung aktif. Pengelompokan penerima per departemen tidak dibuat. | Data gedung sudah ada; routing per departemen menambah aturan akses tanpa kebutuhan terkonfirmasi (YAGNI). |
| D6 | Status (FR-ASP-010) | `MASUK → DITINJAU → DITINDAKLANJUTI → SELESAI`, plus `DITOLAK` (spam / menyerang privasi / tidak relevan) yang dapat dikembalikan ke Ditinjau. | Status usulan FR; penolakan dapat dikoreksi. |
| D7 | Anti-spam (FR-ASP-019) | Maks. 3 aspirasi per akun per hari WIB, jeda 60 detik, konstanta di kode. Penghitung hari sebelumnya dihapus ketika kiriman berikutnya diproses. Implementasi jeda saat ini hanya untuk bucket tanggal WIB yang sama (CF-22); target jeda tetap 60 detik, termasuk lintas tengah malam. | Proporsional tanpa mengekspos identitas; minimisasi data. UI konfigurasi ditunda sampai ada kebutuhan nyata. |
| D8 | Pembukaan identitas (FR-ASP-004) | Aplikasi **tidak menyediakan mekanisme** membuka identitas pengirim, termasuk untuk penyalahgunaan; tidak ada relasi langsung dengan akun. Batas korelasi oleh operator/infrastruktur tetap berlaku (§4). Penyalahgunaan ditangani dengan penolakan, penanda sensitif, dan rate limit. | Privacy by design: minimalkan data identitas dan jelaskan batas anonimitas (FR-ASP-021), bukan menjamin anonimitas absolut. |
| D9 | Retensi | Aspirasi, catatan, dan riwayat disimpan selama masa operasional; tidak ada hapus permanen dari aplikasi. | Jejak audit moderasi; kebijakan purge mengikuti keputusan retensi sistem (PRD §6.4, masih TBD). |

## 2. Cakupan FR

| FR | Implementasi |
| --- | --- |
| 001, 003 | Route `/aspirasi` terimplementasi (form: jenis, tujuan, isi 10–2000 karakter); pada navigasi sidebar SR dan DT saat ini dinonaktifkan dengan badge `"Segera hadir"` (`#aspirasi-anonim`), namun tetap dapat diakses lewat URL langsung. |
| 002 | Pemilih jenis 2×2 dengan ikon dan petunjuk. |
| 004, 021 | Ringkasan privasi di atas form + bottom sheet "Kebijakan privasi & moderasi"; centang persetujuan wajib (`acknowledgedPolicy: true` divalidasi server). |
| 005 | Layar konfirmasi tanpa menjanjikan tindak lanjut; tidak ada nomor/ID yang dikembalikan ke pengirim. |
| 006, 007 | `/aspirasi/kelola`: cari isi/kode, chip status, sheet filter (jenis, tujuan, rentang tanggal WIB, publikasi, sensitif), Muat lagi. |
| 008 | `/aspirasi/kelola/[id]`: detail tanpa field identitas apa pun. |
| 009, 010 | Tombol transisi status; tolak dengan alasan. Optimistic concurrency (`expectedVersion`). |
| 011 | Catatan internal (tidak pernah dikirim ke API publik). |
| 012, 013 | "Ajukan publikasi": teks publik terpisah (judul opsional) disunting dari isi asli → `CANDIDATE`; penyusun tercatat (`public_draft_by_user_id`). |
| 014, 016 | "Terbitkan" oleh pengelola lain (D3) → `PUBLISHED`. API publik `GET /api/public/aspirasi/items` dan `/taxonomy` (tanpa kredensial, `Cache-Control: public, max-age=60, stale-while-revalidate=60`) hanya mengirim `id, category, categoryLabel, title, body (teks publik), publishedAt`. |
| 015 | "Tarik dari website" dengan alasan → `WITHDRAWN`. |
| 017 | Riwayat moderasi (audit append-only); entri "Aspirasi masuk" tanpa aktor. |
| 018 | Ringkasan agregat jumlah per status dan per jenis + jumlah sensitif/terbit. |
| 019 | Lihat D7; pesan jelas untuk pengirim saat batas tercapai. |
| 020 | Penanda sensitif + catatan. Aspirasi sensitif/ditolak tidak bisa diajukan/diterbitkan (service + CHECK `aspirations_published_safe`). Yang sedang terbit harus ditarik dulu. |

Integrasi tampilan di landing page (FR-CMS-012) tetap di layanan landing page terpisah; RESORA menyediakan API baca publik Aspirasi pada `/api/public/aspirasi/{items,taxonomy}` (bukan bagian dari sembilan endpoint CMS `/api/v1/public/cms`). API publik sudah tersedia dalam kode; integrasi konsumen/landing dan cache production belum diverifikasi. Tidak perlu memindahkan ownership moderasi ke CMS.

## 3. Data (tabel milik modul `aspiration`)

`aspirations`, `aspiration_notes`, `aspiration_audits`, `aspiration_submission_counters` — migration `20261130065414_aspiration_foundation`.

## 4. Desain anonimitas (sumber kebenaran untuk klaim di UI)

Setiap klaim di sheet kebijakan (`aspiration-submit.tsx` → `PolicyContent`) harus sesuai bagian ini; ubah keduanya bersamaan.

- Baris `aspirations` **tidak memiliki** kolom, foreign key, atau audit yang menunjuk akun pengirim. Audit `SUBMITTED` memiliki `actor_user_id = NULL` (dipaksa CHECK).
- `submitted_at`, `updated_at` awal dan waktu audit kiriman dibulatkan ke menit.
- Pengirim tidak menerima ID/kode aspirasi.
- Penghitung dari hari sebelumnya dihapus dalam transaksi kiriman berikutnya yang berhasil; tidak ada scheduled purge yang terbukti pada jalur ini. `last_submitted_at` counter menyimpan waktu presisi, berbeda dari timestamp aspirasi yang dibulatkan.
- Anti-spam memakai `aspiration_submission_counters` dengan kunci HMAC-SHA256(secret server, user ID). Tabel ini tidak menyimpan user ID maupun ID aspirasi. Secret = secret auth server (`anonymousKeySecret` di context); rotasi secret mereset penghitung.
- **Batas yang diketahui:** operator dengan akses database *dan* secret server, atau log infrastruktur (reverse proxy) yang mencatat waktu request per sesi, secara teoretis dapat mengorelasikan waktu kiriman. Tidak ada relasi akun–aspirasi yang sengaja disimpan service pengiriman. Konfigurasi log aplikasi, proxy, tracing, backup dan akses operator pada environment aktif belum diverifikasi; jangan menjamin ketiadaan log per request. Isi tulisan sendiri juga dapat membuka identitas — UI mengingatkan pengirim.

## 5. Tindak lanjut

- PM dapat meninjau ulang keputusan D1–D9; perubahan aktor cukup di `identity-policy.ts`.
- Kebijakan retensi/purge sistem (D9) mengikuti keputusan PRD §6.4.
- Penerapan migration ke environment tujuan memerlukan persetujuan terpisah; status migration DEV/production tidak diperiksa pada Phase 0.
- UAT PM, uji perangkat nyata, dan pemeriksaan dark mode manual.

## 6. User flow frontend terimplementasi (6 Desember 2026)

Bagian ini merekam hasil penelusuran statis kode frontend (snapshot historis `resora-v2`, direkonsiliasi terhadap `Tel-U-Dormitory/resora` pada baseline Phase 0), bukan rancangan baru, pengujian browser, bukti layanan tersedia pada suatu environment, atau persetujuan rilis. Status kebutuhan dan keputusan di atas tetap berlaku. Penyebutan izin mengacu pada gate halaman dan respons API yang dipakai UI; otorisasi tetap harus ditegakkan server.

### 6.1 Masuk modul dan pembagian akses

1. Pengguna membuka `/aspirasi`. Halaman memeriksa sesi; tanpa sesi diarahkan ke `/login?reason=session`, dan kewajiban mengganti password menuju `/change-password`.
2. Pemegang `canSubmitAspiration` mendapat formulir kirim. Bila hanya memiliki `canManageAspiration`, halaman mengarahkan ke `/aspirasi/kelola`; tanpa keduanya kembali ke `/dashboard`.
3. Pengirim yang juga pengelola dapat menekan aksi **Kelola aspirasi masuk**. Menu pengiriman SR/DT tetap placeholder disabled; menu Kelola aspirasi mengikuti capability HCO/SUPERADMIN dan tersedia pada grup administrasi bagi dedicated SYSTEM_ADMIN. Halaman daftar dan detail pengelolaan memerlukan `canManageAspiration`; akses langsung tanpa izin kembali ke dashboard.
4. URL detail `/aspirasi/kelola/[aspirationId]` memvalidasi bentuk UUID sebelum merender detail; ID tidak valid menghasilkan halaman tidak ditemukan.

Sumber: [halaman pengiriman](../../../apps/web/src/app/(authenticated)/aspirasi/page.tsx), [halaman kelola](../../../apps/web/src/app/(authenticated)/aspirasi/kelola/page.tsx), [gate detail](../../../apps/web/src/app/(authenticated)/aspirasi/kelola/[aspirationId]/page.tsx).

### 6.2 Membaca kebijakan dan mengirim aspirasi

1. Pengguna melihat ringkasan anonimitas dan tombol **Kebijakan**. Tombol membuka sheet berisi tanpa identitas, penanganan manual, publikasi terpisah, alasan login, batas anonimitas dan ketiadaan tindak lanjut pribadi. **Mengerti** menutup sheet; membaca sheet tidak otomatis mencentang persetujuan.
2. UI memuat `submissionContext` untuk pilihan gedung dan kuota. Selama menunggu tampil skeleton; kegagalan menggantikan formulir dengan pesan **Formulir tidak dapat dimuat** dan **Coba lagi**.
3. Pengguna memilih satu jenis: Saran, Kritik, Apresiasi, atau Keluhan; memilih tujuan **Seluruh asrama (umum)** atau satu gedung dari API; lalu menulis isi 10–2.000 karakter. Tujuan awal adalah umum, tanpa jenis terpilih. Penghitung panjang dan petunjuk menghindari nama/NIM/kamar/HP tampil dekat isian.
4. Pengguna mencentang persetujuan kebijakan. **Kirim aspirasi** nonaktif sebelum dicentang atau ketika `remainingToday` nol. UI menampilkan sisa kiriman, atau pesan batas 3 per hari tercapai.
5. Saat dikirim, isi di-trim. Jenis kosong, isi di bawah 10 karakter atau persetujuan kosong menampilkan error dekat isian dan memindahkan fokus ke kesalahan pertama; request belum dikirim. Batas atas isi dibatasi `maxLength`.
6. Request `aspiration.submit` mengirim jenis, isi, tujuan (`null` untuk umum) dan persetujuan. Tombol menampilkan proses kirim. Sukses memunculkan toast **Aspirasi kamu sudah diterima** beserta sisa kuota dan penjelasan tidak ada kabar pribadi, mengosongkan seluruh formulir, memperbarui konteks kuota, lalu menggulir ke atas.
7. Tidak ada halaman pelacakan, nomor aspirasi, riwayat pribadi, atau tautan detail untuk pengirim. Kegagalan menampilkan toast dan mempertahankan isian untuk diperbaiki/dicoba kembali; pesan khusus tersedia untuk jeda satu menit, kuota, gedung tidak valid, akun tidak berhak dan koneksi terputus. Jeda satu menit muncul sebagai hasil penolakan API, bukan penghitung mundur lokal.

Sumber: [form dan kebijakan](../../../apps/web/src/features/aspiration/aspiration-submit.tsx), [pesan error](../../../apps/web/src/features/aspiration/aspiration-ui.ts).

### 6.3 Menelusuri daftar dan ringkasan pengelola

1. Pada `/aspirasi/kelola`, pengelola melihat daftar dan chip **Semua / Masuk / Ditinjau / Ditindaklanjuti / Selesai / Ditolak**. Ringkasan status, distribusi jenis, jumlah sensitif dan terbit berada di panel desktop; jumlah per status juga dapat tampil pada chip setelah summary dimuat.
2. Ketik pencarian isi/kode (maksimal 160 karakter). Nilai di-trim dan di-debounce sebelum mengambil ulang daftar. Chip status langsung menyaring daftar; tombol kartu status desktop menyalakan/mematikan filter status itu.
3. Filter tambahan terdiri atas jenis, tujuan (termasuk umum), status publikasi, sensitif/tidak, dan rentang tanggal. Di desktop ≥1.200 px, perubahan panel langsung dipakai. Di layar lebih kecil, **Filter** menyalin filter aktif ke draft sheet: **Hapus** mengosongkan draft, **Terapkan** menyimpan draft dan menutup, sedangkan menutup sheet tanpa menerapkan tidak mengganti filter aktif. Rentang mulai setelah akhir menonaktifkan **Terapkan**.
4. **Reset filter** menghapus pencarian, status dan seluruh filter tambahan; **Hapus** di panel desktop hanya menghapus filter tambahan. Aksi **Perbarui daftar aspirasi** mengambil ulang daftar sekaligus summary.
5. Daftar dimuat 20 item per pengambilan; **Muat lagi** menambahkan halaman berikut hingga total terpenuhi. Setiap baris memuat cuplikan, jenis, tujuan, waktu, status, serta penanda sensitif/publikasi bila ada. Ketuk baris untuk detail.
6. Loading memakai skeleton; error daftar menyediakan **Coba lagi**; kosong dibedakan menjadi **Belum ada aspirasi masuk** dan **Tidak ada aspirasi yang cocok**. Summary diminta terpisah dari daftar dan bukan ringkasan berdasarkan filter daftar.

Sumber: [daftar, filter dan summary](../../../apps/web/src/features/aspiration/aspiration-manage-list.tsx).

### 6.4 Detail, transisi tindak lanjut, dan penolakan

1. Detail menampilkan kode, waktu masuk, isi asli, jenis, tujuan, waktu pembaruan, status tindak lanjut dan publikasi, tanpa field identitas pengirim. Skeleton ditampilkan selama memuat; error/not found API menjadi pesan detail beserta **Coba lagi**.
2. Pengelola menekan aksi sesuai `allowedTransitions` dari API. Pemetaan kontrak saat ini: Masuk → Ditinjau/Ditolak; Ditinjau → Ditindaklanjuti/Selesai/Ditolak; Ditindaklanjuti → Selesai/Ditinjau; Selesai → Ditindaklanjuti; Ditolak → Ditinjau. Aksi selain penolakan langsung mengirim perubahan.
3. **Tolak aspirasi** membuka sheet alasan: Spam atau berulang (awal), Menyerang pribadi/melanggar privasi, atau Tidak relevan dengan asrama. Menutup sheet membatalkan; konfirmasi mengirim status Ditolak dan alasan. Laporan terbit harus ditarik dahulu sehingga tombol tolak nonaktif selama `PUBLISHED`.
4. Selama mutasi, aksi perubahan dinonaktifkan. Sukses menampilkan toast, menutup sheet dan memperbarui detail, daftar dan summary. Mutasi membawa `expectedVersion`; konflik menampilkan pesan untuk memuat ulang dan memicu refresh. Kegagalan tidak dianggap perubahan berhasil.

Sumber: [detail dan mutasi](../../../apps/web/src/features/aspiration/aspiration-manage-detail.tsx), [transisi kontrak](../../../packages/api/src/modules/aspiration/aspiration.contracts.ts).

### 6.5 Penanda sensitif, catatan internal, dan riwayat

1. **Tandai sensitif** pada aspirasi biasa membuka sheet dengan catatan opsional maksimal 300 karakter. Konfirmasi menandai sensitif; setelah sukses tampil peringatan penanganan internal beserta catatan. Menekan penanda yang sudah aktif langsung melepasnya tanpa sheet konfirmasi kedua.
2. Penanda sensitif baru tidak dapat diterapkan selama aspirasi masih terbit; UI menjelaskan agar menarik dari website lebih dahulu. Aspirasi sensitif atau ditolak menampilkan alasan publikasi diblokir.
3. Pengelola membaca catatan internal beserta nama pengelola dan waktu. Isi catatan baru maksimal 1.000 karakter; **Tambah catatan** nonaktif untuk isi kosong setelah trim. Pengiriman sukses mengosongkan isian, memperbarui detail dan menampilkan toast; gagal mempertahankan teks.
4. Riwayat memperlihatkan aksi moderasi, aktor dan waktu, termasuk perubahan status sebelum → sesudah, perubahan sensitif dan alasan penarikan. Entri pengiriman menyebut **Pengirim anonim**. Tidak tersedia edit/hapus catatan, hapus aspirasi permanen, atau membuka identitas dari UI ini.

Sumber: [kontrol sensitif, catatan dan riwayat](../../../apps/web/src/features/aspiration/aspiration-manage-detail.tsx), [format riwayat](../../../apps/web/src/features/aspiration/aspiration-ui.ts).

### 6.6 Menyiapkan, menerbitkan, membatalkan, dan menarik publikasi

1. Pada aspirasi yang aman dan belum terbit, **Ajukan publikasi** atau **Sunting teks** membuka sheet. Judul awal memakai teks publik lama (atau kosong); isi memakai teks publik lama atau isi asli. Pengelola menghapus detail identitas dan menyusun versi publik terpisah.
2. Judul opsional: kosong atau minimal 3, maksimal 120 karakter. Isi publik 10–2.000 karakter setelah trim. **Simpan sebagai calon publikasi** nonaktif sampai valid; sukses menyimpan kandidat dan memberi tahu bahwa pengelola lain perlu memeriksa serta menerbitkan.
3. Pada `CANDIDATE` atau `WITHDRAWN`, **Terbitkan** membuka konfirmasi yang hanya memperlihatkan judul/isi publik. Bila `preparedByViewer`, tombol nonaktif dan UI menjelaskan pemeriksaan oleh pengelola lain. Konfirmasi pengelola lain mengirim publish; sukses memperbarui status menjadi terbit menurut respons berikutnya.
4. **Batalkan pengajuan** pada kandidat/ditarik langsung mengirim discard, tanpa sheet alasan. **Sunting teks** tersedia selama belum terbit. Aspirasi sensitif/ditolak menyembunyikan kelompok aksi tersebut dan menampilkan alasan blokir.
5. Pada `PUBLISHED`, pengelola melihat waktu/penerbit dan **Tarik dari website**. Sheet mewajibkan alasan 3–300 karakter; konfirmasi nonaktif di bawah batas minimum. Sukses menampilkan status ditarik/alasan. UI menyatakan dampak cache sekitar 1–2 menit. Origin menghapus item dari query publik setelah withdrawal, tetapi cache mengizinkan 60 detik freshness dan 60 detik stale-while-revalidate; perilaku cache downstream tidak diukur dan bukan jaminan SLA. Lihat CF-23.
6. Untuk koreksi konten yang sudah terbit, flow UI ialah tarik → sunting teks publik → minta pengelola lain menerbitkan ulang. Isi asli, tujuan, catatan dan riwayat tidak menjadi pratinjau publik. Rendering website publik berada di repository landing page terpisah dan tidak diuji di sini.

Sumber: [sheet publikasi](../../../apps/web/src/features/aspiration/aspiration-manage-detail.tsx).

## 7. Rekonsiliasi Phase 0 dan acceptance target Phase 1 (16 Desember 2026)

- **RBAC:** `identity-policy.ts` (canSubmitAspiration/canManageAspiration), `aspiration.service.ts` (live recheck), dan `navigation.ts` konsisten untuk pengelolaan HCO/SUPERADMIN. Source `navigation.test.ts` sengaja mempertahankan placeholder pengiriman. Tidak mengaktifkan menu reguler dalam revisi ini. Full administrative access tidak membolehkan self-publish atau mengungkap identitas pengirim.
- **Lifecycle:** transisi rinci pada §6.4 adalah kontrak aktual; maker-checker berlaku untuk publish dari CANDIDATE maupun WITHDRAWN. WITHDRAWN boleh diterbitkan ulang tanpa penyuntingan jika pengelola bukan penyusun terakhir dan item masih aman; bila teks perlu koreksi, tarik → sunting → terbit oleh pengelola lain. Sensitif/ditolak tidak dapat terbit, termasuk oleh SYSTEM_ADMIN.
- **CF-22 (Medium) — jeda lintas tanggal:** `aspiration.service.ts:166–199` menghapus counter tanggal sebelumnya, lalu conditional upsert berdasarkan `(subjectKey, windowDate)`. Kiriman pertama hari baru tidak memeriksa jeda terhadap hari sebelumnya. Target: pertahankan kuota per tanggal WIB, pastikan jeda minimal 60 detik juga lintas tengah malam secara atomik, dan minimalkan retensi counter. Uji batas 23:59:59/00:00:00 WIB, 59/60 detik, concurrency serta kuota harian.
- **CF-23 (Medium, rekomendasi hardening) — penarikan dan cache:** `apps/server/src/public-aspiration.ts` menggunakan `max-age=60, stale-while-revalidate=60`. Untuk takedown karena privasi, target rekomendasi ialah revalidasi/invalidasi cache yang terukur dan tidak melayani konten ditarik melebihi batas yang disetujui; jangan menjanjikan penghapusan dari cache/salinan pihak ketiga. Tetapkan SLA bersama PM dan uji origin, CDN serta landing sebelum rilis. Tidak mengubah D3 atau mengklaim withdrawal langsung pada semua cache.
- **SEC-06 (temuan keamanan existing) — secret bersama:** counter HMAC menggunakan secret auth server. Rekomendasi audit keamanan: secret terpisah dengan domain separation dan rotasi terencana; verifikasi dampak kuota, log, backup, dan pembatasan akses operator. Tidak menyimpan identifier pengirim atau menambah fitur deanonymization.
- **FG-CMS-01:** tampilan publik Aspirasi pada landing tetap memerlukan verifikasi consumer dan UAT; API publik Aspirasi sudah ada. Retensi D9 tetap TBD.
- **Bukti:** `aspiration.contracts.ts`, `aspiration.service.ts`, `aspiration-public-read.ts`, `schema/aspiration.ts`, `public-aspiration.ts`, route `/aspirasi/*`, `navigation.test.ts`, `aspiration.integration.test.ts`. Source tests dibaca, tidak dijalankan. Tidak ada perubahan kode, schema atau environment.
