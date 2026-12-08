# RESORA — spesifikasi UI mobile-native (v2.0)

Status: **disetujui arah oleh PM pada 29 November 2026; implementasi bertahap per modul; belum UAT.**
Lampiran normatif [`design-system.md`](../design-system.md). Bila bertentangan dengan aturan presentasi mobile v1.3.x, dokumen ini menang untuk tampilan **< 1200px**; desktop mengikuti bahasa visual yang sama (lihat §7).

## 1. Keputusan PM (29 Nov 2026)

| Keputusan | Isi |
| --- | --- |
| Pendekatan | **Refactor UI/UX** (keputusan PM terbaru, 29 Nov 2026, menggantikan pendekatan "tulis ulang"): komponen dan gaya visual yang ada dipertahankan dan diperbaiki bertahap untuk mobile — tata letak, kepadatan, hierarki informasi, target sentuh dan interaksi. Route, tRPC API, permission dan logika bisnis tidak diubah. Desktop tidak diubah kecuali ikut terbawa perbaikan yang sama. |
| Navigasi | Empat tujuan tetap **Beranda → Inbox → Profil → Apps** + tombol bulat **Scan QR**. Bentuk dan interaksinya ditulis ulang. |
| Token | Token warna MaterialM v1.3 (coral `#FF6F6F` primer) tetap. Yang berubah: pola komponen, kepadatan, tipografi mobile dan layout. |
| Flow | Agent boleh mengubah flow selama tujuan task tetap tercapai; perubahan dicatat di tabel §8 per modul. |
| Gaya visual (koreksi PM, 29 Nov 2026) | **Pertahankan gaya visual yang sudah ada** — kartu, warna, bentuk, hero, grafik dan elemen visual lama tetap. Rewrite hanya menyentuh tata letak, kepadatan dan interaksi mobile. Rewrite Beranda pertama (`caab4df`) dibatalkan (`fa7ff65`) karena mengganti gaya visual secara menyeluruh. |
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
| Scan QR | Kontrol bertumpuk di tengah-bawah (pill status, slider zoom, tombol lebar) | Galeri di pojok kanan atas; bar kontrol bawah ala kamera Android: Lokasi / Perbarui Lokasi (kiri) · Memindai / Ulangi scan (tengah) · Izin (kanan) · zoom chip (atas bar); pesan status satu baris di atas bar | Check-in kehadiran via QR + GPS, shortcut ajukan izin, konfirmasi server, diagnosis |
| Beranda (refactor) | Di mobile: hero → 3 tile KPI ditumpuk penuh-lebar → dua grafik (~1.150px) → kepanitiaan → jadwal (~2.070px dari atas) → pengumuman → riwayat | Hanya < 1200px: tile KPI 3 kolom ringkas (gaya, warna, ikon sama); urutan Jadwal → Pengumuman → Kepanitiaan dinaikkan tepat setelah ringkasan (jadwal mulai ~520px), grafik dan riwayat menyusul. Desktop tidak berubah. | Ringkasan kinerja, jadwal terdekat, pengumuman, kepanitiaan |

## 9. Progres implementasi dan cara melanjutkan

