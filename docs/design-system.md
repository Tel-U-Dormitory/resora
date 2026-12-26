# Design system

RESORA memakai tampilan kaca yang tenang, hangat, dan terasa seperti aplikasi HP. Sumbernya kode; dokumen ini menjelaskan cara memakainya.

| Lapisan | Tempat |
| --- | --- |
| Token | `packages/ui/src/styles/tokens.css` |
| Kelas tipografi | `packages/ui/src/styles/globals.css` |
| Tampilan kaca, kelas `.k-*` | `apps/web/src/styles/kaca.css`, dimuat terakhir |
| Komponen | `packages/ui/src/components/`, cangkang di `packages/ui/src/shell/` |
| Pola halaman | `apps/web/src/components/pola/` |

## Prinsip

1. Pakai yang ada dulu: pola, lalu komponen, lalu token. Baru menulis gaya baru.
2. HP lebih dulu, lalu desktop mulai 1024px. Fiturnya setara di keduanya.
3. Satu layar satu tujuan, satu tombol merah per panel.
4. Yang bukan hak seseorang tidak ditampilkan.
5. Pola baru dipakai di semua tempat serupa dan dicatat di sini. Tidak ada pola sekali pakai.

Mengganti palet, huruf, tingkat kaca, atau menambah pustaka UI perlu persetujuan pemilik proyek.

## Warna

| Warna | Untuk |
| --- | --- |
| Merah | Tombol utama, menu aktif, tautan, hal mendesak, panel Beranda dan profil |
| Sejuk (biru petrol), `--k-sejuk` | Jadwal, orang, tata kelola, ikon kecil, penghitung |
| Hangat (amber), `--k-hangat` | Nilai, poin, progres |
| Netral | Sisanya |

Jangan menambah warna keempat. Status selalu disertai teks. Di komponen pakai variabel `--rs-*` atau `--k-*`, bukan hex.

## Kaca

| Tingkat | Untuk | Blur |
| --- | --- | --- |
| 1 Isi | Kartu, daftar | Tidak |
| 2 Kendali | Isian, tombol, tab, chip | Tidak |
| 3 Lapis (`k-lapis`) | Bilah atas, navigasi, kepala lengket, lembar | Ya |

Blur hanya di tingkat 3 demi HP lama. Mode ringan (`html.lite`) dan kurangi transparansi mengganti kaca jadi warna padat. Semua gaya baru harus tetap terbaca di mode terang, gelap, dan ringan.

## Tipografi

Plus Jakarta Sans. Ukuran selalu lewat kelas `rs-text-*`, jangan `text-sm` atau `font-size`.

| Untuk | Kelas |
| --- | --- |
| Judul | `rs-text-page-title`, `rs-text-hero`, `rs-text-section`, `rs-text-card-title`, `rs-text-title` |
| Isi | `rs-text-lead`, `rs-text-body`, `rs-text-item`, `rs-text-support`, `rs-text-meta`, `rs-text-caption` |
| Kendali | `rs-text-button`, `rs-text-action`, `rs-text-menu`, `rs-text-nav`, `rs-text-chip`, `rs-text-label` |
| Angka | `rs-text-stat`, tambah `rs-tabular` untuk angka yang berjajar |

## Ukuran dan gerak

- Radius `--rs-radius-*`, bayangan `--rs-shadow-*`, durasi `--rs-dur-*`, lengkung `--rs-ease-*`.
- Target sentuh minimal 44px.
- Gerak menjelaskan asal dan tujuan, bukan hiasan. Hormati `prefers-reduced-motion`.
- Ikon menu dan daftar data (`DaftarData`) memakai ikon khas RESORA lewat `NavIcon` (`apps/web/src/components/nav-icon.tsx`), 22–32px. Gayanya mengikuti ubin SVG: satu bentuk koral, satu warna muda, satu aksen oranye atau kuning. Warnanya dari `--k-ikon-*`; di atas latar berwarna pakai `terang`. Yang baru digambar di kisi 24×24 tanpa garis tipis dan bayangan.
- Ikon kecil di tombol, tab, dan kendali tetap dari Phosphor, biasanya 18px `bold`.
- Layar pembuka (`apps/web/src/components/layar-pembuka.tsx`) selalu tampil di `/`, dan sekali per tab di halaman lain. Setelah itu, memuat ulang halaman menampilkan versi ringkasnya: kalimat dan bar tanpa gambar. Halaman yang belum punya apa pun untuk ditampilkan memakai `LayarMuat`; `Skeleton` hanya untuk bagian di dalam halaman.

## Komponen

| Butuh | Pakai |
| --- | --- |
| Aksi | `Button` (`primary`, `secondary`, `tonal`, `ghost`), `IconButton`, `ActionMenu` |
| Lembar atau konfirmasi | `Sheet` untuk formulir, `Dialog` untuk memastikan |
| Isian | `TextField`, `TextAreaField`, `SelectField`, `DateField`, `TimeField`, `CodeInput`, `PillSelect` |
| Kepala halaman | `ModuleHeader`, `HeroPanel`, `SectionCard` |
| Baris dan data | `ListRow`, `ListPreview`, `ScheduleRow`, `Table`, `CircularGauge`, `ProgressBar` |
| Pilihan | `Segmented`, `Chip`, `SearchFilterBar` |
| Status | `Badge`, `StatusDot`, `Stepper` |
| Keadaan | `Skeleton`, `EmptyState`, `ErrorState`, `LoadingBar` |
| Orang | `Avatar`, dengan foto dari `useFotoOrang` |

