# Handover — Fase 6 (Penilaian SR) dan Fase 7 (Penutupan)

Disusun 2026-12-17. Repo `RESORA-NEW`, branch `redesign` (dari `dev`, tag `legacy-frontend`). Acuan: `rencana-redesain-resora/roadmap-prompt-implementasi.md` (Fase 6 dan 7), `docs-impl/00-ringkasan.md`, `docs-impl/backlog.md`.

## 0. Aturan sesi (berlaku terus)

1. Backend tidak diubah (`apps/server`, `packages/api`, `packages/auth`, `packages/db`, `packages/storage`).
2. Rencana = `rencana-redesain-resora/`. Abaikan `redesign-resora/`.
3. Jangan menebak nilai desain. Ambil dari 05, 03, 04, 06, 08, `docs-impl/eisd/`, atau tabel selisih.
4. Tidak ada warna, jarak, radius, bayangan, durasi, atau teks UI mentah di luar token dan glosarium (06 §2). Lint menolaknya.
5. Prosedur tRPC yang belum ada: tampilkan sebagai tidak tersedia dan catat di `docs-impl/backlog.md`. Jangan membuat mock yang mengaburkan.
6. Hanya komponen dari `packages/ui`. Kekurangan komponen: tambah ke `packages/ui` dan Storybook dulu.
7. Akhiri tiap laporan dengan: apa selesai, apa tidak, apa belum diverifikasi.

## 1. Status saat ini

| Fase | Status | Bukti |
|---|---|---|
| 0 Reset frontend | Selesai | commit `0781302` |
| 1 Ringkasan konteks | Selesai | `docs-impl/00-ringkasan.md` |
| 2 Analisis EISD | Selesai | `docs-impl/eisd/{tokens,motion,skenario}.md` |
| 3 Fondasi (token, komponen, shell, Storybook, penjaga) | Selesai | Storybook 19 cerita, axe 0 |
| 4 RBAC dan shell | Selesai | `verify:rbac` 10/10 |
| 5 Absensi dan Scan QR | Selesai | `verify:attendance`, `docs-impl/fase-5-absensi-selisih.md` |
| **6 Penilaian SR** | **Belum mulai** | `/penilaian`, `/penilaian/kelola`, `/penilaian/formulir` masih `ModulePlaceholder`. `/penilaian/poin` (ABS-12) sudah ada. |
| **7 Penutupan** | **Belum mulai** | — |

Pekerjaan di luar roadmap yang sudah masuk setelah Fase 5 (dipakai ulang di Fase 6):
- Paritas visual EISD: kaca 3 tingkat, kanvas ambient, Beranda, Login, `/kegiatan`, `/saya`.
- `Sheet` dengan tarik naik/turun, `Segmented` dan `LiquidGlassTrack` (WebGL2, hold dan drag) untuk semua tab.
- Rail kategori rata tengah dengan flyout blur, TopBar dengan blur saat scroll.
- Sheet `Pengumuman`, `Akun saya`, `Apa yang baru`, Menu cepat dengan `Atur menu`.
- Palet diganti dari indigo ke coral lembut (commit `c5bbbea`), dengan pendamping ungu, aqua, dan emas.

### Peringatan: working tree tidak bersih
Saat handover ini ditulis `git status` menunjukkan perubahan yang belum di-commit dan bukan dari sesi saya: `beranda/page.tsx`, `kegiatan/[id]/izin/page.tsx`, `penilaian/poin/page.tsx`, `components/auth-stage.tsx`, `packages/ui/src/styles/globals.css`. HEAD adalah `539777e` (auth stage, Sonner, logout), juga bukan dari saya. Periksa `git diff` dan tentukan pemiliknya sebelum menyentuh file itu.

## 2. Cara menjalankan dan memverifikasi

`pnpm` tidak ada di PATH. Pakai shim sementara:

```bash
mkdir -p /tmp/pnpm-shim && printf '#!/bin/sh\nexec corepack pnpm "$@"\n' > /tmp/pnpm-shim/pnpm && chmod +x /tmp/pnpm-shim/pnpm
export PATH="/tmp/pnpm-shim:$HOME/.nvm/versions/node/v24.24.0/bin:$HOME/.bun/bin:$PATH"
```

Rangkaian penjaga (semua harus hijau sebelum commit):

