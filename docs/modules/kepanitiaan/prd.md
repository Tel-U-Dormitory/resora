# PRD: Kepanitiaan

Tim satu kegiatan beserta divisi dan jabatannya. Cara kerjanya di kode ada di [implementasi](implementasi.md).

## Masalah dan tujuan

Susunan panitia dipakai di tiga tempat: siapa yang diundang rapat, siapa menilai siapa, dan siapa mendapat bonus jabatan. Kalau ketiganya memakai daftar berbeda, hasil penilaian tidak bisa dipercaya. Modul ini menyimpan satu susunan yang dipakai bersama.

## Pengguna dan hak

| Siapa | Boleh |
| --- | --- |
| HCO dan superadmin | Membuat dan mengelola kepanitiaan, divisi, dan anggota |
| Kadep HCO, superadmin, atau pemegang `EVALUATION_MANUAL_MANAGE` | Mengatur besar bonus jabatan dan daftar jabatan |
| Anggota panitia | Melihat jabatannya lewat kegiatan dan hasil penilaiannya |

## Alur utama

1. HCO membuat kepanitiaan, lalu divisi-divisinya.
2. HCO memasukkan anggota dan menentukan jabatannya, bisa banyak orang sekaligus.
3. Kegiatan dan rapat dibuat dengan memilih kepanitiaan itu sebagai peserta.
4. HCO memilih **satu kegiatan utama**. Kategorinya menentukan bonus bawaan.
5. Setelah kegiatan utama selesai, bonus masuk ke periode [penilaian](../penilaian/prd.md).

## Kebutuhan

- **KP-1** Membuat, mengubah, dan menghapus kepanitiaan yang masih kosong.
- **KP-2** Mengelola divisi dan anggota, termasuk memindahkan orang antardivisi.
- **KP-3** Mencari calon anggota dari SR dan DT aktif.
- **KP-4** Memilih kegiatan utama dari kegiatan milik kepanitiaan itu.
- **KP-5** Mengatur bonus PIC per kepanitiaan dan bonus Kadiv per divisi, atau mengikuti nilai bawaan.
- **KP-6** Mengelola daftar jabatan: nama, urutan, cakupan penilaian, dan status aktif.

## Aturan dan batas

- Anggota harus SR atau DT yang aktif.
- Jabatan inti: PIC, sekretaris, bendahara. Jabatan divisi: Kadiv, Wakadiv, anggota.
- Cakupan penilaian sebuah jabatan: seluruh panitia, divisinya sendiri, rekan sedivisi, atau tidak menilai.
- Satu kepanitiaan punya paling banyak satu kegiatan utama. Rapat tidak bisa menjadi kegiatan utama.
- Bonus bawaan:

| Jabatan | Tahunan dan bulanan | Mingguan |
| --- | --- | --- |
| PIC | 10 | 5 |
| Kadiv | 5 | 0 |
| Lainnya | 0 | 0 |

- Bonus dibayar sekali per kepanitiaan, bukan per rapat. Orang yang ikut beberapa kepanitiaan mendapat jumlahnya.
- Tidak seorang pun boleh mengubah bonusnya sendiri. Setiap perubahan tercatat.
- Setelah periode penilaian dikunci, bonus hanya berubah lewat revisi.

## Keadaan gagal

- Menghapus kepanitiaan atau divisi yang masih berisi atau masih dipakai: ditolak dengan penjelasan.
- Calon anggota sudah nonaktif: ditolak saat disimpan, walau tadi masih muncul di daftar.
- Dua orang menyunting bersamaan: perubahan diproses bergiliran, tidak saling menimpa diam-diam.

## Di luar cakupan

Anggaran, pembagian tugas, dan obrolan panitia.

## Selesai bila

- Undangan rapat, pembagian penilai, dan bonus memakai susunan yang sama.
- Kegiatan utama yang batal tidak memberi bonus.
- Mengubah bonus sendiri selalu ditolak server.
