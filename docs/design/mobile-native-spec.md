# RESORA — spesifikasi UI mobile-native (v2.0)

Status: **disetujui arah oleh PM pada 29 November 2026; implementasi bertahap per modul; belum UAT.**
Lampiran normatif [`design-system.md`](../design-system.md). Bila bertentangan dengan aturan presentasi mobile v1.3.x, dokumen ini menang untuk tampilan **< 1200px**; desktop mengikuti bahasa visual yang sama (lihat §7).

## 1. Keputusan PM (29 Nov 2026)

| Keputusan | Isi |
| --- | --- |
| Pendekatan | **Tulis ulang**, bukan refactor: komponen UI lama di lokasi fitur yang sama diganti total; route, tRPC API, permission dan logika bisnis dipakai ulang tanpa diubah. |
| Navigasi | Empat tujuan tetap **Beranda → Inbox → Profil → Apps** + tombol bulat **Scan QR**. Bentuk dan interaksinya ditulis ulang. |
| Token | Token warna MaterialM v1.3 (coral `#FF6F6F` primer) tetap. Yang berubah: pola komponen, kepadatan, tipografi mobile dan layout. |
| Flow | Agent boleh mengubah flow selama tujuan task tetap tercapai; perubahan dicatat di tabel §8 per modul. |
| Urutan | Fondasi → Scan/Absensi + Profil → Beranda → Inbox → Events → Pelanggaran/DT/Penilaian → Kepanitiaan/Admin. Review PM per tahap. |

## 2. Prinsip layar kecil

1. **Kepadatan informasi (information density)** — satu layar memuat sebanyak mungkin informasi yang berguna tanpa sesak: baris daftar, bukan kartu besar; metadata digabung dalam satu baris (`Senin, 2 Des · 08.00 WIB`); status cukup titik warna + teks pendek.
2. **Progressive disclosure** — tampilkan yang dibutuhkan untuk memutuskan; detail di halaman detail atau bottom sheet, bukan `details` bertumpuk di dalam kartu.
3. **Zona jempol (thumb zone)** — aksi utama di bawah (FAB, bottom bar form, sheet); navigasi kembali di kiri atas sesuai konvensi Android.
4. **Ikon + label ringkas** — ikon mempercepat pemindaian, label menjamin makna (WCAG: ikon bukan satu-satunya pembawa makna). Tombol ikon tanpa label wajib `aria-label` dan hanya dipakai untuk aksi universal (kembali, tutup, cari, lainnya, filter).
5. **Satu aksi utama per layar.** Aksi sekunder ke menu overflow (⋮) atau sheet.
6. **Edge-to-edge** — konten memakai lebar penuh dengan gutter 16px; tidak ada kartu di dalam kartu.

## 3. Struktur layar (scaffold)

```
┌ Top app bar 56px ───────────────────┐  sticky; tint + garis saat scroll
│ ←  Judul layar             🔍  ⋮    │  tujuan utama: tanpa ←, judul besar
├─────────────────────────────────────┤
│ [chip] [chip] [chip] →              │  filter/segmen; scroll horizontal
│ ─ Bagian ─────────────────────────  │  label bagian 12px, huruf kecil biasa
│ (ikon) Judul baris          meta  › │  baris 56–72px, divider inset
│ (ikon) Judul baris          meta  › │
│                                     │
│                      [＋ Aksi FAB]  │  di atas navbar, kanan bawah
├─────────────────────────────────────┤
│ (⌂ Beranda)(▭ Inbox)(☺ Profil)(⣿ Apps)  (◉) │ navbar pill + Scan QR
└─────────────────────────────────────┘
```

- **Top app bar**: 56px. Tujuan utama (Beranda, Inbox, Profil) memakai judul 22px tanpa tombol kembali; layar turunan memakai tombol kembali 40px + judul 18px. Maksimal 2 ikon aksi + overflow. Shell lama (identitas/role di topbar) tidak dipakai di mobile pada layar yang sudah ditulis ulang.
- **Navbar**: pill mengambang 64px, empat tujuan ikon 24px + label 11px; indikator aktif berupa kapsul tint di belakang ikon + `aria-current`. Scan QR: lingkaran 56px coral, terpisah di kanan. Ruang konten bawah = tinggi navbar + safe area + 16px.
- **Apps**: bottom sheet berpegangan (handle) dengan grid 4 kolom ikon 48px + label 12px dua baris maks., bagian "Segera hadir" dipisah dan diredupkan.

