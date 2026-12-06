# PRD — Modul CMS Website (P1-02 Landing Page & CMS)

**Modul:** P1-02 Landing Page & CMS — **bagian CMS dan backend saja**
**Baseline sumber diperiksa:** 30 November 2026 (WIB), tab `P1-02 Landing Page & CMS` pada [FR Modul Sistem](https://docs.google.com/spreadsheets/d/1oDqX5oEaxT7wscJVUJHIsRL_y6rlSXeiVOiDTx2hr2Y/edit)
**Status:** implemented dan teruji lokal (CLI + browser lokal dengan data sintetis). Belum UAT, belum migration ke DEV, belum rilis.

**Koreksi 6 Desember 2026:** frontend tetap di repository mandiri
`landing-page-asrama`, terpisah dari workspace RESORA sesuai arahan terbaru pengguna.
Integrasi konten inti dan kontrak Fase 6 dipertahankan melalui API; tidak menambah UI publik
ke sistem utama. Lihat [pemisahan repository](repository-separation.md). Bukti CLI/HTTP
sebelumnya tidak dianggap pengujian browser/UAT setelah pemindahan.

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