Label isian selalu mengapung: di dalam isian saat kosong, naik saat difokus atau terisi. Jadi labelnya harus pendek dan jelas sendiri; syarat seperti "Minimal 3 karakter" ditulis di `helper`. `placeholder` hanya untuk contoh isi, dan baru terlihat saat isian difokus. `SelectField`, `DateField`, dan `TimeField` tidak memakai placeholder. Halaman akun memakai `AuthPillInput` dengan perilaku yang sama.

Notifikasi singkat lewat `notify` dari `apps/web/src/lib/notify.ts`.

## Pola halaman

| Pola | Guna |
| --- | --- |
| `DuaPanel` + `usePilihan` | HP: daftar lalu isi. Desktop: berdampingan. Pilihan ada di alamat, `/modul/[id]` |
| `DaftarModul` | Tab, cari, daftar, dan keadaan memuat, kosong, tidak ketemu, galat, luring |
| `IsiModul` | Isi satu data. Aksinya menempel di bawah pada HP |
| `TabModul`, `TabIkon` | Pindah bagian dalam satu modul |
| `TombolMelayang` | Aksi utama di HP setelah kepala tergulir |
| `GeserAksi` | Geser baris di HP. Aksi yang sama harus tetap ada di isi atau menu |
| `Urutkan` | Mengurutkan dengan menggeser |
| `HalamanLapor` | Pembungkus halaman modul: judul, izin, navigasi bawah |
| `useAksi`, `useAksiAlamat` | Mutasi yang menyegarkan data, dan aksi dari alamat `?aksi=` |

Bentuk yang biasa: `HalamanLapor`, di dalamnya `ModuleHeader` dan `DuaPanel`. Contoh untuk ditiru: `apps/web/src/features/clean-dorm/halaman-kebersihan.tsx`.

Perilaku yang harus terjaga:

- Tombol kembali menutup lembar atau dialog dulu, baru pindah halaman.
- Isian yang belum dikirim disimpan sebagai draf (`useDraf`) atau ditanyakan sebelum hilang.
- Galat muncul dekat isiannya dan menyebut cara memperbaikinya.
- Aksi yang tidak bisa dibatalkan memakai `Dialog` yang menyebut akibatnya.
- Menu Layanan di HP dan rail di desktop setara.

## Gaya bahasa

Santai dan jenaka, seperti ngobrol dengan teman seasrama.

- Pendek, pakai "kamu" dan kata sehari-hari (nggak, nih, yuk). Cukup satu candaan per pesan.
- Jelas dulu, lucu belakangan. Galat tidak menyalahkan.
- Layar kosong mengajak, pesan sukses merayakan.
- **Tanpa candaan** untuk pelanggaran, privasi, sandi sementara, penguncian nilai, dan hapus permanen.
- Tombol berupa kata kerja ("Kirim laporan"). Label tombol, menu, status, dan kolom tetap lugas.

Istilah resmi ada di [product.md](product.md#istilah).

## Gambar

- **Galih**, maskot, di `apps/web/public/assets/galih-*.webp`. Satu pose satu suasana, satu Galih per tampilan: ajak (sapaan), keren (rilis, layar pembuka), setuju (beres), stop (ditolak), kikuk (salah alamat atau offline), lelah (data gagal dimuat), nyasar (404), putus (layanan bermasalah), proyek (pemeliharaan), makasih (terkirim), tawa (inDorm kosong).
- Keadaan satu layar penuh (404, gangguan, offline, pemeliharaan) memakai `LayarKondisi` di `apps/web/src/components/layar-kondisi.tsx`. Gagal memuat satu bagian tetap memakai `ErrorState`.
- **Ubin SVG** di `apps/web/public/assets/tile-*.svg` untuk keadaan kosong dan ikon modul. Yang baru: viewBox 120×100, koral dengan satu aksen, di bawah 2 KB.
- Jangan pakai emoji atau foto stok sebagai pengganti ilustrasi.

## Melihat komponen

Contoh tiap komponen dengan variannya bisa dibuka di Storybook, port 6006:

```bash
pnpm --filter @resora/ui run storybook
```

Komponen baru di `packages/ui` disertai contohnya di `packages/ui/src/stories`. Pola halaman di `apps/web` tidak ada di Storybook; lihat langsung di aplikasi.

## Merilis perubahan yang terlihat

Isi pesan pembaruan dan tur ada di `apps/web/src/lib/whats-new.tsx`: naikkan versinya sesuai [aturan versi](deployment.md#versi), ganti kartunya, dan beri `sejak` pada langkah tur yang baru.

## Sebelum selesai

Periksa lebar HP dan desktop, terang dan gelap, Mode ringan, keyboard, serta keadaan kosong, memuat, galat, dan tanpa hak.

`pnpm run check:type` dan `pnpm run check:tokens` mencari ukuran teks dan warna mentah. Keduanya masih menandai `kaca.css` dan beberapa berkas lama, jadi pakai untuk memastikan jumlahnya tidak bertambah.
