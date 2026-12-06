# CMS dan Landing Page — development lokal / laporan Fase 2

Tanggal: 6 Desember 2026 (WIB). Branch: `feat/cms-landing-page-integration`.
**Status awal: PARTIAL pada CORS unggah browser. Handoff Fase 3 diizinkan pengguna pada 6 Desember 2026 dengan pengecualian CORS; pemeriksaan UI manual tetap belum dilakukan.**
Kontrak target ada di [kontrak Fase 1](landing-page-api-contract.md); perubahan
business logic target tersebut belum diimplementasikan pada fase ini.

## 1. Lingkungan dan batas perubahan

| Layanan | Alamat aktual | Status |
| --- | --- | --- |
| Backend CMS lokal | `http://127.0.0.1:3100` | Berjalan; health dan API HTTP 200 |
| Web RESORA/editor | `http://127.0.0.1:3101/login` | Berjalan; login page HTTP 200 |
| Landing Page | `http://127.0.0.1:3002` | Berjalan; homepage HTTP 200 |
| PostgreSQL 18 khusus CMS | `127.0.0.1:55432/resora_identity_test_cms_local` | Healthy; 40 migration diterapkan |
| R2 development | Menggunakan konfigurasi privat yang dikonfirmasi pengguna | Upload server/media berhasil; CORS origin baru ditolak |

Port 3000/3001 awalnya ditempati proses resora-v2 yang memakai database remote.
Proses lama sempat dihentikan untuk pengalihan development, tetapi proses baru
`pnpm run dev` kembali muncul dari terminal lain. Pengguna kemudian memilih
**3100/3101** untuk lingkungan integrasi. Proses di port 3000/3001 sekarang
dibiarkan terpisah; jangan menggunakan proses itu untuk migration atau seed CMS.
Konfigurasi database remote yang sudah ada tidak diubah.

Backend/editor berada di resora-v2; frontend berada di repository mandiri landing-page-asrama.
Launcher landing/probe memakai checkout saudara ../landing-page-asrama secara default,
atau LANDING_REPO_PATH=/path/landing-page-asrama. Pasang dependency masing-masing:
pnpm install --frozen-lockfile pada RESORA dan bun install --frozen-lockfile pada landing.
Tidak ada source frontend di apps/landing atau importer landing pada workspace RESORA.
Tidak ada adapter CMS, perubahan model konten, atau rendering konten CMS di
frontend pada Fase 2. Kondisi sebelum Fase 3 adalah konten dinamis kosong tanpa fixture; implementasi terbaru dijelaskan dalam laporan Fase 3.

Database baru memakai project/volume Compose tersendiri, bukan reset database
existing. Docker host networking di sini khusus Linux; PostgreSQL listen hanya
127.0.0.1:55432. Binding tersebut juga memungkinkan pemeriksaan SQL identitas
loopback yang diwajibkan bootstrap existing, tanpa melemahkan guard provisioning.
Tidak ada data production/staging atau dump remote yang disalin.

## 2. Prasyarat

- Linux dengan Docker Engine dan Compose; port 55432, 3100, 3101, 3002 tersedia.
- Runtime dan dependency mengikuti README masing-masing repository. Host memiliki
  Node 24.21.0, tetapi perintah `node` pada PATH mengarah ke Bun; launcher secara
  eksplisit memakai Bun 1.4.3. Itu bukan bukti pengujian dengan Node native.
- Dependency resora-v2 dan landing-page-asrama sudah terpasang menggunakan
  lockfile existing. Tidak mengubah dependency/lockfile pada Fase 2.
- R2 pada apps/server/.env harus khusus pengujian dan lengkap. Pengguna
  mengonfirmasi bucket tersebut aman untuk upload/hapus objek sintetis baru.
  Launcher prepare hanya menyalin enam field R2, bukan DATABASE_URL remote.
- Akses shell ke Docker dan socket lokal diperlukan. Pada sesi ini sandbox
  membutuhkan eskalasi untuk Docker/socket/network, dan operasi tersebut diizinkan.

