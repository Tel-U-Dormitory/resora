# Deployment dan operasi

Produksi: `https://resora.telkomdormitory.com`, dua aplikasi Docker di Coolify (`resora-server` dan `resora-web`) di belakang Traefik dan Cloudflare. Pengaturan ingress ada di [deploy/traefik](../deploy/traefik/README.md).

Alur cabang: `dev`, lalu `staging`, lalu `main`. Merge ke `main` berarti setuju rilis.

## Versi

Memakai [semantic versioning](https://semver.org/lang/id/), `besar.fitur.perbaikan`. Naik sekali per rilis ke `main`, bukan per commit, mengikuti perubahan terbesarnya.

| Naik | Kapan | Dari 3.0.0 |
| --- | --- | --- |
| Besar | Aplikasi dirombak, atau cara maupun data lama tidak lagi cocok | 4.0.0 |
| Fitur | Ada fitur atau alur baru, yang lama tetap jalan | 3.1.0 |
| Perbaikan | Hanya membetulkan bug atau hal kecil | 3.0.1 |

Angka di kanannya kembali ke 0. Nomor yang sudah dirilis tidak dipakai ulang dan tag-nya tidak dipindah.

1. Sebelum merge ke `main`, samakan versi di `package.json` akar, `apps/web`, `apps/server`, dan `VERSI_APP` di `apps/web/src/lib/whats-new.tsx`. Tes menolak bila berbeda.
2. Setelah rilis terpasang dan [diperiksa](#setelah-rilis), beri tag commit `main` yang dirilis:

   ```bash
   git tag -a v3.0.0 <sha> -m "RESORA v3.0.0"
   git push origin v3.0.0
   ```

`pnpm run check:version` membandingkan versi sekarang dengan rilis terakhir (tag tertinggi, atau `main` bila tag-nya belum ada) dan commit sejak itu. `feat` berarti fitur, tanda `!` atau `BREAKING CHANGE:` berarti besar, dan selebihnya perbaikan. Dokumen, tes, dan alat repo tidak dihitung. Ini batas paling rendah; perubahan yang lebih besar dari judul commit-nya tetap dinaikkan lebih tinggi.

Claude Code menjalankannya sendiri lewat `.claude/settings.json`, asalkan sesinya dibuka dari folder repo ini:

- Saat agent selesai bekerja: diingatkan sekali untuk tiap cabang dan versi yang dibutuhkan.
- Saat agent akan membuat atau menggabungkan PR ke `main`, atau push dan merge langsung ke `main`: ditolak sampai versinya naik.

Agent lain dan orang menjalankan perintahnya sendiri. Merge lewat situs GitHub tidak ikut diperiksa.

Riwayat: 1.0.0 rilis awal, 2.0.0 menambah modul-modul besar, 2.1.0 menambah CMS publik, bukti izin, dan QR identitas, 3.0.0 antarmuka baru dan PWA. Selama dikerjakan, 3.0.0 sempat ditulis 3.1.0, jadi nama itu masih ada di cabang, commit, dan migrasi lama.

## Workflow

| Berkas di `.github/workflows` | Kapan | Hasil |
| --- | --- | --- |
| `ci.yml` | PR ke dev, staging, main | `verify:pr` |
| `docker-verify.yml` | PR ke dev, staging | Bangun dan uji image |
| `docker-publish.yml` | Push ke staging, main | Image GHCR bertanda SHA commit |
| `deploy-coolify.yml` | Setelah publish `main`, atau manual | Pasang server, lalu web |

Lingkungan `production` di GitHub butuh rahasia `COOLIFY_TOKEN` dan variabel `COOLIFY_URL`, `COOLIFY_SERVER_UUID`, `COOLIFY_WEB_UUID`, `COOLIFY_AUTO_DEPLOY`. Deploy otomatis hanya jalan bila yang terakhir bernilai `true`.

## Migrasi produksi

Workflow berhenti sendiri bila rilis membawa migrasi baru. Urutannya:

1. Buat cadangan dan pastikan bisa dipulihkan.
2. Periksa:

   ```bash
   pnpm db:migrate prod --check
   ```

3. Terapkan dengan ref proyek produksi:

   ```bash
   pnpm db:migrate prod --apply --confirm <ref-proyek>
   ```

4. Jalankan `deploy-coolify.yml` manual dengan `migrations_applied=true`.

Migrasi tidak pernah berjalan saat server menyala.

## Setelah rilis

Workflow memasang server dulu, lalu web. Bila salah satunya gagal, tag lama dikembalikan dan kontainer lama tetap melayani. Setelah selesai, pastikan:

1. Kedua aplikasi di Coolify berstatus sehat dan memakai SHA yang sama.
2. `https://resora.telkomdormitory.com/masuk` terbuka dan versinya benar.
3. Masuk dengan akun sendiri, lalu buka Beranda, Kegiatan, dan satu modul yang berubah.
4. Situs asrama masih bisa mengambil `/api/v1/public/cms/taxonomy`.
5. Log server bersih dari `reconcileEventSessions gagal`, `reconcileEvaluationPeriods gagal`, dan `notify... gagal`.

## Rollback

Jalankan `deploy-coolify.yml` manual dengan SHA sebelumnya. Jangan pakai tombol rollback Coolify. Rollback kode tidak membalik database, jadi pastikan kode lama masih cocok dengan skema baru sebelum menyetel `migrations_applied=true`.

## Env produksi

Selain [yang wajib di setup](setup.md#env), produksi butuh:

| Variabel | Catatan |
| --- | --- |
| `AUTH_PROXY_SECRET` | Wajib; server menolak menyala tanpanya. Nilainya sama dengan di proxy |
| `AUTH_PROXY_MODE` | `cloudflare` |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | Untuk [notifikasi](modules/notifikasi/implementasi.md). Buat sepasang khusus produksi, simpan, dan jangan diganti-ganti |
| `R2_*` | Bucket produksi, terpisah dari dev |
| `API_UPSTREAM_URL` di web | Alamat server di jaringan dalam, port 3000 |
| `SERVER_URL` di web | Port 3002, khusus membaca sesi dan kesiapan |

`docker-compose.prod.yml` menunjukkan susunan lengkapnya tanpa Coolify, dan dipakai CI untuk menguji image.

## Mode pemeliharaan

Setel `MAINTENANCE=true` di env **web**, lalu nyalakan ulang web. Tidak perlu build baru; di Vercel perlu deploy ulang. Untuk membuka lagi, hapus atau isi `false`, lalu nyalakan ulang.

- Semua halaman menampilkan layar pemeliharaan dengan status 503, dan membuka diri sendiri begitu selesai.
- `/trpc` dan `/api/auth` ditutup lewat web. Server API yang dipanggil langsung tidak ikut tertutup.
- API publik situs asrama dan `/api/deployment-ready` tetap jalan.
- `/` dari `127.0.0.1` tetap dijawab 200, karena dipakai healthcheck kontainer.

Aturannya ada di `apps/web/src/proxy.ts`.

## Vercel

`apps/web` dan `apps/server` juga punya konfigurasi Vercel. Bila dipakai bersama server utama dengan satu database: `DB_POOL_MAX=1` dan `DB_POOL_IDLE_TIMEOUT_MS=1000` di Vercel, `BETTER_AUTH_SECRET` disamakan bila QR atau sesi harus berlaku di keduanya, dan setiap migrasi harus cocok untuk kedua versi kode.

## Pemulihan sandi

- Email: `PASSWORD_RESET_EMAIL_ENABLED=true`, `SMTP_USER`, `SMTP_PASS` (App Password Gmail), `SMTP_PORT`. Nyalakan hanya setelah alamat email akun dipastikan milik orangnya. Tautan berlaku 15 menit dan sekali pakai.
- Manual, setelah identitasnya dipastikan. Perintah ini hanya simulasi sampai ditambah `--apply --confirm-issue ISSUE`:

  ```bash
  pnpm auth:reset-link -- --target production --database postgres --project-reference <ref> --confirm-production <ref> --email <email>
  ```

## Superadmin pertama

Buat akun `SYSTEM_ADMIN` baru, jangan menaikkan akun SR. Isi `RESORA_SYSTEM_ADMIN_BOOTSTRAP_DB_URL` dan `RESORA_SYSTEM_ADMIN_BOOTSTRAP_SSL_CA` hanya untuk proses itu. Perintah ini simulasi sampai ditambah `--apply`:

```bash
pnpm run system-admin:bootstrap -- --target production --database postgres --project-reference <ref> --confirm-production --username <nama> --name "<nama lengkap>" --email <email>
```

Sandi sementaranya ada di `.private/system-admin-bootstrap/`. Bila gagal di tengah jalan, periksa dulu hasilnya di database; jangan langsung diulang.

## Cadangan

Superadmin bisa mengunduh cadangan dari aplikasi bila `DATABASE_BACKUP_ENABLED=true`, paling besar 128 MB. Untuk Supabase, andalkan cadangan bawaannya.

## Rahasia

`BETTER_AUTH_SECRET` juga menandatangani QR. Menggantinya membatalkan semua sesi, QR kegiatan, dan QR identitas yang sudah dicetak.
