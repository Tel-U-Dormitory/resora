# Perintah

Semua perintah proyek. Jalankan dari akar repo kecuali disebut lain. `pnpm run check:docs` menolak perintah baru yang belum tertulis di sini.

**Tanda ⚠** berarti mengubah database atau layanan luar. Pastikan sasarannya dulu.

## Yang paling sering

| Mau apa | Perintah |
| --- | --- |
| Memasang dependensi | `pnpm install --frozen-lockfile` |
| Menjalankan aplikasi | `pnpm run dev` |
| Memeriksa sebelum commit | `pnpm run check-types`, `pnpm run lint`, `pnpm run test:offline` |
| Memperbarui dokumen | `pnpm run context` |
| Pemeriksaan lengkap seperti CI | `pnpm run verify:pr` |

## Menjalankan dan membangun

| Perintah | Fungsi |
| --- | --- |
| `pnpm run dev` | Web (3001) dan server (3000) bersamaan |
| `pnpm run dev:web` | Web saja |
| `pnpm run dev:server` | Server saja |
| `pnpm run build` | Membangun semuanya untuk produksi |
| `pnpm run env:generate` | Membuat ulang tipe env setelah `.env.schema` berubah |
| `pnpm run postinstall` | Sama dengan di atas, berjalan sendiri setelah pemasangan |

## Memeriksa kode

| Perintah | Fungsi |
| --- | --- |
| `pnpm run check-types` | TypeScript semua paket |
| `pnpm run lint` | Biome, hanya membaca |
| `pnpm run check` | Biome, sekaligus **memperbaiki berkas** |
| `pnpm run check:architecture` | Batas modul dan pemilik tabel |
| `pnpm run check:docs` | Dokumen cocok dengan kode |
| `pnpm run check:version` | Nomor versi sudah naik sesuai pekerjaan sejak rilis terakhir |
| `pnpm run context` | Mengisi bagian otomatis dokumen, menunjukkan modul yang dokumennya perlu dibaca ulang, dan keadaan git |
| `pnpm run check:type` | Mencari ukuran huruf mentah. Masih gagal karena gaya lama; pastikan jumlahnya tidak bertambah |
| `pnpm run check:tokens` | Mencari warna dan ukuran mentah. Keadaannya sama |
| `pnpm run verify:pr` | Arsitektur, dokumen, lint, tipe, tes, uji skrip beban, lalu build. Sama dengan CI |

## Tes

Satu berkas atau satu folder bisa dijalankan langsung:

```bash
bun --no-env-file test packages/api/src/modules/dt
```

| Perintah | Yang diuji |
| --- | --- |
| `pnpm run test:offline` | **Semua tes tanpa database.** Yang ini paling sering dipakai |
| `pnpm run test:attendance` | Absensi dan alur kegiatan |
| `pnpm run test:check-in` | Scan: waktu, jarak, QR, kode |
| `pnpm run test:committee` | Kepanitiaan |
| `pnpm run test:broadcast` | Inbox dan pengumuman |
| `pnpm run test:notification` | Notifikasi: isi, penerima, dan pengirimannya |
| `pnpm run test:daily-log` | inDorm |
| `pnpm run test:aspiration` | Aspirasi dan API publiknya |
| `pnpm run test:dashboard` | Beranda dan ringkasan Ditmawa |
| `pnpm run test:identity` | Skema dan pembacaan identitas |
| `pnpm run test:auth` | Masuk, aturan sandi, pembatasan percobaan |
| `pnpm run test:password-reset` | Lupa sandi dan emailnya |
| `pnpm run test:rbac` | Hak akses dan data organisasi |
| `pnpm run test:system-admin` | Superadmin pertama dan haknya |
| `pnpm run test:account-lifecycle` | Administrasi akun |
| `pnpm run test:provision` | Impor akun SR dari CSV |
| `pnpm run test:backup` | Cadangan database |
| `pnpm run test:smoke` | Pesan galat koneksi database |
| `pnpm run test:ui` | Penentuan alamat server di web |
| `pnpm run test:loadtest` | Skrip uji beban, tanpa mengirim apa pun ke jaringan |

