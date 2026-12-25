# Struktur folder

Peta seluruh isi repo dan fungsinya. Alasan pembagiannya ada di [arsitektur](architecture.md). `pnpm run check:docs` menolak folder baru yang belum dijelaskan di sini.

## Gambaran cepat

```text
RESORA-NEW/
├── apps/
│   ├── web/              antarmuka (Next.js), port 3001
│   └── server/           API (Express di Bun), port 3000
├── packages/
│   ├── api/              aturan bisnis dan router tRPC
│   ├── auth/             masuk, sesi, identitas aktif
│   ├── db/               skema, migrasi, koneksi database
│   ├── storage/          berkas di Cloudflare R2
│   ├── ui/               token, komponen, cangkang aplikasi
│   └── config/           konfigurasi bersama dan penjaga arsitektur
├── docs/                 dokumentasi
├── scripts/              pemeriksa dan alat repo
├── tests/                uji beban
├── deploy/               contoh konfigurasi ingress
└── .github/              CI/CD
```

Aku mau mengubah ..., bukanya di mana?

| Yang mau diubah | Tempat |
| --- | --- |
| Tampilan atau alur satu fitur | `apps/web/src/features`, folder fiturnya |
| Aturan bisnis atau hak akses | `packages/api/src/modules`, folder modulnya |
| Menu, izin layar, remah roti | `apps/web/src/lib/rbac.ts` |
| Warna, ukuran, komponen dasar | `packages/ui/src` |
| Tampilan kaca | `apps/web/src/styles/kaca.css` |
| Tabel atau kolom | `packages/db/src/schema`, lalu buat migrasi |
| Kalimat galat | `apps/web/src/lib/admin-errors.ts` |
| Pesan rilis dan tur | `apps/web/src/lib/whats-new.tsx` |
| Variabel env | `.env.schema` di `apps/server` atau `apps/web` |

