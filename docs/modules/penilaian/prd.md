# PRD: Penilaian

Nilai kinerja SR per periode. Aturan resminya [Pedoman HCO](../../reference/pedoman-penilaian-hco.md); bila dokumen ini berbeda dengan pedoman, pedoman yang benar. Cara kerjanya di kode ada di [implementasi](implementasi.md).

## Masalah dan tujuan

Penilaian dulu bergantung pada Google Form dan rumus spreadsheet. Akibatnya sulit memastikan siapa yang belum mengisi, siapa yang mengubah angka, dan apakah rumusnya sama tiap periode. Modul ini mengatur siapa menilai siapa, menghitung dengan satu rumus, dan mengunci hasil supaya tidak berubah diam-diam.

## Pengguna dan hak

| Siapa | Boleh |
| --- | --- |
| SR aktif | Mengisi tugas menilai, melihat nilai finalnya dan komentar tanpa nama |
| Kadep | Menilai anggota departemennya, melihat hasil sebelum final |
| INTI | Menilai semua Kadep, sesama INTI, dan PIC kegiatan; melihat hasil sebelum final |
| HCO | Memantau kelengkapan, membaca rekap |
| Kadep HCO dan superadmin | Mengatur periode, mengunci, membuka revisi, memberi izin |
| Pemegang `EVALUATION_SETUP_MANAGE` atau `EVALUATION_MANUAL_MANAGE` | Bagian pengaturan atau nilai manual sesuai izinnya, tanpa membuka revisi |
| Penghuni tanpa akun | Mengisi formulir lewat tautan |

DT tidak dinilai dalam penilaian SR.

## Alur utama

1. **Periode.** Periode triwulan terbentuk dari periode menjabat, dan yang mencakup hari ini aktif. HCO bisa menyesuaikan bobot dan jadwalnya.
2. **Kegiatan.** Kegiatan yang selesai dikelompokkan jadi tahunan, bulanan, atau mingguan. Yang belum jelas kategorinya dilaporkan ke HCO.
3. **Menilai.** Setiap orang melihat daftar tugasnya: kegiatan yang diikuti, departemen, dan formulir SR.
4. **Formulir penghuni.** HCO membuat formulir, membagikan tautan `/f/[token]`, dan memeriksa respons.
5. **Pemantauan.** HCO melihat siapa yang belum mengisi dan melengkapi dari catatan cadangan bila perlu.
6. **Mengunci.** Periode dikunci manual, atau otomatis setelah tenggat. Hasilnya jadi final dan terlihat pemiliknya.
7. **Revisi.** Bila ada kesalahan, Kadep HCO atau superadmin membuka revisi dengan alasan, lalu mengunci lagi sebagai versi baru.

## Kebutuhan

- **PN-1** Tugas menilai dibuat otomatis dari jabatan dan kepanitiaan.
- **PN-2** Rekap menunjukkan nilai per komponen, bonus, total, dan bagian yang belum lengkap.
- **PN-3** Hasil bisa diunduh sebagai CSV.
- **PN-4** Komentar bisa dimoderasi sebelum terbaca oleh yang dinilai.
- **PN-5** Formulir punya pertanyaan skala, pilihan, dan teks, dengan jadwal buka dan tutup.
- **PN-6** Respons formulir bisa dikecualikan dan dikembalikan dengan alasan.
- **PN-7** Setiap perubahan nilai, kunci, dan revisi masuk riwayat.
- **PN-8** Pengingat dikirim ke Inbox sebelum periode terkunci otomatis.

## Aturan dan batas

Total adalah jumlah nilai berbobot ditambah bonus jabatan, dan boleh lebih dari 100.

| Komponen | Pengali bawaan |
| --- | --- |
| Kegiatan tahunan | 0,25 per kegiatan |
| Kegiatan bulanan dan mingguan | 0,10 per kegiatan |
| Departemen | 0,25 per triwulan |
| Formulir SR dan maba | 0,50 per siklus |

- Indikator dinilai 0 sampai 100. Data yang belum lengkap ditulis "Belum lengkap" tanpa total resmi, bukan nol.
- **Departemen:** Kadep menilai anggotanya. Anggota HCO dinilai Kadep HCO, yang juga boleh mengisikan untuk departemen lain. INTI menilai Kadep dan sesama INTI.
- **Kegiatan panitia:** PIC menilai semua. Kadiv dan Wakadiv menilai divisinya. Anggota menilai rekan sedivisi. PIC dinilai INTI. Pada kegiatan mingguan Wakadiv tidak menilai.
- Kegiatan baru bisa dinilai setelah selesai. Tidak ada yang menilai dirinya sendiri.
- Bonus jabatan mengikuti [kepanitiaan](../kepanitiaan/prd.md#aturan-dan-batas). Poin kehadiran tidak masuk total.
- Terkunci otomatis setelah 7 hari dari tanggal akhir, dengan pengingat di hari ke-3 dan ke-6. Jadwalnya bisa diubah. Periode yang sedang direvisi tidak pernah terkunci otomatis.
- Hasil evaluasi ASUS, Ditmawa, KKA, dan Help Desk dicatat terpisah dari total.
- Nama penilai dan komentar mentah hanya untuk HCO dan superadmin. Yang dinilai tidak pernah melihat siapa penilainya.

## Keadaan gagal

- Mengunci saat data belum lengkap: ditolak pada penguncian manual, dengan daftar yang kurang. Penguncian otomatis tetap berjalan, dan yang belum lengkap tidak mendapat total resmi.
- Mengirim nilai ke periode final: ditolak, harus lewat revisi.
- Kegiatan yang batal atau belum selesai: tidak bisa dinilai.
- Formulir sudah tutup, penuh kiriman, atau diisi dua kali oleh NIM yang sama untuk orang yang sama: ditolak dengan pesan yang jelas.

## Di luar cakupan

Formulir bercabang, menyimpan respons setengah jadi di server, menyunting respons setelah dikirim, unggah berkas di formulir, dan mengetik total nilai langsung.

## Selesai bila

- Semua contoh angka di pedoman menghasilkan angka yang sama di tes.
- Hasil final tidak berubah walau data sumbernya berubah kemudian.
- Orang yang tidak berhak tidak bisa membaca hasil sebelum final atau nama penilai, termasuk lewat API.
