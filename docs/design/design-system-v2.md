# RESORA Design System v2 — mobile-native, responsif

Versi **2.0** · Baseline Phase 0, 16 Desember 2026 · **Spesifikasi teknis kanonis**, PM-01–PM-03.
Katalog hidup: `/design-system` di server dev (padanan halaman library di Figma).

Dokumen ini menetapkan baseline untuk RESORA. [Indeks dan riwayat desain](../design-system.md) menyimpan keputusan versi lama. [Interaksi](interaction-spec.md), [katalog komponen](component-catalog.md), dan [verifikasi](verification.md) melengkapi v2. [Mobile-native](mobile-native-spec.md) menyimpan pola dan bukti pada tanggal masing-masing. Aturan produk dan izin tetap bersumber pada PRD dan policy server.

## 0. Prinsip

1. **Mobile dulu, desktop menyusul.** Setiap layar dirancang di 360–412px sebagai aplikasi Android/iOS, lalu dilebarkan. Desktop memakai komponen yang sama; hanya tata letak yang berubah.
2. **Satu komponen, satu cara.** Fitur tidak menulis ukuran font, radius, bayangan, atau warna sendiri. Semua dari token dan komponen di bawah.
3. **Satu tugas per layar.** Layar tujuan utama menampilkan ringkasan; tugas (isi, buat, ubah) dibuka sebagai layar tugas atau bottom sheet.
4. **Umpan balik selalu terlihat.** Setiap aksi menghasilkan loading, toast, atau error di dekat tombolnya.
5. **Izin dari server.** Komponen hanya menyembunyikan apa yang server sudah tolak; tidak membuat aturan baru.

## 1. Fondasi

### 1.1 Warna

Tetap memakai brand dan token semantik yang sudah terpasang (`styles/workspace-foundation.css`): `primary` coral `#FF6F6F`, teks coral `primary-text`, aksen ungu, status success/warning/danger/info dengan versi `-tint`, netral `canvas/surface/surface-subtle/border`, mode gelap arang. Fitur **dilarang** memakai hex, `bg-red-*`, `text-slate-*`, atau gradien sendiri.

### 1.2 Tipografi

**Plus Jakarta Sans** adalah font utama aplikasi dan workspace (PM-01), dimuat lokal pada root layout. Monospace tetap menggunakan jalurnya sendiri. Default font paket UI dan registrasi font lain ditinjau terpisah dari hasil cascade aplikasi. Tabel mencatat peran `ds-tokens.css` pada baseline.

| Utility | <1200px (ukuran/baris) | ≥1200px (ukuran/baris) | Bobot | Pemakaian |
| --- | --- | --- | --- | --- |
| `text-display` | 32/40 | 30/38 | 700 | Sapaan, hero |
| `text-headline` | 24/32 | 24/32 | 700 | Judul layar utama |
| `text-title` | 20/28 | 18/26 | 600 | Judul turunan, sheet/dialog |
| `text-subtitle` | 16/24 | 14/20 | 600 | Judul baris/kartu |
| `text-body` | 16/24 | 14/20 | 400 | Isi dan form |
| `text-support` | 14/20 | 13/18 | 400 | Metadata |
| `text-label` | 14/20 | 13/18 | 600 | Label, chip, badge |
| `text-caption` | 12/16 | 12/16 | 600 | Dock dan keterangan |
| `text-action` | 15/20 | 14/20 | 600 | Label aksi |
| `text-metric` | 28/36 | 24/32 | 700 | Statistik |

Angka dalam px mengasumsikan root 16px. Kode memakai rem.

Input di ponsel minimal 16px (mencegah zoom iOS). Angka di tabel dan rekap memakai `tabular-nums`.

### 1.3 Ruang, radius, elevasi, gerak

- **Grid 4pt.** Jarak: 4, 8, 12, 16, 20, 24, 32. Gutter: 16 (ponsel), 24 (tablet), 32 (desktop).
- **Radius:** tombol dan chip `full` (pill), field 12, ikon tile 12, kartu dan grup daftar 16, dialog 24, bottom sheet 24 di sudut atas.
- **Elevasi:** 0 datar (kanvas), 1 kartu/grup daftar, 2 FAB/navbar/sheet, 3 dialog/menu.
- **Gerak:** 150ms (tekan, hover), 250ms (sheet, segmen), easing `cubic-bezier(0.2,0,0,1)`. Hormati `prefers-reduced-motion`.
- **Sentuh:** target minimal 44×44px; seluruh baris daftar bisa diketuk.

