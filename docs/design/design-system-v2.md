# RESORA Design System v2 — mobile-native, responsif

Versi **2.0.0-draft** · 5 Desember 2026 · Status: **diusulkan**, menunggu review PM.
Katalog hidup: `/design-system` di server dev (padanan halaman library di Figma).

Dokumen ini menyatukan [design-system.md](../design-system.md) v1.3.1 dan [mobile-native-spec.md](mobile-native-spec.md) DS 2.0 menjadi satu sumber. Bila bertentangan dengan keduanya, dokumen ini yang dipakai untuk `resora-v2`. KONEKSA hanya referensi pola, bukan sumber aturan.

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

Satu keluarga: **Plus Jakarta Sans** (sudah dimuat lokal). Sembilan peran menggantikan ±19 ukuran ad-hoc. Utility Tailwind bernama sama.

| Utility | Ukuran / tinggi baris / bobot | Pemakaian |
| --- | --- | --- |
| `text-display` | 28 / 34 / 700 | Sapaan beranda, angka hero |
| `text-headline` | 22 / 28 / 700 | Judul layar tujuan utama |
| `text-title` | 18 / 24 / 650 | Judul layar turunan, judul sheet/dialog |
| `text-subtitle` | 15 / 20 / 600 | Judul baris, judul kartu |
| `text-body` | 14 / 20 / 400 | Teks utama, isi form |
| `text-support` | 13 / 18 / 400 | Teks pendukung, metadata baris |
| `text-label` | 12 / 16 / 600 | Label bagian, chip, badge, label field |
| `text-caption` | 11 / 14 / 600 | Label navbar, keterangan kecil |
| `text-metric` | 24 / 28 / 700, tabular | Angka statistik |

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
| Segmen | `Segmented` / `ChipTabs` | 2–4 tampilan setara di layar yang sama. Track abu muda (shadcn/ui tabs), tab aktif merah (primary) bertulisan putih dengan indikator yang bergeser. |
| Filter pilihan tunggal | `ChipTabs` | Komponen yang sama dengan tab; baris panjang bisa digeser ke samping. `n-chip` hanya untuk chip yang bisa dihapus atau pilihan di dalam form. |
| Tautan antar halaman | `NavTabs` | Tampilan tab yang sama untuk tautan (mis. bagian CMS, bagian pelanggaran). |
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

## 6. Migrasi

Per modul: bungkus dengan `Page` → koleksi jadi `ListGroup`/`ListRow` → tipe pakai utility §1.2 → hapus hex/radius/ukuran ad-hoc → filter jadi chip/sheet → verifikasi 375px, 768px, 1366px, terang dan gelap. Query, mutation, izin, dan logika bisnis tidak diubah.

Urutan: (1) fondasi + katalog, (2) Kegiatan, Pelanggaran, Kebersihan kamar, (3) Penilaian, Inbox, Profil, Berita acara, Aspirasi, Kepanitiaan, (4) DT, CMS, Admin, Ditmawa, (5) hapus CSS lama yang tidak terpakai.

Keputusan yang mengubah v1.3.1: tombol pill (sebelumnya sudut 10px); satu font Plus Jakarta Sans (sebelumnya Inter tertulis, Plus Jakarta terpasang).