## 4. Komponen inti (`apps/web/src/components/native/`)

| Komponen | Mobile | Desktop (≥1200px) |
| --- | --- | --- |
| `Page` | Scaffold: top app bar sticky + konten | Header halaman inline (judul 20px + aksi), konten lebar maks. |
| `TopAppBar` | 56px, back/judul/aksi | Tidak dirender; aksi dipindah ke header halaman |
| `ListGroup` / `ListRow` | Grup bersudut 16px di atas canvas, baris 56/64/72px, divider inset | Sama; grup boleh dipecah ke grid kolom |
| `SectionLabel` | 12px semibold secondary, aksi teks opsional di kanan | Sama |
| `StatusDot` | Titik 8px + teks 12px | Sama |
| `Segmented` | Tab segmen penuh lebar, 40px | Sama, lebar otomatis |
| `ChipRow` | Chip filter 32px, scroll horizontal tanpa scrollbar | Wrap |
| `Fab` | Extended FAB 56px kanan bawah di atas navbar | Tombol primer di header halaman |
| `BottomSheet` | Sheet dari bawah, handle, maks. 90dvh | Dialog tengah |
| `MetricStrip` | Tile angka 2–4 kolom, angka 20px | Tile lebih lebar |
| `LoadMore` | Tombol teks penuh lebar "Muat lagi" | Sama |

## 5. Tipografi dan ukuran mobile

| Peran | Ukuran / line-height / bobot |
| --- | --- |
| Judul tujuan utama | 22 / 28 / 700 |
| Judul layar turunan | 18 / 24 / 650 |
| Judul baris | 15 / 20 / 600 |
| Teks pendukung baris | 13 / 18 / 400 secondary |
| Label bagian / chip | 12 / 16 / 600 |
| Label navbar | 11 / 14 / 600 |
| Angka metrik | 20 / 24 / 700 tabular |

Target sentuh minimal 40×40px untuk ikon (area klik 44px via padding), baris daftar seluruhnya dapat diketuk. Animasi 150–250ms, mematuhi `prefers-reduced-motion`.

## 6. State

Skeleton berbentuk baris (bukan blok besar). Kosong: ikon 40px + satu kalimat + aksi (bila ada). Error: baris alert dengan tombol "Coba lagi". Offline/paused: banner tipis di bawah app bar. Daftar panjang: "Muat lagi" dengan akumulasi item.

## 7. Desktop mengikuti mobile

Desktop memakai komponen yang sama (`Page`, `ListGroup`, `StatusDot`, dst.) sehingga bahasa visualnya identik; perbedaan hanya tata letak: sidebar + utility bar tetap, konten boleh 2 kolom, tabel tetap untuk data administrasi yang lebar.

## 8. Log perubahan flow per modul