## 3. Konfigurasi privat dan environment

Jalankan seluruh command berikut dari root resora-v2:

```sh
bun --no-env-file scripts/cms-local.ts prepare
```

Prepare membuat `.private/cms-local/server.env` dan `postgres-password` dengan
permission 0600 pada direktori privat. Password DB dan auth secret dibuat acak;
konfigurasi existing tidak ditimpa. Folder .private diabaikan Git.
Jangan menyalin atau mencetak isi file privat ke chat/log/commit.

| Environment | Nilai non-rahasia / penggunaan |
| --- | --- |
| NODE_ENV | development |
| DATABASE_URL | Kredensial lokal khusus database :55432, bukan URL remote |
| DIRECT_DB_URL, DB_SSL_CA | Dikosongkan khusus proses lokal agar tidak mewarisi DB remote/TLS remote |
| BETTER_AUTH_URL | http://127.0.0.1:3100 |
| CORS_ORIGIN | http://127.0.0.1:3101 |
| SERVER_URL, API_UPSTREAM_URL, NEXT_PUBLIC_SERVER_URL | http://127.0.0.1:3100 pada web editor |
| CMS_API_BASE_URL | http://127.0.0.1:3100/api/public/cms; server-only |
| NEXT_PUBLIC_SITE_URL | http://127.0.0.1:3002 |
| PUBLIC_CONTENT_FIXTURES | 0 pada proses landing page |
| RESORA_CMS_LOCAL | 1, memilih .next-cms-local pada development web editor |
| PASSWORD_RESET_EMAIL_ENABLED, DATABASE_BACKUP_ENABLED | false; tidak mengirim email atau backup remote |
| R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY | Diambil privat dari konfigurasi R2 development, tidak ditampilkan |
| R2_PRIVATE_BUCKET, R2_PUBLIC_BUCKET, R2_PUBLIC_BASE_URL | Bucket test dan origin media publik yang telah dikonfirmasi |

Launcher memeriksa DATABASE_URL sebelum membuka DB dan memverifikasi identitas
SQL (nama, loopback address, port) sebelum migration/seed/startup. Environment
runtime Varlock juga harus sama dengan konfigurasi lokal sebelum services dibuat.
Server lokal memakai createApp/services existing dengan listener loopback; tidak
menggunakan ingress credential production atau mengubah guard production.

## 4. Menjalankan database dan aplikasi

```sh
docker compose -f docker-compose.cms-local.yml up -d --wait
bun --no-env-file scripts/cms-local.ts migrate
bun --no-env-file scripts/cms-local.ts seed
```

Migrate hanya memakai database bernama persis resora_identity_test_cms_local pada
127.0.0.1:55432; tidak memakai fallback env migration remote. Empat puluh migration
existing, termasuk CMS foundation, diterapkan ke database baru. Perintah tidak
mereset atau menghapus data. Seed memakai bootstrap SYSTEM_ADMIN/SUPERADMIN
existing; username sintetis `cms.local.editor`, nama berawalan SIMULASI.
Seed ulang tidak mengganti password akun yang sudah ada.

Jalankan pada tiga terminal terpisah:

```sh
# Terminal 1
bun --no-env-file scripts/cms-local.ts server
```

```sh
# Terminal 2
bun --no-env-file scripts/cms-local.ts web
```

```sh
# Terminal 3
bun --no-env-file scripts/cms-local.ts landing
```

Gunakan hostname **127.0.0.1** pada URL pengujian, jangan menggantinya dengan
localhost: origin/cookie/CORS berbeda. Web memakai .next-cms-local agar tidak
berbagi lock/cache dengan proses development lain. Next.js menambahkan kedua
direktori generated types itu ke tsconfig; perubahan tersebut dipertahankan.
Production tetap memakai .next karena distDir alternatif hanya aktif di development.

## 5. Memeriksa koneksi dan editor