```bash
pnpm run check:tokens
pnpm run check-types
NEXT_PUBLIC_SERVER_URL=http://127.0.0.1:3213 pnpm --filter web run build
pnpm --filter web run verify:attendance
pnpm --filter web run verify:rbac
pnpm --filter @resora/ui run build-storybook && pnpm --filter @resora/ui run verify:storybook
rm -rf /tmp/pnpm-shim
```

Dev server: `pnpm --filter web run dev` (port 3001). `.env` disalin dari `resora-v2`.

Pola uji Playwright (lihat `apps/web/scripts/verify-attendance.mjs`):
- Sesi dan data dipalsukan lewat `page.route("**/trpc/**")`. Batch tRPC dijawab per prosedur dengan helper `trpcStreamBatch(url, { "nama.prosedur": data })`. Prosedur yang tidak terdaftar dijawab `null`.
- `makeSession({...})` membentuk objek `identity.session`. Flag yang relevan untuk Penilaian: `canAccessPenilaianWorkspace`, `canManageInternalEvents`, `canManageEventScoring`, `canReadAttendancePoints`, `canManageInternalAttendanceManually`.
- Tiap layar baru perlu axe (`AxeBuilder`), tangkapan layar ke `apps/web/e2e-screenshots/`, dan pemeriksaan keyboard.

## 3. Fase 6 — Penilaian SR

### 3.1 Cakupan (dari roadmap)
Modul Penilaian sesuai `fitur-penilaian-sr`, `fitur-formulir-penilaian`, `modules/ideate-penilaian-sr`, `modules/ideate-formulir-penilaian`. Tampilan per peran: SR, KADEP, INTI, HCO, KADEP HCO, Superadmin, DT, Ditmawa. Isi: mengisi penilaian, tata kelola periode, hak tiap peran. Privasi mengikuti `PRD-Amendments` dan 08. Grafik mengikuti 08.

### 3.2 Layar dan prosedur
Tabel lengkap ada di `docs-impl/00-ringkasan.md` §2.D. Ringkasan urutan kerja yang disarankan:

1. **Saya dan Poin** — `PNL-01` (`/penilaian`), `PNL-02` pemilih periode, `PNL-05` (`/penilaian/poin`, sudah ada sebagian dari ABS-12).
2. **Input** — `PNL-03` daftar target, `PNL-04` sheet nilai. Prosedur: `myEventTasks`, `eventEvaluationTask`, `myDepartmentTasks`, `submitEventScore`, `submitDepartmentScore`.
3. **Formulir saya** — `FRM-08/09` (`/penilaian/isi`): `forms.myOpenForms`, `myTask`, `submit`.
4. **Kelola periode** — `PNL-09/10/12/16` (`/penilaian/kelola`): `listPeriods`, `createPeriod`, `generateQuarterlyPeriods`, `updatePeriodConfig`, `setActivePeriod`, `completenessStatus`, `finalizePeriod`, `openRevision`, `candidateEvents`, `configurePeriodEvent`.
5. **Moderasi, impor, sumber, koreksi** — `PNL-11/13/14/15/17/19`.
6. **Analitik dan detail SR** — `PNL-08/18`. Grafik mengikuti 08 (tabel data setara grafik, `n < 5` disembunyikan).
7. **Poin** — `PNL-06/07` (ajukan dan putuskan transaksi poin).
8. **Kelola formulir** — `FRM-01..07,12` (`/penilaian/formulir`, `/baru`, `/[id]`, `/ubah`).
9. **Formulir publik** — `FRM-10/11` (`/f/[token]`): `penilaianPublicForm.{get,targets,submit}`.

Izin yang sudah ada di matriks (`apps/web/src/lib/rbac.ts`): `penilaian.view`, `penilaian.workspace`, `penilaian.manage`, `penilaian.forms_manage`, `penilaian.points_read`. Rute terdaftar: `/penilaian`, `/penilaian/kelola`, `/penilaian/poin`, `/penilaian/formulir`. Rute lain (`/input`, `/isi`, `/analitik`, `/gelar`, `/f/[token]`) belum terdaftar. Tambahkan lewat matriks yang sama. Jangan menaruh pengecekan peran di komponen.

Hak dibaca dari backend (`identity.session`, `penilaian.myCapabilities`), bukan dihitung dari jabatan di klien.

