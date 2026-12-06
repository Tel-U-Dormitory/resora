# Fase 6 — kontrak berdasarkan kebutuhan frontend

> Koreksi repository: lokasi apps/landing dan command pnpm --filter landing pada laporan
> ini merupakan snapshot sebelum pemisahan. Source frontend kini di landing-page-asrama.
> Gunakan [laporan pemisahan](repository-separation.md) untuk lokasi dan command terbaru;
> hasil tes snapshot ini tidak otomatis menjadi bukti pengujian setelah pemindahan.

Tanggal: 6 Desember 2026. Branch: feat/cms-landing-page-integration, resora-v2.
**Kontrak frontend: DONE. Implementasi backend dan integrasi runtime: belum selesai.**

Pengguna mengarahkan agar kontrak API mengikuti landing page, kontrak frontend yang belum
tersedia dibuat, dan backend menyesuaikan. Dokumen kanoniknya adalah
[kontrak API Fase 6](landing-page-phase6-api-contract.md), dengan
[OpenAPI 3.1](https://github.com/Tel-U-Dormitory/landing-page-asrama/blob/feat/cms-landing-page-integration/docs/phase6-public-api.openapi.json).
Dokumen ini menggantikan usulan checkpoint inspeksi sebelumnya; tidak lagi menunda bentuk
kontrak transport untuk menunggu keputusan backend. Policy publikasi/eligibility tetap
harus dipenuhi sebelum BE membuka data ke internet.

## Kondisi awal dan hasil inspeksi

- Event sudah memiliki model PublicEvent, list/detail dan kartu beranda. Source production
  masih kosong; tidak ada public API. Event internal memiliki roster/presensi dan status
  PUBLISHED/VISIBLE yang bukan persetujuan internet.
- SR sudah memiliki model tepat enam field, avatar inisial, filter gedung dan mapper fixture.
  Belum ada kontrak API/slug publik/persetujuan publik. Backend memiliki periode kalender
  inklusif Asia/Jakarta yang lebih tepat daripada Date + 24 jam pada fixture.
- Katalog frontend memuat 18 gedung beserta kode kampus, nama resmi dan kelompok;
  database hanya menyimpan kode/nama/status. Kontrak dua field tidak cukup untuk explorer.
- Konten halaman memakai tiga kelompok intro/kartu: dormLife, srOrganization dan srRoles.
  Belum ada kontrak slot; kategori artikel tidak otomatis bisa menggantikannya.
- Tur foto sudah ada sebagai aerial/closeUps. Komponen hero mengakses aerial[0], aerial[2]
  dan closeUps[1]; kontrak perlu minimal 3/2 foto atau adaptasi komponen terlebih dahulu.

## Perubahan dan alasan

- apps/landing/docs/phase6-public-api.openapi.json: spesifikasi GET enam pola endpoint,
  query, schema, nullability, response/error dan cache, untuk implementer backend.
- apps/landing/src/features/public-content/phase6-contracts.ts: DTO list/detail event,
  SR, katalog lengkap, fixed page slots dan photo tour; memakai model view existing.
  Mapper eksplisit menjaga allowlist, nullable text dan urutan foto tanpa menyebarkan
  object internal. Ini bukan validator runtime atau implementasi HTTP client.
- phase6-contracts.test.ts: kesesuaian path/schema reference, pemetaan DTO ke konsumen,
  field privat tidak ikut diproyeksikan, seluruh katalog existing, slot dan foto existing.
- Kontrak kanonik baru berisi request/response contoh, mapping aktual, error behavior,
  pagination, privacy, media dan urutan implementasi. README/index kontrak diperbarui.

Tidak menambah dependency/env/migration, tidak mengubah UI/rendering aktif, tidak mengubah
repository asal, tidak menulis DB/R2, dan tidak menghubungkan halaman ke endpoint yang belum ada.

## Status per domain

| Domain | Kontrak | Backend | Frontend | Testing | Status |
| --- | --- | --- | --- | --- | --- |
| Event | DONE, list paginated/detail | Belum ada API publik | DTO/mapper siap, runtime masih existing | Contract tests PASS | IN PROGRESS |
| Profil SR | DONE, enam field/filter | Belum ada API publik | DTO/allowlist siap, runtime masih existing | Contract tests PASS | IN PROGRESS |
| Gedung | DONE, metadata explorer lengkap | API/metadata lengkap belum ada | DTO dua konsumen siap | Katalog 18 gedung terpetakan | IN PROGRESS |
| Konten halaman | DONE, dua slug/tiga fixed slots | Belum ada model/endpoint halaman | DTO dan mapping InfoGrid siap | Slot/null text teruji | IN PROGRESS |
| Photo tour | DONE, dua kelompok foto | Belum ada pengelolaan/endpoint tur | DTO dan mapping Photo siap | Urutan/focus/indeks hero teruji | IN PROGRESS |

Status DONE kontrak berarti kebutuhan konsumen sudah tertulis, bukan API sudah berfungsi.
Seluruh Fase 6 tetap IN PROGRESS sampai backend, adapter dan integration tests selesai.

## Verifikasi

Dari apps/landing:

```sh
bun --no-env-file test
bun ./node_modules/typescript/bin/tsc --noEmit
bun ./node_modules/eslint/bin/eslint.js .
```

Hasil: 32 tests PASS, 0 FAIL, 192 assertions; typecheck dan ESLint exit 0.
Enam di antaranya test baru khusus kontrak Fase 6. Build `pnpm --filter landing exec next build`
dengan Node 24 pada PATH juga PASS (log lokal di .private/cms-container/phase6-landing-build.log).
JSON Schema Draft 2020-12 diperiksa memakai jsonschema yang sudah tersedia di host:
14 schema valid secara struktur; 7 contoh payload valid diterima dan 9 contoh invalid
(PII ekstra, timestamp tanpa zona/waktu, field wajib hilang, slot salah, foto kurang,
focus invalid dan URL gambar bertoken) ditolak. Ini validasi schema/contoh, bukan pengujian
endpoint backend atau sertifikasi penuh dokumen OpenAPI dengan validator terpisah.
git diff --check dan Biome index dokumentasi PASS. Tidak memakai browser/screenshot
atau mengklaim UAT visual.

## Pekerjaan berikutnya

1. Implementasikan per domain mengikuti kontrak konsumen; jangan ubah core CMS stabil.
2. Tetapkan explicit public opt-in/editor policy event dan profil SR, default privat,
   sumber nama publik/jabatan/periode serta kelayakan kegiatan selesai/diarsipkan.
   Keputusan ini dipisahkan dari bentuk payload frontend yang kini sudah siap.
3. Backend menyediakan metadata gedung lengkap, seluruh gedung terlepas dari profil;
   konten halaman terstruktur berdasarkan slot, tur foto hanya public rendition.
4. Tambahkan runtime DTO validation, adapter server-only dan wiring existing components;
   perluas EventRepository/list page agar memakai pagination global; jangan mengambil
   seluruh halaman lalu memotong daftar sendiri. Pilih hostname remotePatterns media
   yang direview sebelum memakai URL tur foto eksternal pada Next/image.
5. Uji DB lokal, auth/editor, PII, publish/unpublish, periode Jakarta, sorting/pagination,
   error/timeout dan regresi berita/dokumentasi/pengumuman/prestasi/media/homepage.
6. UAT manual/staging setelah tersedia dan diotorisasi. Production masih NOT READY
   sebagaimana laporan Fase 5; tidak ada commit/push/deployment pada pekerjaan ini.