| Modul | Sebelumnya | Sesudah | Tujuan tetap |
| --- | --- | --- | --- |
| Profil | Kartu info, kartu kehadiran berisi tautan ke `/attendance/history`, tema & password di kartu terpisah | Header identitas ringkas + segmen **Kehadiran / Akun**. Kehadiran menampilkan riwayat langsung (daftar + Muat lagi). Akun berupa daftar pengaturan; ganti password di bottom sheet. | Melihat data diri, riwayat kehadiran pribadi, ubah tema/password, keluar |
| Riwayat kehadiran | Kartu per kegiatan + `details` bersarang + paginasi Sebelumnya/Berikutnya | Baris daftar padat (judul, jadwal, status titik, jam check-in); ketuk baris → bottom sheet detail; Muat lagi | Melihat status dan waktu kehadiran per kegiatan |
| Scan QR | Kontrol bertumpuk di tengah-bawah (pill status, slider zoom, tombol lebar) | Bar kontrol bawah ala kamera Android: galeri (kiri) · status (tengah) · zoom chip (atas bar); pesan status satu baris di atas bar | Check-in kehadiran via QR + GPS, konfirmasi server, diagnosis |
| Beranda | Kartu hero sapaan, tiga tile KPI + kartu metrik dengan dialog detail, grafik batang/donat (ApexCharts), daftar jadwal, feed pengumuman ber-deck, kartu kepanitiaan, dan riwayat 5 kegiatan | App bar "Halo, {nama}" + segmen **Pribadi/Organisasi** (bila berizin). Grid 2×2 tile ringkasan; ketuk tile → bottom sheet detail (komponen nilai, meter hadir/tidak hadir, Unduh CSV, Buka Penilaian, Lihat riwayat). Lalu daftar padat **Jadwal terdekat** (badge tanggal), **Pengumuman** (3 terbaru; ketuk → sheet isi + tautan), **Kepanitiaan** (hanya bila ada). Grafik dihapus; riwayat kegiatan pindah ke Profil. Desktop: tile 4 kolom, jadwal & pengumuman berdampingan | Ringkasan kinerja/kehadiran, jadwal terdekat, pengumuman terbaru, kepanitiaan |

## 9. Progres implementasi dan cara melanjutkan

| Tahap | Status (29 Nov 2026) |
| --- | --- |
| Fondasi: `components/native/{page,list}.tsx`, `@resora/ui/components/bottom-sheet`, `styles/native.css` | Diimplementasikan; diverifikasi di browser lokal |
| Shell mobile: navbar pill + Scan QR + Apps sheet (`components/app-navigation.tsx`) | Diimplementasikan; Back menutup sheet terverifikasi |
| Profil + Riwayat kehadiran (`identity/profile/sr-profile.tsx`, `attendance/own-history.tsx`) | Diimplementasikan; diverifikasi mobile + desktop |
| Scan QR overlay (`attendance/check-in-scanner.tsx`, `styles/workspace-scanner.css`) | Diimplementasikan; kamera tidak bisa diuji di browser pane — **wajib uji perangkat nyata** |
| Beranda (`dashboard/dashboard-home.tsx`, `identity/server/sr-dashboard.tsx`) | Diimplementasikan; diverifikasi mobile + desktop, peran Anggota SR dan Kadep |
| Inbox, Events, Pelanggaran/DT/Penilaian, Kepanitiaan/Admin | Belum — berikutnya Inbox |

Catatan terbuka:

- Subsistem preview/fixture Beranda lama (`dashboard-metrics.tsx`, `dashboard-metric-card.tsx`, `dashboard-preview-*`, `dashboard-fixtures.ts`, `dashboard-export-dialog.tsx`) tidak lagi dirender tetapi masih diuji `dashboard-fixtures.test.ts`. Perlu keputusan PM: hapus atau pertahankan sebagai mode pratinjau KPI.
- Dependensi `apexcharts`/`react-apexcharts` tidak lagi dipakai kode; belum dihapus dari `package.json`.
- `styles/workspace-dashboard.css` masih memuat gaya kartu pengumuman yang dipakai Inbox; hapus saat Inbox ditulis ulang.
- 3 tes `dashboard-preview-api.test.ts` gagal hanya bila path repo mengandung spasi (`Bun.build` membaca `%20`); lulus di path tanpa spasi.

Aturan migrasi untuk modul berikutnya:

1. Bungkus layar dengan `Page` (judul, `back`, `actions`, `fab`); jangan pakai kelas `resora-page`. Shell otomatis menyembunyikan topbar lama di mobile bila ada `data-native-page`.
2. Ganti kartu daftar dengan `ListGroup`/`ListRow`; status pakai `StatusDot` + `statusMeta()`; detail pakai `BottomSheet`; paginasi pakai `LoadMore`.
3. Pertahankan query/mutation, permission, copy error dan logika bisnis; tulis ulang hanya lapisan presentasi.
4. Aturan global lama di `workspace-foundation.css` mengecualikan elemen berkelas `n-*`; CSS per modul lama (`workspace-*.css`) dihapus bagiannya setelah modul selesai ditulis ulang.
