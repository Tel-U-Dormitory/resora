# Design System RESORA

> **Satu-satunya acuan UI frontend RESORA-NEW.** Ikuti dokumen ini dan hasilnya akan sama dengan yang sudah disetujui PM, tanpa perlu membuka EISD, tangkapan layar, atau dokumen rencana.
> Nilai angka ada di kode: `packages/ui/src/styles/tokens.css` (token) dan `globals.css` (kelas `.rs-*`). Dokumen ini menjelaskan **token mana yang dipakai untuk apa**, bukan menyalin angkanya.
> **Sejak 3.1.0**, tampilan dan perilaku mengikuti `prototipe-resora`. Bila aturan di bawah berbeda dari kode `apps/web` atau `packages/ui`, kodelah yang benar (termasuk gaya bahasa: santai, bukan baku).
> Diperbarui: 24 Des 2026. Bila kode yang sudah disetujui berbeda dari dokumen ini, perbarui dokumen ini **di perubahan yang sama**.

## 0. Cara membaca

- **WAJIB**: kalau dilanggar, hasilnya tidak konsisten. Tidak ada pengecualian tanpa memperbarui dokumen ini.
- **Bebas**: agen boleh memilih atau memperbaiki asal tetap memenuhi WAJIB (§11).
- Urutan keputusan: komponen `@resora/ui` (§7) → resep (§8) → pola halaman (§9) → baru menulis markup sendiri dengan token.

## 1. Fondasi (WAJIB)

| Hal | Aturan |
|---|---|
| Tema | **Terang dulu.** Desain dan periksa di terang, lalu cek kontras gelap. Jangan menulis warna khusus gelap; token sudah punya nilai gelap. |
| Huruf | Plus Jakarta Sans saja. Ukuran/bobot hanya lewat kelas peran §3. |
| Ikon | Phosphor (`@phosphor-icons/react`). Regular default, `weight="fill"` untuk item aktif. Ukuran standar: 16 (chip, meta, tombol `sm`), 18 (tombol, tombol ikon, item menu), 20 (tile ikon, nav); ≥28 hanya untuk ikon keadaan kosong/hasil. Ukuran lain hanya di komponen yang sudah ada. |
| Nilai visual | Warna, spasi khusus, radius, bayangan, blur, durasi **hanya lewat token** `var(--rs-…)` atau utilitas yang memetakan token (`rounded-rs-md`, `gap-3`). Tidak ada hex/rgb, `shadow-lg`, `rounded-2xl`, `duration-300` di halaman. |
| Token mentah | `--rs-raw-*` hanya dipakai di `tokens.css`. Halaman & komponen memakai token semantik. |
| Garis tepi | Kartu, tile, tombol, tab, chip status, popup: **tanpa border**. Tepi muncul dari kaca (§2). Garis hanya untuk: pemisah baris (`border-t border-[var(--rs-line)]`), field input, dan kerangka shell yang sudah ada. |
| Target sentuh | Minimal 44px (`--rs-touch-min`) untuk semua yang bisa diketuk. Elemen visual lebih kecil (tombol `sm`, chip) memakai area tekan tambahan seperti di komponennya. |
| Bahasa | Bahasa Indonesia baku, kalimat biasa (bukan Title Case). Istilah dari glosarium `rencana-redesain-resora/06-UX-Writing-Accessibility.md §2`. |

## 2. Permukaan & kaca (WAJIB)

Empat tingkat. Pilih menurut **fungsi**, bukan selera.

| Tingkat | Token / kelas | Dipakai untuk |
|---|---|---|
| **Kartu** (±50%) | `Card` (kelas `.rs-card-glass`, `--rs-glass-card-bg`) | Semua kartu & tile konten di atas latar halaman. |
| **Kaca kontrol** (52%) | `--rs-glass-bg` | Track `Segmented`, pil di atas kamera. |
| **Kaca tebal** (94%) | `--rs-glass-bg-thick` | Kontrol yang ditekan (tombol sekunder/ikon), popup, tooltip, blok di dalam kartu (ubin kode, grup radio). |
| **Padat** | `--rs-surface`, `--rs-surface-2` | Hover di atas kaca tebal, latar inisial/ikon netral, lembar isi `Sheet`/`Dialog` (sudah di komponen). |

**Kontrol (tombol, tombol ikon, pil tab aktif)** harus *terlihat terangkat*: kaca tebal + bayangan kontrol `--rs-shadow-ctl` (highlight + bayangan rapat + garis bawah lembut), **bukan** `--rs-shadow-1` yang terlalu tipis untuk benda kecil. Track `Segmented` sengaja lebih gelap/bertint merek dan "tenggelam" (`--rs-seg-track-bg`, `--rs-seg-track-shadow`) agar pil aktif putih menonjol; label aktif merah. Jangan memakai kaca tebal putih polos di atas kartu putih tanpa `--rs-shadow-ctl`.

Resep kaca tebal (salin persis bila membuat kontrol/blok baru di luar komponen; untuk kontrol ganti `--rs-shadow-1` dengan `--rs-shadow-ctl`):

```
bg-[var(--rs-glass-bg-thick)] shadow-[var(--rs-glass-highlight),var(--rs-shadow-1)] backdrop-blur-xl backdrop-saturate-150
```

