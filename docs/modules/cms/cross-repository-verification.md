# Verifikasi integrasi dua repository — CMS dan landing page

Tanggal: 6 Desember 2026. Branch pada masing-masing Git: feat/cms-landing-page-integration.
**Hasil pengujian lokal: PASS. Production tetap NOT READY.**

Pengujian ini dilakukan setelah frontend dipindahkan kembali ke repository mandiri
landing-page-asrama, sesuai koreksi pengguna. Backend/editor berada di resora-v2.
Tidak memakai browser automation, screenshot atau klaim UAT visual. Tidak melakukan
migration remote atau mengubah database/storage production.

## 1. Pemeriksaan pemisahan repository

| Pemeriksaan | Hasil |
| --- | --- |
| Source folder apps/landing pada RESORA, termasuk file staged/tracked | Tidak ada |
| Importer landing pada pnpm-lock dan filter landing pada lint | Tidak ada |
| Catalog/workspace dependency pada manifest frontend | Tidak ada |
| Shared source/node_modules atau symlink workspace landing | Tidak ada; satu alias generated lama ditemukan dan dibersihkan |
| Cache build frontend lama dalam RESORA | Tidak ada; cache generated dipindah ke direktori privat sementara di luar kedua repo |
| Docker build context/frontend tracing root mengarah source RESORA | Tidak ada; context adalah checkout frontend mandiri |
| Docker Compose deployment landing di RESORA | Dipindah ke repository frontend |
| Failure probe mandiri frontend | Berada di landing-page-asrama/scripts |
| Konfigurasi Varlock frontend yang tidak dipakai setelah mandiri | Dihapus; frontend memakai env Next.js dan .env.example |
| Lockfile/dependency frontend existing | bun.lock tidak berubah; bukan pnpm/catalog milik RESORA |
| Integrasi backend yang diperlukan CMS | Tetap ada: API, union pagination, summary fallback, no-store dan media |

Berkas orchestration pengujian lokal pada RESORA tetap sengaja tersedia. LANDING_REPO_PATH
menunjuk checkout mandiri untuk menjalankan proses/build context; bukan import source ke
workspace. Dokumen Fase 3–6 mempertahankan bukti historis lokasi lama dan diberi catatan
koreksi. Itu bukan konfigurasi runtime yang tertinggal. Lihat [struktur terbaru](repository-separation.md).

## 2. Unit dan kontrak

| Suite | Command/lokasi | Hasil |
| --- | --- | --- |
| Unit frontend | landing-page-asrama: bun --no-env-file test | 32 PASS, 0 FAIL, 192 assertions |
| Offline backend/workspace | resora-v2: bun --no-env-file scripts/test-offline.ts | 787 PASS, 0 FAIL, 9638 assertions, 112 files |
| Kontrak/integration DB backend | resora-v2: bun --no-env-file scripts/cms-contract-test.ts | 6 PASS, 0 FAIL, 50 assertions |
| FE typecheck/lint/build | tsc --noEmit; eslint .; Next production build | PASS |
| Backend lint/architecture/script types | Biome; check-architecture.ts; tsc noEmit | PASS; 34 warning/1 info existing pada Biome |
| Lockfile backend mandiri | pnpm frozen offline install --ignore-scripts | PASS, 9 workspace projects |
| Image frontend dari checkout terpisah | Compose build landing dengan LANDING_REPO_PATH | PASS |

Suite DB membuat scratch database unik hanya pada PostgreSQL lokal :55432. Identitas
DB divalidasi sebelum operasi; storage suite ini palsu. Scratch DB dipertahankan untuk
inspeksi, tanpa drop/reset. Awalnya PostgreSQL lokal sedang berhenti; proses dihidupkan
kembali dan suite kemudian lulus. Tidak mengganti target ke DB remote.

## 3. Functional test FE → BE nyata

Proses frontend dijalankan melalui scripts/cms-local.ts landing yang memilih checkout
saudara landing-page-asrama. Backend memakai scripts/cms-local.ts server di resora-v2.
URL frontend :3002 dan backend :3100; adapter server Next.js membaca public API backend.
Keduanya HTTP 200 sebelum probe dimulai. Data dan editor sintetis memakai database
lokal resora_identity_test_cms_local :55432; R2 development sudah diizinkan pengguna.
Tidak ada fixture fallback CMS. Test melalui HTTP/SSR, bukan pengujian visual browser.

