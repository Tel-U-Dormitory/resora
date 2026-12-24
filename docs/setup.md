# Setup

## Yang dibutuhkan

Node.js 24, Bun 1.3.13, pnpm 10.33.4 (`corepack enable pnpm`), Docker, Git.

```bash
pnpm install --frozen-lockfile
```

## Env

Nilai diperiksa Varlock dari berkas `.env.schema` di tiap paket. Skema itulah daftar lengkap dan penjelasannya. Mulai dari contohnya, dan jangan pernah meng-commit `.env`:

```bash
cp apps/server/.env.example apps/server/.env
```

```bash
cp apps/web/.env.example apps/web/.env
```

| Berkas | Wajib diisi |
| --- | --- |
| `apps/server/.env` | `DATABASE_URL`, `BETTER_AUTH_SECRET` (minimal 32 karakter), `BETTER_AUTH_URL`, `CORS_ORIGIN` |
| `apps/web/.env` | `NEXT_PUBLIC_SERVER_URL` |

Nilai lokal: `BETTER_AUTH_URL=http://localhost:3000`, `CORS_ORIGIN=http://localhost:3001`, `NEXT_PUBLIC_SERVER_URL=http://localhost:3000`. `packages/db` membaca env server, jadi tidak perlu salinan.

Setelah skema berubah:

```bash
pnpm run env:generate
```

### Variabel lain

Semuanya boleh dibiarkan sesuai contoh untuk pengembangan lokal.

| Variabel server | Guna |
| --- | --- |
| `DIRECT_DB_URL` | Koneksi langsung untuk migrasi |
| `DB_POOL_MAX`, `DB_POOL_IDLE_TIMEOUT_MS` | Jumlah dan umur koneksi database |
| `DB_SSL_CA` | Sertifikat CA database. Bila diisi, sertifikat server wajib cocok |
| `AUTH_RATE_LIMIT_ENABLED` | Pembatasan percobaan masuk |
| `AUTH_PERF_DIAGNOSTICS_ENABLED` | Catatan lama waktu permintaan |
| `AUTH_PROXY_SECRET`, `AUTH_PROXY_MODE` | Bukti permintaan datang dari proxy. Wajib di produksi |
| `PASSWORD_RESET_EMAIL_ENABLED`, `SMTP_USER`, `SMTP_PASS`, `SMTP_PORT` | Email lupa sandi |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | Notifikasi perangkat. Kosong berarti fiturnya mati. Buat sepasang dengan `pnpm --filter @resora/api exec web-push generate-vapid-keys` |
| `DATABASE_BACKUP_ENABLED` | Unduhan cadangan oleh superadmin |

| Variabel web | Guna |
| --- | --- |
| `API_UPSTREAM_URL` | Alamat server untuk penerusan `/trpc` dan `/api` |
| `SERVER_URL` | Alamat server saat halaman dirender di server |
| `MAINTENANCE` | `true` mengganti semua halaman dengan [layar pemeliharaan](deployment.md#mode-pemeliharaan) |
| `RESORA_RELEASE_*` | Identitas rilis untuk pemeriksaan kesiapan |
| `RESORA_EVALUATOR_MODE`, `RESORA_EVALUATOR_ACCOUNTS` | Pengganti akun cepat saat dev. Diabaikan di produksi |

### R2 (opsional)

Isi keenam variabel `R2_*` atau kosongkan semuanya; terisi sebagian membuat server menolak menyala. Bucket dan token dev terpisah dari produksi. CORS bucket harus mengizinkan `PUT` dari alamat web dengan header `Content-Type` dan `If-None-Match`.

## Menjalankan

```bash
pnpm run dev
```

Web di port 3001, server di port 3000. Jalankan sebagian dengan `pnpm run dev:web` atau `pnpm run dev:server`. Cek koneksi database dengan `pnpm run db:check`.

Supabase: pakai Session Pooler port 5432. Direct Connection butuh IPv6. Jangan pakai port 6543 dan jangan mematikan pemeriksaan TLS.

### Akun untuk mencoba

Tidak ada akun bawaan. Untuk database dev bersama, minta akun ke pemilik proyek. Untuk database lokal, lihat [perintah operator](perintah.md#operator). Jangan memakai akun atau sandi orang lain.

## Database

Ubah skema di `packages/db/src/schema/`, lalu:

```bash
pnpm run db:generate --name=nama_perubahan
```

Baca SQL-nya, commit seluruh foldernya, lalu terapkan.

| Target | Periksa | Terapkan |
| --- | --- | --- |
| Lokal (Docker) | `pnpm run db:migrate:local --check` | `pnpm run db:migrate:local --apply` |
| Dev (Supabase) | `pnpm run db:migrate dev --check` | `pnpm run db:migrate dev` |
| Produksi | [Lihat deployment](deployment.md#migrasi-produksi) | |

Target dev dan produksi membaca `.private/db-migration/dev.env` dan `prod.env`, dengan empat isian: `DB_MIGRATION_URL`, `DB_PROJECT_REF`, `DB_CONNECTION_MODE` (`session` atau `direct`), dan `DB_CA_FILE`. Jangan pakai `db:push` di Supabase.

Postgres lokal: `pnpm run db:start` dan `pnpm run db:stop`.

## Memeriksa

Sebelum mengirim perubahan:

```bash
pnpm run verify:pr
```

Isinya sama dengan CI. Pemeriksaan satu per satu, tes tiap modul, dan tes integrasi ada di [daftar perintah](perintah.md).

## Bila bermasalah

| Gejala | Kemungkinan dan jalan keluar |
| --- | --- |
| Server menolak menyala dan menyebut nama variabel | `.env` belum lengkap. Cocokkan dengan `.env.schema` |
| Menyebut `R2_*` | Variabel R2 terisi sebagian. Isi keenamnya atau kosongkan semuanya |
| Koneksi database gagal atau DNS tidak ketemu | Direct Connection butuh IPv6. Pakai Session Pooler port 5432, lalu `pnpm run db:check` |
| Masuk berhasil tetapi langsung keluar lagi | `CORS_ORIGIN` atau `BETTER_AUTH_URL` tidak sama persis dengan alamat yang dibuka |
| Kiriman ditolak padahal sudah masuk | Halaman dibuka dari alamat lain, misalnya IP komputer, bukan `localhost` |
| Tipe env tidak dikenali | Jalankan `pnpm run env:generate` |
| Unggah foto gagal di dev | R2 belum diisi, atau CORS bucket belum mengizinkan alamat web |
| Kamera atau lokasi tidak muncul di HP | Browser hanya mengizinkannya di HTTPS atau `localhost` |
| Versi PWA lama terus muncul | Tutup semua tab aplikasi, atau hapus data situs di browser |
| `pnpm run check:docs` gagal | Bacalah berkas yang disebut. Bila tertulis "basi", jalankan `pnpm run context` |
| Banyak tes *skip* | Itu tes integrasi yang belum diberi database. Lihat [tes integrasi](perintah.md#tes-integrasi) |