- Popup & tooltip: ganti `--rs-shadow-1` dengan `--rs-shadow-2` dan pakai `backdrop-blur-2xl`.
- `--rs-shadow-2` dan `--rs-shadow-3` **sudah** memuat highlight; jangan ditumpuk lagi.
- **Mode ringan** (`data-lite="true"`) mematikan semua `backdrop-filter` dan animasi secara global. Jangan membuat efek yang hanya terbaca bila blur menyala; teks harus tetap kontras di latar padat.
- Elemen `position: fixed` (overlay layar penuh) di dalam kartu kaca **wajib** di-portal ke `<body>` (`createPortal`), karena `backdrop-filter` mengurung `fixed`.

## 3. Tipografi (WAJIB)

**Satu elemen teks = satu kelas `.rs-text-…`.** Kelas membawa ukuran, tinggi baris, bobot, tracking. Di halaman hanya tambahkan warna dan tata letak.

| Kelas | px (HP → ≥768) | Bobot | Untuk |
|---|---|---|---|
| `page-title` | 28 → 36 | 800 | Judul halaman (+ `<span className="rs-heading-dot">.</span>`) |
| `hero` | 22 → 30 | 700 | Kalimat utama hero |
| `stat` | 40 → 48 | 800 | Angka besar ringkasan |
| `section` | 18 | 700 | Judul bagian dalam panel, judul `Dialog`/`Sheet` |
| `card-title` | 17 | 700 | Judul kartu |
| `title` | 15 | 700 | Judul kartu sorotan, tile, item sheet |
| `lead` | 15 | 500 | Kalimat pengantar |
| `body` | 14 | 400 | Paragraf, isi field |
| `item` | 13.5 | 700 | Judul baris daftar, nilai `dd` |
| `menu` | 13.5 | 600 | Baris menu / item popup |
| `button` | 13.5 | 700 | Tombol normal |
| `support` | 13 | 500 | Deskripsi pendek, pesan galat |
| `crumb` | 13 | 650 | Breadcrumb, konteks top bar |
| `action` | 12.5 | 700 | Tautan teks, pil "Buka", tombol `sm` |
| `meta` | 12 | 400 | Info sekunder, label `dt`, tooltip |
| `chip` | 12 | 600 | Chip, badge, segmen |
| `caption` | 11.5 | 400 | Label kecil di atas nilai |
| `label` | 11 | 700 | Label field, kepala tabel, inisial |
| `nav` | 10.5 | 650 | Label rail & bottom nav |
| `eyebrow` | 10 | 700 KAPITAL | Penanda di atas judul |

- Warna teks: `--rs-ink` (utama), `--rs-ink-muted` (sekunder), `--rs-brand-ink` (aksen/tautan), tinta status (§5). `--rs-ink-subtle` hanya untuk placeholder.
- Dilarang: `font-*` bobot, `text-sm/lg/[13px]`, `leading-*`, `tracking-*`, `font-mono/serif`, `style={{fontSize…}}`. Penekanan di kalimat: `<strong>`.
- Aktif (nav, menu, segmen, crumb terakhir) menebal lewat `aria-current="page"` atau `rs-text-menu-current` / `rs-text-chip-current`, **selalu bersama** kelas dasarnya.
- Angka (jam, hitungan, tabel, kode): tambah `rs-tabular`.
- Satu-satunya pengecualian yang diizinkan memakai komentar `// type-exception: alasan` di baris sebelumnya (contoh: kode proyektor `fontSize: clamp(…)`).
- Butuh peran baru? Tambah di `tokens.css` + `globals.css` + tabel ini. Penjaga: `pnpm check:type`.

## 4. Spasi, radius, ukuran (WAJIB)

| Hal | Nilai |
|---|---|
| Padding kartu | Diatur `Card`: `--rs-card-pad` 18 → 22px. Jangan menimpa padding kartu; pakai `padding="none"` hanya untuk isi yang mengatur sendiri (tabel). |
| Baris di kartu | `.rs-row-bleed` agar hover/garis melebar sampai tepi kartu. |
| Jarak antarblok halaman | `gap-4` HP, `md:gap-6` desktop. Dalam kartu: `gap-3`/`gap-4`. Daftar padat: `gap-2`. |
| Radius | Kartu `--rs-card-radius` (di `Card`). Tile ikon, ubin, blok dalam kartu, item menu: `rounded-rs-md`. Popup: `rounded-rs-lg`. Pil, tombol, chip, avatar, tombol ikon: `rounded-rs-full`. Sheet/Dialog: dari komponen. |
| Tinggi | Tombol `--rs-btn-h-sm/md/lg`, field `--rs-field-h`, baris daftar ≥56px (`min-h-14`), item menu 44px (`min-h-11`). |
| Lebar konten | Semua halaman (berpanel dan Beranda) mengisi seluruh lebar dari rail sampai tepi kanan, tanpa batas maksimum; padding panel `md:p-5 lg:p-8 xl:p-10`. Kolom form/tugas tetap dibatasi ±640–720px per halaman. `--rs-content-max` tidak lagi dipakai `AppShell`. |

## 5. Warna & status (WAJIB)

| Makna | Token |
|---|---|
| Aksi utama / merek | `Button variant="primary"` (`--rs-btn-primary-*`). **Maks. 1 tombol primary per area** (kepala halaman, kaki sheet, kartu). |
| Aktif / terpilih (nav, label tab, opsi radio, chip toggle) | `--rs-nav-active-fg` (merah coral). Bukan hitam, bukan brand-ink. |
| Aksen ikon & tile | `--rs-brand-tint` (latar) + `--rs-brand-ink` (ikon). |
| Titik judul | `.rs-heading-dot` (`--rs-wash-amber`). |
| Berhasil / hadir | `--rs-success-bg` + `--rs-success-ink` |
| Peringatan / menunggu | `--rs-warning-bg` + `--rs-warning-ink` |
| Bahaya / galat / hapus | `--rs-danger-bg` + `--rs-danger-ink` |
| Info | `--rs-info-bg` + `--rs-info-ink` |
| Netral / draf | `--rs-neutral-bg` + `--rs-neutral-ink` |
| Garis, track progres | `--rs-line`, `--rs-line-strong`, `--rs-track` |
| Aksen pendamping (progres, gauge, centang kecil, cahaya latar) | `--rs-accent` / `--rs-accent-ink` / `--rs-accent-tint` = **oranye**. Pasangan merah + oranye (seperti ungu + hijau di EISD) supaya tidak polos merah. Bukan untuk status atau tombol. |

