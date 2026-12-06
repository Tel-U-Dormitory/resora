# Laporan Fase 4 — verifikasi integrasi lokal

> Koreksi repository: lokasi apps/landing dan command pnpm --filter landing pada laporan
> ini merupakan snapshot sebelum pemisahan. Source frontend kini di landing-page-asrama.
> Gunakan [laporan pemisahan](repository-separation.md) untuk lokasi dan command terbaru;
> hasil tes snapshot ini tidak otomatis menjadi bukti pengujian setelah pemindahan.

Tanggal: 6 Desember 2026 (WIB). Branch: feat/cms-landing-page-integration,
resora-v2. **Keputusan: NOT READY menuju staging.** Integrasi CMS inti lulus
pengujian terarah/HTTP; gate workspace lengkap dan pemeriksaan manual masih terbuka.
Tidak melanjutkan Fase 5, staging atau deployment.

Catatan lanjutan: pengguna kemudian menginstruksikan Fase 5. Hasil di atas merupakan
snapshot Fase 4; penyelesaian baseline test/lint dan bukti container berikutnya dicatat
di [laporan Fase 5](integration-phase5.md). Status CORS dan UAT tidak dianggap lulus.

## Lingkungan dan metode

- Backend 127.0.0.1:3100, editor 3101, apps/landing 3002; fixture CMS nonaktif.
- PostgreSQL 18, DB resora_identity_test_cms_local di loopback :55432, 40 migration.
- Editor SYSTEM_ADMIN/SUPERADMIN sintetis cms.local.editor, credential hanya di
  .private/cms-local/editor.json. Tidak mencetak password/cookie/signed URL.
- R2 development telah dikonfirmasi pengguna. Probe memakai dua original sintetis
  milik editor dari Fase 2; hanya rendition baru yang dipublikasikan/ditarik.
- Integration test DB memakai database scratch baru :55432 dengan storage palsu.
- Error testing memakai build production sementara pada :3103 dan upstream
  sintetis loopback ephemeral. Instance/upstream pengujian dihentikan setelah uji.
- Semua pemeriksaan UI dalam laporan ini berupa unit/SSR/HTTP, **tanpa browser
  automation, screenshot, atau klaim pemeriksaan visual/keyboard/screen reader**.

## Matriks hasil