### 3.3 Belum ada di backend (catat di `docs-impl/backlog.md`, tampilkan jujur)
- `B-15` tipe pertanyaan voting gelar di Formulir.
- `B-16` podium gelar per periode. Segmen `Gelar` (`PNL-GLR`) tidak punya data.
- `B-14` deteksi penilai janggal di Analitik.
- Draf isian skor sisi server (`PNL-04`).
- Opsi izin 5K pada fallback kehadiran (`PNL-14`).
- Agregat Perlu tindakan Beranda (`B-7`) dan ringkasan kebersihan (`B-13`), bila Beranda ikut disentuh.

### 3.4 Pertentangan dokumen yang harus dilaporkan, bukan diputuskan sendiri
Daftar penuh di `00-ringkasan.md` §4 butir 6. Yang paling memengaruhi Fase 6:
- Segmen `Gelar` ada di `ideate-penilaian-sr:14` tetapi tidak ada di inventaris `PNL-01..19`. Label `Input` vs `Tugas`.
- `SUPERADMIN` dihapus dari `PNL-06, 07, 11, 13–16, 19` di ideate, padahal `fitur-penilaian-sr:79` memberi semua hak.
- Bobot komponen berjumlah **120%** (25 + 10 + 10 + 25 + 50). Jangan menormalkan diam-diam.
- Pemetaan "Pimpinan SR": `INTI` (PRD-Amendments A-6) vs `INTI + KADEP` (`fitur-penilaian-sr:88`).
- Draf: hanya memori (`ideate:38`) vs pemulihan lintas reload (`ideate:76,174,222`).
- Unduh CSV pribadi: di Beranda vs di `PNL-01`.

### 3.5 Privasi (wajib diuji)
- Ditmawa hanya agregat tanpa identitas. `n < 5` disembunyikan.
- Identitas penilai dan komentar mentah hanya HCO dan Superadmin, tidak pernah untuk diri sendiri.
- Data peserta luar di OLTP dibatasi ke INTI, KADEP, dan Superadmin.
- Superadmin tidak dinilai.

### 3.6 Yang harus dibuktikan (Selesai bila)
Sama seperti Fase 5, ditambah: tiap peran hanya melihat dan mengubah data yang diizinkan. Artinya:
- Playwright per peran: SR dasar, KADEP, INTI, HCO, KADEP HCO, ADAPTIF, MEDIA, DT, Ditmawa, Superadmin. Cek menu, layar, aksi, dan akses langsung lewat URL (ditolak).
- Uji bahwa respons backend yang ditolak (`FORBIDDEN`) ditampilkan sebagai halaman atau panel "tidak berhak", bukan layar kosong.
- Semua layar punya prosedur tRPC atau tanda "belum ada di backend".
- Tangkapan layar terang dibandingkan dengan `referensi-eisd/` (Praktikan › Daftar & penilaian: `terang/desktop/02-praktikan-daftar-penilaian.jpg`) dan selisihnya dicatat, mengikuti format `docs-impl/fase-5-absensi-selisih.md`.
- Axe 0 di terang dan gelap. Keyboard dan Mode ringan berfungsi.

### 3.7 Komponen yang mungkin kurang
Belum ada di `packages/ui`: grafik (batang, gauge sudah ada, tren), popover pemilih periode, input angka/skor, tabel dengan sortir, unggah file CSV. Tambahkan ke `packages/ui` dan buat cerita Storybook dulu. Semua warna lewat token. Seri grafik memakai token `--rs-*`, bukan hex.

## 4. Fase 7 — Penutupan

Dari roadmap. Jalankan setelah Fase 6 selesai.

1. **Uji berdampingan** dengan `referensi-eisd/` (terang HP dan desktop) dan tabel `docs-impl/eisd/`. Buat daftar selisih disengaja vs tidak disengaja.
   - Selisih disengaja yang sudah diketahui: ukuran label bottom nav (11px vs 10px), stepper 4 tahap di Scan, tab Kode manual (`B-8`), palet coral (bukan indigo EISD), kontras AA, Mode ringan.
   - Catatan: `docs-impl/eisd/tokens.md` dan `docs-impl/fase-5-absensi-selisih.md` masih menyebut palet indigo dan mint. Perbarui, karena palet sudah diganti (`47d048a`, `c5bbbea`).
2. **Audit apple-design** atas semua layar yang dibuat.
3. **Performa** di HP kelas rendah, dengan dan tanpa Mode ringan. Perhatikan mesin kaca WebGL2 (`liquid-glass-engine.ts`), `backdrop-filter` di Rail, TopBar, dan flyout, serta ukuran aset (`dashboard-resora-asset.jpeg` 1,5 MB, `login-asset.jpeg` 1,8 MB). Belum ada pengukuran apa pun.
4. **Istilah dan kontras**: cek teks UI terhadap glosarium (06 §2) dan kontras terhadap 06.
5. **Perbarui `docs-impl/`** dengan hal yang belum diverifikasi.
6. Jalankan `graphify update .`.