- Status selalu **teks + warna** (badge berlabel, titik + kata). Warna saja tidak cukup.
- Tombol/ikon destruktif: tinta `--rs-danger-ink` pada kaca tebal (`Button variant="danger"`), bukan latar merah penuh.

## 6. Gerak (WAJIB)

- Pakai token: `--rs-dur-press` (tekan), `--rs-dur-instant`/`--rs-dur-fast` (hover, fokus, chip), `--rs-dur-base` (segmen, toast), `--rs-dur-slow` (sheet), easing `--rs-ease-standard` (umum) / `--rs-ease-out` (masuk) / `--rs-ease-exit` (keluar).
- Tekan: `active:scale-[0.97]` atau `0.96`. Popup/tooltip: fade + `scale-95 → 100` lewat `data-[starting-style]` / `data-[ending-style]` (Base UI).
- **Menu cepat (tombol bulat bottom nav)**: tombol merah "meleleh" jadi kaca tebal (lapisan merah memudar, ikon grid ↔ ✕ berputar-silang), popup kaca tebal **mekar dari pusat tombol** (`scale` dari ±0.14 + radius pil → `--rs-radius-xl`, per-item masuk bertahap), tirai halaman memburam lembut. Ditutup dengan morf terbalik. Pola ini milik `BottomNav`; popup lain yang dipicu satu tombol boleh meniru: `transform-origin` di pusat pemicu, kaca tebal, item bertahap `--rs-i`.
- Masuk halaman sudah dari `AppShell` (`.rs-page-enter`); jangan menambah animasi masuk per kartu.
- Hormati `prefers-reduced-motion` dan Mode ringan. Spinner: `ArrowClockwise` + `animate-spin`.

## 7. Komponen `@resora/ui` (WAJIB dipakai bila cocok)

Impor per berkas: `@resora/ui/components/<nama-berkas>` (mis. `@resora/ui/components/action-menu`), kerangka `@resora/ui/shell/<nama>`, utilitas `cn` dari `@resora/ui/lib/utils`. Paket tidak punya impor akar `@resora/ui`.