Penilaian, pelanggaran, kebersihan, Dorm Team, peserta luar, dan CMS tidak punya perintah singkat. Jalankan foldernya seperti contoh di atas; perintahnya ada di `implementasi.md` masing-masing.

### Tes integrasi

Berkas `*.integration.test.ts` butuh PostgreSQL lokal sekali pakai. Tanpa variabel di bawah, tesnya **dilewati**, bukan gagal, jadi perhatikan angka *skip*.

| Variabel | Dipakai oleh |
| --- | --- |
| `RESORA_API_TEST_DB_URL` | aspirasi, kabar, notifikasi, kebersihan, CMS, inDorm, beranda, Dorm Team, peserta luar, akun, pelanggaran |
| `RESORA_IDENTITY_TEST_DB_URL` | identitas, auth, impor akun, absensi, scan, organisasi |
| `RESORA_PENILAIAN_TEST_DB_URL` | penilaian dan formulir |
| `RESORA_POINTS_TEST_DB_URL` | poin kehadiran |
| `RESORA_EVENT_ADMIN_TEST_DB_URL` | pengelolaan kegiatan |
| `RESORA_ACTIVITY_TEST_DB_URL` | pendaftaran kegiatan internal |
| `RESORA_COMMITTEE_API_TEST_DB_URL`, `RESORA_COMMITTEE_TEST_DB_URL` | kepanitiaan dan skemanya |
| `RESORA_PERMISSION_TEST_DB_URL` | izin tambahan |
| `RESORA_ADMIN_LIFECYCLE_TEST_DB_URL` | administrasi akun |
| `RESORA_BACKUP_TEST_DB_URL`, `RESORA_BACKUP_RESTORE_TEST_DB_URL` | cadangan dan pemulihan |

`RESORA_API_TEST_DB_URL` hanya menerima host `127.0.0.1` dengan nama database `resora_identity_test_e2e`; tes membuat dan **menghapus** database turunannya sendiri. Syarat variabel lain tertulis di awal berkas tesnya. Jangan pernah mengisi dengan alamat dev atau produksi.

### Uji browser

Berkasnya tidak ikut git, jadi hanya jalan di komputer yang memilikinya.

| Perintah | Fungsi |
| --- | --- |
| `pnpm run test:e2e` | Menyalakan database uji, mengisinya, lalu menjalankan Playwright |
| `pnpm run e2e:db:up` | Menyalakan database uji saja (port 54329, hilang saat dimatikan) |
| `pnpm run e2e:db:down` | Mematikan dan membuangnya |

### Uji beban

Memakai k6 terhadap lingkungan terisolasi. **Jangan ke produksi.** Baca [panduannya](../tests/resora-loadtest/README.md) sebelum menjalankan apa pun.

## Database

