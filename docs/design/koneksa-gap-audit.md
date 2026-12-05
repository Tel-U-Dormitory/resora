# Audit gap desain: RESORA terhadap referensi KONEKSA

Tanggal: 5 Desember 2026 · Status: **usulan**, belum diterapkan.

Batasan tetap: warna brand RESORA, model navigasi lama (rail + panel, dock + Apps), pola mobile-first native, backend dan izin tidak berubah.

## Pola acuan KONEKSA

| ID | Pola |
| --- | --- |
| K1 | Kartu judul halaman bertint: judul, breadcrumb, deskripsi, aksi utama, ornamen lingkaran |
| K2 | Tab segmented + chip filter pill berisi penuh saat aktif; pilihan tersimpan di URL |
| K3 | Daftar berupa kartu baris terpisah: avatar/ikon, judul, metadata, badge status berlatar, chevron; terangkat saat hover |
| K4 | Aksi cepat langsung di baris, dengan dialog konfirmasi |
| K5 | Empty state: ikon berhalo, judul, penjelasan, tombol langkah berikutnya |
| K6 | Skeleton mengikuti bentuk baris/kartu |
| K7 | Form di dialog atau kartu, error per field, toast sukses/gagal |
| K8 | Statistik sebagai kartu pastel yang bisa diklik menuju daftar terkait |
| K9 | Tombol pill |

## Temuan lintas modul (komponen bersama)

| Gap | Pola | Tempat memperbaiki |
| --- | --- | --- |
| Header halaman berupa kartu putih polos, tanpa breadcrumb | K1 | `components/native/page.tsx` (desktop saja; app bar mobile tetap) |
| Daftar menyatu dengan garis pemisah; badge status berupa titik + teks | K3 | `components/native/list.tsx`, `styles/native.css` |
| Chip filter aktif hanya bertint | K2 | `styles/native.css` |
| Empty state hanya teks di banyak layar | K5 | `components/empty-state.tsx` + pemakaiannya |
| Skeleton sangat pucat, halaman tampak kosong | K6 | token skeleton |
| Tombol bersudut 10px | K9 | `styles/workspace-foundation.css` (perlu keputusan) |

## Per modul (dilihat dengan akun `role.hco.anggota`)

| Modul | Yang terlihat | Perlu dikerjakan |
| --- | --- | --- |
| Dashboard | Sudah sejalan; sudah ada "Perlu tindakan Anda" | K8: kartu statistik belum diperiksa apakah bisa diklik |
| Kegiatan (daftar, kelola) | Daftar panjang satu blok; tanpa filter status | K1, K2, K3 |
| Buat kegiatan | Masih skeleton setelah 10 detik | Periksa pemuatan sebelum menilai form |
| Pelanggaran (laporan) | Chip jenis ada; filter di panel kanan; kode laporan menonjol | K1, K3 |
| Catat pelanggaran | Form satu kartu, rapi | K1; cek error per field |
| Rekap pelanggaran | Banyak kartu putih kecil seragam | K8 |
| Kebersihan kamar | Kartu periode + grid kamar | K1, K8 untuk ringkasan progres |
| Penilaian SR | Kartu filter + empty state teks | K1, K5 |
| Isi formulir | Satu baris di halaman luas | K1, K3 dengan progres |
| Inbox | Kartu per pengumuman, aksi "Baca Selengkapnya" | K1, K3 (seluruh kartu bisa diklik) |
| Profil | Header "Profil" kosong, tab, riwayat panjang | K1, K3 |
| Berita acara | Feed + panel filter kanan | K1, K2 |
| Aspirasi | Form dengan pilihan kartu, sudah baik | K1 |
| Kepanitiaan | Grid kartu | K1, K3 hover |

## Belum diperiksa visual

Detail dan edit kegiatan, pendaftaran event, scan, riwayat kehadiran, rekap poin, detail/riwayat pelanggaran, inspeksi kamar, pengisian formulir, detail berita acara, kelola aspirasi, DT, CMS, admin akun/periode, Ditmawa. Dark mode, dan mobile selain daftar kegiatan dan pelanggaran.

## Urutan kerja yang diusulkan

1. Komponen bersama: header K1, baris K3, chip K2, empty state K5, skeleton K6. Semua modul ikut berubah.
2. Alur harian: Kegiatan, Pelanggaran, Kebersihan kamar.
3. Penilaian, Inbox, Profil, Berita acara, Aspirasi, Kepanitiaan.
4. DT, CMS, Admin, Ditmawa (diaudit visual lebih dulu).

Keputusan terbuka: bentuk tombol pill (K9) mengubah skala radius design system v1.3.1. Breadcrumb (K1) hanya untuk desktop agar app bar mobile tetap.