| Keperluan | Komponen & cara pakai | Jangan |
|---|---|---|
| Tombol | `Button` `variant`: `primary` (1 per area), `secondary` (default aksi lain), `tonal`, `ghost` (aksi teks ringan), `danger`, `icon`. `size` `sm/md/lg`, `block`, `leadingIcon`/`trailingIcon`, `loading` + `loadingLabel` (jangan membuat spinner sendiri di tombol). | Membuat `<button>` bergaya sendiri. |
| Tab / mode | `Segmented` (`options`, `value`, `onValueChange`, `ariaLabel`, `fullWidth`). Label aktif merah otomatis. | Tab buatan sendiri atau `Chip` sebagai tab. |
| Kartu | `Card` (+ `CardHeader`, `CardBody`, `CardFooter`). `wash` `amber/mint/blue` untuk variasi kartu Beranda saja. `interactive` bila seluruh kartu bisa diklik. | Kartu di dalam kartu; menumpuk `backdrop-blur` pada tile di dalam `Card`. |
| Pencarian & filter | `SearchFilterBar` (`value`, `onValueChange`, `ariaLabel`, `placeholder`, `filter`). Bila halaman tidak punya filter, kosongkan prop `filter` (tombol ikon tidak tampil). Bila ada `filter`, tombol ikon bulat kaca membuka `Sheet side="compact"` (HP swipe dari bawah, desktop mengambang di pojok kanan bawah seperti sheet Akun) dengan lencana jumlah filter aktif dan tombol Reset. | Membuat `<input type="search">` atau baris chip/dropdown filter terpisah di halaman daftar. |
| Jadwal | `ScheduleRow` (`date`, `title`, `status`, `meta`, `details`). Ubin `DayTile` bergaya **kalender**: pita bulan · tanggal besar · hari, dihitung dari `date` (WIB). **Warna pita = status** lewat `tone`: `active` merah, `draft` kuning, `done` abu; status ikut dibacakan pembaca layar, jadi **jangan menambah badge status** di baris jadwal. `meta` hanya jam (`19.00–21.00 WIB`) atau waktu relatif; **jangan mengulang tanggal** yang sudah ada di ubin. Rincian di `details`: blok kaca tebal `rounded-rs-md` berisi (badge "Sedang berlangsung" bila relevan) → deskripsi `rs-text-support` → daftar info berkelompok §8 (tile ikon `size-9`, label `rs-text-caption`, durasi digabung ke Waktu) → garis `--rs-line` → aksi. Aksi utama (Scan QR, Lihat rekap, Kelola draf) = `Button primary` merah; aksi pendamping = `secondary` dengan ikon, label singkat (mis. "Izin" + `ClipboardText`). Tombol aksi di rincian = `Button secondary size="sm" block` dalam `grid auto-cols-fr grid-flow-col gap-2`. | Baris jadwal/ubin tanggal buatan sendiri; ubin berisi jam. |
| Tabel data | `Table` (`@resora/ui/components/table`). `bare` = tanpa border/latar, dipakai di dalam `Card`; `scrollClassName` (mis. `max-h-[68vh]`) membuat wrapper gulir sehingga `thead` sticky tetap menempel. Angka pakai `rs-tabular`. Di HP ganti dengan `ListRow`. | Tabel `<table>` buatan sendiri. |
| Baris menu / daftar ringan | `ListRow` (`leading`, `title`, `meta`, `trailing`, `showChevron`, `href`/`onPress`). | — |
| Status | `Badge` (`tone`, `showDot`). | Teks berwarna lepas sebagai status. |
| Filter | `Chip` (`selected`). | Chip sebagai tombol aksi. |
| Form | `TextField`, `TextAreaField`, `SelectField`, atau `Field` untuk input kustom (label, helper, error, counter). | `<input>` telanjang dengan label manual. |
| Kode 6 digit | `CodeInput`. | — |
| Konfirmasi | `Dialog` (`title` berupa pertanyaan, `confirmLabel` kata kerja, `confirmTone="danger"` untuk aksi tak terbalik, `phase` untuk loading → selesai). | `window.confirm`, Sheet untuk konfirmasi. |
| Form pendek, detail cepat, filter | `Sheet side="right"` (adaptif: HP bawah, desktop panel kanan). `footer` berisi tombol kaki. `side="bottom"` hanya untuk pilihan di HP. | Modal tengah untuk form. |
| Kepala halaman modul (gaya Beranda) | `HeroPanel` (`title`, `note`, `eyebrow`, `chips`, `actions` = `Button variant="secondary"` putih, `menu` ⋯ di pojok, `art` = `/assets/tile-*.svg`). Dipakai di Penilaian, Kelola, Formulir, Poin, Kepanitiaan. Halaman dalam `@container`; grid `grid-cols-1 @min-[900px]:grid-cols-6` (hero `col-span-4` + kartu status `col-span-2`). | Hero tanpa ringkasan berguna; mengulang angka yang sudah ada di kartu bawahnya. |
| Kartu bagian | `SectionCard` (`title`, `count`, `meta`, `trailing`, `tone` `glass/pink/peach/amber/rose`) + `SectionHeading`. Sama dengan kartu Beranda. | Blok `h2` + `Card` buatan sendiri untuk bagian halaman. |
| Orang dalam daftar | `Avatar` (`name`, `size` `sm/md`) sebagai `leading` di `ListRow`; jabatan/peran di `meta` dengan warna `--rs-brand-ink`. Daftar panjang: tampilkan 5 dulu + tombol ghost "Lihat n lainnya". | Inisial atau foto bundar buatan sendiri. |
| Ubin akses cepat | `ArtTile` (`title`, `status`, `art`, `tone`, `layout` `stack/row`). | Ubin bergambar buatan sendiri. |
| Kepala halaman sederhana / detail | `PageHeader` (`title`, `description`, `action` = **satu** tombol utama, `menu` = `ActionMenuItem[]` untuk sisanya: subhalaman, unduh, cetak). HP: ⋯ di samping judul, aksi selebar layar. | Blok `h1` + deretan tombol buatan sendiri. |
| Aksi per baris & panel | `ActionMenu` (`items[{label, icon, onSelect, tone, disabled, testId}]`, `label` untuk aria, `testId` pemicu). Cetak/Unduh CSV/Riwayat versi/Koreksi/Kecualikan masuk ke sini. | Deretan tombol di setiap baris atau kepala kartu. |
| Galat muat | `ErrorState` (`title`, `description`, `onRetry`, `retrying`). Query gagal **tidak boleh** jatuh ke `EmptyState` ("Belum ada …"). | Menampilkan keadaan kosong saat galat. |
| Aksi ikon bulat di panel (tampilkan, jeda, akhiri, salin) | `IconButton` (`label`, `icon`, `tone` `neutral/brand/danger`, `busy`); sudah memasang `Tooltip` + `aria-label`. Bungkus deretannya dengan `TooltipGroup`. | Tombol ikon bulat buatan sendiri. |
| Tooltip untuk elemen lain | `Tooltip`. `aria-label` tetap wajib. | `title=""` bawaan browser. |
| Tabel desktop | `Table`, `TableHeader`, `TableBody`, `TableRow`, `TableHead`, `TableCell`. | Tabel di HP (lihat §9). |
| Progres | `ProgressBar` (`value`, `ariaLabel`), `CircularGauge`, `Stepper` (`onStepSelect` untuk klik langkah selesai di desktop). | Batang progres buatan sendiri. |
| Kosong / muat | `EmptyState` (`art` untuk ilustrasi SVG merek, `illustration` untuk ikon kecil) (hanya bila data memang kosong; bagian tanpa data lebih baik **disembunyikan** daripada kartu "0") (`title`, `description`, `action`), `Skeleton`, `SkeletonRow`. | Teks "Tidak ada data" polos, spinner layar penuh. |
| Notifikasi | `notify` dari `apps/web/src/components/resora-toaster.tsx`. Ikon berhasil hijau (`--rs-success-ink` di atas `--rs-success-bg`), bukan aksen oranye. | `alert()`. |
| Kerangka | `RouteGuard` (`title`, `trail`, `immersive`, `hideBottomNav`) membungkus setiap halaman; ia memasang `AppShell`, `Rail`, `BottomNav`, `TopBar`. Pakai `hideBottomNav` pada layar form/tugas fokus Lapis 3 agar bottom nav HP tidak menghalangi aksi bawah. | Memasang shell manual di halaman. |

