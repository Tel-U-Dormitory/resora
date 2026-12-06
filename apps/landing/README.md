# Landing Page Asrama

Website publik Next.js/Bun, sekarang aplikasi terpisah di workspace resora-v2.
Source awal disalin dari landing-page-asrama commit c0dd82a dengan izin pengguna
pada 6 Desember 2026; repository asal tetap utuh. Runtime/deployment tetap dapat
terpisah dari CMS, meskipun source kini berada di satu branch/workspace.

Gunakan pnpm workspace dari root, bukan bun install di aplikasi ini:

```sh
pnpm install --frozen-lockfile
```

Untuk lingkungan integrasi lokal terisolasi, ikuti [workflow CMS lokal](../../docs/modules/cms/local-development.md).
Launcher pada root memberikan CMS_API_BASE_URL, SITE_URL, NEXT_PUBLIC_SITE_URL dan fixture flag:

```sh
bun --no-env-file scripts/cms-local.ts landing
```

Alternatif dari root dengan env server-only yang sudah dikonfigurasi:

```sh
pnpm --filter landing dev
pnpm --filter landing lint
pnpm --filter landing check-types
pnpm --filter landing test
pnpm --filter landing build
```

Port default landing 3002. Pilih Node 24 pada PATH sesuai README root untuk
subprocess tooling build; Bun tetap runtime pada scripts aplikasi.

Berita, dokumentasi, pengumuman dan daftar prestasi membaca CMS melalui server Next.js.
Kegiatan dan profil SR belum diintegrasikan; PUBLIC_CONTENT_FIXTURES tidak menjadi
fallback CMS. Build tidak mengambil konten CMS; CMS_API_BASE_URL diperlukan saat
request runtime. Copy .env.example menjadi .env.local hanya jika tidak memakai launcher.
Jangan menaruh credential/database/R2 key di env landing.

Kontrak konsumen untuk perluasan event, profil SR, katalog gedung, konten halaman dan
tur foto tersedia di [kontrak Fase 6](../../docs/modules/cms/landing-page-phase6-api-contract.md)
dan [OpenAPI](docs/phase6-public-api.openapi.json). Tipe DTO dan mapper sudah tersedia
di src/features/public-content/phase6-contracts.ts; endpoint backend dan wiring runtime belum dibuat.

[Kontrak API](docs/cms-api-contract.md) · [Fase 3](../../docs/modules/cms/integration-phase3.md) · [Fase 4](../../docs/modules/cms/integration-phase4.md) · [Container/deployment](../../docs/modules/cms/integration-phase5.md).