```sh
docker compose -f docker-compose.cms-local.yml ps
curl --fail http://127.0.0.1:3100/
curl --fail http://127.0.0.1:3100/api/public/cms/taxonomy
curl --fail 'http://127.0.0.1:3100/api/public/cms/contents?section=ARTIKEL&page=1&pageSize=12'
bun --no-env-file scripts/cms-local.ts probe
```

Probe menjalankan fetch dari direktori/environment server-side landing page,
memastikan fixture flag 0 dan respons CMS berbentuk list valid. Ini bukti
konektivitas runtime yang sama, **bukan** bukti adapter Next.js telah terpasang pada Fase 2. Adapter baru dipasang dan dibuktikan pada Fase 3.

Bootstrap menghasilkan password sementara dalam
`.private/system-admin-bootstrap/<id>/credentials.csv`. Smoke test memakai alur
login dan change-password normal, kemudian menyimpan password terbaru di
`.private/cms-local/editor.json` (0600). Untuk login manual setelah smoke test,
baca file terbaru tersebut secara privat, bukan CSV password sementara.
Password tidak ditampilkan pada laporan ini. Browser manual belum diuji.

## 6. Verifikasi R2 dan hasil aktual

Command opt-in berikut melakukan **write ke R2 development**, membuat konten
SIMULASI pada DB lokal, mengganti password editor sintetis, dan menjalankan
publish/edit/unpublish hanya untuk memverifikasi kesiapan storage:

```sh
bun --no-env-file scripts/cms-local-smoke.ts --allow-test-r2-writes
```

Jangan menjalankannya dengan bucket production. Script ini bukan suite Fase 4.
Hasil privat: `.private/cms-local/smoke-results.json`. Signed URL, cookie, password,
dan body error upstream tidak dicetak. Hasil BLOCKED membuat exit code nonzero.

| Pemeriksaan | Hasil aktual | Status |
| --- | --- | --- |
| Database lokal, identitas SQL, migration | DB khusus loopback :55432; 40 migration | PASS |
| Backend health, taxonomy, contents | HTTP 200 | PASS |
| Login web editor dan homepage landing | HTTP 200 lewat CLI | PASS |
| Login editor sintetis dan rotasi password normal | HTTP auth berhasil | PASS |
| Koneksi dari cwd/env landing ke CMS | HTTP 200, fixture flag 0 | PASS |
| Signed PUT PNG sintetis | HTTP 200 | PASS |
| Akses privat tanpa signature | HTTP 400 InvalidArgument; tidak ada bytes gambar | PASS |
| Complete upload/decode | Dimensi 128 × 96 tersimpan | PASS |
| Publish media dan URL publik HTTPS | HTTP GET sukses; alt, sampul, galeri sesuai | PASS |
| Ganti sampul | URL dan alt berubah | PASS |
| Hapus referensi media | coverImage null, images kosong, pendingWithdrawal 0 | PASS |
| Konten sintetis setelah uji | UNPUBLISHED; original privat mengikuti retensi CMS | PASS |
| CORS upload origin 127.0.0.1:3101 | Preflight HTTP 403 | BLOCKED |
| Baca pengaturan CORS dengan key existing | GetBucketCors AccessDenied 403 | BLOCKED |
| Browser manual: login, editor, upload, tampilan gambar | Belum dilakukan; tidak menggunakan browser automation | NOT TESTED |

Beberapa percobaan diagnosis menghasilkan upload intent/objek staging sintetis
yang belum diselesaikan. Tidak ada penghapusan objek lama. Original privat dan
staging test tidak otomatis dibersihkan oleh fase ini; kebijakan retensi/cleanup
CMS tetap berlaku. Penarikan origin tidak membuktikan cache CDN sudah hilang.

### Blocker dan tindakan pengguna

Tambahkan origin `http://127.0.0.1:3101` pada rule upload bucket **privat R2 test**,
dengan method PUT dan AllowedHeaders content-type serta if-none-match; pertahankan
rule/origin existing. Sesuaikan header lain hanya bila diperlukan pemanggil existing.
Kredensial object upload yang tersedia tidak memiliki hak mengelola CORS; tidak
dicoba menambah privilege, mengganti key, atau mengubah bucket production.
Pengguna memilih mencatat ini sebagai blocker karena belum dapat memperbaruinya.