Komponen baru: taruh di `packages/ui/src/components/<nama>.tsx` (ikut didaftarkan di `index.ts`), beri story Storybook, pakai token & kelas peran, tambahkan baris di tabel ini.

### Anti-redundansi (WAJIB)

- Satu informasi tampil **sekali** per layar: status periode di pemilih periode **atau** di kepala panel, bukan keduanya; angka persen tidak ditulis ulang di gauge + teks.
- Maks. 1 primary + 1 secondary terlihat per area; sisanya ⋯. Satu badge status per baris.
- Eyebrow hanya penanda (kartu sorotan, langkah). Daftar selesai dilipat ("Lihat n rekan yang sudah dinilai").
- Kolom tabel = keputusan; rincian komponen pindah ke detail (`Sheet`).
- Latar ubin `--rs-tile-mint`/`--rs-tile-blue` kini peach/amber (nama token lama dipertahankan); tidak ada mint/ungu di UI.
- Kontrol yang hanya mengubah satu panel tinggal **di dalam** kartu panel itu (mis. pemilih periode di kartu "Rekap semua SR"/"Rekap nilai pribadi" lewat prop `periodControl`), bukan di atas halaman.

## 8. Resep (pola tanpa komponen, salin persis)

**Tile ikon** (baris info, kepala panel):
```
grid size-10 shrink-0 place-items-center rounded-rs-md bg-[var(--rs-brand-tint)] text-[var(--rs-brand-ink)]   → ikon size 20
```

**Daftar info berkelompok** (iOS): `<dl className="grid gap-x-6 @min-[560px]:grid-cols-2">`, setiap baris `flex items-center gap-3 py-2` = tile ikon · `<dt className="rs-text-meta text-[var(--rs-ink-muted)]">` · `<dd className="rs-text-item text-[var(--rs-ink)]">` (+ `rs-tabular` untuk tanggal/jam). Kartu induk diberi `@container`.

**Kepala panel**: tile ikon · judul `rs-text-card-title` (truncate) + baris status (titik `size-2 rounded-rs-full` warna tinta status + `rs-text-meta`, titik berdenyut `animate-pulse` hanya saat aktif) · tombol ikon di kanan.

**Tombol ikon bulat** (aksi panel): `IconButton`. `tone="quiet"` untuk ikon polos di samping judul, `tone="brand"` untuk aksi utama panel, `danger` untuk aksi tak terbalik.

**Baris daftar di kartu** (pengganti tabel di HP):
```
rs-row-bleed flex min-h-14 items-center gap-3 border-t border-[var(--rs-line)] py-2
```
Isi: inisial (`grid size-9 place-items-center rounded-rs-full rs-text-label`, latar `--rs-success-bg`/tinta success bila selesai, `--rs-surface-2`/`--rs-ink-muted` bila belum) · nama `rs-text-item truncate` + status `rs-text-meta` · `ActionMenu`.

**Keadaan kosong di dalam panel**: ubin kaca tebal terpusat (`rounded-rs-md`, resep §2, `p-6 text-center`) berisi ikon 28 `--rs-ink-muted`, `rs-text-title`, `rs-text-support`. Untuk halaman/daftar kosong gunakan `EmptyState`.

**Kepala grup dalam daftar** (mis. Aktif · Draf kegiatan · Sudah selesai): `h3` berwarna status (ikon · `rs-text-eyebrow` · hitungan `rs-text-label`) diikuti garis `h-1 flex-1 rounded-rs-full bg-current opacity-30` sampai tepi isi kartu. Warna: merah `--rs-nav-active-fg` (aktif), `--rs-warning-ink` (draf), `--rs-success-ink` (selesai). Antargrup `gap-7`. Contoh: `apps/web/src/app/kegiatan/page.tsx`.

**Grup tugas & baris tindakan** (Penilaian › Tugas): kepala grup di atas (Perlu dinilai · Belum dibuka · Selesai). Baris = judul + meta + "Batas hari ini/besok/tanggal" (tinta `--rs-warning-ink` bila < 48 jam) + progres + SATU tombol `secondary` ("Mulai"/"Nilai n") + caret `aria-expanded` untuk rincian target. Grup Selesai tertutup di balik tombol riwayat. Contoh: `features/penilaian/tasks-panel.tsx`.

**Hero angka** (Penilaian › Nilai saya): satu kartu — label + lencana kelengkapan → angka `rs-text-stat` → satu kalimat "Terbesar: …" → batang proporsi bersegmen (warna token + legenda berupa baris komponen: titik · nama · dasar hitung · nilai · %). Nilai di luar nilai berbobot di kartu samping (≥900px) atau di bawahnya. **Aturan teks:** jangan menaruh deskripsi kecil di bawah judul kartu/grup bila judul sudah cukup; teks pendukung hanya untuk hal yang mengubah keputusan pengguna (mis. batas waktu, peringatan dampak luas).

**Batang kontribusi** (Penilaian › Nilai saya): `ProgressBar` = porsi komponen terhadap TOTAL nilai berbobot pengguna (bukan terhadap bobot maksimum), dengan teks dasar `N kegiatan × pengali%`. Pengali (25/10/10/25/50) adalah pengali per kegiatan/triwulan dan total tidak dibatasi 100, jadi jangan menampilkannya sebagai "bobot dari 100%". Penjelasan di toggle "Cara menghitung". Contoh: `features/penilaian/own-recap-panel.tsx`.

