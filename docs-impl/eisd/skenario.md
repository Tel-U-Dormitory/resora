# EISD Practicum — Skenario Aksi → Respons (`skenario.md`)

> **Arsip referensi pola EISD (17 Des 2026).** Penyebutan warna indigo/mint dan teks khusus asisten di bawah menggambarkan situs referensi, bukan token aktif RESORA. Untuk style & komponen aktif RESORA, ikuti `rencana-redesain-resora/05-Visual-Design-Specification.md` dan `packages/ui`.

Sumber: `rencana-redesain-resora/02-Reference-Design-Analysis.md §14.5`, `05-Visual-Design-Specification.md §10`, dan `referensi-eisd/README.md` (observasi 17 Des 2026, akun asisten, hanya melihat tanpa mengubah data).
Penanda wajib tiap baris: **`[terukur]`** = diamati langsung (`[O]`), **`[dari kode]`** = dibaca dari bundle/CSS (`[C]`), **`[dugaan]`** = inferensi / belum diuji langsung (`[I]`).

---

## 1. Beranda (`#home`)

| Aksi Pengguna | Respons UI Teramati | Tanda |
|---|---|---|
| Muat Beranda (desktop 1280 / HP 375) | Tampil hero gradien brand (chip modul, sapaan personal, metrik tugas belum dinilai, chip kelas, CTA primer putih **Isi penilaian →** + sekunder outline **Jadwal saya ›** + maskot 3D), diikuti kartu kaca: **Tugas hari ini**, **Hasil semestermu**, **Kelas berikutnya**, **Feedback praktikan**, **Akses cepat** (tile berikon), **Modul minggu ini** (progress bar hijau), **Penilaian Modul**, dan **Plottingan saya**. | `[terukur]` |
| Ketuk CTA hero **Isi penilaian →** / tombol baris **Buka** | Berpindah langsung ke `#grading` (atau layar tugas terkait). | `[terukur]` |
| Ketuk tombol **Notifikasi** (ikon lonceng di top bar) | Membuka sheet kanan (`notice-sheet`, kompak): daftar notifikasi (ikon, chip matkul, judul tebal, ringkasan, waktu relatif) + tombol **Hapus semua** merah. | `[terukur]` |
| Ketuk satu item notifikasi | Masuk ke tampilan detail di dalam sheet yang sama (`← Kembali`, chip, judul, isi, "Oleh Sistem", tombol **Hapus**, CTA penuh **Buka Praktikan →**). | `[terukur]` |
| Ketuk pill **Akun saya** (top bar) | Membuka sheet akun: kartu profil, **Apa yang baru** (badge versi), segmented tema `Terang/Gelap/Sistem`, accordion Ganti PIN & 2FA, sheet **Riwayat login**, tombol **Keluar** merah. | `[terukur]` |
| Ketuk **Buka menu** (logo tile top bar HP) | Membuka drawer kiri berisi navigasi lengkap ber-accordion grup (cadangan semua menu). | `[terukur]` |

---

## 2. Absensi Asisten (`#checkin`)

| Aksi Pengguna | Respons UI Teramati | Tanda |
|---|---|---|
| Buka `#checkin` (dari rail `Jadwal & sesi › Absensi asisten` atau Menu cepat) | Tampil aksi utama **Scan QR**, jalur cadangan input **kode 5 karakter** (berganti tiap 30 dtk) + tombol **Kirim**, dan seksi **Riwayat saya** di bawah. | `[terukur]` |
| Riwayat absensi masih kosong | Seksi **Riwayat saya** menampilkan empty state berpenjelasan. | `[terukur]` |
| Scan QR berhasil / gagal / kode 5 karakter dikirim | Tidak dieksekusi (sesi observasi read-only); alur mutasi diasumsikan menampilkan toast/status konfirmasi. | `[dugaan]` |

---

## 3. Praktikan › Daftar & Penilaian (`#grading` + Panel Nilai)

| Aksi Pengguna | Respons UI Teramati | Tanda |
|---|---|---|
| Buka `#grading` | Tampil satu panel besar membulat: pill sumber (`Google Sheets · Modul 5`), segmented **Modul 1–5**, segmented **Kelas**, bilah status sinkron LMS berprogres (`Memeriksa kiriman LMS 13%`) + tombol **Periksa ulang**, field **Cari praktikan**, tombol **Filter**, dan grup daftar per kelas (`8 · 0 dari 8 dinilai`). | `[terukur]` |
| Ketuk segmen **Modul** atau **Kelas** | Indikator putih segmented bergeser (`240 ms ease-out`) dan daftar praktikan tersaring sesuai konteks. | `[terukur]` |
| Ketuk satu baris praktikan | Membuka **sheet kanan penilaian**: bagian **Kiriman tugas** (berkas Lihat/Unduh, tautan, `Komentar LMS (0)`) → rubrik per **Sesi (bobot %)** dengan segmented per kriteria (`A·100 / B·50 / C·0 / Tidak dinilai`), input angka, **Tambah catatan** → Komentar opsional → ringkasan Nilai akhir & Nilai final (`Menunggu nilai Modul 4, 5`) → footer sticky **Simpan draf** + **Kirim ke Sheets**. | `[terukur]` |
| Ketuk tombol ikon **Kehadiran dan laporan** pada baris | Membuka detail kehadiran/laporan praktikan terkait (tidak diubah selama observasi). | `[dugaan]` |
| Tekan **Simpan draf** / **Kirim ke Sheets** | Tidak dieksekusi (observasi read-only). | `[dugaan]` |