Command dari resora-v2:

```sh
LANDING_REPO_PATH=../landing-page-asrama bun --no-env-file scripts/cms-local.ts landing
# Backend dijalankan di terminal terpisah dengan cms-local.ts server.
bun --no-env-file scripts/cms-landing-check.ts --allow-test-r2-writes
```

| Skenario | Hasil aktual | Status |
| --- | --- | --- |
| Draft sebelum publish | Setiap draft baru detail 404/no-store | PASS |
| Publish → beranda FE | Berita, gambar dan pengumuman CMS tampil; draft tidak tampil | PASS |
| List/pagination | 13 konten berita/dokumentasi melintasi halaman, fallback pengumuman dan prestasi tampil | PASS |
| Detail dan kategori | Gallery/teks tersedia; teks script escaped; draft/kategori salah 404 | PASS |
| Cache | Konten no-store; rendition baru max-age=300 | PASS |
| Edit konten published | Judul/isi/alt baru terbaca tanpa deploy frontend | PASS |
| Ganti cover | Gallery dua gambar terpelihara dan cover dapat diganti | PASS |
| Hapus referensi media | API dan SSR tidak lagi mereferensikan gambar yang ditarik | PASS |
| Media tidak ditemukan | Origin media publik mengembalikan 404 | PASS |
| Unpublish | Detail FE menjadi 404 pada request berikutnya | PASS |
| Cleanup data uji | Semua publikasi baru ditarik; query SQL memastikan 0 SIMULASI FASE3 yang PUBLISHED | PASS |

Original media privat dipertahankan sesuai policy CMS; tidak menghapus data asli/bucket.
CORS PUT browser tidak diuji ulang dan masih blocker yang sebelumnya dicatat.

## 4. Functional failure dan container

Dari repository frontend, setelah production build:

```sh
bun --no-env-file scripts/cms-landing-failures.ts
```

HTTP 500, 503, JSON invalid, DTO invalid, timeout dan upstream dihentikan semuanya PASS.
Beranda tetap 200 dengan fallback aman; list masuk error boundary/digest, bukan 404.
Karena SSR streaming, status list dapat tetap 200; bukti meliputi boundary dan tidak ada
raw upstream marker/stack yang bocor. Upstream mock/child Next :3103 dibersihkan.

Dari resora-v2, image frontend dibangun dari Docker context checkout mandiri:

```sh
export LANDING_REPO_PATH=../landing-page-asrama
docker compose -f docker-compose.cms-container-test.yml build landing
docker compose -f docker-compose.cms-container-test.yml up -d --no-build --wait
bun --no-env-file scripts/cms-container-check.ts
```

Alias cms-backend → public API JSON/no-store PASS. User container non-root dan tanpa env
values PASS. Saat backend container dihentikan, landing health 200 dan beranda 200 dengan
fallback PASS; backend dipulihkan setelah probe. Image sama dengan runtime origin/upstream
berbeda PASS. HTTP 500/503 ditangani tanpa crash/leak; timeout terukur 5051 ms dengan
health tetap 200. Dua container probe sementara dibersihkan.

## 5. Bukti dan batas hasil

- resora-v2/.private/cms-container/separation-*.log dan results.json: bukti privat lokal.
- resora-v2/.private/cms-local/phase3-results.json: functional test terbaru.
- landing-page-asrama/.local/cms-integration/phase4-failures.json: enam failure scenarios.
- Semua berkas privat/cache/env value dikecualikan dari Git dan Docker context.

Tidak ada keputusan/izin baru yang diperlukan untuk pengujian tersebut: target lokal dan
bucket test sudah disetujui sebelumnya. Tidak mengerjakan policy/endpoint baru Fase 6.
CORS upload browser, UAT manual/aksesibilitas visual, dan HTTPS/ingress staging tetap
belum terbukti; hasil PASS ini berlaku untuk pemisahan, unit dan functional HTTP lokal.
