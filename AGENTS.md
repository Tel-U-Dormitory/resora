# Aturan mengerjakan RESORA

Berlaku untuk semua AI agent, dan berguna juga untuk orang.

## WAJIB, tanpa kecuali

1. **Baca dulu, baru kerja.** Setiap mulai sesi, melanjutkan sesi lama, atau setelah percakapan diringkas: buka berkas ini dan [CONTEXT.md](CONTEXT.md) **dari disk**, lalu cek cabang dan `git status`. Jangan mengandalkan ingatan; isinya bisa sudah berubah.
2. **Tanya soal pengenalan fitur.** Ada perubahan yang berdampak ke pengguna? Tanyakan [What's new, coach mark, dan onboarding](#whats-new-coach-mark-dan-onboarding) **sebelum** bilang selesai. Sebelum menambahkan apa pun, tunjukkan daftar isinya dan tunggu konfirmasi.
3. **Naikkan versi sesuai pekerjaan** sebelum rilis atau masuk `main`, dengan [aturan versi](docs/deployment.md#versi). Periksa dengan `pnpm run check:version`.
4. **Commit, push, dan deploy hanya bila diminta**, tanpa mencantumkan AI.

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

## What's new, coach mark, dan onboarding

**Berlaku** bila pengguna perlu tahu supaya tetap nyaman: fitur ditambah atau dihapus, alur berubah, tata letak atau menu berpindah atau berganti nama, atau hak suatu peran berubah. **Tidak berlaku** untuk perbaikan bug, rapi-rapi tampilan, atau perubahan di balik layar. Ragu? Anggap berlaku.

**Caranya, dua langkah, keduanya sebelum menulis apa pun:**

1. **Tanya** pemilik proyek (pakai alat tanya bila ada): sebutkan apa yang berubah dan peran yang terdampak, lalu minta jawaban untuk ketiga bentuk di bawah.
2. **Konfirmasi isinya.** Untuk yang dijawab perlu, tunjukkan daftar lengkap yang akan ditambahkan: bentuk, judul, kalimat, halaman atau tombol yang disorot, dan peran yang melihat. Tambahkan hanya yang disetujui; yang berubah setelah itu dikonfirmasi ulang.


| Bentuk | Isinya | Tempat |
| --- | --- | --- |
| What's new | Kartu pesan pembaruan setelah masuk | `apps/web/src/lib/whats-new.tsx` |
| Coach mark | Langkah tur di halaman terkait; beri `sejak` bila versinya baru | berkas yang sama |
| Onboarding | Perkenalan untuk pengguna baru, termasuk sebelum masuk | Belum ada layarnya; bila diminta, rancang dulu dan minta persetujuan |

- Jangan membuat atau melewatkannya tanpa jawaban. Diam bukan persetujuan, dan "iya" di langkah 1 belum menyetujui isinya.
- Belum dijawab berarti tugasnya belum selesai: tulis di laporan akhir.
- Cara menulisnya ada di [design system](docs/design-system.md#merilis-perubahan-yang-terlihat).

## Sebelum bilang selesai

1. Tambah atau ubah tes untuk jalur berhasil dan ditolak. Baca ulang `git diff`: tidak ada sisa kode lama, log percobaan, atau berkas sementara.
2. Jalankan yang sesuai: `pnpm run check-types`, `pnpm run lint`, `pnpm run check:architecture`, `pnpm run test:offline`. Untuk perubahan besar, `pnpm run verify:pr`.
3. Perubahan layar dilihat langsung di browser, lebar HP dan desktop.
4. Jalankan `pnpm run context`. Bagian otomatis `implementasi.md` ikut terbarui, dan modul yang perlu dibaca ulang disebutkan. Bila perilakunya berubah, betulkan tulisan tangan di `prd.md` dan `implementasi.md`-nya.
5. Perbarui bagian tulisan tangan di `CONTEXT.md`, lalu pastikan `pnpm run check:docs` lolos.
6. Untuk perubahan yang berdampak ke pengguna, pastikan [pertanyaan pengenalan](#whats-new-coach-mark-dan-onboarding) sudah diajukan.
7. Laporkan apa yang berubah, apa yang sudah diperiksa, dan apa yang **belum**. Jangan menyebut sesuatu lolos kalau tidak dijalankan.

<!-- BEGIN:turborepo-agent-rules -->

# This is NOT the Turborepo you know

Turborepo configuration, task behavior, and CLI commands can vary between installed versions and may differ from your training data. Resolve the `turbo` package from this file's directory or relevant workspace; in monorepos, it may not be visible from the repository root. For example, run `node -p "require.resolve('turbo/package.json')"` from a workspace that depends on `turbo`.

Read `docs/README.md` inside that installed package first, then read the relevant pages from its `docs/` directory before changing Turborepo configuration or commands. Heed deprecation notices. These bundled docs match the installed package version and are available without network access.

This block is written and re-added by `turbo` before repository-scoped commands when an AI agent is detected. In the Turborepo source repository, its template is defined in `crates/turborepo-cli/src/cli/agent_guidance.rs`. Removing the managed block while updates are enabled means a later qualifying invocation will add it again. Set `"agentGuidance": false` in the root `turbo.json` or `turbo.jsonc` to opt out; this does not remove an existing block. Keep the block committed with your work to avoid an uncommitted change on the next agent invocation.
<!-- END:turborepo-agent-rules -->