Kode tiap fitur, dari layar sampai tabel, didaftar di [dokumen modulnya](README.md#modul).

## Akar repo

| Isi | Fungsi |
| --- | --- |
| `README.md` | Pintu masuk untuk orang baru |
| `CONTEXT.md` | Kondisi terbaru dan serah terima antarsesi |
| `AGENTS.md` | Aturan kerja untuk agent dan orang |
| `CLAUDE.md` | Mengarahkan Claude ke dua berkas di atas |
| `.claude` | `settings.json` berisi pengingat otomatis supaya Claude membaca aturan saat mulai dan melanjutkan sesi |
| `package.json` | Versi aplikasi dan semua [perintah akar](perintah.md) |
| `pnpm-workspace.yaml` | Daftar paket dan versi dependensi bersama (*catalog*) |
| `pnpm-lock.yaml` | Kunci versi dependensi. Diubah pnpm, bukan tangan |
| `turbo.json` | Urutan dan cache tugas antarpaket |
| `tsconfig.json` | Titik awal TypeScript, meneruskan ke `packages/config` |
| `biome.json` | Aturan lint dan format |
| `bunfig.toml` | Mencegah Bun memuat `.env` diam-diam |
| `docker-compose.yml` | Menjalankan semuanya lokal, termasuk PostgreSQL |
| `docker-compose.prod.yml` | Susunan produksi dari image GHCR |
| `.dockerignore`, `.gitignore`, `.gitattributes` | Berkas yang diabaikan dan aturan akhir baris |
| `.github` | Workflow CI/CD |
| `.agent`, `.codex` | Panduan (*skill*) untuk AI agent. Isi keduanya sama, untuk alat yang berbeda |
| `bts.jsonc`, `bun.lock` | Sisa pembuatan proyek. Tidak dipakai; pengelola paketnya pnpm |
| `apps`, `packages`, `docs`, `scripts`, `tests`, `deploy` | Dijelaskan di bawah |

`.private/`, `.env`, `node_modules/`, `.next/`, `dist/`, `tmp/`, dan `graphify-out/` hanya ada di komputer dan tidak ikut git. `.private/` berisi rahasia operasi; jangan dibuka tanpa keperluan.

## Web

`apps/web` adalah aplikasi Next.js.

| Isi | Fungsi |
| --- | --- |
| `apps/web/src` | Kode aplikasi |
| `apps/web/public` | Berkas statis |
| `apps/web/next.config.ts` | Konfigurasi Next.js, termasuk penerusan `/trpc` dan `/api/auth` |
| `apps/web/Dockerfile` | Image produksi |
| `apps/web/vercel.json` | Pemasangan di Vercel |
| `apps/web/wrangler.jsonc`, `apps/web/open-next.config.ts` | Pratinjau di Cloudflare Workers |
| `apps/web/components.json` | Pengaturan alat shadcn |

Di dalam `src`:

| Folder | Fungsi |
| --- | --- |
| `apps/web/src/app` | Rute. Isinya tipis: memasang halaman dari `features` |
| `apps/web/src/features` | Satu folder per fitur: halaman, formulir, dan logika layarnya. Fitur lain hanya boleh memakai `public.ts` |
| `apps/web/src/components` | Cangkang aplikasi dan komponen lintas fitur: navigasi, lembar akun, tur, PWA |
| `apps/web/src/components/pola` | Pola halaman bersama: dua panel, daftar, isi, tab |
| `apps/web/src/lib` | Izin layar, navigasi, notifikasi dan nadanya, tanggal, draf, unggah, pesan galat |
| `apps/web/src/utils` | Klien tRPC, alamat server, dan cache |
| `apps/web/src/styles` | `kaca.css` dan huruf |

Fitur dan modulnya:

| Folder di `features` | Modul |
| --- | --- |
| `auth`, `accounts`, `profile` | [Akun dan identitas](modules/identitas/prd.md) |
| `events`, `attendance`, `scan` | [Kegiatan dan absensi](modules/kegiatan-absensi/prd.md) |
| `committee` | [Kepanitiaan](modules/kepanitiaan/prd.md) |
| `penilaian`, `penilaian-forms`, `penilaian-hub`, `penilaian-kelola` | [Penilaian](modules/penilaian/prd.md) |
| `activity` | [Peserta luar](modules/peserta-luar/prd.md) |
| `broadcast` | [Inbox dan pengumuman](modules/kabar/prd.md) |
| `daily-log` | [inDorm](modules/indorm/prd.md) |
| `aspiration` | [Aspirasi](modules/aspirasi/prd.md) |
| `violations` | [Pelanggaran](modules/pelanggaran/prd.md) |
| `clean-dorm` | [Kebersihan kamar](modules/kebersihan/prd.md) |
| `dt` | [Dorm Team](modules/dorm-team/prd.md) |
| `cms` | [Website asrama](modules/website-asrama/prd.md) |
| `dashboard` | [Beranda dan Ditmawa](modules/beranda/prd.md) |

Berkas statis:

| Isi | Fungsi |
| --- | --- |
| `apps/web/public/assets` | Maskot Galih, ilustrasi ubin, dan gambar aplikasi |
| `apps/web/public/assets/notif` | Nada, ikon Galih, dan spanduk [notifikasi](modules/notifikasi/prd.md) |
| `apps/web/public/ikon` | Ikon pemasangan PWA |
| `apps/web/public/pekerja.js` | Service worker: luring dan penerima notifikasi |

## Server

`apps/server` menyalakan API. Aturan bisnisnya tidak di sini, tetapi di `packages/api`.

| Isi | Fungsi |
| --- | --- |
| `apps/server/src` | Kode server |
| `apps/server/src/index.ts` | Titik nyala: port, tugas berkala, dan pengiriman notifikasi |
| `apps/server/src/app.ts` | Susunan Express: keamanan, auth, tRPC, rute publik |
| `apps/server/src/context.ts` | Isi konteks tiap permintaan tRPC |
| `apps/server/src/services.ts` | Membuat koneksi database, penyimpanan, dan auth |
| `apps/server/src/public-cms.ts`, `apps/server/src/public-directory.ts`, `apps/server/src/public-openapi.ts`, `apps/server/src/public-aspiration.ts` | API publik untuk situs asrama |
| `apps/server/src/database-backup.ts` | Unduhan cadangan database |
| `apps/server/src/vercel-app.ts` | Titik nyala versi Vercel |
| `apps/server/src/scripts` | [Perintah operator](perintah.md#operator) |
| `apps/server/Dockerfile` | Image produksi |
| `apps/server/app.mjs`, `apps/server/vercel.json` | Pemasangan di Vercel |
| `apps/server/tsdown.config.ts` | Pembungkusan kode |

## Paket

### API

`packages/api` berisi aturan bisnis.

| Folder | Fungsi |
| --- | --- |
| `packages/api/src/modules` | Satu folder per pemilik data. Hanya pemilik yang membaca tabelnya |
| `packages/api/src/application` | Alur yang memakai beberapa modul: kegiatan dengan absensi, akun dengan DT, jadwal penilaian |
| `packages/api/src/transport` | Router tRPC untuk alur di `application` |
| `packages/api/src/contracts` | Gabungan bentuk masukan milik beberapa modul |
| `packages/api/src/routers` | Tempat semua router dipasang |
| `packages/api/src/utils` | Alat teknis: tanggal WIB, CSV, foto, galat, teks polos |
| `packages/api/src/tests` | Data dan database bersama untuk tes integrasi |

Berkas yang lazim di satu modul:

| Berkas | Fungsi |
| --- | --- |
| `<modul>.router.ts` | Pintu tRPC, tipis |
| `<modul>.contracts.ts` | Skema masukan, tipe, dan konstanta. Aman dipakai browser |
| `<modul>.service.ts` | Aturan bisnis dan akses database |
| `<modul>.policy.ts` atau `<modul>-policy.ts` | Aturan murni tanpa database, mudah dites |
| `<modul>.public.ts` | Satu-satunya pintu untuk modul lain |
| `<modul>.test.ts` | Tes tanpa database |
| folder `tests` | Tes integrasi, dengan database uji |

### Lainnya

| Folder | Fungsi |
| --- | --- |
| `packages/auth` | Better Auth, pembacaan identitas aktif, ganti dan reset sandi |
| `packages/db` | Semua tentang database |
| `packages/db/src` | Koneksi, data organisasi resmi, periode menjabat, relasi |
| `packages/db/src/schema` | Definisi tabel, satu berkas per pemilik |
| `packages/db/src/migrations` | Migrasi yang sudah dibuat. Hanya bertambah, tidak pernah diubah |
| `packages/db/scripts` | Penjalan dan pemeriksa migrasi |
| `packages/storage` | Unggah, unduh, dan hapus objek R2 |
| `packages/ui` | Sistem tampilan |
| `packages/ui/src` | Kode sistem tampilan |
| `packages/ui/src/components` | Komponen dasar: tombol, isian, lembar, tabel |
| `packages/ui/src/shell` | Cangkang: bilah atas, menu samping, navigasi bawah |
| `packages/ui/src/hooks` | Perilaku bersama, misalnya tombol kembali menutup lembar |
| `packages/ui/src/lib` | Efek kaca dan penggabung kelas |
| `packages/ui/src/styles` | Token dan kelas tipografi |
| `packages/ui/src/stories` | Contoh komponen untuk Storybook |
| `packages/ui/scripts` | Pemeriksa Storybook |
| `packages/ui/.storybook` | Pengaturan Storybook |
| `packages/config` | `tsconfig` bersama, pemilik tabel, dan pemeriksa batas modul |

## Dokumentasi

| Isi | Fungsi |
| --- | --- |
| `docs/modules` | Satu folder per modul: `prd.md` (kebutuhan) dan `implementasi.md` (hasil) |
| `docs/decisions` | Keputusan arsitektur dan alasannya |
| `docs/reference` | Pedoman HCO dan kontrak API publik |

Berkas langsung di `docs` didaftar di [indeks dokumentasi](README.md).

## Alat dan operasi

| Isi | Fungsi |
| --- | --- |
| `scripts/context.ts` | Mengisi bagian otomatis dokumen dan memeriksanya |
| `scripts/module-map.ts` | Peta modul dokumen ke kodenya |
| `scripts/check-architecture.ts` | Menjalankan pemeriksaan batas modul |
| `scripts/check-design-tokens.ts`, `scripts/check-design-tokens.test.ts` | Mencari warna dan ukuran mentah, beserta tesnya |
| `scripts/check-version.ts`, `scripts/check-version.test.ts` | Memeriksa kenaikan versi, dipakai hook agent, beserta tesnya |
| `scripts/check-typography.mjs` | Mencari ukuran huruf di luar `rs-text-*` |
| `scripts/test-offline.ts` | Menjalankan semua tes tanpa database |
| `scripts/verify-production-images.sh` | Menguji image Docker, dipakai CI |
| `.github/workflows` | Pemeriksaan PR, pembuatan image, dan [deployment](deployment.md#workflow) |
| `deploy/traefik` | Contoh ingress produksi dan panduannya |
| `tests/resora-loadtest` | [Uji beban](../tests/resora-loadtest/README.md) dengan k6 dan akun rekaan |

Uji browser (folder `e2e` di web, `docker-compose.e2e.yml`, dan pasangannya) hanya ada di komputer pemilik proyek dan sengaja tidak ikut git.