Selesai bila: laporan tertulis dengan daftar selisih, temuan, dan yang belum terverifikasi. Semua uji hijau. Backlog backend terkumpul.

## 5. Yang belum diverifikasi (warisan dari fase sebelumnya)

- **Perangkat nyata**: semua uji hold dan drag memakai pointer mouse di Chromium Playwright. Sentuh di HP fisik belum diuji.
- **Mode gelap**: axe gelap lolos, tetapi tangkapan layar gelap belum diperiksa untuk semua layar. `/scan` gelap pernah gagal `color-contrast` sekali (flaky). Penyebab tidak dipastikan. Jeda tunggu tes dinaikkan dari 200 ke 800 ms. Node yang gagal tidak sempat tertangkap.
- **Data hidup**: seluruh uji memakai respons tRPC palsu. Tidak ada uji terhadap database lokal.
- **Pengumuman**: `AnnouncementsSheet` belum dicoba dengan data siaran nyata. Status baca hanya di `localStorage` (`B-9` belum ada di backend).
- **Aset ilustrasi**: SVG login, hero, dan tile diwarnai ulang lewat penggantian hex massal. Hasil visual hanya diperiksa di terang.
- **Penilaian**: belum ada satu pun prosedur `penilaian.*` yang dipanggil dari UI.
- **`docs-impl/eisd/*`**: belum disegarkan setelah palet berubah.

## 6. Pitfall yang sudah ditemui

- **Tailwind v4**: kelas CSS kustom di luar `@utility` tidak bisa memakai prefiks `md:`. Bungkus dengan `@media`.
- **`backdrop-filter` di dalam `<aside class="rs-glass">`**: elemen anak tidak mem-blur halaman. Pasang flyout sebagai sibling di luar root backdrop.
- **Dua deklarasi `backdrop-filter` (dengan dan tanpa `-webkit-`)**: pemrosesan CSS hanya menyisakan versi `-webkit-`. Tulis satu saja.
- **View Transition tema**: pseudo-elemen bisa memblokir pointer saat animasi. `::view-transition*` sudah diberi `pointer-events: none`. Flag `data-theme-transitioning` tersedia untuk tes.
- **Lint token**: menolak `#hex`, `rgb(...)`, `duration-[...]`, `rounded-[...]` di luar `tokens.css`. Baca warna hidup dengan `getComputedStyle`.
- **Pengukuran item glass**: pakai `getBoundingClientRect()` relatif ke track, bukan `offsetTop`.
- **Batch tRPC pada mock**: URL gabungan (`a,b`) harus dijawab dengan indeks per prosedur. Jangan mencocokkan dengan `url.includes` berurutan.
- **`noUncheckedIndexedAccess`**: akses `Record` menghasilkan `| undefined`. Gunakan objek bertipe eksplisit.

## 7. Berkas kunci

| Keperluan | Lokasi |
|---|---|
| Matriks hak akses (satu sumber) | `apps/web/src/lib/rbac.ts` |
| Token tiga lapis | `packages/ui/src/styles/tokens.css` |
| Gaya global dan animasi | `packages/ui/src/styles/globals.css` |
| Pustaka gerak | `packages/ui/src/motion.ts` |
| Komponen | `packages/ui/src/components/`, `packages/ui/src/shell/` |
| Glass dan tab | `packages/ui/src/lib/{liquid-glass-engine.ts,use-liquid-glass.tsx}`, `components/{segmented,liquid-glass-track}.tsx` |
| Cangkang aplikasi | `apps/web/src/components/resora-shell.tsx` |
| Contoh modul lengkap | `apps/web/src/app/{scan,kegiatan}/`, `apps/web/src/features/attendance/` |
| Placeholder yang perlu diganti | `apps/web/src/app/penilaian/{page,kelola/page,formulir/page}.tsx` |
| Uji | `apps/web/scripts/{verify-attendance,verify-rbac}.mjs`, `packages/ui/scripts/verify-storybook.mjs` |
| Backlog backend | `docs-impl/backlog.md` |
| Pertentangan dokumen | `docs-impl/00-ringkasan.md` §4 |
