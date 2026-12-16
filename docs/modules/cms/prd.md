# PRD — Modul CMS Website (P1-02 Landing Page & CMS)

**Modul:** P1-02 Landing Page & CMS — **bagian CMS dan backend saja**
**Baseline sumber diperiksa:** 30 November 2026 (WIB), tab `P1-02 Landing Page & CMS` pada [FR Modul Sistem](https://docs.google.com/spreadsheets/d/1oDqX5oEaxT7wscJVUJHIsRL_y6rlSXeiVOiDTx2hr2Y/edit)
**Status:** implemented dan teruji lokal (CLI + browser lokal dengan data sintetis). Belum UAT, belum migration ke DEV, belum rilis.

**Koreksi 6 Desember 2026:** frontend tetap di repository mandiri
`landing-page-asrama`, terpisah dari workspace RESORA sesuai arahan terbaru pengguna.
Integrasi konten inti dan kontrak Fase 6 dipertahankan melalui API; tidak menambah UI publik
ke sistem utama. Bukti CLI/HTTP sebelumnya tidak dianggap pengujian browser/UAT setelah pemindahan.

> **Baseline lanjutan 9 Desember 2026:** penugasan roadmap P00–P11 menetapkan kegiatan editorial milik CMS (tanpa Events operasional), gedung aktif otomatis, SR aktif roster periode berjalan otomatis melalui Identity, tiga informasi terstruktur, tur foto/shared media, serta YouTube/upload video sebagai pekerjaan berikutnya. Tidak ada editor/toggle publikasi profil SR atau gedung. Bagian keputusan 30 November di bawah dipertahankan sebagai riwayat scope awal; status kode, gap, verifikasi dan keputusan P01 terdapat pada [laporan Fase 0](implementation.md#11-fase-0--audit-dan-baseline-integrasi-9-desember-2026). Belum ada perubahan runtime/schema.

## 1. Batas cakupan (arahan pengguna 30 November 2026)

- Landing page publik dibangun sebagai **layanan dan stack terpisah**. RESORA hanya menjadi **CMS dan sistem backend**: halaman editor di RESORA dan API baca publik yang dikonsumsi landing page.
- FR-WEB-001–018 (tampilan publik) bukan UI RESORA. RESORA memenuhinya dari sisi data: hanya konten `PUBLISHED` yang dikirim, tautan detail berbasis slug, media publik terpisah, dan perubahan publish/unpublish terlihat dalam batas cache API.
- FR-WEB-013 Rejected; tidak ada tautan masuk RESORA dari API.

## 2. Keputusan yang dipakai

| Topik | Keputusan | Sumber |
| --- | --- | --- |
| Editor CMS | Seluruh SR aktif Departemen `MEDIA` (KADEP/SEKDEP/ANGGOTA) dan `SUPERADMIN` sah; tidak ada pemisahan peran penulis/penerbit | Pengguna, 30 Nov 2026 (sebelumnya TBD di PRD §6.4) |
| Kategori | Mengikuti FR; daftar di kode (`cms.contracts.ts`), bukan enum DB, agar bisa disesuaikan dengan landing page tanpa migrasi | Pengguna, 30 Nov 2026 |
| Data publik tahap ini | Konten CMS saja. Profil SR (field TBD), event publik (belum ada flag publik) dan approval konten PX (FR-CMS-012, modul PX belum ada) **ditunda** | Pengguna, 30 Nov 2026 |

Kategori artikel (FR-CMS-002; FR-WEB-002/003/004/007/008): `BERITA`, `PENGUMUMAN` (pengumuman & informasi resmi), `DOKUMENTASI` (dokumentasi kegiatan), `KEHIDUPAN_ASRAMA`, `ORGANISASI_SR`. Bagian `PRESTASI` adalah section khusus tanpa kategori (FR-CMS-011, FR-WEB-016), tanpa integrasi modul Akademik P2.

## 3. Cakupan FR

| FR | Implementasi |
| --- | --- |
| FR-CMS-001 | Menu **CMS Website** (`/cms`) untuk pemegang `canManageCms` |
| FR-CMS-002/003 | Buat konten (bagian, kategori, judul, ringkasan opsional, isi teks, gambar) tersimpan sebagai `DRAFT` |
| FR-CMS-004/005 | Edit, terbitkan, tarik; status `DRAFT` → `PUBLISHED` ⇄ `UNPUBLISHED`. Tidak ada hapus konten |
| FR-CMS-006 | Unggah gambar (JPG/PNG/WebP ≤10 MB, maks 10 per konten, gambar pertama = sampul). "Pilih" = memilih dari perangkat; tidak ada media library (Architecture §10.3) |
| FR-CMS-007 | Pembuat, pengubah terakhir, penerbit dan waktu; riwayat audit |
| FR-CMS-008 | Cari judul/ringkasan, filter jenis dan status, paginasi |
| FR-CMS-009/010 | Pratinjau privat; draft dan gambarnya hanya lewat prosedur terautentikasi dengan signed URL 1 menit |
| FR-CMS-011 | Bagian `PRESTASI` |
| FR-CMS-012 | **Ditunda** — butuh modul PX (aspirasi, berita acara) |

Isi konten adalah teks biasa; paragraf dipisah satu baris kosong. Landing page merender teks ini (jangan menyisipkan sebagai HTML mentah).

## 4. Aturan

- Otorisasi diperiksa ulang secara live di setiap prosedur; menyembunyikan menu bukan kontrol akses.
- Optimistic concurrency: setiap edit/transisi membawa `expectedVersion`; konflik → `CMS_VERSION_CONFLICT`.
- Mengedit konten `PUBLISHED` langsung berlaku di website.
- Editor hanya dapat melampirkan gambar yang ia unggah sendiri atau yang sudah terlampir pada konten tersebut; ID gambar saja tidak memberi akses.
- Gambar publik hanya dibuat untuk gambar yang dirujuk konten `PUBLISHED` (salinan baru di bucket publik); original tetap privat. Gambar yang tidak lagi dirujuk ditarik dan dihapus dari bucket publik; kegagalan hapus tercatat sebagai pending dan dapat disinkronkan ulang dari daftar konten.
- API publik tidak mengirim identitas editor, ID pengguna, draft, atau object key privat (FR-WEB-017).

## 5. TBD / tindak lanjut

- Kontrak integrasi landing page: lihat [kontrak aktual](landing-page-api-contract.md). Filter gabungan, fallback summary pengumuman, timeout/cache konten, dan cache media baru telah diimplementasikan pada Fase 3; kesiapan staging mengikuti laporan Fase 4.
- Penerapan migration `20261130021720_cms_foundation` ke DEV memerlukan persetujuan terpisah.
- Domain kustom bucket publik produksi, target purge cache edge, dan latensi penarikan (PRD §6.4).
- Job periodik untuk sinkronisasi media yang pending (saat ini dipicu setiap mutasi CMS dan tombol **Sinkronkan ulang**).
- Pembersihan objek staging/gambar yatim yang tidak pernah dilampirkan; kebijakan retensi.
- Rate limit API publik di ingress (NPM/Cloudflare).
- Profil SR, event publik, dan FR-CMS-012 menunggu keputusan PM.
- UAT PM serta pemeriksaan keyboard/mobile manual.

## 6. User flow frontend terimplementasi (6 Desember 2026)

Bagian ini adalah inventaris perilaku dari kode frontend `resora-v2`, bukan rancangan baru, pengujian browser/UAT, atau bukti publish ke environment nyata. CMS di sini adalah antarmuka editor RESORA; halaman publik tetap di repository `landing-page-asrama`. Status kebutuhan dan tindak lanjut di atas tidak otomatis berubah karena suatu kontrol ditemukan di kode.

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

   **Pemulihan hasil parsial pada konten baru:** jika create berhasil tetapi publish gagal dari `/cms/new`, URL tetap `/cms/new` karena redirect hanya ada pada sukses publish. ID hasil create tidak dipertahankan sebagai `contentId` editor. Menekan simpan/publish ulang pada layar yang sama dapat membuat draft lain; jalur yang tersedia untuk melanjutkan draft pertama adalah kembali ke daftar, memperbarui bila perlu, lalu membuka draft yang telah tersimpan. Ini temuan statis handler, bukan reproduksi runtime.

6. Tombol simpan/publish/tarik nonaktif selama mutasi atau upload gambar. Pesan kegagalan API yang dikenali meliputi akses, kategori, teks, konten hilang, storage dan gambar. Tidak ada autosave draft; pengguna perlu menyimpan eksplisit.

Sumber: [editor dan urutan save/publish](../../../apps/web/src/features/cms/cms-editor.tsx), [pesan kegagalan](../../../apps/web/src/features/cms/cms-ui.ts).

### 6.3 Mengunggah, menyusun, dan melepas gambar

1. **Tambah gambar** membuka pemilih beberapa berkas JPG/PNG/WebP. Maksimal sepuluh per konten; pilihan berlebih dipotong ke slot tersisa dan menampilkan peringatan.
2. Gambar diperiksa (berkas tidak kosong, tipe didukung, maksimum 10 MiB), diperkecil hingga sisi terpanjang 1.600 px dan di-encode JPEG di perangkat. UI meminta upload intent, mengunggah bytes ke URL yang diberikan, lalu `completeUpload` mengembalikan ID/pratinjau privat.
3. Selama upload, tombol menunjukkan **Mengunggah gambar…** dan aksi utama nonaktif. Sukses menambahkan gambar ke form; kegagalan satu gambar memberi toast, tidak menambah gambar gagal, dan pemrosesan pilihan lain berlanjut.
4. Setiap gambar mempunyai teks alternatif opsional maksimal 200 karakter, thumbnail, **Jadikan sampul**, **Geser ke atas**, **Geser ke bawah**, dan **Lepas gambar**. Gambar pertama adalah sampul; geser awal/akhir nonaktif sesuai posisi. Lepas hanya mengubah daftar lampiran form sampai disimpan, bukan tombol hapus konten.
5. Jika preview URL tidak tersedia, kartu menampilkan **Pratinjau tidak tersedia**. Informasi editor lama dapat menyatakan storage belum dikonfigurasi; kegagalan upload tetap diberitahukan melalui pesan, dan konten dapat disimpan tanpa gambar.
6. UI tidak memiliki media library, crop editor, ataupun pemilihan object storage secara manual. Klaim gambar publik baru berlaku saat publish mengikuti hasil API dan status sinkronisasi; keberhasilan R2 tidak diverifikasi dalam penelusuran statis ini.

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
5. Tidak ada hapus permanen konten, status penjadwalan terbit, pengaturan persetujuan editorial, atau editor publikasi Aspirasi/Berita Acara pada CMS ini. Modul sumber mempunyai flow sendiri; integrasi yang belum disetujui tidak diasumsikan tersedia.

Sumber: [mutasi publikasi dan dialog penarikan](../../../apps/web/src/features/cms/cms-editor.tsx).

### 6.6 Menangani sinkronisasi media dan membaca riwayat

1. Sesudah update/publish/unpublish, bila respons menyatakan `mediaSync` gagal/pending, UI memberi peringatan bahwa status tersimpan tetapi sebagian gambar belum sinkron dan meminta memakai **Sinkronkan ulang** di daftar.
2. Daftar dengan `pendingMediaSync > 0` menampilkan banner jumlah gambar belum selesai diterbitkan/ditarik. Banner menjelaskan tautan langsung gambar yang ditarik masih mungkin diakses sampai sinkron selesai.
3. **Sinkronkan ulang** memanggil `cms.retryMediaSync`, menampilkan proses, lalu memperbarui query. Semua selesai → toast sukses; masih pending → peringatan coba lagi nanti; request gagal → pesan error. Tombol ini bukan penjadwal/background job baru.
4. Panel **Riwayat** editor menampilkan aksi Membuat draft, Mengubah konten, Menerbitkan, Menarik dari website beserta aktor dan waktu WIB. Slug ditampilkan sebagai informasi; tidak ada kontrol ubah slug atau hapus audit.
5. Dampak pada landing page bergantung API publik/cache dan repository terpisah. Flow frontend publik, waktu propagasi aktual, URL media dan keberhasilan deployment tidak diuji oleh dokumentasi ini.

Sumber: [banner dan retry media](../../../apps/web/src/features/cms/cms-list.tsx), [peringatan hasil mutasi dan metadata/audit](../../../apps/web/src/features/cms/cms-editor.tsx).

### 6.7 Penyempurnaan UI/UX editor (9 Desember 2026)

Catatan ini menggantikan detail presentasi pada §6.1–6.6 yang berbeda. Izin, API, status, dan transisi bisnis tidak berubah.

- Enam bagian CMS (Artikel & Prestasi, Kegiatan, Tur Foto, Informasi, Gedung, Senior Resident) tampil sebagai submenu desktop dan baris chip di layar <1200px.
- Semua editor memakai satu bar aksi lengket: status, penanda perubahan belum disimpan, simpan, terbitkan, dan tarik. Penarikan selalu meminta konfirmasi, termasuk Kegiatan, Tur Foto, dan Informasi.
- Keluar dari editor yang belum disimpan (reload, tautan internal, ganti bagian Informasi) meminta konfirmasi. Tombol kembali/maju browser belum dilindungi.
- Tur Foto dan Informasi menonaktifkan **Simpan** bila tidak ada perubahan. Titik fokus foto dapat dipilih dengan klik pada foto atau diketik.
- Daftar Kegiatan berhalaman (20 per halaman); Gedung dan Senior Resident dapat dicari.
- Label status UI: Draft, Terbit, Ditarik.

### 6.8 Galeri Media (9 Desember 2026)

Permintaan user: unggah foto/video sekali, pakai ulang di editor. Menggantikan pernyataan §6.3 butir 6 bahwa tidak ada media library.

- `/cms/gallery`: tab Foto dan Video, unggah banyak file, pratinjau, 24 per halaman. Akses sama dengan CMS lain.
- **Pilih dari Media CMS** menampilkan isi galeri; editor Kegiatan juga dapat memilih video yang sudah diunggah.
- Memakai tabel `cms_media` dan alur unggah yang ada; tanpa migrasi. `cms.listMedia` menerima `kind` (`IMAGE` bawaan, atau `VIDEO`).
- **Hapus media** (`cms.deleteMedia`, dari pratinjau di galeri, dengan dialog konfirmasi): menghapus permanen rendition publik dan file asli privat dari object storage, lalu baris metadata. Tidak bisa dikembalikan.
  - Ditolak (`CMS_MEDIA_IN_USE`) bila media masih dipakai konten (draft atau terbit), tur foto, atau video kegiatan (termasuk poster). Editor harus melepasnya dulu.
  - Baris database dihapus dulu dalam satu transaksi, file di storage sesudah commit (paralel). Bila sebagian file gagal dihapus, galeri tetap bersih dan server mengembalikan `storageFailed` (file yatim di storage, tidak terlihat; pembersihan terjadwal = TBD). Ini menghindari baris yang menunjuk file hilang (thumbnail rusak).
  - Siapa pun dengan akses CMS dapat menghapus media dari galeri, termasuk unggahan editor lain. Belum ada jejak audit penghapusan media (TBD).
- **Pilih & hapus massal** (`cms.deleteMediaMany`, maksimal 50 per permintaan): seperti Google Drive, centang kartu (atau Ctrl/⌘+klik, Shift+klik untuk rentang), lalu Hapus dari bar seleksi; Esc membatalkan pilihan. Seleksi berlaku per halaman dan per jenis (Foto/Video).
  - Satu transaksi: media yang masih dipakai dilewati (dilaporkan `inUse`, tetap terpilih di layar), yang sudah tidak ada dilaporkan `notFound`, sisanya dihapus. Hasil menyertakan `storageFailed` (jumlah file yang gagal dihapus dari storage setelah commit).
- Di luar cakupan (TBD): nama/keterangan media, pencarian, kebijakan retensi, dan audit hapus media.

### 6.9 Hapus konten (14 Desember 2026)

Berlaku untuk artikel, prestasi, dan kegiatan (`cms.deleteContent`, tombol di bar aksi editor).

- **Draft** (belum pernah terbit): dihapus setelah satu dialog konfirmasi.
- **Terbit atau Ditarik**: hapus permanen setelah dua langkah. Editor wajib mengetik `hapus konten` di dialog, lalu menekan tombol hapus. Server menolak (`CMS_DELETE_CONFIRMATION_REQUIRED`) bila frasa tidak sesuai, bukan hanya UI. Konten terbit otomatis ditarik dari website, lalu salinan publik gambarnya dihapus lewat sinkronisasi media.
- Yang ikut terhapus: tautan media, tautan video kegiatan, dan riwayat audit item itu (baris audit terikat ke konten). Foto dan video di Galeri Media **tidak** dihapus dan bisa dipakai ulang.
- Tidak bisa dikembalikan. Versi harus sama dengan versi terbaru (`CMS_VERSION_CONFLICT` bila sudah berubah).
- TBD: jejak audit penghapusan yang bertahan setelah konten hilang, dan waktu propagasi ke landing page.