### 1.4 Breakpoint

| Kelas | Lebar | Navigasi | Tata letak |
| --- | --- | --- | --- |
| Compact | < 600 | Dock bawah + Scan + Apps | Satu kolom |
| Medium | 600–1199 | Dock bawah | Grid 2 kolom untuk kartu/statistik |
| Expanded | ≥ 1200 | Rail ikon + panel menu (model lama) | Konten maks 1200px, dua panel bila perlu |

## 2. Komponen

Komponen kanonis berada di `apps/web/src/components/` dan `packages/ui`. Fitur memakai ini; varian baru ditambahkan di sini, bukan di modul.

| Komponen | Kode | Aturan |
| --- | --- | --- |
| App bar | `native/page.tsx` `Page` | Judul + kembali + maks 2 ikon aksi. Desktop: header inline. |
| Navigasi | `app-navigation.tsx`, `workspace-nav.tsx` | Model lama dipertahankan. |
| FAB | `Page fab` / `Fab` | Satu per layar. Desktop pindah ke header sebagai tombol filled. |
| Tombol | `ui/button.tsx` | Pill. Varian: `primary` (filled), `tonal`, `outline`, `ghost`, `danger`, `link`. Ukuran `sm` 32, `md` 40, `lg` 48. Satu `primary` per area. |
| Tombol ikon | `n-icon-btn`, `AppBarAction` | 40px visual, 44px area. Wajib `aria-label`. |
| Daftar | `ListGroup`, `ListRow`, `SectionLabel`, `LoadMore` | Pola utama untuk koleksi. Ikon tile kiri, judul + pendukung, status/chevron kanan. |
| Status | `StatusDot` | Titik + label. Badge berlatar hanya untuk status yang menuntut tindakan. |
| Kartu | `ui/card.tsx` | Hanya untuk konten berkelompok yang bukan daftar (ringkasan, grafik, form). |
| Statistik | `StatTile` dashboard | Ikon + angka `text-metric` + label; bisa diketuk ke daftar terkait. |
| Segmen | `Segmented` | 2–4 tampilan setara di layar yang sama. |
| Chip | `n-chip` | Filter cepat satu baris, geser horizontal di ponsel. |
| Field | `ui/input`, `select`, `textarea` | Label di atas, bantuan/error di bawah, error per field. |
| Bottom sheet | `@resora/ui/bottom-sheet` | Filter, detail ringkas, pilihan, konfirmasi di ponsel. Desktop: dialog. |
| Dialog | `@resora/ui/dialog` | Konfirmasi tindakan berisiko di desktop. |
| Toast | `sonner` | Hasil aksi; di ponsel muncul di atas dock. |
| Banner | `PageBanner` | Offline, data lama, peringatan halaman. |
| Kosong | `ListMessage` / `EmptyState` | Ikon 40px + satu kalimat + aksi langkah berikutnya bila ada. |
| Memuat | `ListSkeleton`, `Skeleton` | Bentuk mengikuti konten (baris/kartu), bukan blok besar. |
| Detail | `DetailList` | Pasangan label–nilai. |
| Avatar | `ui/avatar.tsx` | Inisial bila tanpa foto. |
| Grafik | `charts/` | Palet `--chart-*` tervalidasi; legenda bernilai. |

## 3. Templat layar

Setiap layar RESORA memakai salah satu templat ini.

| Templat | Struktur ponsel | Desktop | Contoh |
| --- | --- | --- | --- |
| **Beranda** | Sapaan → Perlu tindakan → statistik → jadwal → pengumuman → grafik | Grid 2–3 kolom | Dashboard |
| **Daftar** | App bar (+ cari) → chip/segmen → `SectionLabel` + `ListGroup` → Muat lagi → FAB | Header + filter di panel kanan | Kegiatan, Pelanggaran, Inbox |
| **Detail** | App bar kembali → kartu ringkasan (status, aksi utama) → `DetailList` → seksi terkait | Ringkasan kiri, konteks kanan | Detail kegiatan, laporan |
| **Tugas** | `Page task` tanpa dock → field bertahap → bar simpan menempel bawah | Form maks 640px + ringkasan samping | Buat kegiatan, catat pelanggaran, isi penilaian |
| **Analitik** | Segmen periode → statistik → grafik → tabel jadi kartu | Grafik berdampingan, tabel penuh | Rekap pelanggaran, penilaian |
| **Pilihan/filter** | Bottom sheet | Panel atau popover | Filter gedung, pilih periode |