---

## 4. Pengaturan (`#settings`)

| Aksi Pengguna | Respons UI Teramati | Tanda |
|---|---|---|
| Buka `#settings` (bawah rail desktop atau tab 4 HP) | Tampil kartu profil + tautan **Akun saya**, kontrol **Mode ringan** (`Otomatis / Nyala / Mati` + teks deteksi perangkat), **Tampilan** (`Terang / Gelap / Sistem`), **Notifikasi** (`Dalam aplikasi`, `Aktifkan push`), **Kontak praktikan** (`ID LINE` + tombol **Simpan**), status integrasi (`Google Sheets & Drive · Terhubung`, `LMS · Terhubung`), dan kredit pengembang. | `[terukur]` |
| Ganti tema (`Terang / Gelap / Sistem`) | Menyimpan ke `localStorage eisd-theme`, memperbarui `data-theme` & `color-scheme` di `<html>`; memakai View Transitions API lingkaran dari tombol (`theme-reveal`) kecuali saat Mode ringan / reduced motion aktif. | `[terukur]` hasil · `[dari kode]` mekanisme |
| Aktifkan **Mode ringan** | Menambah kelas `html.lite` (`localStorage eisd-lite`), mematikan semua `backdrop-filter` blur dan animasi secara instan. | `[terukur]` hasil · `[dari kode]` implementasi |
| Akses rute khusus pengelola (`#lab`, `#setup`) sebagai Asisten | Dialihkan otomatis ke `#settings` (bukan halaman 403). | `[terukur]` |

---

## 5. Bottom Nav (HP 375, `< 768px`)

| Aksi Pengguna | Respons UI Teramati | Tanda |
|---|---|---|
| Gulir halaman ke bawah | Bar mengambang tetap menempel di `bottom: 12px + safe-area`, tidak bersembunyi saat scroll, dan tidak mengganti daftar tab antar halaman. | `[terukur]` |
| Ketuk tab lain (`Beranda`, `Jadwal Saya`, `Dokumentasi`, `Pengaturan`) | Rute berganti seketika; `.glass-pill` putih berpindah ke tab tujuan (penanda `data-glass-moving` / `traveling`); label aktif memakai warna `--ink`. | `[terukur]` |
| Resize ke `≥ 768px` | JS `matchMedia('(min-width: 768px)')` mengganti bottom nav + tombol bulat menjadi rail kiri melayang `104px` (klik item beranak membuka flyout kaca). | `[terukur]` / `[dari kode]` |

---

## 6. Menu Cepat (Speed-dial + Sheet "Atur menu")

| Aksi Pengguna | Respons UI Teramati | Tanda |
|---|---|---|
| Ketuk tombol bulat **Menu cepat** (`62px`, kanan bawah) | Ikon grid memutar `-90°` diganti `✕`. Tirai (`--page` 74% + `blur 6px`) muncul. Kartu menu kaca indigo menyatu (`radius 24px`) naik dengan spring (`340 ms`), berisi item berikon putih (`role="menuitem"`) + pemisah + `Atur menu`. Fokus berpindah ke item pertama; menekan `Escape` menutup menu dan mengembalikan fokus ke tombol pemicu. | `[terukur]` |
| Ketuk tirai atau tombol `✕` | Popup menutup (`260 ms ease-out`), tirai hilang, tombol kembali ke ikon grid. | `[terukur]` |
| Ketuk item terakhir **Atur menu** (lingkaran kecil `36px`) | Membuka bottom sheet **"Menu cepat"** ("Pilih sampai 4 halaman…"): daftar baris `≥52px` (ubin ikon `34px` + nama + centang `20px`); baris terpilih berlatar `--brand-tint` + ubin `--brand`. Saat 4 item terpilih, baris lain redup (`opacity: .5`, nonaktif). Kaki: `"N dari 4 dipilih"` + tombol **"Kembalikan bawaan"**. | `[terukur]` |

---

## 7. Hal yang Tidak Bisa / Belum Diukur

- **Geseran jari (drag) lintas tab** pada bottom nav & **tekan lama (long-press)** di perangkat sentuh fisik (`05 §10.8`).
- **Aksi mutasi sungguhan** (kirim nilai, submit absensi/kode 5 karakter, hapus notifikasi) — tidak dijalankan karena sesi observasi ketat read-only.
- *(Terverifikasi langsung pada 17 Des 2026)*: `Escape` menutup `Menu cepat`, `Atur menu`, dan flyout rail sambil mengembalikan fokus ke pemicu; mode gelap pada bottom nav, `.glass-pill`, dan kartu kaca teramati langsung.
