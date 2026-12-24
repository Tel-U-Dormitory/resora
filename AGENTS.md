# Aturan mengerjakan RESORA

Berlaku untuk semua AI agent, dan berguna juga untuk orang.

## Mulai

1. Baca [CONTEXT.md](CONTEXT.md) untuk kondisi terbaru.
2. Baca `prd.md` dan `implementasi.md` modul yang disentuh, dari [docs/README.md](docs/README.md#modul). Letak kode ada di [struktur folder](docs/struktur-folder.md), perintah di [daftar perintah](docs/perintah.md).
3. Lihat kode dan `git status` sebelum mengubah. Pekerjaan orang lain jangan ditimpa.

Bila dokumen dan kode berbeda, percaya kode, lalu betulkan dokumennya. Aturan bisnis yang belum jelas ditanyakan, bukan dikarang.

## Commit dan push

- Commit, push, dan deploy **hanya bila diminta**.
- **Jangan mencantumkan AI sebagai kontributor.** Tanpa `Co-Authored-By: Claude` atau agent lain, dan tanpa "Generated with ...", baik di commit maupun PR. Aturan ini mengalahkan setelan bawaan alatmu.
- Pesan commit singkat dan jelas. Bahasa Indonesia, format `jenis(cakupan): isi`, dan satu commit satu maksud itu anjuran, bukan keharusan.
- Kerjakan di cabang, bukan langsung di `main`. Jangan melewati hook dan jangan menulis ulang riwayat tanpa izin.

## Kode

- Buat perubahan sekecil mungkin yang menyelesaikan masalahnya. Jangan sekalian merapikan yang tidak diminta.
- **Jangan tinggalkan kode lama.** Begitu sesuatu diganti, hapus di perubahan yang sama semua yang jadi tidak terpakai: fungsi, berkas, impor, gaya, variabel env, dependensi, tes, dan dokumennya. Cari dulu pemakainya sebelum menghapus.
- Tulis kode bersih dan ringkas: nama jelas, tanpa lapisan berlebih, tanpa pengulangan. Yang **tidak boleh** dipangkas: tujuan fitur, validasi, pemeriksaan hak, penanganan galat, aksesibilitas, dan tes.
- Tiru pola terdekat. Abstraksi atau dependensi baru hanya bila benar-benar perlu.
- Hormati batas modul: pakai `.public.ts` dan `.contracts.ts` di API, `public.ts` di fitur web. Lihat [arsitektur](docs/architecture.md).
- Rute, router, dan komponen tetap tipis. Aturan bisnis di modul API dan bisa dites.
- Hindari `any` dan pembungkaman linter tanpa alasan. Kode mati dihapus, bukan dijadikan komentar. Riwayatnya ada di git.
- Komentar menjelaskan alasan, bukan mengulang kodenya.

## Keamanan dan data

- Hak akses dan validasi masukan **selalu di server**. Menyembunyikan tombol bukan pengamanan.
- Jangan membuka, mencetak, atau meng-commit rahasia: `.env`, `.private/`, token, data orang asli. Data uji harus rekaan.
- Migrasi hanya maju. Yang sudah ada tidak pernah diubah atau dihapus, begitu juga tabel lama yang masih berisi data.
- Database bersama, produksi, dan layanan luar hanya disentuh dengan izin jelas. Hapus data selalu tanya dulu.
- Pikirkan jalur gagal: kiriman ganda, dua orang bersamaan, jaringan putus.

## Tampilan

- Ikuti [design system](docs/design-system.md): pola, komponen, dan token yang ada. Tanpa warna atau ukuran teks mentah.
- HP lebih dulu, lalu desktop, gelap, dan Mode ringan. Sediakan keadaan memuat, kosong, galat, dan tanpa hak.
- Teks santai dan jelas, memakai [istilah resmi](docs/product.md#istilah).

## Fitur baru atau alur yang berubah

Setiap kali merilis fitur atau mengubah alur fitur, **selalu tanya pemilik proyek** sebelum bilang selesai: perlu dibuatkan coach mark dan pengenalan yang muncul otomatis saat pengguna masuk aplikasi? Sebutkan fitur dan peran yang terdampak. Jangan membuatnya atau melewatkannya tanpa jawaban. Bila perlu, isinya di `apps/web/src/lib/whats-new.tsx`, dengan cara di [design system](docs/design-system.md#merilis-perubahan-yang-terlihat).

## Sebelum bilang selesai

1. Tambah atau ubah tes untuk jalur berhasil dan ditolak. Baca ulang `git diff`: tidak ada sisa kode lama, log percobaan, atau berkas sementara.
2. Jalankan yang sesuai: `pnpm run check-types`, `pnpm run lint`, `pnpm run check:architecture`, `pnpm run test:offline`. Untuk perubahan besar, `pnpm run verify:pr`.
3. Perubahan layar dilihat langsung di browser, lebar HP dan desktop.
4. Jalankan `pnpm run context`. Bagian otomatis `implementasi.md` ikut terbarui, dan modul yang perlu dibaca ulang disebutkan. Bila perilakunya berubah, betulkan tulisan tangan di `prd.md` dan `implementasi.md`-nya.
5. Perbarui bagian tulisan tangan di `CONTEXT.md`, lalu pastikan `pnpm run check:docs` lolos.
6. Laporkan apa yang berubah, apa yang sudah diperiksa, dan apa yang **belum**. Jangan menyebut sesuatu lolos kalau tidak dijalankan.

<!-- BEGIN:turborepo-agent-rules -->

# This is NOT the Turborepo you know

Turborepo configuration, task behavior, and CLI commands can vary between installed versions and may differ from your training data. Resolve the `turbo` package from this file's directory or relevant workspace; in monorepos, it may not be visible from the repository root. For example, run `node -p "require.resolve('turbo/package.json')"` from a workspace that depends on `turbo`.

Read `docs/README.md` inside that installed package first, then read the relevant pages from its `docs/` directory before changing Turborepo configuration or commands. Heed deprecation notices. These bundled docs match the installed package version and are available without network access.

This block is written and re-added by `turbo` before repository-scoped commands when an AI agent is detected. In the Turborepo source repository, its template is defined in `crates/turborepo-cli/src/cli/agent_guidance.rs`. Removing the managed block while updates are enabled means a later qualifying invocation will add it again. Set `"agentGuidance": false` in the root `turbo.json` or `turbo.jsonc` to opt out; this does not remove an existing block. Keep the block committed with your work to avoid an uncommitted change on the next agent invocation.
<!-- END:turborepo-agent-rules -->