**Disclosure rincian** (Penilaian › Nilai saya): kartu "Rincian" berisi baris `min-h-14` (judul · ringkasan `rs-text-meta` · caret), satu terbuka sekali waktu, tertutup bawaan; dipakai agar halaman punya SATU hal dominan dan rincian tidak menumpuk. Contoh: `Disclosure` di `features/penilaian/own-recap-panel.tsx`.

**Cari di dalam lembar** (Rekap SR › detail SR, Progres pengisian): `SearchFilterBar` tanpa `filter` di atas daftar + `matchesSearch` (`apps/web/src/lib/text-search.ts`) untuk data yang sudah dimuat penuh. Saat mencari, ringkasan disembunyikan dan hanya bagian yang cocok tampil; daftar ≤ 3 baris tanpa kolom cari. Beri isi lembar `min-h-[60dvh]` agar tingginya tidak meloncat saat hasil menyusut.

**Hierarki isi lembar** (contoh: `features/penilaian-kelola/{monitoring-panel,evaluator-details,sheet-section}.tsx`), dari paling menonjol:
1. Satu blok utama `rounded-rs-lg bg-[var(--rs-brand-tint)]`: `CircularGauge on="tint"` + kalimat `rs-text-section` + satu `Badge` status.
2. Ubin angka (kaca tebal, 2 kolom): ikon + label `rs-text-meta`, angka `rs-text-section`, batang hanya bila belum selesai (selesai = centang).
3. `SheetSection` yang bisa dilipat: ubin ikon `--rs-row-tile-bg`, judul `rs-text-title`, angka utama `rs-text-card-title` di kanan; hanya bagian pertama terbuka. Isi lewat `PreviewList` (5 baris + "Lihat n lainnya"); saat mencari semua terbuka.
4. Baris orang: `Avatar` + nama `rs-text-body` (**tidak tebal**, agar judul bagian tetap dominan) + nilai dalam pil bulat (`rs-text-chip rounded-rs-full bg-[var(--rs-brand-tint)]`) atau `Badge` untuk status. Komentar dalam blok `--rs-brand-tint`.

Bagian kosong dihilangkan, bukan diisi kalimat "tidak ada…"; informasi yang sama pada semua baris disebut sekali di judul bagian. Dua isi berbeda tujuan (angka vs. komentar) dipisah `Segmented` di puncak lembar.

**Entri masukan** (bukan gelembung chat): titik berwarna + label sumber + teks, dikelompokkan per konteks; identitas penilai tidak pernah tampil. Contoh: `features/penilaian/peer-feedback.tsx`.

**Daftar sumber daya dengan filter status**: `PageHeader` (1 tombol primary) → `SearchFilterBar` → `Chip` status dengan hitungan → `Table` (desktop) / `ListRow` (HP) dengan `ActionMenu` per baris. Contoh: `app/penilaian/formulir/page.tsx`.

**Kotak galat form**: `role="alert" rounded-rs-md bg-[var(--rs-danger-bg)] px-3 py-2.5 rs-text-support text-[var(--rs-danger-ink)]`.

**Grup pilihan (radio ala iOS)**: satu blok kaca tebal `rounded-rs-md`, baris `min-h-14` dengan pemisah `--rs-line`, `role="radiogroup"` + navigasi panah, terpilih = lingkaran centang `--rs-nav-active-fg`. Contoh: `apps/web/src/features/attendance/manual-category.tsx`.

**Chip toggle** (pilihan jamak kecil di form): pil kaca tebal, `aria-pressed`, teks aktif `--rs-nav-active-fg` + `rs-text-chip-current`.

## 8a. Ikon & ilustrasi merek (SVG buatan agent)

Phosphor menutup ikon fungsional (tombol, menu, status). Untuk **momen visual** — pengumuman fitur/pembaruan, keadaan kosong, hasil sukses, onboarding, tile akses cepat, tiket — agent **wajib membuat sendiri SVG bermerek RESORA**, bukan memakai emoji, ikon Phosphor besar, atau gambar stok. Jangan menunggu aset dari manusia (maskot 3D & avatar saja yang dibuat ilustrator).

Aset yang ada: `tile-qr`, `tile-kegiatan`, `tile-dokumen`, `tile-penilaian` (poin), `tile-spotlight`, `tile-tugas` (nilai rekan), `tile-rekap`, `tile-jadwal`, `tile-formulir`, `tile-kunci`, `tile-jabatan`. Pakai ulang sebelum membuat baru.

Gaya (selaras `apps/web/public/assets/tile-*.svg`, contoh paling ringkas: `tile-qr.svg`):
- `viewBox="0 0 120 100"`, `fill="none"`, objek utama berupa **kartu putih** `rx` 16 dengan bayangan lembut (`feDropShadow` dy 8, blur 8, warna `#783036` opasitas .14).
- Palet tetap: koral `#FF6F6F` (garis/bentuk utama), koral muda `#FF9C9C` / `#FFD3D3` / `#FFE6E6` (sekunder), putih `#FFFFFF`, bayangan `#783036`, **satu** sorotan oranye `#F57C1F` (centang/penanda kecil). Garis 3–3.2, ujung & sambungan membulat, sudut `rx` 1.5–4 pada bentuk kecil.
- Datar dan hangat, bukan 3D. Tanpa gradien rumit, blob, kilau, emoji, orang berwajah. Gambarkan **benda dari isi fitur** (QR, kalender, dokumen, megafon, kunci), bukan dekorasi umum.
- Satu ide per ilustrasi, ≤ 2 KB; hanya satu SVG per momen.
- Ilustrasi statis di `apps/web/public/assets/<nama>.svg`, dipakai lewat `<img alt="" aria-hidden>` (dekoratif) atau beri `alt` bila membawa makna. Ikon kecil bergaya Phosphor (24px, garis 1.5, `currentColor`) boleh inline sebagai komponen React.
- Hex di dalam berkas SVG diizinkan **hanya** untuk palet di atas (berkas statis tak bisa membaca token). Di luar berkas SVG, aturan "hanya token" (§1) tetap.
- Wajib punya fallback (teks/ikon Phosphor) dan terbaca di terang & gelap (kartu putih menjaga kontras). Tidak tampil sebagai syarat fitur.
- Setelah dibuat: catat di tabel aset (`rencana-redesain-resora/10-Asset-Graphics-Strategy.md §3`) bila aset baru.