| ID | Skenario | Expected Result | Actual Result | Status | Bukti |
| --- | --- | --- | --- | --- | --- |
| C01 | Draft sebelum publish | Tidak tersedia publik | Setiap draft baru dicek detail API 404/no-store sebelum publish; draft tetap tidak tampil beranda | PASS | phase3-results.json: draftPrivacy/home |
| C02 | Publish berita/dokumentasi | Daftar dan detail SSR berisi data CMS | 13 konten sintetis gabungan terbit, title/isi tersedia melalui SSR | PASS | lists/detail |
| C03 | Edit konten PUBLISHED | Perubahan tanpa deploy frontend | Judul, isi dan alt baru tampil pada request detail berikutnya | PASS | editAndMedia |
| C04 | Unpublish | Hilang dari list dan detail | Probe menarik seluruh publikasi baru; detail 404 berikutnya, daftar API akhir diperiksa kosong | PASS | cleanup/withdrawal; final HTTP check |
| C05 | Pengumuman summary null | Fallback dari backend | Teks fallback tampil pada tab pengumuman; DB summary tetap null dalam integration test | PASS | lists; CMS integration |
| C06 | Prestasi | Hanya daftar PRESTASI | Judul prestasi tampil /prestasi, tidak membuat detail baru | PASS | lists; adapter test |
| C07 | Kategori detail | Pengumuman/prestasi/draft tidak menjadi berita | Ketiga slug menghasilkan 404 /berita/[slug] | PASS | detail |
| C08 | Body plain text | Tidak dieksekusi sebagai HTML | Teks script muncul sebagai HTML escaped pada SSR | PASS | detail |
| P01 | Pagination global | Union satu urutan/total | Halaman 1/2 tidak saling menduplikasi konten probe; DB integration membuktikan sorting dan count | PASS | lists; CMS integration |
| P02 | Satu kategori kosong | Kategori lain tetap tampil | DOKUMENTASI tetap ditemukan saat digabung dengan ORGANISASI_SR kosong | PASS | CMS integration |
| P03 | Filter invalid/ambigu | 400, tidak sampai DB | Konflik category/categories, repeated parameter, CSV kosong/invalid ditolak | PASS | schema/router tests |
| P04 | Navigasi kategori | Kategori tidak hilang | Helper URL mempertahankan kategori; page invalid dinormalisasi; link SSR berikutnya tersedia | PASS | adapter/pagination test; lists |
| M01 | Upload/complete metadata | PNG valid, dimensi benar | Signed PUT/complete Fase 2 berhasil; metadata 128×96 dan privasi unsigned GET terverifikasi | PASS | smoke-results.json |
| M02 | Galeri beberapa gambar | Cover tetap termasuk galeri | Dua gambar 128×96 diterbitkan, cover dan alt masuk detail SSR | PASS | editAndMedia/detail |
| M03 | Ganti cover | Cover/alt/referensi berubah | Gambar kedua menjadi cover; galeri turun menjadi satu sesuai edit | PASS | editAndMedia |
| M04 | Hapus referensi | API/SSR tidak merujuk gambar | coverImage null, images kosong, pendingWithdrawal 0, alt probe tidak ada di SSR | PASS | removeMedia |
| M05 | Media hilang | Origin menyatakan tidak ada | GET public URL acak yang tidak ada menghasilkan 404 | PASS | missingMedia; bukan bukti visual fallback |
| M06 | Cache | Konten fresh; media bounded | API no-store, rendition baru HTTP max-age=300 | PASS | cache |
| M07 | Shared media/private original | Tidak salah menarik media bersama | Ownership, shared reference dan retry withdrawal lulus integration storage palsu | PASS | CMS integration |
| E01 | Upstream HTTP 500 | Beranda bertahan, list error | Home 200, daftar error digest; body upstream privat tidak tampil | PASS | phase4-failures.json: http500 |
| E02 | Upstream HTTP 503 | Sama, tidak menjadi 404 | Home 200, daftar error digest, detail internal tidak tampil | PASS | http503 |
| E03 | JSON tidak valid | Error, bukan empty success | Production HTTP mempertahankan beranda dan menandai error daftar | PASS | invalid-json |
| E04 | Payload/DTO tidak valid | Validasi gagal aman | Production HTTP dan adapter menolak payload salah | PASS | invalid-shape; adapter test |
| E05 | Backend lambat/timeout | Batas 5 detik, tanpa fake fallback | CMS_TIMEOUT tercatat; home 200, daftar error streaming | PASS | timeout; private production log |
| E06 | Upstream mati | Network error, bukan 404 | Upstream sintetis dihentikan; home 200, daftar error digest | PASS | upstream-stopped |
| E07 | HTTP 404 | Hanya detail menjadi notFound | Detail tidak tersedia menjadi 404; 404 list tetap error transport | PASS | adapter test; actual draft/withdrawal HTTP |
| S01 | Kebocoran data/error | Tidak ada metadata privat | Allowlist menghapus field tambahan; marker body upstream, source stack dan nama class tidak ada di HTML production | PASS | adapter test; failure matrix |
| Q01 | Typecheck | Semua target relevan lulus | Landing/api/server/web/tooling lulus | PASS | command di bawah |
| Q02 | Lint terarah | Perubahan lulus | ESLint landing/Biome perubahan lulus | PASS | command di bawah |
| Q03 | Build relevan | Backend dan landing terbangun | tsdown backend dan Next production landing lulus | PASS | build output |
| Q04 | Offline workspace | Semua tes lulus | 807 pass / 3 fail, seluruh kegagalan di tes dashboard existing | FAIL | phase4-offline-tests.log |
| Q05 | Biome root | Tidak ada error | 1 error format .claude/launch.json existing, 34 warning/1 info | FAIL | phase4-biome.log |
| Q06 | Architecture | Batas modul terjaga | Pemeriksaan arsitektur lulus | PASS | check-architecture |
| U01 | CORS upload browser | Origin 3101 diterima | Preflight R2 403, GetBucketCors AccessDenied; pengguna menunda konfigurasi | BLOCKED | smoke-results.json |
| U02 | UI visual, keyboard, screen reader/mobile | Pemeriksaan manual | Belum dilakukan, tidak memakai browser automation | NOT TESTED | checklist di bawah |
| U03 | Tampilan fallback gambar gagal | Tidak merusak penggunaan halaman | Hanya HTTP 404 media yang diuji; tampilan browser belum diperiksa | NOT TESTED | missingMedia |

Catatan streaming: daftar memakai loading boundary Next. Error setelah header
dikirim menghasilkan HTTP 200 dengan data-dgst atau instruksi React $RX, bukan
HTTP 500 baru. Redirect berita out-of-range juga teramati sebagai HTTP 200 dengan instruksi NEXT_REDIRECT; prestasi menghasilkan HTTP 307 ke /prestasi. Uji memastikan error boundary terpasang, tidak menjadi 404, dan
detail upstream tidak dikirim. Tidak mengklaim halaman daftar error memiliki
status 500 saat sudah streaming. Framework server log boleh berisi stack privat.

## Command dan bukti

Dari root resora-v2 (kecuali ditandai):

