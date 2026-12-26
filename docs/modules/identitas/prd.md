# PRD: Akun dan identitas

Masuk, profil, periode menjabat, administrasi akun, izin tambahan, dan QR identitas. Cara kerjanya di kode ada di [implementasi](implementasi.md).

## Masalah dan tujuan

Penugasan SR berganti tiap periode. Kalau akses diurus manual, orang yang sudah selesai menjabat masih bisa membuka data, dan orang baru terlambat dapat akses. Modul ini menjadi satu sumber untuk menjawab: siapa orang ini, sedang bertugas sebagai apa, dan boleh melakukan apa **hari ini**.

## Pengguna dan hak

| Siapa | Boleh |
| --- | --- |
| Semua pemilik akun | Masuk, mengganti sandi dan foto sendiri, melihat profil dan QR identitasnya |
| Superadmin | Membuat, mengubah, menonaktifkan akun; mengatur periode; mereset sandi; memberi izin tambahan |
| Kadep HCO | Memberi izin pengaturan penilaian kepada anggota HCO |
| Pengelola Dorm Team | Membuat akun DT, lewat modul [Dorm Team](../dorm-team/prd.md) |
| Siapa pun yang memindai QR identitas | Melihat keterangan singkat pemiliknya, tanpa masuk |

Tidak ada pendaftaran sendiri.

## Alur utama

1. **Akun baru.** Superadmin mengisi satu per satu atau lewat CSV (paling banyak 300 baris). Sistem menampilkan sandi sementara satu kali.
2. **Masuk pertama.** SR masuk dengan NIM dan sandi sementara, lalu wajib mengganti sandi sebelum membuka apa pun.
3. **Lupa sandi.** Pengguna meminta tautan lewat email, atau superadmin mereset dan memberi sandi sementara baru.
4. **Pergantian periode.** Superadmin membuat periode baru dan memasukkan SR yang bertugas. SR yang tidak ikut otomatis kehilangan akses saat periodenya habis.
5. **Verifikasi.** QR identitas dipindai, lalu halaman verifikasi menampilkan apakah orangnya masih aktif.

## Kebutuhan

- **ID-1** Masuk memakai NIM atau username dan sandi.
- **ID-2** Sandi awal dan sandi hasil reset wajib diganti sebelum fitur lain bisa dipakai.
- **ID-3** Hak dibaca ulang dari database di setiap permintaan, sehingga perubahan langsung berlaku.
- **ID-4** Superadmin dapat mencari dan menyaring akun menurut jenis, departemen, dan status.
- **ID-5** Superadmin dapat membuat periode, memperpanjangnya, dan memasukkan anggota.
- **ID-6** Izin tambahan diberikan per orang dan tercatat. Izin yang sudah melekat pada jabatan tidak bisa dicabut.
- **ID-7** QR identitas bisa diunduh sebagai gambar siap cetak dan selalu menunjukkan status terbaru, bukan status saat dicetak.
- **ID-8** Akun Ditmawa dibuat tanpa departemen, jabatan, maupun periode.
- **ID-9** Di header dan sapaan, nama ditulis dua kata pertama tanpa "Muhammad"/"Muhamad", dan di bawahnya hanya jenis akun (Senior Resident, Dorm Team, Ditmawa, Superadmin). Nama lengkap ada di Profil. Lembar "Akun saya" menulis peran lengkap, misalnya "Kepala Departemen Research & Development".

## Aturan dan batas

- SR aktif harus berada dalam periode yang mencakup hari ini menurut WIB. Tanggal awal dan akhir ikut dihitung.
- Pasangan departemen dan jabatan harus sah. INTI punya Ketum, Waketum, Sekretaris, Bendahara; departemen lain punya Kadep, Sekdep, Anggota.
- NIM dan email tidak boleh dipakai dua akun.
- Sandi sementara hanya tampil sekali dan tidak disimpan server.
- Mengganti sandi memutus sesi di perangkat lain.
- Permintaan lupa sandi selalu dijawab sama, ada atau tidak akunnya, supaya orang tidak bisa menebak siapa yang terdaftar.
- Tautan reset berlaku 15 menit dan sekali pakai.
- Foto profil dipotong persegi di perangkat dan paling besar 120 KB.

Izin tambahan yang tersedia:

| Izin | Untuk anggota | Gunanya |
| --- | --- | --- |
| `ATTENDANCE_MANUAL_MANAGE` | HCO | Catat dan koreksi kehadiran manual |
| `EVALUATION_MANUAL_MANAGE` | HCO | Isi dan koreksi nilai manual, konfigurasi, moderasi komentar |
| `EVALUATION_SETUP_MANAGE` | HCO | Atur periode, bobot, jadwal, kategori, dan kunci periode penilaian |
| `CLEAN_DORM_PERIOD_MANAGE` | ADAPTIF | Buka dan ubah periode inspeksi kamar |
| `DT_MANAGE` | ADAPTIF | PIC Dorm Team. Mengelola DT semua gedung, kegiatan khusus DT, serta QR, input manual, dan rekap absensi DT |

## Keadaan gagal

- Sandi salah atau akun nonaktif: pesan umum tanpa menyebut mana yang salah.
- Terlalu sering mencoba masuk: ditahan sementara.
- Dua superadmin mengubah akun yang sama: yang belakangan ditolak dan diminta memuat ulang.
- Server tidak bisa dihubungi: tampil layar gangguan (atau layar offline bila perangkatnya tanpa internet), sesi tidak dianggap berakhir.

## Di luar cakupan

SSO kampus, sinkron otomatis dengan data kampus, masuk dua langkah, dan pendaftaran mandiri.

## Selesai bila

- Akun yang dinonaktifkan ditolak pada permintaan berikutnya walau sesinya masih ada.
- SR di luar periode tidak bisa membuka data apa pun.
- Setiap perubahan akun, izin, dan reset sandi punya catatan siapa pelakunya.
