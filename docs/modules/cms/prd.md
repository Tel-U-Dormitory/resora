# PRD — Modul CMS Website (P1-02 Landing Page & CMS)

**Modul:** P1-02 Landing Page & CMS — **bagian CMS dan backend saja**
**Versi:** Revisi 1 — Phase 0 reconciliation, 15 Desember 2026 (WIB).
**Baseline kode:** `Tel-U-Dormitory/resora`, `main@4b8dea71d99b60d250ec24f06856e60656f5c046`.
**Baseline requirement historis:** 30 November 2026 (WIB), tab `P1-02 Landing Page & CMS` pada [FR Modul Sistem](https://docs.google.com/spreadsheets/d/1oDqX5oEaxT7wscJVUJHIsRL_y6rlSXeiVOiDTx2hr2Y/edit)
**Status:** CMS artikel/prestasi, kegiatan editorial, direktori gedung/SR, informasi terstruktur, tur foto, shared media dan video tersedia pada kode. Sembilan operasi API publik berstatus `operational` pada OpenAPI. Laporan implementasi 9 Desember mencatat migrasi DEV dan E2E read-only lokal; verifikasi interaktif tulis, R2 nyata/Range, Human UAT dan rilis production belum terbukti. Phase 0 ini hanya static review, bukan pengulangan pengujian atau pemeriksaan database aktif.

**Koreksi 6 Desember 2026:** frontend tetap di repository mandiri
`landing-page-asrama`, terpisah dari workspace RESORA sesuai arahan terbaru pengguna.
Integrasi konten inti dan kontrak Fase 6 dipertahankan melalui API; tidak menambah UI publik
ke sistem utama. Bukti CLI/HTTP sebelumnya tidak dianggap pengujian browser/UAT setelah pemindahan.

> **Baseline lanjutan 9 Desember 2026:** roadmap P00–P11 menetapkan kegiatan editorial milik CMS (tanpa Events operasional), gedung aktif otomatis, SR aktif roster periode berjalan otomatis melalui Identity, tiga informasi terstruktur, tur foto/shared media, serta YouTube/upload video. Lingkup tersebut sekarang ditemukan pada kode P02–P07; P08–P10 memiliki bukti historis dan keterbatasan pada [laporan implementasi](implementation.md). Tidak ada editor/toggle publikasi profil SR atau gedung. Keputusan 30 November dipertahankan sebagai riwayat scope awal sejauh tidak digantikan keputusan terbaru. Domain yang disepakati: `telkomdormitory.com` untuk landing dan `resora.telkomdormitory.com` untuk aplikasi/API. Deployment domain tidak diverifikasi. [PRD Master](../../prd.md) dan [PRD Identity](../identity/prd.md) mengatur kebijakan lintas modul, termasuk akses administratif SYSTEM_ADMIN.

## 1. Batas cakupan (arahan 30 November 2026, diperluas 9 Desember 2026)

- Landing page publik dibangun sebagai **layanan dan stack terpisah**. RESORA hanya menjadi **CMS dan sistem backend**: halaman editor di RESORA dan API baca publik yang dikonsumsi landing page.
- FR-WEB-001–018 (tampilan publik) bukan UI RESORA. RESORA memenuhi sisi data: konten editorial/section/tur foto hanya jika `PUBLISHED`, direktori berdasarkan eligibility Identity tanpa status editorial, detail berbasis slug, media publik terpisah, dan perubahan publish/unpublish mengikuti cache serta sinkronisasi media. Kesiapan tampilan publik tidak disimpulkan hanya dari backend.
- FR-WEB-013 Rejected; tidak ada tautan masuk RESORA dari API.

## 2. Keputusan yang dipakai

| Topik | Keputusan | Sumber |
| --- | --- | --- |
| Editor CMS | Seluruh SR aktif eligible Departemen `MEDIA` (KADEP/SEKDEP/ANGGOTA) dan pemegang `SUPERADMIN` sah, termasuk dedicated `SYSTEM_ADMIN` tanpa assignment SR; tidak ada pemisahan peran penulis/penerbit. Akses administratif tetap melalui gate sesi, live privilege, version, lifecycle dan audit. | Pengguna, 30 Nov 2026; keputusan full administrative access 15 Des 2026; `identity-policy.ts:canManageCms` |
| Kategori | Mengikuti FR; daftar di kode (`cms.contracts.ts`), bukan enum DB, agar bisa disesuaikan dengan landing page tanpa migrasi | Pengguna, 30 Nov 2026 |
| Data publik tahap ini | Artikel, prestasi, kegiatan editorial CMS, gedung aktif, SR aktif periode berjalan, informasi terstruktur, tur foto dan media kegiatan. Integrasi publikasi konten dari PX (FR-CMS-012) belum tersedia; bukan karena modul PX seluruhnya belum ada. | Pengguna, 30 Nov dan 9 Des 2026; P03–P07 |

Kategori artikel (FR-CMS-002; FR-WEB-002/003/004/007/008): `BERITA`, `PENGUMUMAN` (pengumuman & informasi resmi), `DOKUMENTASI` (dokumentasi kegiatan), `KEHIDUPAN_ASRAMA`, `ORGANISASI_SR`. Bagian `PRESTASI` adalah section khusus tanpa kategori (FR-CMS-011, FR-WEB-016), tanpa integrasi modul Akademik P2.

## 3. Cakupan FR

| FR | Implementasi |
| --- | --- |
| FR-CMS-001 | Menu **CMS Website** (`/cms`) untuk pemegang `canManageCms` |
| FR-CMS-002/003 | Buat konten (bagian, kategori, judul, ringkasan opsional, isi teks, gambar) tersimpan sebagai `DRAFT` |
| FR-CMS-004/005 | Edit, terbitkan, tarik; status `DRAFT` → `PUBLISHED` ⇄ `UNPUBLISHED`. Tidak ada hapus konten |
| FR-CMS-006 | Unggah gambar (JPG/PNG/WebP ≤10 MB, maks 10 per konten, gambar pertama = sampul). Pilih dari perangkat atau shared media picker untuk aset IMAGE terverifikasi; menggantikan pembatasan awal tanpa media library |
| FR-CMS-007 | Pembuat, pengubah terakhir, penerbit dan waktu; riwayat audit |
| FR-CMS-008 | Cari judul/ringkasan, filter jenis dan status, paginasi |
| FR-CMS-009/010 | Pratinjau privat; draft dan gambarnya hanya lewat prosedur terautentikasi dengan signed URL 1 menit |
| FR-CMS-011 | Bagian `PRESTASI` |
| FR-CMS-012 | **Implementation gap** — requirement publikasi PX tetap dipertahankan, tetapi integrasi Aspirasi/Berita Acara dengan CMS belum tersedia. Jangan menerbitkan konten privat PX atau menganggap adanya persetujuan baru. |

Isi konten adalah teks biasa; paragraf dipisah satu baris kosong. Landing page merender teks ini (jangan menyisipkan sebagai HTML mentah).

## 4. Aturan

- Otorisasi diperiksa ulang secara live di setiap prosedur; menyembunyikan menu bukan kontrol akses.
- Optimistic concurrency: setiap edit/transisi membawa `expectedVersion`; konflik → `CMS_VERSION_CONFLICT`.
- Mengedit konten `PUBLISHED` langsung berlaku di website.
- Editor CMS yang terotorisasi dapat memakai ulang aset CMS terverifikasi lintas editor dan consumer melalui shared media picker (P05). ID media tidak memberikan akses tanpa izin CMS; upload intent tetap terikat uploader. Slot gambar/poster wajib hanya menerima `IMAGE`; picker sudah memfilter IMAGE, tetapi validasi beberapa mutation masih hanya memeriksa keberadaan ID (CF-12, lihat §8).
- Rendition publik hanya dibuat untuk aset yang dirujuk publikasi `PUBLISHED` (artikel/prestasi/kegiatan, tur foto, video dan poster kegiatan). Original tetap privat. Sinkronisasi menghitung seluruh consumer; menarik satu publikasi tidak menghapus rendition yang masih dirujuk publikasi lain. Setelah referensi publik terakhir hilang, rendition dipensiunkan dan dihapus; kegagalan menjadi pending/retry. YouTube bukan objek R2. Status DB tersimpan tidak berarti seluruh media sudah siap. Cache eksternal/salinan pihak lain tidak dapat dijamin langsung hilang.
- API publik tidak mengirim identitas editor, ID pengguna, draft, atau object key privat (FR-WEB-017).

## 5. TBD / tindak lanjut

- Kontrak canonical: [OpenAPI](../../../packages/api/src/modules/cms/public-api.openapi.json), prefix `/api/v1/public/cms`. [Kontrak core](landing-page-api-contract.md) dan [kontrak Fase 6](landing-page-phase6-api-contract.md) adalah referensi teknis/historis yang perlu diselaraskan pada P0.3. Metadata OpenAPI masih menyebut planned meski sembilan operasi ditandai operational; rekonsiliasi metadata tidak mengubah kontrak bisnis.
- Laporan P09 (§19.4) mencatat 49/49 migration DEV terpasang pada 9 Desember dengan otorisasi pengguna. Status terkini DEV/production tidak diperiksa; migrasi baru/ulang tetap membutuhkan persetujuan.
- Domain kustom bucket publik produksi, target purge cache edge, dan latensi penarikan (PRD §6.4).
- Job periodik untuk sinkronisasi media yang pending (saat ini dipicu setiap mutasi CMS dan tombol **Sinkronkan ulang**).
- Pembersihan objek staging/gambar yatim yang tidak pernah dilampirkan; kebijakan retensi.
- Rate limit API publik dan kebijakan cache/purge pada ingress aktif (target Coolify/Traefik + Cloudflare); konfigurasi live belum diperiksa.
- FR-CMS-012 masih gap integrasi PX. Profil SR dan kegiatan editorial sudah ada. Kebijakan overlap periode SR saat ini deterministik dengan warning; flag `isCurrent` eksklusif belum disetujui. Konfirmasi privasi direktori publik dan UAT stakeholder tetap diperlukan.
- Validasi codec, faststart, durasi MP4 yang tidak terbaca serta enforcement mediaKind pada slot gambar/poster: CF-11/CF-12 (Phase 1).
- Uji nyata HTTP Range `206`/`416`, integritas byte, playback/seeking MP4 dan YouTube, shared media publish/withdrawal R2; tidak ada HLS/DASH/transcoding yang diaktifkan pada V1.
- UAT PM serta pemeriksaan keyboard/mobile manual.

## 6. User flow frontend terimplementasi (6 Desember 2026)

Bagian ini mempertahankan snapshot flow frontend `resora-v2` per 6 Desember 2026, dengan anotasi Phase 0 terhadap kode `main@4b8dea7`. CMS di sini adalah antarmuka editor RESORA; halaman publik tetap di repository `landing-page-asrama`. Penelusuran statis bukan UAT atau bukti publish ke environment nyata. Flow tambahan setelah snapshot tercatat di §7. Design System mengikuti baseline v2 (Plus Jakarta Sans, breakpoint shell 1200px) dan temuan rekonsiliasi token PM-03.

### 6.1 Masuk CMS dan menelusuri konten

1. Editor membuka `/cms`. Route daftar, `/cms/new` dan `/cms/[contentId]` memeriksa sesi, kewajiban ganti password dan `canManageCms`. Tanpa sesi menuju `/login?reason=session`, wajib ganti password menuju `/change-password`, tanpa izin menuju `/dashboard`. ID edit dengan format bukan UUID menghasilkan not found.
2. Daftar mengambil `cms.list` dan menampilkan 20 konten per halaman, judul, jenis, status serta waktu terbit/diubah. Ketuk baris membuka editor konten itu. **Tulis konten** membuka `/cms/new`; aksi **Perbarui daftar konten** menginvalidasi query CMS.
3. Ketik judul/ringkasan (maksimal 160 karakter, di-trim dan di-debounce); pilih chip status **Semua / Draft / Terbit / Ditarik**. Perubahan pencarian/status mengembalikan halaman ke halaman pertama.
4. **Filter jenis konten** membuka sheet berisi semua kategori artikel dan Prestasi. Mengganti pilihan langsung memperbarui state filter dan kembali ke halaman pertama; **Terapkan** hanya menutup sheet, tidak mempunyai tahap draft filter terpisah. Menutup sheet tidak membatalkan pilihan yang sudah berubah. **Reset** menghapus jenis, status dan pencarian serta menutup sheet.
5. Bila total >20, gunakan halaman sebelumnya/berikutnya; tombol di batas awal/akhir nonaktif. Loading menampilkan skeleton; error menyediakan **Coba lagi**. Empty state dibedakan antara **Belum ada konten** dan **Tidak ada konten yang cocok**, dengan **Hapus filter** pada hasil kosong terfilter.

Sumber: [route daftar](../../../apps/web/src/app/(authenticated)/cms/page.tsx), [gate editor](../../../apps/web/src/app/(authenticated)/cms/[contentId]/page.tsx), [daftar dan filter](../../../apps/web/src/features/cms/cms-list.tsx).

### 6.2 Membuat artikel dan prestasi

1. Pada `/cms/new`, form diawali Bagian **Artikel**, kategori **Berita**, teks/gambar kosong dan status Draft. Pilih Bagian **Prestasi mahasiswa** untuk menyembunyikan kategori; payload kategori menjadi `null`. Kembali ke Artikel mengembalikan kategori yang tersedia atau Berita.
2. Untuk Artikel, pilih Berita, Pengumuman, Dokumentasi, Kehidupan asrama, atau Organisasi SR. Prestasi disusun langsung di CMS; UI mengingatkan agar tidak mengunggah bukti internal/data pribadi untuk publik.
3. Isi judul 3–200 karakter, ringkasan opsional maksimal 400 karakter dan isi wajib maksimal 50.000 karakter. Isi berupa teks biasa; satu baris kosong memisahkan paragraf. Tidak tersedia rich-text/HTML editor, direktori prestasi otomatis, atau pemilih data dari modul akademik.
4. **Simpan draft** melakukan validasi lokal judul, isi dan kategori. Kegagalan menampilkan toast dan mengembalikan tab ke **Tulis**; request belum dibuat. Sukses `cms.create` menampilkan **Draft disimpan**, memperbarui query dan mengganti URL menjadi `/cms/[contentId]`.
5. **Simpan & terbitkan** pada form yang berubah menjalankan penyimpanan dahulu, baru publish menggunakan ID/versi hasil simpan. Ini dua langkah request: bila tahap publish gagal sesudah save sukses, draft dapat sudah tersimpan; UI memberi pesan kegagalan publish dan tidak mengklaim terbit.

   **Pemulihan hasil parsial pada konten baru (P02, menggantikan temuan CMS-01 lama):** `persistEditorDraft`/`publishEditorDraft` menyimpan target ID dan versi hasil create dalam state `createdTarget`. Jika publish gagal, pesan `PublishAfterCreateError` menjelaskan draft telah tersimpan dan dapat diterbitkan ulang tanpa create kedua selama editor tetap terbuka. Redirect detail terjadi saat sukses. Jika reload/keluar, buka draft dari daftar; tidak ada jaminan draft lokal bertahan. Perbaikan terdeteksi di source dan dilaporkan memiliki regression test P02; tidak diuji ulang di Phase 0.

6. Tombol simpan/publish/tarik nonaktif selama mutasi atau upload gambar. Pesan kegagalan API yang dikenali meliputi akses, kategori, teks, konten hilang, storage dan gambar. Tidak ada autosave draft; pengguna perlu menyimpan eksplisit.

Sumber: [editor dan urutan save/publish](../../../apps/web/src/features/cms/cms-editor.tsx), [pesan kegagalan](../../../apps/web/src/features/cms/cms-ui.ts).

### 6.3 Mengunggah, menyusun, dan melepas gambar

1. **Tambah gambar** membuka pemilih beberapa berkas JPG/PNG/WebP. Maksimal sepuluh per konten; pilihan berlebih dipotong ke slot tersisa dan menampilkan peringatan.
2. Gambar diperiksa (berkas tidak kosong, tipe didukung, maksimum 10 MiB), diperkecil hingga sisi terpanjang 1.600 px dan di-encode JPEG di perangkat. UI meminta upload intent, mengunggah bytes ke URL yang diberikan, lalu `completeUpload` mengembalikan ID/pratinjau privat.
3. Selama upload, tombol menunjukkan **Mengunggah gambar…** dan aksi utama nonaktif. Sukses menambahkan gambar ke form; kegagalan satu gambar memberi toast, tidak menambah gambar gagal, dan pemrosesan pilihan lain berlanjut.
4. Setiap gambar mempunyai teks alternatif opsional maksimal 200 karakter, thumbnail, **Jadikan sampul**, **Geser ke atas**, **Geser ke bawah**, dan **Lepas gambar**. Gambar pertama adalah sampul; geser awal/akhir nonaktif sesuai posisi. Lepas hanya mengubah daftar lampiran form sampai disimpan, bukan tombol hapus konten.
5. Jika preview URL tidak tersedia, kartu menampilkan **Pratinjau tidak tersedia**. Informasi editor lama dapat menyatakan storage belum dikonfigurasi; kegagalan upload tetap diberitahukan melalui pesan, dan konten dapat disimpan tanpa gambar.
6. Shared media picker (`CmsMediaPickerSheet`, `cms.listMedia`) tersedia untuk memilih kembali gambar CMS terverifikasi, termasuk aset editor lain yang berwenang. Preview signed URL privat. Tidak ada crop editor atau pemilihan bucket/object key secara manual. Klaim gambar publik baru berlaku saat publish mengikuti hasil API dan status sinkronisasi; keberhasilan R2 tidak diverifikasi dalam penelusuran statis ini.

Sumber: [upload, daftar gambar dan urutan](../../../apps/web/src/features/cms/cms-editor.tsx), [helper pemrosesan](../../../apps/web/src/utils/image-upload.ts).

### 6.4 Pratinjau dan menyunting konten yang sudah ada

1. Ketuk baris daftar untuk `/cms/[contentId]`. Loading menampilkan **Memuat konten…**; kegagalan menampilkan pesan dan tautan **Kembali ke daftar konten** (tidak ada tombol retry detail khusus).
2. Data API mengisi field, urutan gambar, teks alternatif, status, slug, pembuat/pengubah/penerbit dan riwayat. Tab **Tulis** mengedit; **Pratinjau** merender jenis, judul, ringkasan, gambar pertama dan paragraf dari state lokal, termasuk perubahan belum disimpan. Ini preview privat di editor, bukan pembukaan website publik.
3. Perubahan dibandingkan dengan baseline menghasilkan indikator **Perubahan belum disimpan**. **Simpan perubahan** nonaktif jika konten lama tidak berubah. Pada perubahan valid, request update membawa `expectedVersion`; sukses memberi toast dan memperbarui query.
4. Konten `PUBLISHED` menampilkan peringatan bahwa perubahan disimpan langsung terlihat publik; tombol publish tidak ditampilkan, sehingga **Simpan perubahan** menjadi aksi utamanya.
5. Untuk perubahan belum disimpan, listener `beforeunload` meminta konfirmasi browser saat reload/keluar dokumen. Kode tidak memasang konfirmasi khusus pada tautan internal **Daftar konten** dan tidak menyimpan salinan draft lokal; jangan menganggap semua perpindahan route terlindungi.
6. Konflik versi menampilkan pesan bahwa orang lain sudah mengubah konten dan meminta muat ulang; tidak ada merge/retry otomatis dalam editor. Ketika data dengan versi server baru tiba, effect editor mengisi kembali draft dan baseline berdasarkan versi itu; penelusuran ini tidak menjanjikan pemulihan edit lokal terhadap refetch tersebut.

Sumber: [editor, preview, baseline dan beforeunload](../../../apps/web/src/features/cms/cms-editor.tsx), [format paragraf/error konflik](../../../apps/web/src/features/cms/cms-ui.ts).

### 6.5 Menerbitkan, menarik dan menerbitkan ulang

1. Pada status Draft atau Ditarik, pilih **Terbitkan**, atau **Simpan & terbitkan** bila ada edit. Handler memvalidasi dan menyimpan perubahan bila perlu, lalu `cms.publish` memakai versi yang baru didapat. Tidak ada pemeriksa kedua atau dialog publish tambahan dalam CMS ini.
2. Sukses menampilkan **Konten diterbitkan ke website**, memperbarui status/query dan metadata. Gagal menampilkan pesan; konflik/transition invalid meminta pengguna memuat ulang.
3. Pada konten terbit, **Tarik dari website** membuka dialog yang menjelaskan konten/gambar berhenti tampil dan salinan pihak lain tidak dapat ditarik. **Batal** menutup tanpa mutasi; konfirmasi mengirim `cms.unpublish` dengan versi saat ini.
4. Selama penarikan, tombol menampilkan proses. Sukses menutup dialog, memberi toast dan memperbarui query; gagal juga menutup dialog lalu memberi toast. Status Ditarik dapat diterbitkan lagi dari editor.
5. Tidak ada hapus permanen konten artikel/prestasi, status penjadwalan terbit, pengaturan persetujuan editorial, atau editor publikasi Aspirasi/Berita Acara pada CMS ini. Modul sumber mempunyai flow sendiri; FR-CMS-012 tetap requirement dengan integrasi belum tersedia.

Sumber: [mutasi publikasi dan dialog penarikan](../../../apps/web/src/features/cms/cms-editor.tsx).

### 6.6 Menangani sinkronisasi media dan membaca riwayat

1. Sesudah update/publish/unpublish, bila respons menyatakan `mediaSync` gagal/pending, UI memberi peringatan bahwa status tersimpan tetapi sebagian gambar belum sinkron dan meminta memakai **Sinkronkan ulang** di daftar.
2. Daftar dengan `pendingMediaSync > 0` menampilkan banner jumlah gambar belum selesai diterbitkan/ditarik. Banner menjelaskan tautan langsung gambar yang ditarik masih mungkin diakses sampai sinkron selesai.
3. **Sinkronkan ulang** memanggil `cms.retryMediaSync`, menampilkan proses, lalu memperbarui query. Semua selesai → toast sukses; masih pending → peringatan coba lagi nanti; request gagal → pesan error. Tombol ini bukan penjadwal/background job baru.
4. Panel **Riwayat** editor menampilkan aksi Membuat draft, Mengubah konten, Menerbitkan, Menarik dari website beserta aktor dan waktu WIB. Slug ditampilkan sebagai informasi; tidak ada kontrol ubah slug atau hapus audit.
5. Dampak pada landing page bergantung API publik/cache dan repository terpisah. Flow frontend publik, waktu propagasi aktual, URL media dan keberhasilan deployment tidak diuji oleh dokumentasi ini.

Sumber: [banner dan retry media](../../../apps/web/src/features/cms/cms-list.tsx), [peringatan hasil mutasi dan metadata/audit](../../../apps/web/src/features/cms/cms-editor.tsx).


## 7. Flow tambahan terimplementasi — integrasi CMS/landing (Phase 0, 15 Desember 2026)

Bagian ini melengkapi §6 tanpa menghapus flow lama. Baseline adalah kode RESORA `main@4b8dea7` dan laporan P03–P10 bertanggal 9 Desember. Repository landing tidak diaudit ulang pada sesi ini; status consumer berasal dari laporan historis, bukan hasil runtime baru.

### 7.1 Direktori gedung dan SR — Identity-owned

- `/cms/buildings`: editor melihat daftar gedung aktif, mengelola metadata pelengkap `campusCode`, `officialName`, `sortOrder`; versi dan audit berlaku. Tidak membuat/menghapus gedung Identity atau mengubah keaktifan dari CMS. Gedung aktif tanpa metadata tetap muncul dengan fallback yang sesuai, termasuk gedung tanpa SR. Klasifikasi Putra/Putri mengikuti Identity.
- `/cms/senior-residents`: pratinjau direktori SR publik, bukan editor profil dan bukan toggle publish/unpublish. Identity memilih periode berjalan berdasarkan kalender Asia/Jakarta inklusif; 0 periode menghasilkan roster kosong, overlap memakai start DESC, end DESC, id ASC dan warning. Tidak menambah flag periode eksklusif tanpa keputusan PM.
- Hanya SR aktif eligible pada roster periode terpilih yang masuk direktori. Slug `sr-<12hex>` berasal dari hash internal userId yang dipisahkan domain, bukan NIM/ID mentah. Slug gedung `gedung-<kode-normalized>`. Allowlist setiap item SR: `slug`, `name`, `role`, `buildingSlug`, `buildingName`, `periodLabel`; filter gedung opsional. Nama/role/gedung merupakan informasi publik yang disetujui scope, bukan data anonim. Tidak mengekspos NIM, email, nomor kontak, userId, kamar atau absensi.
- CMS menggunakan public interface Identity (`getActiveBuildings`, `getPublicCurrentSrRoster`) dan metadata milik CMS sendiri. Tidak membaca langsung tabel Identity atau menduplikasi roster.

Sumber: `cms-directory.ts`, `identity.public.ts`, `cms-buildings.tsx`, `cms-senior-residents.tsx`.

### 7.2 Informasi terstruktur

- `/cms/pages`: tiga section tetap `dorm-life`, `sr-organization`, `sr-roles`; editor intro dan item terurut, preview, simpan, terbitkan dan tarik per section. Tidak ada page builder bebas. Plain text; gunakan version dan audit, tidak ada publikasi otomatis dari modul lain.
- Public `pages/asrama` memproyeksikan `dorm-life` dan `sr-organization`, `pages/senior-resident` memproyeksikan `sr-roles`; hanya section PUBLISHED, urutan kanonik, 404 jika tak ada section terbit. Bootstrap 3 section tidak menimpa edit; eksekusi bukan otomatis.

Sumber: `cms-structured-pages.ts`, `cms-structured-pages.tsx`.

### 7.3 Photo tour / shared media

- `/cms/photo-tour`: editor `aerial` dan `closeUps`, unggah/pilih IMAGE dari CMS, isi judul/narasi/alt/fokus, urutkan item, simpan draft, terbitkan/tarik. Draft boleh belum lengkap; publish dan edit terbit harus memenuhi minimum 3 aerial dan 2 closeUps serta validasi metadata. Fokus pada koordinat persentase 0–100. API 404 jika belum terbit atau rendition publik tidak memenuhi minimum; jangan mengganti minimum dengan 4/4 semata untuk consumer.
- Shared picker menggunakan `cms.listMedia` dengan preview privat; referensi publik lintas artikel, kegiatan, photo tour, video/poster dihitung bersama. Bootstrap 8 aset tur foto bersifat idempotent dan tidak otomatis dijalankan pada R2/DB aktif.

Sumber: `cms-photo-tour.ts`, `cms-photo-tour.tsx`, `cms-media-picker.tsx`, `cms-media-sync.ts`.

### 7.4 Kegiatan editorial dan video

- `/cms/events` menampilkan kegiatan editorial terpisah dari artikel/prestasi. `/cms/events/new` dan `/cms/events/[contentId]`: isi judul, ringkasan/deskripsi, waktu kegiatan WIB, pilih/unggah dan urutkan foto, gambar pertama sampul, video opsional, preview, simpan draft, publish/unpublish/republish dengan version dan audit. Retry publish mengikuti target draft yang telah tersimpan sebagaimana §6.2. Kegiatan tidak mengambil roster, tiket, peserta, absensi, lokasi atau jadwal operasional modul Events.
- Editor dapat mengisi URL YouTube yang dinormalisasi ke ID 11 karakter melalui allowlist host HTTPS, atau unggah MP4 ke bucket privat via presigned PUT 300 detik. Judul/caption video, reorder dan lepas lampiran. Media detail publik bertipe `IMAGE`, `YOUTUBE_VIDEO`, `UPLOADED_VIDEO`; YouTube tidak menyimpan video di R2. Frontend landing ditargetkan click-to-load `youtube-nocookie.com`, tanpa autoplay.
- Batas PM 9 Desember: MP4 H.264 + AAC, faststart, maksimum 100 MiB (100 × 1024 × 1024 bytes), maksimum 300 detik, maksimum 3 video per kegiatan. V1 `HTTP_RANGE` (progressive MP4, bukan adaptive bitrate); HLS/DASH hanya cadangan kontrak dan tidak operational. Tidak ada transcoding dalam proses aplikasi, video di luar kegiatan tidak diperlukan.
- Implementasi server membaca maksimum 64 KiB head untuk memeriksa ukuran, `ftyp`/brand dan durasi `mvhd` jika terbaca. Codec tidak diverifikasi, `faststart=false` dan `durationSeconds=null` tidak otomatis ditolak. Ini bukan perubahan batas PM; CF-11 mencatat gap enforcement. Video tersimpan dengan width/height 0 bila belum diketahui, sehingga dimensi bukan bukti resolusi/codec. Playback via URL publik R2, bukan streaming melalui proses aplikasi. Uji 206/416 nyata masih wajib.

Sumber: `cms-activities.tsx`, `cms-activities.ts`, `cms-video.ts`, `cms.contracts.ts`.

### 7.5 Kontrak publik dan status verifikasi

Base canonical `/api/v1/public/cms`; GET anonim read-only, DTO allowlist. `taxonomy` cache `public, max-age=60, stale-while-revalidate=60`; delapan operasi data lainnya `no-store`. CORS wildcard untuk read-only tanpa credentials. Legacy `/api/public/cms` dipertahankan untuk kompatibilitas core; gunakan prefix canonical untuk semua integrasi baru. Jangan menganggap legacy alias mencakup semua directory/Swagger. Endpoint dokumentasi OpenAPI/Swagger bukan bagian sembilan operasi bisnis.

| GET relatif | Perilaku |
| --- | --- |
| `/taxonomy` | Section/kategori editorial |
| `/contents` | Artikel/prestasi, filter dan pagination; tidak mencampur EVENT |
| `/contents/{slug}` | Detail terbit, 404 untuk draft/unpublished/missing |
| `/events` | Kegiatan editorial terbit, startsAt DESC/slug ASC, pageSize 1–50 (default 12) |
| `/events/{slug}` | Detail dengan deskripsi, cover dan media diskriminatif |
| `/buildings` | Semua gedung aktif, metadata pelengkap |
| `/senior-residents` | Direktori SR aktif periode berjalan, filter gedung |
| `/pages/{slug}` | Section terstruktur terbit |
| `/photo-tours/asrama` | Tur foto terbit yang memenuhi minimum rendition |

Sembilan operasi ditemukan di source dan `x-implementation-status: operational` pada canonical OpenAPI. Prefix lama di dokumen Fase 6 bersifat historis. Tabel schema CMS kini 14 (6 core, 2 metadata gedung, 3 tur foto, 2 informasi terstruktur, 1 video kegiatan). Detail data model tetap milik dokumen teknis.

P09/P10 melaporkan pengujian lokal read-only, migration DEV saat itu, route admin tanpa sesi ditolak, dan unit test. P10 melaporkan 51 pass/1 skip CMS suite dan 39 pass landing suite; bukan hasil test baru. Belum diverifikasi pada audit ini: database aktif, release/production, write flow browser, Postgres integration dengan DB test terotorisasi, R2 nyata, cache/CDN withdrawal, playback YouTube dan HTTP Range, Human UAT. Jangan menjalankan mutasi DB/R2 atau bootstrap tanpa otorisasi. P0.3 merekonsiliasi laporan teknis, kontrak dan local-development; P0.5 memeriksa kesesuaian indeks route dan kontrak lintas dokumen.

## 8. Register ketidaksesuaian kode dan acceptance Phase 1

| ID | Bukti dan kondisi aktual | Target/acceptance |
| --- | --- | --- |
| CF-11 | `cms-video.ts:153–225` hanya memeriksa head MP4, menolak durasi >300 bila diketahui; `cms-activities.ts:404–470` menyimpan hasil tanpa menolak faststart=false/durasi null atau memeriksa codec. | Pertahankan batas PM: validasi server H.264/AAC, faststart dan durasi ≤300 detik sebelum aset menjadi attachable/publishable; unknown/unverified tidak dianggap lolos. Gunakan pembacaan/inspeksi terbatas atau worker terisolasi yang disetujui, bukan buffering/transcoding file penuh dalam proses aplikasi. Uji file valid, codec salah, durasi berlebih/tidak diketahui, moov terlambat dan file rusak. |
| CF-12 | `cms.service.ts:89–109`, `cms-activities.ts:184–247`, `cms-photo-tour.ts:235–253` memeriksa keberadaan ID gambar/poster tetapi tidak mediaKind, sementara `cms.listMedia` memfilter IMAGE dan upload video memerlukan VIDEO. FK ke `cms_media` tidak membatasi jenis. | Semua mutation lampiran gambar (termasuk cover/poster/tur foto) memvalidasi IMAGE pada server; video upload harus VIDEO. Tolak mismatch secara atomik meski request tidak berasal dari picker; pertahankan shared reuse yang sah. Audit data existing tanpa menghapus otomatis. |
| CMS-04 (existing) | Editor mengisi ulang state saat versi server baru; beforeunload bukan proteksi seluruh navigasi internal. | Catat keterbatasan existing; evaluasi pemulihan draft/peringatan kehilangan edit, tanpa menganggap autosave sebagai requirement baru. |
| CMS-05 (existing) | Status DB dan kesiapan storage/rendition berbeda. | Pertahankan warning/retry; verifikasi withdrawal pada referensi terakhir, kegagalan copy/delete dan pemulihan pada environment terotorisasi. |
| FG-CMS-01 | FR-CMS-012 belum memiliki jalur publikasi PX. | Pertahankan requirement; rancang kontrak izin/publikasi eksplisit sebelum mengintegrasikan konten sensitif. |

CF-11 dan CF-12 adalah temuan statis, bukan bukti exploit atau kegagalan playback yang telah direproduksi. Prioritas rekomendasi High untuk compliance video dan integritas tipe media. CMS-01 (duplicate draft) telah ditangani di kode P02; CMS-02/03 (shared picker/reference collectors) sudah tersedia pada kode, verifikasi R2 nyata tetap terbuka. Tidak ada perubahan source code, schema, migration, storage atau permission pada Phase 0.
