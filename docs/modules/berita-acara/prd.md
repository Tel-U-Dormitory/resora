# PRD — Modul Berita Acara Harian SR (PX-03)

**Baseline sumber diperiksa:** 30 November 2026 (WIB), tab gid 403 pada [FR Modul Sistem](https://docs.google.com/spreadsheets/d/1oDqX5oEaxT7wscJVUJHIsRL_y6rlSXeiVOiDTx2hr2Y/edit?gid=403#gid=403) — FR-LOG-001 s.d. 024; FR-LOG-001..018, 023, 024 berstatus Approved menurut baseline dokumen, sedangkan 019..022 tetap Pending sebagaimana catatan FR. Tidak mengubah status stakeholder.
**Status (Phase 0, 16 Desember 2026):** FR-LOG-001..018, 023, 024 memiliki implementasi pada `main@4b8dea71d99b60d250ec24f06856e60656f5c046`; catatan verifikasi lokal (CLI + browser, data sintetis) bersifat historis. FR-LOG-019..022 (versi publik) **belum** dan tetap Pending. Ringkasan institusional Ditmawa sudah memiliki read-model terpisah. Tidak ada verifikasi baru atas migration, runtime, UAT atau rilis. [PRD utama](../../prd.md) dan [PRD Identity](../identity/prd.md) mengatur kebijakan lintas modul.

## 1. Arah produk

Atas permintaan pengguna (30 Nov 2026), laporan disajikan seperti linimasa media sosial (X/Instagram): setiap laporan adalah *post* dengan avatar penulis, konteks (gedung/departemen/kegiatan), ringkasan sebagai judul, uraian, grid foto, dan status review. Form BA formal tidak dibuat (FR-LOG-003). Gaya visual mengikuti baseline teknis Design System v2 (token MaterialM coral, komponen `native/`, Plus Jakarta Sans, shell 1200px sesuai PM-01–03); hanya pola tata letak feed yang baru (`styles/daily-log.css`).

## 2. Keputusan desain (30 November 2026)

Beberapa aktor di sheet bertanda "perlu ACC". Seperti PX-02, keputusan diambil berdasarkan best practice dan dicatat di sini; PM dapat mengubahnya. Aturan aktor ada di `packages/api/src/modules/identity/identity-policy.ts` (`canWriteDailyLog`, `dailyLogOversight`).

| # | Topik | Keputusan | Alasan |
| --- | --- | --- | --- |
| D1 | Penulis (001, 008) | SR aktif dengan penugasan sah. Pada navigasi sidebar SR dan DT saat ini menu `Berita Acara Harian` dinonaktifkan dengan badge `"Segera hadir"` (`#berita-acara-harian`), sedangkan route `/berita-acara/*` tetap terimplementasi untuk SR aktif. **DT belum** diberi akses (menunggu ACC). PM-05 mempertahankan placeholder reguler; dedicated SYSTEM_ADMIN membutuhkan entry point pengawasan administratif aktif (CF-24), bukan hak penulis. | FR menandai akses DT perlu ACC dan bergantung P2. |
| D2 | Konteks (002) | Gedung = gedung penugasan sendiri; Departemen = departemen sendiri; Kegiatan = event (published/closed, tidak diarsipkan) yang mengundang penulis. Pimpinan SR boleh memilih gedung/departemen mana pun. Judul kegiatan disimpan sebagai snapshot. | "Konteks berdasarkan assignment/tenure yang sah". |
| D3 | Pengawas (010–012, 015–017, 024) | Pimpinan SR (Departemen INTI) dan SUPERADMIN, termasuk dedicated SYSTEM_ADMIN: seluruh laporan terkirim (termasuk terbatas), bukan draf privat milik orang lain. KADEP: laporan berkonteks departemennya atau ditulis anggota departemennya (snapshot saat dibuat). **Kepala gedung belum ada di data organisasi → TBD.** | Memakai jabatan yang sudah ada; tidak membuat peran baru. |
| D4 | Visibilitas (009) | Penulis selalu melihat laporannya (termasuk draf). SR lain melihat laporan terkirim yang **tidak terbatas** dengan konteks gedungnya, departemennya, atau kegiatan (lintas SR). Laporan **terbatas** hanya untuk penulis dan pengawas. Catatan tindak lanjut & riwayat hanya untuk penulis dan pengawas. | "Tidak semua SR otomatis melihat laporan sensitif"; konten sensitif tidak otomatis publik (004). |
| D5 | Koreksi (013, 014) | Draf bebas disunting/dihapus penulis. Laporan terkirim hanya dikoreksi **penulis**, selama status review belum *Selesai*; setiap koreksi menyimpan nilai sebelum/sesudah di riwayat. Koreksi oleh reviewer belum dibuka (perlu ACC) — reviewer memakai catatan tindak lanjut. Laporan terkirim tidak dapat dihapus. | Audit diperlukan karena laporan menjadi sumber organisasi. |
| D6 | Review (015, 016) | `MENUNGGU` saat dikirim → pengawas memilih `DITINJAU`, `PERLU_TINDAK_LANJUT`, atau `SELESAI` (bebas berpindah di antara ketiganya, tidak kembali ke Menunggu). Penulis tidak dapat mereview laporannya sendiri (juga CHECK DB). | "Jangan menganggap laporan internal otomatis disetujui"; SOP review belum ada sehingga status dibuat sederhana. |
| D7 | Catatan tindak lanjut (017) | Hanya pengawas yang mencakup laporan; tampil sebagai utas balasan. BAP formal di luar cakupan. | Sesuai FR. |
| D8 | Bahan publikasi (018) | Penulis atau pengawas menandai "Layak jadi bahan publikasi". Laporan terbatas tidak bisa ditandai, dan membatasi laporan melepas penandanya (CHECK DB). Tidak ada yang tampil di website. | 018 approved; 019–022 masih Pending dan akan memakai alur CMS P1. |
| D9 | Lampiran (006) | Maks. 4 foto JPG/PNG/WebP per laporan, bucket R2 **private**, URL bertanda tangan 60 detik setelah cek visibilitas, validasi byte di server memakai pipeline upload bersama (`packages/api/src/utils/uploaded-image.ts`). Aplikasi memperkecil foto ke ≤1600 px dan meng-encode ulang ke JPEG di perangkat sehingga EXIF/GPS terbuang. Bila R2 tidak dikonfigurasi, form menampilkan "lampiran belum tersedia". | Rencana R2 private di catatan FR. |
| D10 | Ekspor (024) | CSV oleh pengawas sesuai cakupannya, maks. 2.000 baris: tanggal, konteks, jenis, lokasi, ringkasan, penulis, departemen penulis, status, penanda terbatas. **Uraian, foto, dan catatan tidak diekspor.** Sel diamankan dari formula injection. | "Tidak mengekspor informasi pribadi tanpa izin." |

Batas tanggal aktivitas: tidak boleh di masa depan (WIB) dan tidak lebih dari 366 hari ke belakang.

## 3. Cakupan FR

| FR | Implementasi |
| --- | --- |
| 001, 003, 004, 005, 007, 008 | `/berita-acara/tulis`: ringkasan (judul), uraian, foto, konteks, jenis (Pendampingan, Kegiatan gedung, Rapat/koordinasi, Masalah/kejadian penting, Lainnya), tanggal, lokasi, toggle *Laporan terbatas*; tombol **Simpan draf** / **Kirim laporan**. |
| 002 | Chip konteks + pilihan sesuai D2. |
| 006 | D9. |
| 009 | `/berita-acara` (dapat diakses lewat URL langsung; entri sidebar SR saat ini berstatus `"Segera hadir"`): tab **Beranda** (linimasa), **Milik saya** (termasuk draf), **Perlu review** (pengawas); muat otomatis saat menggulir + "Muat lagi". |
| 010 | Pencarian (ringkasan/uraian/lokasi/kegiatan) + sheet filter (periode, tanggal, konteks → gedung/departemen/kegiatan, jenis, status); ketuk nama penulis untuk menyaring per pembuat. Bisa dipakai semua pengguna dalam batas visibilitas D4. |
| 011 | `/berita-acara/gedung/[id]`: profil gedung (jumlah laporan, kejadian, tindak lanjut, aktivitas terakhir) + linimasa dengan tab Semua/Kejadian/Tindak lanjut. |
| 012, 024 | `/berita-acara/ringkasan` (pengawas): jumlah per status, per gedung, per jenis, per departemen untuk periode/rentang tanggal; tombol ekspor CSV (D10). |
| 013, 014 | `/berita-acara/tulis?id=…` (D5); label "disunting" di post dan riwayat perubahan di detail. |
| 015, 016, 017 | `/berita-acara/[id]`: chip review, utas catatan tindak lanjut, riwayat. |
| 018 | D8. |
| 023 | Filter periode kepengurusan (`sr_periods`) atas tanggal aktivitas; snapshot departemen/gedung penulis menjaga histori. |
| 019–022 | **Belum diimplementasikan** (Pending di FR; menunggu penyelarasan alur publikasi CMS P1). |

## 4. Data (tabel milik modul `daily-log`)

`daily_logs`, `daily_log_media`, `daily_log_upload_intents`, `daily_log_notes`, `daily_log_audits` — migration `20261130110534_daily_log_foundation` (hanya membuat tabel baru). Draf tidak diaudit; audit dimulai dari pengiriman. Concurrency memakai `version` (`expectedVersion`).

## 5. Verifikasi (30 Nov 2026, lokal)

- `DAILY_LOG_TEST_DATABASE_URL=… bun --no-env-file test packages/api/src/modules/daily-log` — 7 skenario integrasi (izin konteks, draf privat, visibilitas gedung/departemen/terbatas, review/catatan/koreksi/kunci Selesai, penanda publikasi, ringkasan/ekspor/profil gedung) pada Postgres sekali pakai.
- `pnpm test:daily-log` — helper UI (CSV, waktu relatif, riwayat) dan navigasi.
- Browser lokal 375 px dengan data sintetis: linimasa, tulis & kirim, detail, review + catatan sebagai Pimpinan, ringkasan, profil gedung; tanpa error konsol.

## 6. Tindak lanjut

- Pertahankan D1–D10 yang disepakati dan PM-05. Akses penulis DT, peran kepala gedung, dan koreksi oleh reviewer tetap memerlukan keputusan tersendiri; tidak dianggap disetujui oleh full administrative access.
- Unggah foto belum diuji ujung-ke-ujung (R2 sengaja dimatikan saat verifikasi lokal agar tidak menulis ke bucket remote).
- FR-LOG-019..022 menunggu keputusan alur publikasi CMS.
- Penerapan migration ke environment tujuan memerlukan persetujuan terpisah; UAT PM, uji perangkat nyata, dark mode manual. Status migration pada environment aktif belum diverifikasi.

## 7. User flow frontend terimplementasi (6 Desember 2026)

Hasil ini berasal dari penelusuran statis route, komponen dan handler frontend snapshot historis `resora-v2`, direkonsiliasi terhadap `Tel-U-Dormitory/resora` pada baseline Phase 0. Ini bukan pengujian browser, pemeriksaan environment/database, UAT atau bukti rilis. Kebutuhan yang masih Pending tetap Pending; rincian berikut mendeskripsikan kode yang ada.

### 7.1 Akses dan pilihan tampilan

1. Semua halaman Berita Acara internal memerlukan sesi. Dedicated SYSTEM_ADMIN lolos capability oversight ALL tanpa hak tulis; menu reguler tetap disabled dan jalur administrator belum discoverable pada navigasi yang diaudit. Tanpa sesi menuju `/login?reason=session`, kewajiban password menuju `/change-password`, dan tanpa `canAccessDailyLog` menuju `/dashboard`.
2. `/berita-acara` menampilkan **Beranda** (`ALL`). **Milik saya** (`MINE`) tersedia bagi `canWriteDailyLog`; **Perlu review** (`REVIEW`) bagi `canOverseeDailyLog`. Pilihan tampilan mengganti parameter query linimasa.
3. Pemegang hak tulis mendapat tombol **Tulis** ke `/berita-acara/tulis`. Akses langsung tanpa hak tulis kembali ke feed. Pengawas mendapat menu **Ringkasan & ekspor**; akses langsung `/berita-acara/ringkasan` tanpa hak pengawasan kembali ke feed.
4. Halaman detail `/berita-acara/[logId]`, riwayat gedung `/berita-acara/gedung/[buildingId]`, dan parameter edit `tulis?id=…` memeriksa format UUID; nilai tidak valid menjadi not found. Visibilitas isi dan hak per laporan tetap mengikuti API, bukan sekadar akses route.

Sumber: [guard](../../../apps/web/src/app/(authenticated)/berita-acara/guard.ts), [feed route](../../../apps/web/src/app/(authenticated)/berita-acara/page.tsx), [route tulis](../../../apps/web/src/app/(authenticated)/berita-acara/tulis/page.tsx), [route ringkasan](../../../apps/web/src/app/(authenticated)/berita-acara/ringkasan/page.tsx).

### 7.2 Membaca, mencari, dan menyaring linimasa

1. Pengguna membaca post berisi nama/avatar/departemen penulis, waktu relatif, konteks, jenis, ringkasan, uraian singkat, foto, tanggal/lokasi dan status review. Draf, akses terbatas, calon publikasi dan koreksi mempunyai penanda tersendiri. Ketuk post untuk detail; konteks gedung merupakan tautan mandiri ke riwayat gedung.
2. Pada mobile, aksi pencarian membuka input; menutup pencarian sekaligus mengosongkan kata kunci. Pada desktop ≥1.200 px, input berada di panel. Pencarian ringkasan/uraian/lokasi/kegiatan maksimal 120 karakter di-trim dan di-debounce.
3. Pilih filter periode kepengurusan, rentang tanggal, konteks, jenis aktivitas dan status review. Memilih konteks mengosongkan pilihan konteks sebelumnya, lalu membuka opsi gedung/departemen/kegiatan yang sesuai. Opsi berasal dari `filterOptions`; hasil tetap dibatasi visibilitas laporan pengguna.
4. Panel desktop langsung menerapkan perubahan. Pada mobile, **Filter** menyalin filter aktif ke draft sheet; **Reset** mengosongkan draft, **Terapkan** menyimpan dan menutup. Menutup sebelum menerapkan mempertahankan filter sebelumnya. Input tanggal saling membatasi `min`/`max`; handler Terapkan tidak menambahkan pemeriksaan rentang tersendiri.
5. Ketuk nama penulis untuk menambah filter penulis. Chip aktif bisa dilepas satu per satu. **Hapus semua** di panel menghapus filter dan penulis, tetapi tidak mengosongkan kata kunci pencarian. Pengguna tanpa pengawasan mendapat menu **Muat ulang**; pengawas desktop melihat kartu pengawasan dengan tautan ke ringkasan penuh.
6. Linimasa mengambil 10 post per halaman; ketika mendekati akhir, observer memuat otomatis. **Muat lagi** tersedia sebagai alternatif manual dan menunjukkan proses. Jika semua telah dimuat, pesan akhir muncul untuk daftar lebih dari tiga item.
7. Loading menampilkan skeleton post, error menyediakan **Coba lagi**. Empty state dibedakan untuk belum ada laporan, belum menulis, tidak ada yang menunggu review, dan tidak cocok dengan pencarian/filter. Angka pada kartu pengawasan adalah query summary terpisah dan tidak mengikuti filter feed.

Sumber: [feed dan filter](../../../apps/web/src/features/daily-log/daily-log-feed.tsx), [paginasi linimasa](../../../apps/web/src/features/daily-log/daily-log-timeline.tsx), [post dan tautan konteks](../../../apps/web/src/features/daily-log/daily-log-post.tsx).

### 7.3 Menulis, menyimpan draf, dan mengirim laporan

1. `/berita-acara/tulis` memuat `composeOptions`; skeleton tampil saat menyiapkan. Gagal memuat opsi/detail edit menampilkan **Formulir tidak dapat dibuka** dan **Coba lagi** yang mengambil ulang keduanya bila diperlukan.
2. Form baru diawali konteks Gedung dengan gedung/departemen sendiri dari API, kegiatan pertama bila ada, tanggal hari ini dari API, jenis Pendampingan, teks kosong, dan akses biasa. Pengguna menulis ringkasan 3–140 karakter (`DAILY_LOG_SUMMARY_MAX`), uraian opsional maksimal 4.000 karakter (`DAILY_LOG_BODY_MAX`) dan lokasi 2–120 karakter. Baris baru ringkasan diubah menjadi spasi.
3. Pilih konteks **Gedung / Departemen / Kegiatan**, lalu salah satu opsi yang diberikan API. Bila tidak ada kegiatan yang mengundang pengguna, UI meminta memilih Gedung/Departemen; konteks Kegiatan tanpa ID dianggap tidak valid. Pilih aktivitas Pendampingan, Kegiatan gedung, Koordinasi, Kejadian, atau Lainnya.
4. Tentukan tanggal aktivitas (input maksimum hari ini) dan nyalakan **Laporan terbatas** bila sensitif. UI menjelaskan akses penulis/pengawas. Batas tanggal lebih dari setahun ditampilkan melalui pesan penolakan API; handler lokal tidak menghitung batas bawah itu.
5. Tekan **Simpan draf** atau **Kirim laporan**. Keduanya memeriksa ringkasan, lokasi, konteks kegiatan dan unggahan yang masih berjalan. Error ditandai setelah percobaan simpan; ringkasan/lokasi mempunyai pesan dekat field. Draf juga memerlukan field minimum tersebut, sehingga bukan autosave formulir kosong.
6. Request create membawa isi di-trim, konteks terpilih, tanggal, jenis, akses, ID foto siap dan flag submit. Tombol nonaktif selama menyimpan/mengunggah. Sukses memperbarui cache, menampilkan toast draf privat atau laporan terkirim dan mengganti URL ke `/berita-acara/[logId]`.
7. Gagal simpan menampilkan toast dan mempertahankan formulir. Tidak ditemukan autosave lokal, pemulihan draft perangkat, atau konfirmasi khusus saat meninggalkan form; draf yang dimaksud adalah draf yang disimpan ke API secara eksplisit.

Sumber: [compose](../../../apps/web/src/features/daily-log/daily-log-compose.tsx), [konstanta dan skema](../../../packages/api/src/modules/daily-log/daily-log.contracts.ts), [pesan kegagalan](../../../apps/web/src/features/daily-log/daily-log-ui.ts).

### 7.4 Menambah dan melepas foto dokumentasi

1. Jika API menyatakan lampiran tersedia, **Tambah** membuka pemilih beberapa JPG/PNG/WebP. UI membatasi jumlah ke `maxImages` dari API (baseline empat) dan memberi toast bila pilihan melebihi sisa slot.
2. Setiap foto langsung mendapat thumbnail lokal dan penanda **Mengunggah…**. Helper memeriksa berkas tidak kosong dan maksimum 10 MiB, memperkecil sisi terpanjang ke 1.600 px, meng-encode JPEG, meminta upload intent, mengunggah ke URL yang diberikan, lalu menyelesaikan upload untuk memperoleh `mediaId`.
3. Sukses membuat foto siap dilampirkan. Gagal menampilkan toast dan thumbnail **Gagal**. Foto gagal tidak dikirim sebagai lampiran; pengguna dapat menghapus thumbnail dan memilih ulang, karena tidak ada tombol retry per foto.
4. Tombol X melepas foto dari daftar form; simpan hanya mengirim ID foto berstatus ready. Selama ada unggahan berjalan, simpan/kirim nonaktif. Bila storage belum tersedia, UI mengganti kontrol foto dengan penjelasan bahwa laporan tetap dapat dikirim tanpa foto.
5. Detail menampilkan foto berukuran penuh dari URL privat; feed menampilkan grid. Tidak ada editor foto atau flow publikasi foto dari halaman ini.

Sumber: [upload dan thumbnail](../../../apps/web/src/features/daily-log/daily-log-compose.tsx), [helper gambar](../../../apps/web/src/utils/image-upload.ts), [render foto](../../../apps/web/src/features/daily-log/daily-log-post.tsx).

### 7.5 Melanjutkan, mengoreksi, dan menghapus draf

1. Buka laporan dari **Milik saya**. Detail draf menunjukkan bahwa draf belum terkirim dan hanya terlihat penulis, dengan **Lanjutkan** dan **Hapus draf**. Aksi sunting pada header muncul jika `canEdit` dari API.
2. **Lanjutkan / Sunting draf** membuka `/berita-acara/tulis?id=…` dengan seluruh data dan lampiran lama. Pengguna memilih simpan draf atau kirim seperti pada flow baru.
3. **Hapus draf** membuka konfirmasi dampak permanen pada draf/foto. **Batal** menutup tanpa request; **Hapus draf** mengirim ID dan versi, menampilkan proses hapus, lalu setelah sukses kembali ke feed dengan toast.
4. Pada laporan terkirim yang `canEdit`, aksi **Koreksi laporan** memakai route edit yang sama. Banner menjelaskan koreksi masuk riwayat dan terlihat pengawas; hanya **Simpan koreksi** ditampilkan. Sukses kembali ke detail dengan toast koreksi tercatat.
5. Detail tidak menyediakan hapus laporan terkirim. Kunci review selesai, kepemilikan, dan konflik versi dapat menghasilkan penolakan API; UI menampilkan pesannya. Versi yang dibaca dikirim sebagai `expectedVersion`, bukan menimpa data tanpa pengecekan.

Sumber: [detail dan hapus draf](../../../apps/web/src/features/daily-log/daily-log-detail.tsx), [edit/koreksi](../../../apps/web/src/features/daily-log/daily-log-compose.tsx).

### 7.6 Review, informasi, tindak lanjut, dan riwayat

1. Detail terkirim menampilkan **Status review**. Jika `canReview`, ketuk untuk sheet pilihan Ditinjau, Perlu tindak lanjut atau Selesai; memilih status langsung menutup sheet dan mengirim mutasi versi. Sukses memperbarui detail/feed dan memberi toast; kegagalan memberi toast sekaligus refresh. UI tidak menawarkan kembali ke Menunggu.
2. **Informasi laporan** membuka sheet status dan reviewer, konteks, jenis, tanggal aktivitas, waktu kirim, koreksi terakhir bila ada, serta tingkat akses. Pengguna dapat menutup tanpa mutasi.
3. Jika `showsInternal`, pengguna melihat utas catatan tindak lanjut pada laporan terkirim; kosong menjadi **Belum ada catatan dari pengawas**. Form catatan hanya muncul jika `canNote`. Isi maksimal 1.000 karakter; tombol kirim nonaktif untuk kosong atau selama request. Sukses membersihkan teks dan memperbarui utas; gagal menampilkan pesan.
4. **Riwayat perubahan** tersedia bila `showsInternal` dan riwayat tidak kosong. Sheet memperlihatkan aktor/waktu dan rincian perubahan: status sebelum → sesudah, koreksi isi/metadata/foto, atau perubahan penanda publikasi. Tidak ada edit/hapus catatan atau audit di UI.
5. **Layak jadi bahan publikasi** hanya muncul bila `canMarkCandidate` dan laporan tidak terbatas. Ketuk untuk mengaktifkan/melepas penanda dengan mutasi versi dan toast. Ini hanya penanda bagi Media; tidak ada teks publik, persetujuan publikasi atau tombol terbit website pada flow Berita Acara saat ini.

Sumber: [review, catatan dan sheet detail](../../../apps/web/src/features/daily-log/daily-log-detail.tsx), [format riwayat](../../../apps/web/src/features/daily-log/daily-log-ui.ts).

### 7.7 Riwayat per gedung

1. Dari konteks gedung pada post atau daftar ringkasan, buka `/berita-acara/gedung/[buildingId]`.
2. Profil memuat nama gedung, jumlah laporan, kejadian, tindak lanjut dan tanggal aktivitas terakhir. Saat memuat angka berupa dash; gagal tersedia **Coba lagi**. Tanpa aktivitas ditampilkan pesan khusus.
3. Pilih **Semua / Kejadian / Tindak lanjut**. Linimasa mengambil laporan berizin gedung itu; tab kedua menambahkan jenis Kejadian, tab ketiga status Perlu tindak lanjut. Pagination, detail post, skeleton/error mengikuti linimasa utama.
4. Hasil kosong menjelaskan belum ada berita acara atau tidak ada laporan pada tab, dan hanya laporan yang boleh dilihat ditampilkan. Filter periode/rentang dari halaman ringkasan tidak otomatis diteruskan pada tautan gedung.

Sumber: [profil gedung](../../../apps/web/src/features/daily-log/daily-log-building.tsx).

### 7.8 Ringkasan pengawasan dan ekspor CSV

1. Pengawas masuk `/berita-acara/ringkasan` dari menu atau kartu desktop. Subtitle menunjukkan cakupan departemen sendiri atau seluruh laporan sesuai `filterOptions`.
2. Pilih periode kepengurusan dan/atau tanggal mulai/akhir; input tanggal saling membatasi. Filter responsif menampilkan field langsung pada layar lebar dan sheet pada mobile, dengan perubahan state yang langsung dipakai query; menutup sheet hanya menutup kontrol.
3. Loading menampilkan skeleton; error menyediakan **Coba lagi**; total nol meminta mengubah periode/tanggal. Hasil berisi total laporan/jumlah penulis, jumlah per status review, per gedung (tautan riwayat dan jumlah tindak lanjut), per jenis dan per departemen bila ada.
4. Tekan **Ekspor rekap CSV**. Bila belum ada total, UI memberi toast informasi tanpa request ekspor; selama ekspor berlangsung klik ulang diabaikan.
5. Sukses mengambil `dailyLog.export` dengan filter yang sama, membuat dan mengunduh CSV UTF-8 bernama `rekap-berita-acara-YYYY-MM-DD.csv`. Kolom: tanggal, jenis/nama konteks, jenis aktivitas, lokasi, ringkasan, penulis, departemen, status review dan terbatas. Uraian, foto dan catatan tidak ikut.
6. Toast melaporkan jumlah laporan, atau bahwa hanya baris pertama diekspor dan filter perlu dipersempit jika `truncated`. Kegagalan menampilkan pesan; tidak ada klaim file berhasil dibuat sebelum respons API diterima.

Sumber: [summary dan download](../../../apps/web/src/features/daily-log/daily-log-summary.tsx), [filter responsif](../../../apps/web/src/components/native/filter.tsx), [serialisasi CSV](../../../apps/web/src/features/daily-log/daily-log-ui.ts).

## 8. Rekonsiliasi Phase 0 dan acceptance target Phase 1 (16 Desember 2026)

- **Ownership:** modul Daily-log menguasai laporan, lampiran, catatan dan audit. Ditmawa menggunakan `readPublishedDailyLogs` dari `daily-log.public.ts`/`daily-log-oversight.ts` melalui Dashboard, bukan mengakses tabel langsung. CMS tidak memiliki workflow publikasi Berita Acara; penanda kandidat bukan persetujuan publikasi.
- **Oversight Ditmawa:** query hanya `SUBMITTED` dan `isRestricted=false` dengan tanggal aktivitas dalam rentang, pagination, konteks, lokasi, ringkasan dan status review. DTO tidak mengirim nama/ID penulis, uraian lengkap, foto atau catatan review; ringkasan bebas teks tetap membutuhkan review privasi. Tidak ada tindakan tulis, review, koreksi, ekspor Ditmawa atau akses detail privat melalui read-model tersebut. FR-LOG-019..022 tetap Pending; istilah `readPublishedDailyLogs` bukan status publikasi website.
- **PM-05 / CF-24 (High) — akses administratif:** `identity-policy.ts:88–114` memberi SUPERADMIN oversight ALL, tetapi bukan hak penulis untuk dedicated SYSTEM_ADMIN; `daily-log.service.ts:153–189` menolak draf milik orang lain, mengizinkan laporan terkirim dalam scope, dan menolak self-review. `berita-acara/guard.ts` mengikuti capability tersebut. `navigation.ts:256–267, 341–359, 507–520` masih menampilkan placeholder dan tidak menyediakan link pengawasan admin aktif. Target: sediakan entry point administratif berdasarkan capability bagi dedicated SYSTEM_ADMIN, sementara menu reguler tetap `Segera hadir` sesuai PM-05. Uji admin membaca/review laporan terkirim, tidak membuat laporan sebagai SR, tidak mengakses draf privat orang lain, tidak self-review; SR/DT reguler tetap sesuai gate. Jangan menambahkan hak reviewer mengubah isi laporan secara sepihak.
- **Lifecycle dan privacy:** D5 dan D6 tetap berlaku; koreksi oleh penulis sebelum SELESAI dengan version check dan audit; laporan terkirim tidak bisa dihapus. Foto bersifat private, URL akses pendek setelah cek visibilitas. Retensi, pencabutan URL yang sudah diterbitkan, dan pengujian media R2 end-to-end belum diverifikasi; tidak menjanjikan hasil penghapusan storage/CDN tanpa uji.
- **FG-CMS-01 / FG07:** publikasi website (FR-LOG-019..022) dan akses penulis DT tetap belum tersedia; tidak mengubah status berdasarkan keberadaan penanda kandidat atau read-model Ditmawa.
- **Bukti:** `daily-log.service.ts`, `daily-log.contracts.ts`, `schema/daily-log.ts`, `daily-log-oversight.ts`, `identity-policy.ts`, route `/berita-acara/*`, `navigation.test.ts`, `daily-log.integration.test.ts`. Source tests dibaca, tidak dijalankan. Tidak ada perubahan code, schema, migration atau environment.
