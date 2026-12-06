# Laporan Fase 3 — integrasi konten inti CMS

> Koreksi repository: lokasi apps/landing dan command pnpm --filter landing pada laporan
> ini merupakan snapshot sebelum pemisahan. Source frontend kini di landing-page-asrama.
> Gunakan [laporan pemisahan](repository-separation.md) untuk lokasi dan command terbaru;
> hasil tes snapshot ini tidak otomatis menjadi bukti pengujian setelah pemindahan.

Tanggal: 6 Desember 2026 (WIB). Branch: feat/cms-landing-page-integration di
resora-v2. **Implementasi konten inti dan verifikasi terarah lokal selesai.**
Belum staging, deployment, atau UAT manual. Hasil gate workspace lengkap dan
keputusan kesiapan ada pada [laporan Fase 4](integration-phase4.md).

## Kondisi awal dan keputusan scope

Backend telah memiliki REST CMS generik tetapi belum categories union, fallback
summary, atau no-store konten. Frontend hanya fixture/empty state, model list
mewajibkan body, prestasi placeholder dan pagination belum ada.

Prasyarat Fase 2 diverifikasi ulang: backend/editor/landing HTTP 200, PostgreSQL
lokal healthy. Pengguna mengizinkan lanjut dengan pengecualian CORS upload R2.
Pemeriksaan UI manual tetap belum dilakukan, bukan dianggap lulus.

Pengguna menyetujui penambahan source ke apps/landing agar backend dan konsumen
berada di satu branch. Sebanyak 86 file tracked asal (tanpa bun.lock, .git, env
privat, dependency, atau cache) disalin dari landing-page-asrama commit c0dd82a.
Repository asal tetap utuh. Service/deployment tetap terpisah; tidak menggabungkan
route landing ke editor. Tidak mengimplementasikan Events, profil SR, gedung atau
konten halaman yang menjadi Fase 6.

## Implementasi

| Area | Perubahan dan alasan |
| --- | --- |
| cms.contracts.ts | categories CSV dengan validasi enum, deduplikasi, konflik category/categories dan repeated/array invalid; category lama tetap kompatibel |
| cms-public-read.ts | Filter union global di SQL; total menggunakan filter sama; sorting/pagination existing dipertahankan |
| cms-public-summary.ts | Fallback plain-text pengumuman null, Unicode 400 code point; tidak mengubah data atau aturan publish |
| public-cms.ts | List/detail/404 no-store; taxonomy tetap cacheable, read-only/privacy tetap |
| cms-media-sync.ts | Cache rendition baru 300 detik/must-revalidate; tetap URL versioned dan original privat |
| apps/landing/src/features/public-content | Adapter HTTP tervalidasi, timeout 5 detik, error aman, no-store, entry server-only, tanpa fixture CMS |
| Model berita | Ringkasan list dipisahkan dari detail, tanpa body buatan |
| Halaman berita/pengumuman/prestasi | CMS read, kategori tepat, pagination 12 item, link kategori terjaga, out-of-range redirect |
| Beranda | Empat kandidat berita, unggulan otomatis, tiga berita tambahan tanpa duplikasi, tiga pengumuman |
| Galeri | coverImage ke thumbnail; seluruh images ke gallery, termasuk cover |
| safeLoad | Beranda bertahan, tanpa log error mentah atau synthetic fallback |

API: GET /api/public/cms/contents?section=ARTIKEL&categories=BERITA,DOKUMENTASI,
ARTIKEL/category=PENGUMUMAN, section=PRESTASI, dan /contents/:slug. Taxonomy tersedia
tetapi tab berita/pengumuman tidak memerlukan fetch taxonomy setiap request.

Detail berita hanya menerima ARTIKEL/BERITA atau DOKUMENTASI. Kategori lain dan
404 upstream menjadi 404 route; 5xx/network/timeout/payload invalid tetap error.
Body dirender sebagai teks; uji HTTP membuktikan teks script di-escape.

## Workspace dan file pendukung

- apps/landing/package.json, tsconfig, .env.example/.env.schema, .gitignore dan
  docs: pnpm workspace; Bun/Next existing; React, TypeScript dan tipe mengikuti
  catalog workspace. Next tetap 16.4.6, Lenis dipin 1.3.29 sesuai source asal.
- pnpm-lock.yaml: registrasi dependency aplikasi dan ESLint yang sudah dipakai
  source asal; tidak mengubah versi dependency importer existing. Tidak menambah
  framework, DB client atau library validasi frontend baru.
- biome.json/package.json: aplikasi landing tetap memakai ESLint existing; root
  lint menjalankan Biome dan kemudian ESLint landing. CI assertion diperbarui
  untuk mempertahankan gate tersebut.
- turbo.json: environment CMS/site/fixture diteruskan ke task workspace.
- scripts/cms-local.ts: menjalankan apps/landing, bukan repository saudara.
- scripts/cms-contract-test.ts: scratch DB lokal baru per run, storage palsu.
- scripts/cms-landing-check.ts: proof HTTP konten sintetis dengan cleanup unpublish.
- .dockerignore: cache .next-cms-local tidak masuk build context; tidak ada
  penambahan Dockerfile/deployment landing (Fase 5 belum dilakukan).

## Verifikasi terarah

| Pemeriksaan | Hasil |
| --- | --- |
| Unit/kontrak frontend | 24 pass, 0 fail |
| Unit CMS dan public router | 10 pass, 0 fail |
| Integration CMS DB scratch/storage palsu | 6 pass, 0 fail; 50 assertions |
| Typecheck landing, api, server, web existing, tooling | PASS setelah penyelarasan tipe Node workspace |
| ESLint landing dan Biome file berubah | PASS |
| Architecture boundary | PASS |
| Build server tsdown | PASS |
| Build production landing | PASS dengan CMS_API_BASE_URL ke loopback port 1 yang tidak tersedia |
| HTTP lokal konten CMS ke SSR | PASS untuk berita/dokumentasi, pengumuman fallback, prestasi, halaman 2, galeri, kategori detail, penarikan |

Build awal terhambat subprocess sandbox (parsing tsc --showConfig); build dengan
akses subprocess yang diizinkan lulus tanpa menonaktifkan typecheck. Optional
native Rolldown sempat tidak terpasang karena launcher pnpm memakai Node 20;
install dengan --config.node-version=24.21.0 memulihkan binary versi existing,
bukan menambah dependency aplikasi. Konflik tipe Node 24/26 akibat import awal
diselesaikan dengan mengikuti tipe Node workspace. Tidak ada patch vendor atau
perubahan modul unrelated untuk melewati pemeriksaan.

Command dan hasil regresi lengkap diteruskan ke Fase 4. Seluruh publikasi probe
baru telah ditarik, original privat sintetis tetap mengikuti retensi. Tidak ada
commit/push, migration remote, perubahan konfigurasi production, atau deployment.