## 9. Tata letak & pola halaman (WAJIB)

**Form bertahap (wizard)** — contoh: `features/events/event-wizard.tsx`. Judul halaman + `Stepper` horizontal (langkah selesai bisa diklik di desktop lewat `onStepSelect`) + satu `Card` berisi langkah aktif; kolom terpusat `max-w-3xl`. Kaki kartu dipisah garis `--rs-line`: di **desktop (`sm:`)** tombol `Kembali` (secondary, tanpa panah) di kiri dan `Simpan draf` + `Lanjut`/`Terbitkan` (primary, tanpa panah) di kanan; di **HP (`<640px`)** tanpa tombol `Kembali` (pengguna memakai tombol kembali bawaan HP lewat `history.pushState`/`popstate`), bottom nav disembunyikan (`RouteGuard hideBottomNav`), dan tombol aksi utama selebar layar di atas. Langkah terakhir membuka `Dialog` konfirmasi bila tak terbalik. Galat per field lewat prop `error` field; galat umum/peserta pakai kotak galat §8. Draf lokal: banner `Card` dengan `Pulihkan` (tonal) dan `Hapus` (secondary, konfirmasi `Dialog` danger). Di HP progres langkah berupa teks "Langkah n dari 5" + 5 batang (`Stepper` penuh hanya ≥640px). Kontrol pilihan memakai komponen kaca, bukan bawaan browser: `SelectField` (Base UI Select), `DateField` dan `TimeField` (`date-time-field.tsx`, Popover + react-day-picker). Lokasi: `features/events/location-map.tsx` (Leaflet, dimuat dengan `next/dynamic`, dengan fallback pesan bila tile peta gagal dimuat). `TextAreaField`/`SelectField` otomatis menautkan label ke kontrol.

**Ikon panah pada tombol**: hindari ikon panah (`ArrowRight`/`ArrowLeft`/`CaretRight`) pada tombol aksi (`Lanjut`, `Kembali`, `Masuk`, `Lihat riwayat`, `Buka`). Sisakan chevron `›` hanya untuk baris navigasi/daftar (`ListRow`, `ScheduleRow` sempit, tautan teks `Lihat semua`, breadcrumb) dan panah pada tombol ikon bulat.

**Kontrol mengisi wadahnya (WAJIB, simetri)**: di HP, kontrol di dalam kartu/tile **selebar wadah**, tidak menggantung di kiri.
- `Segmented`: otomatis penuh di <768px dan selebar isi di ≥768px (`fullWidth` memaksa penuh di semua lebar). Lima pilihan atau lebih: jarak samping tab dirapatkan otomatis di <768px supaya semua tetap di dalam track pada 375px; pakai label satu kata.
- Tombol tunggal di kartu/tile (CTA kartu Sorotan, "Akun saya", hero): `block` (atau `w-full sm:w-auto`); beberapa tombol berbagi baris dengan `grid auto-cols-fr grid-flow-col gap-2`.
- CTA di tile berwarna (Sorotan, hero): tetap `Button variant="secondary"` (kaca tebal putih) — jangan membuat tombol emas/gelap sendiri. Letakkan di dasar tile (`mt-auto`) agar sejajar antar tile.
- Pengecualian: tindakan teks kecil ("Lihat semua", "Buka ›") tetap selebar isi.

**Kerangka**: HP (<768) bottom nav 4 tab (tab terakhir **Pengaturan**, rute `/saya`) + tombol bulat Menu cepat; desktop (≥768) rail kiri. Beranda tanpa panel; halaman lain di dalam panel kaca (`AppShell framed`). Semua lebar responsif memakai container query (`@container`, `@min-[560px]:`) bila bergantung pada lebar kartu, `md:` bila bergantung pada layar.

**Kepala halaman Kegiatan**: aksi utama hanya untuk pengelola (`events.manage_internal` atau `dt.manage`): `Button primary` "Buat kegiatan" (+ ikon Plus). SR/anggota tanpa hak itu **tidak melihat tombol apa pun** di kepala (Scan ada di Menu cepat dan Beranda).

**Kepala modul** (`ModuleHeader`, bertab): desktop = baris datar tanpa kartu (judul `rs-text-page-title` + titik aksen · pil konteks · tab); HP = kartu kaca lengket dengan judul `rs-text-section`, dua baris. Judul tidak boleh terpecah. Penjelasan modul (mis. "Cara nilai dihitung") = prop `info`: ikon ⓘ tenang di samping judul; jangan membuat menu ⋯ yang isinya hanya satu penjelasan. **Kepala halaman**: `h1 rs-text-page-title` + titik aksen → aksi utama. HP: aksi selebar layar berbagi baris (`grid auto-cols-fr grid-flow-col gap-2`), desktop `md:flex` di kanan.

**Breadcrumb**: `RouteGuard trail` berisi jalur lengkap sampai halaman ini (Beranda › Kegiatan › {nama} › Ajukan izin). HP: tombol kembali ke induk terdekat (otomatis).

