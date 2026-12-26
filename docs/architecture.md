# Arsitektur

Modular monolit: satu web, satu server, satu PostgreSQL, tetapi tiap modul punya batas yang diperiksa mesin. Alasannya ada di [ADR 0006](decisions/0006-modular-monolith.md).

```text
Browser ── Next.js (apps/web) ── /trpc, /api/auth ── Express (apps/server)
                                                        │
Situs asrama ───────────── /api/v1/public/cms ──────────┤
                                                        ▼
                         packages/api ── packages/db ── PostgreSQL
                              └───────── packages/storage ── R2
```

Browser tidak pernah menyentuh database. Web meneruskan `/trpc` dan `/api/auth` ke server sehingga cookie tetap satu alamat. Isi tiap folder dijelaskan di [struktur folder](struktur-folder.md).

## Perjalanan satu permintaan

Contoh: SR menekan "Kirim laporan" di Pelanggaran.

1. Layar di `apps/web/src/features/violations` memanggil `violations.create` lewat klien tRPC.
2. Next.js meneruskan `/trpc` ke server.
3. `apps/server/src/app.ts` menolak kiriman dari alamat web lain dan menentukan IP pengunjung.
4. `protectedProcedure` membaca sesi dan identitas aktif, dan menolak yang belum mengganti sandi awal.
5. Router memeriksa bentuk masukan dengan skema Zod dari `violations.contracts.ts`.
6. Service menjalankan transaksi: hak dibaca ulang, data ditulis, riwayat dicatat.
7. Bila ditolak, server mengirim kode galat dan web menerjemahkannya jadi kalimat.
8. Bila berhasil, web menyegarkan data yang terkait.

## Susunan API

```text
packages/api/src/
  modules/<modul>/     aturan bisnis satu pemilik
    <modul>.router.ts    pintu tRPC, tipis
    <modul>.public.ts    yang boleh dipakai modul lain
    <modul>.contracts.ts tipe dan konstanta yang aman dibagi
  application/         alur yang memakai beberapa modul
  transport/           router untuk alur di application/
  routers/index.ts     satu-satunya tempat memasang router
  utils/               alat teknis tanpa aturan bisnis
```

Prosedur dibangun dari tiga dasar di `packages/api/src/index.ts`: `publicProcedure`, `sessionProcedure`, dan `protectedProcedure` (sudah masuk dan sudah ganti sandi awal).

## Susunan web

```text
apps/web/src/
  app/                 rute, hanya merangkai
  features/<fitur>/    layar dan logika fitur
    public.ts            yang boleh dipakai fitur lain dan app/
  components/          cangkang aplikasi dan komponen lintas fitur
  components/pola/     pola halaman bersama
  lib/                 izin layar, navigasi, notifikasi, tanggal, unggah
  utils/               klien tRPC dan alat teknis
```

- Navigasi lewat `useRouter` dari `apps/web/src/lib/navigasi.ts` dan `apps/web/src/components/tautan.tsx`, bukan langsung dari Next. Di situ letak gerak pindah halaman dan tombol kembali.
- Halaman berdaftar memakai grup rute `(utama)`: layout tetap terpasang, `[id]` hanya mengganti isi.
- Data server lewat `trpc` dan TanStack Query. Tidak ada penyimpanan state global lain.

## Batas yang diperiksa

`pnpm run check:architecture` menolak:

- impor isi modul lain selain `.public.ts` atau `.contracts.ts`, dan impor fitur web lain selain `public.ts`;
- modul yang saling bergantung melingkar;
- membaca tabel milik modul lain. Pemilik tabel ada di `tableOwners`, `packages/config/src/architecture.ts`;
- kode server (`@resora/db`, `@resora/auth`, `@trpc/server`) masuk ke komponen browser.

Satu pengecualian: `packages/auth/src/sr-access.ts` membaca `dt_memberships` untuk mengenali DT saat masuk.

## Keamanan

| Lapisan | Penjagaan |
| --- | --- |
| Ingress | Hanya Cloudflare yang boleh menghubungi server produksi, dibuktikan dengan rahasia dari proxy |
| Asal permintaan | Kiriman ber-cookie dari alamat selain web RESORA ditolak |
| Masuk | Better Auth, dengan pembatasan percobaan per IP |
| Hak | Dibaca dari database tiap permintaan, dan sekali lagi di dalam transaksi untuk perubahan peka |
| Masukan | Skema Zod yang menolak kolom tak dikenal |
| Berkas | Isinya diperiksa server, disimpan di bucket tertutup, dibuka lewat alamat sementara |
| Galat | Rincian teknis tidak pernah dikirim ke browser |
| API publik | Kolom yang keluar didaftar satu per satu |

Data yang paling peka: foto KTM dan laporan [pelanggaran](modules/pelanggaran/prd.md), nama penilai dan komentar [penilaian](modules/penilaian/prd.md), serta kiriman [aspirasi](modules/aspirasi/prd.md) yang tidak boleh terhubung dengan pengirimnya.

## Data