```sh
bun --no-env-file test packages/api/src/modules/cms/cms.test.ts apps/server/src/public-cms.test.ts
bun --no-env-file scripts/cms-contract-test.ts
bun --no-env-file scripts/cms-landing-check.ts --allow-test-r2-writes
bun --no-env-file scripts/cms-landing-failures.ts
bun --no-env-file scripts/check-architecture.ts
bun --no-env-file scripts/test-offline.ts
./node_modules/.bin/tsc -p packages/api/tsconfig.json --noEmit
./node_modules/.bin/tsc -p apps/server/tsconfig.json --noEmit
./node_modules/.bin/tsc -p apps/web/tsconfig.json --noEmit
./node_modules/.bin/biome check .
```

Dari apps/landing: bun test; bun node_modules/next/dist/bin/next typegen;
bun node_modules/typescript/bin/tsc --noEmit; bun node_modules/eslint/bin/eslint.js .
Build landing dijalankan dengan Node 24 di PATH, CMS_API_BASE_URL menuju
http://127.0.0.1:1/api/public/cms (tidak tersedia) dan NEXT_PUBLIC_SITE_URL lokal:
`bun node_modules/next/dist/bin/next build`. Build backend dari apps/server:
`bun node_modules/tsdown/dist/run.mjs`.

Targeted counts: frontend 24 pass; backend CMS/router 10 pass; CMS integration
6 pass; CI/Docker context 4 pass. Angka ini subset/beririsan dengan suite offline,
bukan dijumlahkan menjadi jumlah unik.

Bukti privat (tanpa password): .private/cms-local/phase3-results.json (live cycle),
phase4-failures.json, phase4-production-server.log, phase4-*-list.html,
phase4-offline-tests.log, phase4-biome.log. Scratch DB contract dipertahankan untuk
inspeksi; tidak menjalankan DROP/reset. File asli privat dan staging sintetis
mengikuti retensi CMS; semua publikasi baru probe ditarik.

## Daftar bug dan risiko

| ID | Temuan | Dampak / tindak lanjut |
| --- | --- | --- |
| B01 | Tiga tes dashboard memakai URL.pathname sehingga spasi menjadi %20 | File test existing tidak berubah; perbaiki decode path dengan scope terpisah atau verifikasi pada checkout tanpa spasi. Tidak menambal modul dashboard dalam tugas CMS |
| B02 | .claude/launch.json existing belum sesuai formatter | Root lint lokal gagal. File konfigurasi pengguna tidak diubah; rapikan secara terpisah sebelum gate lengkap |
| B03 | CORS bucket R2 test belum menerima 127.0.0.1:3101 | Unggah browser belum dapat diluluskan; pengelola perlu memperbarui rule, bukan membuka credentialed CORS API |
| R01 | Cache media lama immutable setahun dan edge belum diverifikasi | Origin/API withdrawal bukan purge CDN; verifikasi kebijakan dan latensi pada Fase 5 |
| R02 | UI/UAT manual belum ada | Semantik nav/target/focus diperiksa source saja; jangan mengklaim WCAG/mobile visual lulus |
| R03 | Endpoint production/ingress belum dibuktikan | Web rewrite existing belum mencakup /api/public/cms; jangan deploy dengan asumsi domain editor otomatis menyediakan CMS |
| R04 | Dua service pada source workspace yang sama | Proses 3000/3001 existing tetap terpisah; pengujian hanya 3100/3101. Source berubah dapat memicu hot reload proses existing, tetapi tidak ada request/mutasi DB remote dari pengujian ini |

Tidak ada bug integrasi baru yang belum ditangani pada skenario yang diuji. Ini
bukan klaim produk bebas bug atau seluruh gate hijau. Full build editor/CI
production image, staging, load production dan browser UAT tidak dilakukan.

## Checklist manual dan kriteria keluar

- [ ] Login editor lokal 3101 dengan credential privat terbaru; cek daftar/new/edit.
- [ ] Setelah CORS diperbaiki, unggah dua gambar melalui browser, cek preview dan alt.
- [ ] Homepage: satu unggulan, tiga tambahan, tiga pengumuman; tidak ada duplikasi.
- [ ] Berita: filter/tab, halaman berikut/sebelumnya, kembali, dan detail/galeri/share.
- [ ] Pengumuman dan prestasi: empty/error, isi/ringkasan, dan pagination.
- [ ] Keyboard/focus, target sentuh, reduced-motion, mobile/landscape, dan screen reader.
- [ ] Gambar gagal dimuat dan backend gagal: pemulihan serta pesan dapat dipahami.
- [ ] Selesaikan atau sepakati penanganan B01/B02, lalu ulangi gate penuh.

**NOT READY menuju staging** sampai gate regresi/lint dan pemeriksaan yang belum
diuji ditutup atau mendapat waiver eksplisit yang sesuai. Pengecualian CORS untuk
melanjutkan implementasi bukan persetujuan rilis. Tidak membuat commit/push,
tidak menjalankan migration/deploy remote, dan tidak memulai Fase 5 otomatis.