## 4. Alur interaksi

1. **Navigasi:** tujuan utama di dock; modul lain lewat Apps; layar turunan selalu punya tombol kembali. Tombol Back sistem menutup sheet sebelum keluar layar.
2. **Membuat sesuatu:** FAB → layar tugas → simpan → toast → kembali ke daftar dengan item baru di atas.
3. **Melihat item:** ketuk baris → detail (layar) bila punya aksi; bottom sheet bila hanya dibaca.
4. **Menyaring:** chip untuk 2–6 opsi; lebih dari itu atau filter gabungan → tombol filter di app bar membuka sheet dengan jumlah filter aktif.
5. **Tindakan berisiko:** konfirmasi di sheet/dialog yang menyebut akibatnya; tombol berlabel kata kerja ("Hapus laporan"), bukan "Ya".
6. **Status muat:** skeleton saat pertama, data lama tetap tampil saat memuat ulang, error dengan "Coba lagi".

## 5. Larangan

- Hex, gradien, bayangan, atau ukuran font tertulis langsung di fitur (`text-[13px]`, `#dc2626`, `shadow-xl`).
- Kelas `resora-page` dan CSS per modul baru (`workspace-*.css`).
- Tabel lebar di ponsel; gunakan kartu/baris di bawah 768px.
- Lebih dari satu tombol `primary` atau FAB di satu layar.
- Breadcrumb di ponsel; app bar + kembali sudah cukup.

## 6. Cascade, aksesibilitas dan verifikasi

- [Root layout](../../apps/web/src/app/layout.tsx#L27) memuat font. [CSS aplikasi](../../apps/web/src/index.css#L1) memuat default UI, workspace foundation, shell dan CSS fitur, native, daily-log, lalu DS token. Deklarasi aplikasi setelah import juga berlaku sesuai selector. Warna workspace menggunakan `:root:has(.resora-workspace)` dan varian dark. Alias workspace di [DS tokens](../../apps/web/src/styles/ds-tokens.css#L111) mengikuti urutan dan scope cascade. Deklarasi shared, alias migrasi, dan ukuran pada komponen harus dinilai sesuai scope.
- PM-02 menetapkan shell desktop mulai 1200px. Batas 600px untuk grid, 768px untuk tabel, dan aturan `pointer: fine` pada 1024px melayani kebutuhan komponen. Hak akses ditentukan oleh capability server.
- Warna workspace memakai coral, warna netral dan status semantik. Contoh dari [foundation](../../apps/web/src/styles/workspace-foundation.css#L7) adalah canvas `#f8fafd`/ `#111c2d` dan surface `#ffffff`/ `#1a2537` di light/dark. Gunakan token teks status dan border kontrol, ring fokus terlihat, legenda berlabel dan angka tabular. Uji kontras pada pasangan warna aktual.
- Pastikan modal memiliki nama, fokus yang terkelola, penutupan yang dapat diakses, serta pemulihan fokus. Perlihatkan loading, kosong, error, pending dan hasil aksi pada konteks yang tepat. Pertahankan safe area dan hormati reduced motion. Rincian terdapat pada [kontrak interaksi](interaction-spec.md) dan [gate verifikasi](verification.md).
- PM-03 menetapkan radius atas sheet 24px. `--ds-radius-sheet` bernilai `1.5rem`. [Native sheet](../../apps/web/src/styles/native.css#L778) masih hardcode `1.75rem` (CF-01). Style hasil render, kontras, fokus dan perilaku perangkat memerlukan verifikasi browser pada fase implementasi.

## 7. Riwayat migrasi desain

Per modul: bungkus dengan `Page` → koleksi jadi `ListGroup`/`ListRow` → tipe pakai utility §1.2 → hapus hex/radius/ukuran ad-hoc → filter jadi chip/sheet → verifikasi 375px, 768px, 1366px, terang dan gelap. Query, mutation, izin, dan logika bisnis tidak diubah.

Urutan: (1) fondasi + katalog, (2) Kegiatan, Pelanggaran, Kebersihan kamar, (3) Penilaian, Inbox, Profil, Berita acara, Aspirasi, Kepanitiaan, (4) DT, CMS, Admin, Ditmawa, (5) hapus CSS lama yang tidak terpakai.

Keputusan yang mengubah v1.3.1: tombol pill (sebelumnya sudut 10px); satu font Plus Jakarta Sans (sebelumnya Inter tertulis, Plus Jakarta terpasang).