- Skema per pemilik di `packages/db/src/schema/`. Migrasi di `packages/db/src/migrations/` hanya maju; yang sudah ada tidak pernah diubah.
- Tulis lewat transaksi. Untuk yang peka hak akses pakai `authorizedTransaction`, supaya hak dibaca ulang di dalam transaksi.
- Urutan kunci baris: kepanitiaan, kegiatan, sesi, identitas. Jangan dibalik.
- Kegiatan dan sesi absensi satu banding satu, dijaga trigger database.
- Beberapa tabel lama sudah tidak punya kode (misalnya `daily_logs`). Isinya sengaja dibiarkan.
- Tabel tiap modul didaftar di bagian "Isi kode" pada `implementasi.md`-nya.

### Kandidat tabel untuk dihapus

Belum dihapus. Per 24 Desember 2026, sepuluh tabel ini kosong di salinan data produksi dan tidak dipakai kode aplikasi 3.0.0 di luar skema dan data uji:

| Tabel | Dulu untuk |
| --- | --- |
| `daily_logs`, `daily_log_media`, `daily_log_notes`, `daily_log_audits`, `daily_log_upload_intents` | Berita acara lama, diganti `daily_log_posts` |
| `evaluation_point_transactions` | Transaksi poin penilaian |
| `evaluation_sheet_sources` | Sumber nilai dari Sheets |
| `violations_upload_intents` | Unggah berkas pelanggaran |
| `clean_dorm_upload_intents` | Unggah berkas kebersihan |
| `activity_registration_sessions` | Sesi pendaftaran kegiatan |

Sebelum menghapus:

- Tunggu 3.0.0 stabil. Versi lama masih merujuk tabel-tabel ini, jadi rollback bisa rusak.
- Putuskan dulu apakah fiturnya (misalnya unggah berkas) akan diberi layar lagi.
- Cek ulang pemakaian dan isinya, lalu buat migrasi tersendiri dan perbarui `tableOwners`.

Kolom `aspirations.sensitive_note` juga tidak disebut di kode (tabelnya masih dipakai). Pencocokan dilakukan berdasarkan nama, jadi kolom bernama umum bisa terlewat.

Jangan dihapus walau terlihat tidak dipakai: kolom token di `account` dan `rate_limit.last_request` (milik better-auth). `password_reset_audit` masih dipakai alur lupa sandi.

## Galat

Server melempar kode, misalnya `fail("FORBIDDEN", "ASPIRASI_PENYUSUN_SAMA")`. Web menerjemahkannya jadi kalimat di `apps/web/src/lib/admin-errors.ts`. Kode baru wajib punya kalimatnya. Galat tak terduga sampai ke pengguna tanpa rinciannya.

## Berkas

Unggah langsung dari browser ke R2 dengan URL sementara, lalu server memeriksa isi berkasnya sebelum dipakai. Tanpa pengaturan R2, fitur unggah menolak dengan pesan jelas dan sisanya tetap jalan.

## Tugas berkala

Server menjalankan dua hal tiap menit dari `apps/server/src/index.ts`: membuka dan menutup sesi absensi, serta mengingatkan dan mengunci periode penilaian. Keduanya aman dijalankan berulang.

## PWA

`apps/web/public/pekerja.js` menyimpan kerangka aplikasi, `apps/web/src/lib/pwa.ts` mendaftarkannya. Data dari `/api` dan `/trpc` tidak pernah disimpan, begitu juga halaman yang alamatnya memuat kode, seperti tiket dan reset sandi. Pekerja ini hanya aktif di build produksi. Saat versi baru siap, pengguna ditawari memuat ulang. Alasannya ada di [ADR 0007](decisions/0007-interface-and-pwa.md).

## Menambah fitur

1. Tulis atau perbarui [PRD modulnya](README.md#modul), lalu cari pola terdekat yang sudah ada.
2. Tabel baru: tulis di skema pemiliknya, daftarkan di `tableOwners`, buat migrasi.
3. Aturan bisnis di modul API, dengan validasi masukan dan pemeriksaan hak di server.
4. Prosedur di router modul. Kalau memakai beberapa modul, taruh di `application/` dan `transport/`.
5. Izin layar, menu, dan remah roti di `apps/web/src/lib/rbac.ts`.
6. Layar di `features/<fitur>` memakai [pola halaman](design-system.md#pola-halaman).
7. Tes jalur berhasil dan ditolak.
8. Modul atau rute baru didaftarkan di `scripts/module-map.ts`. Jalankan `pnpm run context`, lalu perbarui tulisan tangan di dokumen modul dan `CONTEXT.md`.

## Strategi tes

| Jenis | Untuk | Kapan |
| --- | --- | --- |
| Tes tanpa database | Rumus, aturan hak, skema masukan, jawaban API publik | Setiap perubahan dan CI |
| Tes integrasi | Transaksi, kunci, kiriman bersamaan, batasan database | Saat menyentuh query atau skema, di database lokal |
| Uji browser | Alur utama di layar | Sebelum rilis besar, di komputer yang punya berkasnya |
| Uji beban | Masuk dan scan bersamaan | Sebelum kegiatan besar, di lingkungan terisolasi |

CI hanya menjalankan baris pertama. Perintahnya ada di [daftar perintah](perintah.md#tes).