| Tahap | Status (29 Nov 2026) |
| --- | --- |
| Fondasi: `components/native/{page,list}.tsx`, `@resora/ui/components/bottom-sheet`, `styles/native.css` | Diimplementasikan; diverifikasi di browser lokal |
| Shell mobile: navbar pill + Scan QR + Apps sheet (`components/app-navigation.tsx`) | Diimplementasikan; Back menutup sheet terverifikasi |
| Profil + Riwayat kehadiran (`identity/profile/sr-profile.tsx`, `attendance/own-history.tsx`) | Diimplementasikan; diverifikasi mobile + desktop |
| Scan QR overlay (`attendance/check-in-scanner.tsx`, `styles/workspace-scanner.css`) | Diimplementasikan; kamera tidak bisa diuji di browser pane — **wajib uji perangkat nyata** |
| Beranda — refactor CSS mobile (`styles/workspace-dashboard.css`) | Diimplementasikan; diverifikasi mobile 375px + desktop tidak berubah |
| Pelanggaran (`features/violations/*`: daftar, catat, detail, rekap; `violations-section-nav.tsx`) | Diimplementasikan 2 Des 2026 (branch `fix/ui-ux-sr-dt`): `Page`/`ListRow`, filter → bottom sheet di mobile & panel di desktop, konfirmasi gedung via `BottomSheet`; diverifikasi 390px + 1440px + dark. Detail laporan belum terverifikasi visual (server butuh storage bukti) |
| Perbaikan mobile parsial: Penilaian (kartu per-event <768px, jadwal satu baris geser), Portal DT (statistik ringkas, tab dua kolom), Beranda (Riwayat Kehadiran bertumpuk <768px) | Diimplementasikan 2 Des 2026; diverifikasi 390px |
| Kebersihan Kamar, Penilaian (header + tab chip), elevasi kartu MaterialM | Diimplementasikan 2 Des 2026 (`fix/ui-ux-sr-dt`): FAB "Catat/Lanjutkan inspeksi", ubin kamar per lantai; tab Penilaian sebagai chip row; `.n-list`/feed memakai `--elevation-card` |
| Inbox (`/broadcasts`, riwayat), daftar Events, daftar Kepanitiaan | Diimplementasikan 2 Des 2026 (`fix/ui-ux-sr-dt`): `Page` + ikon aksi app bar + FAB (Buat pengumuman/event, Tambah kepanitiaan); daftar Events → `ListRow` (badge status hanya di mode kelola). Kartu pengumuman di Beranda tetap |
| Detail Events (`features/events/detail/event-detail.tsx`) | Diimplementasikan 2 Des 2026 (`fix/ui-ux-sr-dt`): `Page` dengan kembali + ikon Edit, kartu ringkasan (status, kepengurusan, ajakan Scan QR untuk undangan), "Jadwal & lokasi" via `DetailList`; statistik rekap 2×2 di mobile (`data-keep-cols`). Panel kelola di bawahnya belum ditata ulang |
| Portal DT (`features/dt/dt-portal-workspace.tsx`) | Diimplementasikan 2 Des 2026 (`fix/ui-ux-sr-dt`): `Page` + ikon Riwayat kehadiran & Scan QR, tab → `Segmented` (tersembunyi bila menu desktop terbuka), keanggotaan via `DetailList`, empat statistik dalam satu kartu |
| Detail Kepanitiaan, formulir Events (header) | Diimplementasikan 2 Des 2026 (`fix/ui-ux-sr-dt`): `Page` dengan kembali; detail kepanitiaan: subjudul jumlah divisi/anggota + ikon Edit; formulir event: breadcrumb diganti app bar, isi form tidak berubah |
| Kelola DT (`features/dt/dt-manager-workspace.tsx`) | Diimplementasikan 2 Des 2026 (`fix/ui-ux-sr-dt`): `Page` + ikon Perbarui, tab → chip row, FAB "Daftarkan calon DT" hanya di tab Daftar, statistik dalam satu kartu. Filter anggota di mobile masih bertumpuk (kandidat bottom sheet) |
| Penilaian: tab Poin & Kehadiran; filter Kelola DT | Diimplementasikan 2 Des 2026 (`fix/ui-ux-sr-dt`): rekap poin jadi kartu di <768px (total poin menonjol, NIM/hadir/RESORA/fallback di baris kedua), tabel tetap ≥768px; filter periode/gedung/status Kelola DT pindah ke `BottomSheet` di <640px. Matriks per-event tetap tabel bergulir |
| Form inspeksi kamar, Kelola periode kebersihan, layar Pendaftaran event (kelola, riwayat, detail, pengaturan, rekap) | Diimplementasikan 2 Des 2026 (`fix/ui-ux-sr-dt`): `Page` dengan kembali; inspeksi: tiap kriteria kartu sendiri; pendaftaran: FAB buat event, ikon rekap, kapasitas 3 kolom. Matriks poin per-event (tertanam di Penilaian) kini judul seksi `h2`, bukan `h1` + link kembali. Isi Kelola periode belum terlihat (tidak ada akun uji dengan akses) |
| Kelola DT: tab Absensi & Rekap | Diimplementasikan 3 Des 2026 (`fix/ui-ux-sr-dt`): Absensi → `ListGroup`/`ListRow` (ikon QR untuk kepanitiaan HCO, status via `StatusDot`), FAB "Buat absensi DT" (di app bar desktop); edit draft lewat detail event. Rekap → satu kartu dengan ringkasan 3 kolom, kartu per anggota <768px, tabel ≥768px. Tombol filter mobile tidak lagi muncul di desktop. Diverifikasi 390px + 1440px |
| Detail Kepanitiaan: Divisi & Anggota | Diimplementasikan 3 Des 2026 (`fix/ui-ux-sr-dt`): FAB "Tambah anggota" (atau "Tambah divisi" bila belum ada divisi), ubin divisi dengan ikon, baris anggota dengan avatar inisial (SR/DT), jabatan · divisi di baris kedua, chip filter per divisi (sisi klien, bila >1 divisi). Diverifikasi 390px + 1440px; filter chip diuji klik |
| Rekap kehadiran di detail Events (`attendance/event-recap.tsx`) | Diimplementasikan 3 Des 2026 (`fix/ui-ux-sr-dt`): di <640px filter divisi/jabatan/jenis peserta pindah ke `BottomSheet` (pencarian tetap terlihat, badge jumlah filter aktif); di <768px tabel peserta jadi kartu (status, penugasan, waktu·ketepatan·sumber, aksi Input manual/Koreksi + Audit); tabel ≥768px tidak berubah. Diverifikasi 390px + 1440px; sheet filter diuji klik. Aksi simpan manual/audit belum diuji |
| Penilaian: daftar rekan yang dinilai (`penilaian-target-list.tsx`, dipakai Penilaian Departemen & Event) | Diimplementasikan 3 Des 2026 (`fix/ui-ux-sr-dt`): formulir inline per rekan diganti `ListRow` (avatar inisial, status Sudah/Belum via `StatusDot`) → ketuk membuka `BottomSheet` berisi 4 indikator 2×2 + catatan + tombol kirim di footer; yang sudah dinilai tampil read-only via `DetailList`. Draf, validasi 0–100, dan payload kirim tidak berubah. Tab Input di 390px: 4899px → 1848px. Diverifikasi 390px + 1440px; pengiriman nilai belum diuji (periode dev final, DB remote) |
| Penilaian: Analitik & Kelola | Diimplementasikan 3 Des 2026 (`fix/ui-ux-sr-dt`): Analitik — rekap nilai SR jadi `ListRow` (total nilai + status Lengkap/Belum lengkap, ketuk membuka detail yang sudah ada) di <768px, tabel ≥768px; filter departemen/gedung berdampingan di ponsel. Kelola — kategorisasi event: kategori, Wajib, dan Simpan dalam satu baris; status event & kategori pakai label (mis. "Ditutup", "Bulanan (10%)") bukan kode mentah. Diverifikasi 390px + 1440px; aksi simpan belum diuji |
| Chart MaterialM bersama + Analitik Penilaian + Beranda manajemen | Diimplementasikan 3 Des 2026 (`fix/ui-ux-sr-dt`): `components/charts/` (pindahan `apex-chart.tsx` + `charts.tsx`). Analitik: radial kelengkapan, column chart distribusi nilai (label nilai langsung), bar horizontal rata-rata per departemen berurutan + baris tertinggi/terendah; ubin Kelengkapan ganda dihapus. Beranda manajemen: kartu Kelengkapan (duplikat semi-donut Progres) diganti bar rata-rata per departemen dari endpoint `penilaian.analytics`, kembali ke radial bila tidak tersedia. Palet: `validate_palette.js` menandai chart-4/chart-5 gagal pita kecerahan di mode terang → chart baru hanya memakai seri tunggal chart-1/chart-2 dan trio status dengan legenda bernilai. Diverifikasi 390px + 1440px |
| Donut komposisi kehadiran (rekap event & rekap DT) | Diimplementasikan 3 Des 2026 (`fix/ui-ux-sr-dt`): `DonutWithLegend` (Hadir/Belum hadir atau Pending/Tidak hadir, token `--success/--warning/--danger-fill`, pusat = % hadir terhadap undangan, legenda berisi nilai + persen). Rekap event: menggantikan 4 ubin angka. Rekap DT: ditambahkan di bawah strip ringkasan; Pending/Tidak hadir dijumlah dari baris rekap. Diverifikasi 390px + 1440px |
| Rekap pelanggaran (`/violations/dashboard`) | Diimplementasikan 3 Des 2026 (`fix/ui-ux-sr-dt`): "Tren Pelanggaran Mingguan" (batang CSS 4 pekan) → `AreaChart` harian MaterialM dari `statistics.trend` (hari tanpa laporan = 0, helper `dailyTrend` + test) dengan keterangan rata-rata/pekan dan hari tertinggi; Top 5 gedung & perbandingan antar-gedung → `BarChart` horizontal dengan nilai di label. Tick sumbu-x dikurangi di <640px. Diverifikasi 390px + 1440px (data November 2026) |
| Transaksi poin (tab Poin & Kehadiran) + perbaikan utilitas tint | Diimplementasikan 3 Des 2026 (`fix/ui-ux-sr-dt`): kartu transaksi → baris dalam satu daftar, poin bertanda (+/−) menonjol dengan tint sukses/bahaya, alasan satu baris (`title` berisi teks lengkap). `index.css` kini memetakan `--color-*-tint`; sebelumnya ±33 pemakaian `bg-*-tint` tidak pernah dirender. Diverifikasi 390px + 1440px |
| Isi Formulir Penilaian (`/penilaian/isi`, anggota SR) | Diimplementasikan 3 Des 2026 (`fix/ui-ux-sr-dt`): daftar target (±105 SR) kini punya kartu progres (x/N dinilai, bar, sisa waktu), segmen Belum/Sudah (pencarian tetap lintas segmen), dan dikelompokkan per departemen; bar Kirim di form isi mendapat garis progres jawaban. Diverifikasi 390px + 1440px |
| Layar tugas tanpa navbar (`Page task`) | Diimplementasikan 3 Des 2026 (`fix/ui-ux-sr-dt`): prop `task` pada `Page` menandai `data-task-screen`; di <1200px navbar bawah disembunyikan dan `--n-bottom-space` jadi safe-area saja, sehingga bar Kirim menempel di tepi bawah (pola layar tulis Android). Dipakai di Isi Penilaian dan Tulis berita acara. Diverifikasi 390px (viewport) |
| Daftar Kegiatan undangan (`/events`, anggota) | Diimplementasikan 3 Des 2026 (`fix/ui-ux-sr-dt`): urutan agenda — Sedang berlangsung (titik "Berlangsung") → Akan datang (terdekat dulu) → Sudah lewat (terbaru dulu, ikon netral) dengan label bagian; paginasi mengikuti urutan ini. Mode kelola tetap urutan server. Diverifikasi 390px + 1440px |
| Matriks poin per event (`PointsRecap`) | Diimplementasikan 3 Des 2026 (`fix/ui-ux-sr-dt`): label Periode SR tidak lagi menyusut di toolbar; kartu ringkasan ponsel dipadatkan (total/maks + bar, Hadir · Tidak hadir · Event · Belum dinilai · status satu baris, amber bila belum lengkap) — halaman ponsel 12.105px → 6.627px; kolom NIM tabel matriks sticky saat digeser. Diverifikasi 390px |
| Form buat/edit event (`draft-editor`, `roster-fields`) | Diimplementasikan 3 Des 2026 (`fix/ui-ux-sr-dt`): layar tugas (`Page task`, tanpa navbar di ponsel); bar Simpan menempel di tepi bawah <1200px dalam satu baris (jumlah peserta + tombol); tabel peserta → daftar `<label>` yang bisa diketuk penuh, centang di kiri, meta satu baris (±90px → 57px per baris, halaman 4.296px → 3.646px). Diverifikasi 390px + 1440px; penyimpanan tidak diuji |
| Kelola & Impor Penilaian (`penilaian-admin-panel`) | Diimplementasikan 3 Des 2026 (`fix/ui-ux-sr-dt`): segmen Periode / Kategori event / Impor (hanya bagian yang diizinkan peran; muncul bila >1) — tampilan ponsel 5.546px → 1.676px (Periode); daftar SR belum lengkap dilipat dalam `<details>`; kategorisasi event punya saringan Belum (n) / Semua (n). Diverifikasi 390px + 1440px; aksi simpan tidak diuji |
| Detail Event mode kelola (`events/detail/event-detail.tsx`) | Diimplementasikan 3 Des 2026 (`fix/ui-ux-sr-dt`): pengelola event non-draft mendapat segmen Ringkasan / Kelola / Kehadiran di app bar (halaman ponsel 5.010px → 1.023 / 1.610 / 2.870px); di Kelola, QR kehadiran tampil pertama dan "Tutup event" dipindah ke paling akhir (tetap dengan konfirmasi); rekap kehadiran baru dimuat saat segmen Kehadiran dibuka; titik pusat dibulatkan 5 desimal dan menjadi tautan peta. Draft dan tampilan undangan tidak berubah. Diverifikasi 390px + 1440px; aksi kelola tidak diuji |
| Penilaian: jadwal, Rekap Pribadi kosong, loading (`penilaian/workspace.tsx`, `penilaian-recap-panel.tsx`) | Diimplementasikan 3 Des 2026 (`fix/ui-ux-sr-dt`): jadwal penilaian jadi daftar label · bobot → rentang tanggal (`formatDateRange`, mis. "1 Sep – 25 Nov 2026", + test) — satu kolom di ponsel tanpa geser, lima kolom di ≥1280px; juga dipakai pada pilihan periode menjabat di Kelola. Rekap Pribadi tanpa data memakai `ListMessage` dengan arahan. Loading/error modul memakai `Page` + `ListSkeleton`/`ListMessage` sehingga app bar tidak berpindah. Diverifikasi 390px + 1440px |
| Analitik Penilaian: filter & riwayat audit (`penilaian-analytics-panel.tsx`) | Diimplementasikan 3 Des 2026 (`fix/ui-ux-sr-dt`): filter departemen/gedung dari kotak ketik bebas → `Select` berisi daftar dari agregat analitik tanpa filter (pilihan tidak menyusut saat menyaring; tidak memicu query per ketikan); riwayat audit memakai label aksi (`formatAuditActionLabel`, mis. "Periode difinalisasi", + test) dengan waktu WIB, pelaku → target, dan alasan dua baris. Diverifikasi 390px + 1440px; filter HCO diuji pilih |
| Kelola DT: daftar anggota ponsel (`dt-manager-workspace.tsx`) | Diimplementasikan 3 Des 2026 (`fix/ui-ux-sr-dt`): kartu bertingkat → baris `n-list` (avatar inisial bernada status, NIM · gedung · proker, `StatusDot` + periode); seluruh baris membuka detail, menu ⋯ tetap di kanan (bukan tombol bersarang); `dtStatusTone` + test. Halaman ponsel 1.253px → 999px. Diverifikasi 390px terang + gelap; ketuk baris membuka sheet detail |
| Detail kecil lintas modul | Diimplementasikan 3 Des 2026 (`fix/ui-ux-sr-dt`): daftar Pelanggaran — NIM pindah dari judul ke baris kedua (tidak lagi terpotong), tanggal tidak dipecah; link "Lihat jadwal" (Beranda) dan "Lihat Semua" (pengumuman) mendapat area sentuh 44px tanpa mengubah tampilan; teks login "Kembali ke Welcome Page" → "Kembali ke halaman awal". Diverifikasi 390px + 1440px |
| Umpan balik aksi Detail Event, daftar undangan ponsel | Diimplementasikan 3 Des 2026 (`fix/ui-ux-sr-dt`): pesan sukses aksi (QR, simpan, penilaian, tutup) tampil sebagai toast, bukan banner di atas halaman yang tak terlihat dari tombol; error tetap inline + toast. Toast di ponsel diangkat di atas bottom nav (`mobileOffset` = `--n-bottom-space`). Daftar undangan <768px jadi daftar baris (nama; NIM · departemen/jabatan · gedung), tabel tetap ≥768px. Diverifikasi end-to-end di Postgres lokal sekali pakai: buat draft → publikasi → aktifkan QR → simpan judul → penilaian → check-in peserta via galeri QR + GPS → rekap → tutup event |
| Palet chart + judul event matriks poin | Diimplementasikan 3 Des 2026 (`fix/ui-ux-sr-dt`): palet chart-1..5 dipilih ulang per mode (terang/gelap) dan lolos `validate_palette.js` di kedua mode (sebelumnya chart-4/5 gagal); `--chart-other` netral; donut jenis pelanggaran Ditmawa memakai warna tetap per jenis, "Lainnya" netral. Matriks/filter event poin: judul + waktu WIB saja, ID pendek hanya bila judul+waktu kembar; CSV tetap memuat UUID penuh |
| Admin/CMS, `/pelanggaran` (admin/Ditmawa) | Belum — di luar cakupan SR/DT |

Aturan migrasi untuk modul berikutnya:

1. Bungkus layar dengan `Page` (judul, `back`, `actions`, `fab`); jangan pakai kelas `resora-page`. Shell otomatis menyembunyikan topbar lama di mobile bila ada `data-native-page`.
2. Ganti kartu daftar dengan `ListGroup`/`ListRow`; status pakai `StatusDot` + `statusMeta()`; detail pakai `BottomSheet`; paginasi pakai `LoadMore`.
3. Pertahankan query/mutation, permission, copy error dan logika bisnis; tulis ulang hanya lapisan presentasi.
4. Aturan global lama di `workspace-foundation.css` mengecualikan elemen berkelas `n-*`; CSS per modul lama (`workspace-*.css`) dihapus bagiannya setelah modul selesai ditulis ulang.
