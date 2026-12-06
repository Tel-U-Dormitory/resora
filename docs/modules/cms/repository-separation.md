# Pemisahan repository landing page dan RESORA

Tanggal: 6 Desember 2026. Koreksi pengguna: source landing page tidak digabung dengan
sistem utama RESORA. Dokumen ini menjadi acuan struktur/command terbaru; laporan Fase
3–6 sebelumnya tetap disimpan sebagai bukti historis sebelum pemisahan.

## Kepemilikan setelah koreksi

| Repository | Tanggung jawab | Dependency/build |
| --- | --- | --- |
| resora-v2 → Tel-U-Dormitory/resora | API CMS, panel editor, DB/storage, kontrak provider, orchestration pengujian lokal | pnpm workspace, backend/web Dockerfile existing |
| landing-page-asrama → Tel-U-Dormitory/landing-page-asrama | UI publik, adapter server-side CMS, kontrak konsumen Fase 6, image landing | package.json/bun.lock sendiri, Bun 1.4.3 dan Node 24 |

Keduanya memakai branch feat/cms-landing-page-integration pada Git masing-masing.
Tidak ada submodule, nested Git repo, importer landing di pnpm-lock, source symlink,
shared node_modules atau folder apps/landing dalam RESORA. Integrasi hanya HTTP/API.

## Perubahan

- Seluruh source/adapter/pagination/contract tests/aset frontend dipertahankan pada
  landing-page-asrama, bukan dihapus tanpa salinan. Repository itu bersih di commit
  c0dd82a sebelum pemindahan, sehingga tidak menimpa pekerjaan pengguna.
- Manifest dan bun.lock frontend existing dipertahankan. Tidak memakai dependency catalog,
  pnpm workspace atau override Varlock milik RESORA. Port lokal landing 3002 tetap sama.
- Dockerfile frontend memakai root checkout mandiri/standalone; Compose deployment dan
  overlay same-host berpindah ke repository frontend. Tidak ada deployment baru.
- Failure probe mandiri berpindah ke scripts/cms-landing-failures.ts pada frontend;
  output privat di .local/cms-integration, child Next berjalan pada port 3103.
- RESORA menghapus source/dependency/lint/filter frontend. Perbaikan backend CMS,
  no-store, union pagination, summary fallback, media dan sharp runtime tetap ada.
- cms-local.ts memilih checkout saudara ../landing-page-asrama atau LANDING_REPO_PATH.
  cms-container-test Compose membangun landing dari context checkout eksternal yang wajib
  ditentukan. Ini orchestration lokal, bukan penyatuan source/deployment repository.
- Dokumen kontrak dan link diperbarui. Cache generated dari folder lama dipindah ke direktori privat sementara di luar
  kedua repository; tidak ada source/cache landing yang tertinggal di workspace RESORA.

## Development bersama

Pasang kedua checkout sebagai saudara, atau tentukan path absolut frontend. Dari resora-v2:

```sh
pnpm install --frozen-lockfile
bun --no-env-file scripts/cms-local.ts server
# Terminal lain:
bun --no-env-file scripts/cms-local.ts web
# Terminal lain, setelah bun install --frozen-lockfile di checkout frontend:
LANDING_REPO_PATH=../landing-page-asrama bun --no-env-file scripts/cms-local.ts landing
```

Database/migration/seed memakai workflow guard lokal existing; tidak mengulangnya untuk
pemisahan source. Backend :3100, editor :3101, landing :3002, database loopback :55432.
Path pada env adalah path checkout, bukan URL, dan tidak berisi credential.

## Verifikasi container dengan checkout terpisah

Dari resora-v2, setelah config khusus container-test disiapkan:

```sh
export LANDING_REPO_PATH=../landing-page-asrama
docker compose -f docker-compose.cms-container-test.yml build landing
# Gunakan build migrate juga jika image backend test belum tersedia:
# docker compose -f docker-compose.cms-container-test.yml build migrate
docker compose -f docker-compose.cms-container-test.yml up -d --no-build --wait
bun --no-env-file scripts/cms-container-check.ts
```

Jangan gunakan Compose production atau credential remote untuk langkah ini. Volume DB
pengujian dipertahankan. Probe menguji alias cms-backend, outage, timeout dan non-root.

Dari landing-page-asrama:

```sh
bun install --frozen-lockfile
bun run test
bun run typecheck
bun run lint
bun run build
bun --no-env-file scripts/cms-landing-failures.ts
```

## Bukti setelah pemisahan

- Frontend: 32 tests PASS, 192 assertions; tsc, ESLint dan Next production build PASS.
- Backend workspace: 787 tests PASS, 9638 assertions, 112 files (termasuk test baru yang
  mencegah source/importer apps/landing masuk kembali).
- pnpm install --frozen-lockfile --ignore-scripts --offline PASS: hanya 9 workspace projects.
  Lock provider kembali ke baseline sebelum import, dengan tambahan sharp runtime yang diperlukan.
- Biome backend PASS, 34 warning dan 1 info existing; tidak menambah error lint.
- Functional FE → BE, DB contract dan container/failure tests PASS.
  Lihat [laporan pengujian lintas repository](cross-repository-verification.md) untuk matriks lengkap.

Jumlah tes workspace turun karena 32 tes konsumen kini dijalankan oleh repository frontend,
bukan hilang. Tidak mengklaim backend Fase 6 sudah diimplementasikan: kontrak/DTO/mapping
sudah tersedia di frontend, adapter domain perluasan dan endpoint backend masih terpisah.

## Git, kompatibilitas dan risiko tersisa

Koreksi menggunakan commit baru; commit integrasi sebelumnya tetap ada dalam histori,
tidak force-push/reset/rewrite. Bentuk API CMS inti dan perilaku runtime frontend dijaga.
Jika perlu pemulihan source, commit integrasi 87d577b menyimpan salinan sebelumnya;
memulihkan source tidak berarti boleh menggabungkan repository kembali.

CORS upload browser R2, UAT manual dan verifikasi TLS/ingress staging tetap terbuka.
Keputusan production tetap NOT READY. Pemisahan source tidak melakukan migration remote,
mengubah database/storage, menghapus bucket, atau menerapkan deployment production.