| Perintah | Fungsi |
| --- | --- |
| `pnpm run db:check` | Mencoba koneksi `DATABASE_URL`, tanpa membaca data |
| `pnpm run db:check:direct` | Sama, untuk `DIRECT_DB_URL` |
| `pnpm run db:generate` | Membuat berkas migrasi dari perubahan skema. Tambahkan `--name=nama_perubahan` |
| `pnpm run db:migrate:local` | ⚠ Migrasi ke PostgreSQL lokal. Pakai `--check` dulu, lalu `--apply` |
| `pnpm run db:migrate` | ⚠ Migrasi ke `dev` atau `prod`, misalnya `pnpm run db:migrate dev --check`. Langkah produksi ada di [deployment](deployment.md#migrasi-produksi) |
| `pnpm run db:studio` | ⚠ Membuka penjelajah data Drizzle. Bisa mengubah isi |
| `pnpm run db:push` | ⚠ Menyamakan skema tanpa migrasi. **Jangan dipakai di Supabase** |
| `pnpm run db:start` | Menyalakan PostgreSQL lokal di Docker |
| `pnpm run db:watch` | Sama, dengan log di terminal |
| `pnpm run db:stop` | Menghentikannya, data tetap ada |
| `pnpm run db:down` | Menghapus kontainernya, datanya tetap di volume |

## Docker

| Perintah | Fungsi |
| --- | --- |
| `pnpm run docker:build` | Membangun image web dan server |
| `pnpm run docker:up` | Membangun dan menjalankan di latar belakang |
| `pnpm run docker:logs` | Mengikuti log |
| `pnpm run docker:down` | Menghentikan dan menghapus kontainer |

## Operator

Semua perintah ini **simulasi sampai ditambah `--apply`**, kecuali disebut lain. Sandi yang dihasilkan disimpan di `.private/`.

| Perintah | Fungsi | Sasaran |
| --- | --- | --- |
| `pnpm run org:seed` | ⚠ Mengisi departemen, jabatan, dan gedung resmi | Hanya database uji lokal |
| `pnpm run sr:provision` | ⚠ Impor akun SR, dengan `--input <csv>` | Hanya database uji lokal |
| `pnpm run system-admin:bootstrap` | ⚠ Membuat superadmin pertama. [Panduan](deployment.md#superadmin-pertama) | Sesuai `--target` |
| `pnpm run auth:reset-link` | ⚠ Membuat tautan ganti sandi. [Panduan](deployment.md#pemulihan-sandi) | Sesuai `--target` |
| `pnpm run auth:generate` | Membuat ulang skema Better Auth. Langsung menulis berkas `packages/db/src/schema/auth.ts`, jadi periksa hasilnya | Berkas kode |

Akun SR di dev dan produksi dibuat lewat aplikasi, di Administrasi akun, bukan lewat `sr:provision`.

`apps/server/src/scripts/prepare-clean-dorm.ts` menyiapkan gedung, kamar, dan tiga akun rekaan untuk mencoba modul kebersihan di database lokal. Skrip ini tidak punya nama singkat.

## Perintah per paket

Kebanyakan sudah punya nama singkat di atas. Sisanya dijalankan dengan `pnpm --filter <nama paket> run <skrip>`. Nama paketnya `web`, `server`, `@resora/api`, `@resora/auth`, `@resora/db`, `@resora/storage`, dan `@resora/ui`.

### `apps/web`

| Skrip | Fungsi |
| --- | --- |
| `dev`, `build`, `check-types`, `env:generate` | Dipanggil perintah akar |
| `start` | Menjalankan hasil build di port 3001 |
| `test:e2e`, `test:e2e:ui` | Playwright, tanpa atau dengan antarmukanya. Database uji harus sudah menyala |
| `build:cf`, `preview:cf` | Membangun dan mencoba versi Cloudflare Workers |
| `deploy:cf` | ⚠ Memasang ke Cloudflare. Bukan jalur produksi |

### `apps/server`

| Skrip | Fungsi |
| --- | --- |
| `dev`, `build`, `check-types`, `env:generate` | Dipanggil perintah akar |
| `start` | Menjalankan hasil build |
| `compile` | Membuat satu berkas program mandiri |
| `db:check`, `db:check:direct` | Dipanggil perintah akar |
| `db:seed:dev` | ⚠ Mengisi data contoh ke database dev. Simulasi sampai `--apply` |
| `sr:provision`, `org:seed`, `system-admin:bootstrap`, `auth:reset-link`, `auth:generate` | Lihat [Operator](#operator) |
| `e2e:seed`, `e2e:server` | Data dan server untuk uji browser. Hanya di komputer yang punya berkasnya |

### `packages/db`

| Skrip | Fungsi |
| --- | --- |
| `check-types`, `db:push`, `db:generate`, `db:studio`, `db:migrate`, `db:migrate:local` | Dipanggil perintah akar |
| `db:migrate:deploy` | Nama lain `db:migrate` |

### `packages/ui`

| Skrip | Fungsi |
| --- | --- |
| `check-types` | Dipanggil perintah akar |
| `storybook` | Melihat komponen satu per satu di port 6006 |
| `build-storybook` | Membangun Storybook jadi berkas statis |
| `verify:storybook` | Memeriksa hasilnya di browser, termasuk aksesibilitas |

### `packages/api`

Hanya `check-types`, dipanggil perintah akar.

### `packages/auth`

Hanya `check-types`, dipanggil perintah akar.

### `packages/storage`

Hanya `check-types`, dipanggil perintah akar.