**Templat**:

| Templat | HP | Desktop |
|---|---|---|
| Ringkasan (Beranda) | Hero → kartu bertumpuk | Grid 6 kolom (`apps/web/src/app/beranda/page.tsx`) |
| Daftar | `Segmented` + cari → `ScheduleRow`/`ListRow` | Sama, dalam panel |
| Detail | Status (`Badge`) → judul besar → aksi selebar layar → kartu info (daftar berkelompok §8) → panel/tab | Sama; tabel di ≥768 |
| Tugas / form | Layar penuh, tombol utama di bawah | Kolom terpusat atau `Sheet` kanan untuk form pendek |
| Tabel rekap | Kartu ringkasan + `ProgressBar`, lalu baris daftar §8 (`md:hidden`) | `Table` (`hidden md:block`), kolom aksi `ActionMenu` dengan kepala `sr-only` |
| Alat (scan, proyektor) | `RouteGuard immersive`: tanpa top bar/nav, tombol tutup kiri atas, pilihan mode di bawah (jangkauan jempol) | Sama |

**Lapisan**:

| Kebutuhan | Pakai |
|---|---|
| Konfirmasi / keputusan | `Dialog` |
| Form pendek, detail, audit, filter | `Sheet side="right"` |
| Aksi lain pada satu objek | `ActionMenu` |
| Tampilan layar penuh (proyektor, viewer) | Portal ke `<body>`, `fixed inset-0`, `requestFullscreen`, `Esc` menutup, kunci gulir |
| Hasil aksi | `notify` (toast); galat yang melekat di form memakai kotak galat §8 |

**Aturan isi**: satu kartu menjawab satu pertanyaan dengan data + satu aksi; kartu tanpa data atau tanpa izin RBAC disembunyikan; jangan mengulang item yang sama di beberapa kartu; daftar panjang tampilkan 3–5 + "Lihat semua"; rincian panjang pindah ke detail.

## 10. Aksesibilitas (WAJIB)

- Tombol ikon-saja: `aria-label` + `Tooltip`. Popup/menu dapat ditutup `Esc` dan mengembalikan fokus (komponen sudah menangani).
- Kontras teks ≥4,5:1 di terang dan gelap; cek teks di atas kaca dengan Mode ringan menyala.
- Struktur: satu `h1` per halaman, `dl` untuk pasangan label-nilai, `role="alert"` untuk galat, `aria-pressed`/`aria-checked`/`aria-current` untuk status pilihan.
- Field: label terlihat (bukan placeholder saja), helper sebelum galat terjadi.

## 11. Ruang perbaikan (Bebas)

Agen **boleh**, tanpa izin terpisah:
- Menyusun ulang tata letak, urutan, dan kepadatan dalam satu halaman agar tugas lebih cepat, asal memakai komponen, resep, dan token di atas.
- Memilih antara komponen/resep yang setara (mis. `ListRow` vs baris resep) sesuai isi.
- Menambah state yang hilang (kosong, muat, galat, offline) dengan pola yang ada.
- Memperbaiki microcopy sesuai glosarium.

Agen **harus memperbarui dokumen ini** (di perubahan yang sama) bila:
- Menambah token, kelas peran, komponen, atau resep yang dipakai di >1 tempat.
- Mengubah perilaku komponen bersama.
- Menemukan pola yang lebih baik dan menggantinya di semua tempat pemakaian. Pola baru yang dipakai di satu tempat saja tanpa dokumentasi = tidak konsisten.

Prinsipnya: **aturan di dokumen ini menjaga konsistensi, bukan membatasi kualitas.** Bila UX bisa jelas lebih baik dengan menyimpang (alur lebih singkat, hierarki lebih terbaca, komponen baru, pola baru), lakukan, ikuti prinsip desain (`01-Design-Principles`), lalu jadikan pola itu aturan baru di dokumen ini dan terapkan ke semua tempat sejenis.

Dilarang tanpa keputusan PM: mengganti palet, font, tingkat kaca, atau gaya tanpa-border; menambah library UI baru.

## 12. Utang yang diketahui (jangan ditiru)

| Temuan | Arah |
|---|---|
| `.rs-glass*` dan `.rs-page-panel` (kerangka shell) masih memakai garis `--rs-glass-edge` | Milik shell; jangan dipakai untuk kartu/kontrol baru. |

## 13. Sebelum selesai

1. `pnpm check:type` (tipografi) dan `pnpm --filter web check-types` (plus `check-types` paket lain yang disentuh) lulus.
2. Cek di browser lokal: 390px dan 1280px, mode terang; lalu gelap sekilas dan Mode ringan.
3. Tidak ada hex/rgb, bobot font, atau border kartu baru: `rg -n "#[0-9a-fA-F]{3,6}\b|rgba?\(" apps/web/src` hanya boleh menemukan nilai yang sudah ada.
4. Bila menambah/mengubah pola: §7/§8/§12 dokumen ini ikut diperbarui.

## Rujukan (hanya bila perlu)

- Aturan bisnis & hak akses: `docs/prd.md`, `docs/modules/*`, `rencana-redesain-resora/fitur-*.md`.
- Penulisan UI & glosarium: `rencana-redesain-resora/06-UX-Writing-Accessibility.md`.
- Alasan desain & riwayat: `rencana-redesain-resora/` (01 prinsip, 03 tata letak, 04 interaksi, 05 gaya visual). Isinya tidak boleh bertentangan dengan dokumen ini; bila bertentangan, dokumen ini yang berlaku.
- Data pengukuran EISD mentah: `docs-impl/eisd/` (arsip, jangan disalin).