Setelah diperbarui, jalankan ulang smoke test dan lakukan pemeriksaan browser
manual. Upload HTTP dari server bukan bukti upload browser bekerja: CORS hanya
diberlakukan browser. Sampai itu terbukti, **Fase 2 belum memenuhi seluruh
acceptance criteria UI penuh**. Pengguna kemudian mengizinkan lanjut Fase 3 dengan pengecualian CORS; ini tidak mengklaim CORS atau UAT manual sudah lulus.

## 7. Menghentikan dan menjalankan ulang

- Ctrl+C pada masing-masing terminal launcher untuk menghentikan server/web/landing.
- Hentikan database tanpa menghapus volume:

```sh
docker compose -f docker-compose.cms-local.yml stop postgres
```

- Jalankan ulang dengan up -d --wait dan ketiga launcher; config/password tetap.
- Jangan memakai down -v, reset, atau menghapus .private untuk troubleshooting.
- Tidak menghentikan proses lain pada port 3000/3001.

Troubleshooting: EADDRINUSE → identifikasi pemilik port terlebih dahulu; jangan
membunuh proses project lain. Lock Next → pastikan RESORA_CMS_LOCAL=1 dan cache
terpisah. DB mismatch → hentikan setup, periksa target privat, jangan mengganti
guard untuk menerima remote. R2 config diubah → config lokal adalah salinan saat
prepare; perbarui enam field privat secara hati-hati, jangan hapus password DB.
CMS publik kosong → normal jika tidak ada konten PUBLISHED; bukan bukti gagal
koneksi. Landing masih kosong → adapter konten memang belum menjadi scope Fase 2.

## 8. Perubahan dan pemeriksaan kode

- docker-compose.cms-local.yml: PostgreSQL/volume lokal khusus pengujian.
- scripts/cms-local.ts: konfigurasi privat, guard DB, migration, seed, launcher/probe.
- scripts/cms-local-smoke.ts: pemeriksaan auth dan storage test secara eksplisit.
- apps/web/next.config.ts, .gitignore, tsconfig.json: isolasi cache/generated types.
- Dokumentasi kontrak, PRD, MANIFEST: keputusan Fase 1 dan workflow/bukti Fase 2.

Pemeriksaan relevan: Biome pada tooling/config yang berubah; TypeScript terarah
pada kedua script; git diff --check; validasi JSON manifest/link dokumentasi.
Hasil command yang benar-benar dijalankan:

```sh
./node_modules/.bin/biome check scripts/cms-local.ts scripts/cms-local-smoke.ts apps/web/next.config.ts apps/web/tsconfig.json docs/MANIFEST.json
./node_modules/.bin/tsc --ignoreConfig --noEmit --target ESNext --module ESNext --moduleResolution bundler --skipLibCheck --strict --types bun scripts/cms-local.ts scripts/cms-local-smoke.ts
bun --no-env-file test packages/db/scripts/migrate-local.test.ts
git diff --check
docker compose -f docker-compose.cms-local.yml config --quiet
```

Biome dan TypeScript terarah lulus; suite guard migration existing: **14 pass,
0 fail**. Ini menguji guard migration existing, bukan klaim unit coverage launcher
baru. JSON manifest, link relatif dokumen, code fence, dan permission file privat
0600 diperiksa dengan Python stdlib dan lulus. Compose tervalidasi dan DB healthy.
Percobaan awal tsc tanpa --ignoreConfig ditolak TS5112; command di atas adalah
perbaikan yang lulus pada TypeScript versi terpasang.

Tidak menjalankan full build, suite regresi Fase 4, migration remote, browser
automation, commit, push, atau deployment. Tidak ada perubahan dependency/schema
aplikasi, source frontend landing page, database remote, atau konfigurasi production.
