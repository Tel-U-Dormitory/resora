# PRD modul Identitas, Akun, dan Navigasi — flow frontend saat ini

## 1. Batas dan sumber

Baseline observasi: **6 Desember 2026**, kode frontend `resora-v2/apps/web`. Dokumen ini melengkapi aturan identitas pada [PRD utama](../../prd.md) dan [NEED-001](../need-001/prd.md); tidak menetapkan izin atau persetujuan bisnis baru. “Terimplementasi” berarti route, komponen, dan handler ditemukan pada kode, **bukan** bukti runtime, UAT, pengiriman email, atau rilis. Penelusuran ini statis tanpa browser, koneksi database, maupun perubahan lingkungan.

UI mengikuti Next.js App Router, React, TanStack Query, Better Auth, dan komponen bersama RESORA. Capability sesi menentukan menu yang terlihat; otorisasi tetap harus ditegakkan backend. Flow keanggotaan serta akun DT dirinci di [PRD DT](../dt/prd.md). Flow presensi dan riwayat yang ditampilkan di Profil dirinci di [NEED-001](../need-001/prd.md).

## 2. Halaman awal, login, dan gerbang sesi

Sumber: [halaman awal](../../../apps/web/src/features/landing/welcome-page.tsx), [form login](../../../apps/web/src/features/identity/auth/login-form.tsx), [route login](../../../apps/web/src/app/login/page.tsx), [layout terautentikasi](../../../apps/web/src/app/(authenticated)/layout.tsx), [pembacaan sesi server](../../../apps/web/src/features/identity/server/server-session.ts).

### ID-01 — Membuka portal

1. Pengunjung membuka `/`; halaman sambutan menampilkan identitas RESORA dan maskot awal Astra.
2. Pengunjung mengubah switch maskot untuk memilih Astri atau kembali ke Astra. Pilihan ini state tampilan halaman, bukan perubahan profil atau role.
3. Pengunjung memilih tautan masuk menuju `/login`; logo/tautan kembali mengarah ke `/`.
4. Pilihan tema tersedia pada antarmuka publik. Halaman awal ini berbeda dari frontend website publik asrama di repository terpisah.

### ID-02 — Login dengan NIM atau username

**Aktor:** pemilik akun RESORA yang tersedia, termasuk SR, DT, administrator sistem, dan Ditmawa; tidak ada pendaftaran mandiri pada form login.

1. Buka `/login`. Sesi yang sudah sah langsung dialihkan ke `/dashboard`, atau `/change-password` jika wajib mengganti password. `?reason=session` menampilkan pemberitahuan sesi berakhir.
2. Isi Username (`NIM / Username`) dan Password, keduanya wajib. Ikon mata menampilkan/menyembunyikan password tanpa mengubah nilainya.
3. Pilih `Login`. Field dan tombol dikunci, label menjadi `Memproses…`, dan submit ganda ditahan.
4. Form mengirim username/password melalui Better Auth. Saat berhasil, cache klien dibersihkan, label menjadi `Mengalihkan…`, lalu browser mengganti lokasi ke `/dashboard`.
5. Gerbang layout memeriksa sesi kembali: belum login → `/login?reason=session`; wajib rotasi password → `/change-password`; selain itu masuk shell aplikasi.

**Percabangan:** kode respons masa jabatan SR purna/belum aktif dan keanggotaan DT berakhir/belum aktif/nonaktif memiliki pesan tersendiri. Respons 429 meminta menunggu satu menit; 5xx menyatakan layanan masuk tidak tersedia; kesalahan lain memakai pesan kredensial tidak valid. Gangguan jaringan menampilkan toast dan mengaktifkan kembali form. Form tidak menjamin akun eligible hanya karena field valid.

**Batas:** pembacaan sesi server menangkap kegagalan API sebagai sesi `null`; pengalihan login dapat juga terjadi ketika backend gagal memverifikasi sesi, bukan hanya saat cookie kedaluwarsa.

## 3. Pemulihan dan perubahan password

Sumber: [pemulihan password](../../../apps/web/src/features/identity/auth/password-recovery-form.tsx), [perubahan password](../../../apps/web/src/features/identity/auth/password-change-form.tsx), [route rotasi wajib](../../../apps/web/src/app/change-password/page.tsx).

### ID-03 — Meminta tautan reset

1. Dari login pilih `Lupa Password?` → `/forgot-password`.
2. Isi Email terdaftar dengan validasi HTML `email` dan wajib diisi, lalu pilih `Kirim tautan reset`.
3. Email dipangkas dan diubah ke huruf kecil sebelum permintaan Better Auth; field dan tombol dikunci selama proses.
4. Sukses mengganti form menjadi pesan generik: jika email terdaftar, tautan reset akan dikirimkan. Pesan tidak membuktikan email terkirim atau akun ditemukan.
5. Pilih `Kembali ke login`. Respons 429 meminta menunggu; kegagalan layanan/permintaan menampilkan toast dan tetap membuka form untuk dicoba ulang.

### ID-04 — Menggunakan tautan reset

1. Buka `/reset-password#token=…`. Frontend membaca token sekali dari hash, menyimpannya pada state, lalu menghapus hash dari address bar.
2. Tanpa token tampil alert tautan tidak valid; submit dinonaktifkan. Pengguna dapat memilih `Minta tautan baru` ke `/forgot-password`.
3. Isi Password baru dan Konfirmasi password baru. Password harus 8–128 karakter dan konfirmasi sama; kegagalan validasi menampilkan toast tanpa mengirim permintaan.
4. Pilih `Simpan password baru`; tombol `Memproses…` dan field terkunci sampai respons diterima.
5. Sukses mengosongkan password, konfirmasi, serta token dan menampilkan pesan untuk login dengan password baru. Tidak otomatis masuk; gunakan tautan login.
6. Token ditolak/kedaluwarsa atau password ditolak → toast meminta tautan baru. Rate limit dan gangguan jaringan mempunyai pesan tersendiri. UI menyampaikan bahwa seluruh sesi diakhiri; efek server tidak diuji pada penelusuran ini.

### ID-05 — Rotasi wajib dan ganti password dari Profil

1. Rotasi wajib terjadi lewat `/change-password`; tanpa sesi dialihkan ke login, sedangkan sesi yang tidak lagi wajib rotasi diarahkan ke `/profile`.
2. Penggantian sukarela dimulai pada Profil → Akun → `Ganti password`, membuka bottom sheet dengan form yang sama dalam mode keamanan akun.
3. Isi Password saat ini, Password baru, dan Konfirmasi; masing-masing memiliki tombol tampil/sembunyikan. Validasi khusus: password saat ini wajib, password baru 8–128 karakter, berbeda dari yang lama, dan konfirmasi sama. Error muncul di field terkait dan dibersihkan saat input berubah.
4. `Simpan password baru` mengunci field/tombol dan meminta pencabutan sesi perangkat lain.
5. Setelah respons sukses, frontend memuat ulang identitas. Jika identitas tidak ada atau flag `mustChangePassword` masih aktif, tampil pesan hasil belum dapat dikonfirmasi; pengguna diminta masuk kembali.
6. Konfirmasi sukses pada mode wajib → kosongkan input dan ganti route ke `/dashboard`; mode Profil → kosongkan input, toast sukses dan refresh halaman. Kode tidak menutup bottom sheet secara otomatis setelah sukses.
7. Respons 401 membersihkan cache dan mengalihkan ke login; 429 meminta menunggu; password lama salah/ditolak memakai toast kegagalan. Gangguan setelah permintaan menyampaikan bahwa hasil belum pasti, sehingga tidak menyatakan perubahan pasti gagal.

## 4. Shell, navigasi, Profil, dan keluar

Sumber: [konfigurasi navigasi](../../../apps/web/src/config/navigation.ts), [shell](../../../apps/web/src/components/app-shell.tsx), [navigasi mobile](../../../apps/web/src/components/app-navigation.tsx), [tab URL](../../../apps/web/src/components/page-subnav.ts), [Profil](../../../apps/web/src/features/identity/profile/sr-profile.tsx), [menu akun](../../../apps/web/src/features/identity/profile/user-menu.tsx).

### ID-06 — Berpindah modul

1. Setelah lolos sesi, pengguna mendapat shell dengan menu sesuai capability/aktor sesi, bukan daftar modul universal.
2. Desktop menyediakan menu modul yang dapat diperkecil; preferensi disimpan di localStorage. Tautan submenu mengikuti modul/tab aktif. Skip link menuju konten utama tersedia.
3. Mobile menyediakan Beranda, Inbox, Profil dan Apps. DT mendapat Portal DT menggantikan Inbox; Ditmawa tidak mendapat Inbox/Portal DT. Aksi Scan QR terpisah hanya ditampilkan untuk SR/DT.
4. `Apps` membuka bottom sheet launcher berisi modul yang diizinkan. Tombol Back browser menutup launcher lebih dahulu. Memilih aplikasi mengganti entri launcher dengan tujuan agar Back kembali ke halaman sebelumnya.
5. Daftar `Segera hadir` bersifat disabled; tidak membuka flow operasional. Menu, label, serta grup mengikuti konfigurasi aktual, termasuk pengelolaan hanya untuk capability terkait.
6. Komponen tab berbasis URL menerima hanya id yang diizinkan; parameter tidak valid memakai tab default. Pergantian tab menggunakan `replaceState`, sehingga bukan penambahan entri riwayat untuk setiap tab.

### ID-07 — Melihat Profil dan pengaturan pribadi

1. Buka `/profile` dari menu akun/dock. Profil dimuat ulang untuk user saat ini tanpa placeholder data pengguna lain.
2. Saat loading tampil skeleton; koneksi paused menampilkan banner offline. Query gagal menampilkan `Coba lagi`. Error unauthorized atau wajib ganti password membersihkan cache dan mengalihkan ke route terkait.
3. Header menampilkan nama, inisial, jenis akun dan status Aktif/Nonaktif. SR/DT mempunyai tab Kehadiran (default) dan Akun; administrator sistem/Ditmawa hanya menampilkan bagian Akun.
4. Kehadiran memuat riwayat kegiatan pribadi. Akun menampilkan data baca-saja: SR (NIM, email, departemen, jabatan, gedung); DT (NIM, email, periode, masa berlaku, gedung tugas dan program kerja); akun lainnya (username dan email). Data belum tersedia memakai label pengganti.
5. Pilih `Tema gelap` untuk toggle light/dark, tersimpan pada perangkat; tombol menunggu komponen terpasang. Tidak ada opsi mengikuti tema sistem pada pengaturan ini.
6. Pilih `Ganti password` untuk flow ID-05. Tidak ada form edit nama, email, organisasi, foto, atau gedung pribadi pada halaman ini.

### ID-08 — Keluar akun

1. Pilih `Keluar` pada Profil → Akun atau menu pengguna. Aksi langsung memanggil sign-out; tidak ada konfirmasi terpisah.
2. Selama proses tombol disabled/berlabel proses. Sukses membersihkan cache, mengganti route ke `/login` dan refresh.
3. Kegagalan respons atau jaringan menampilkan toast; UI tidak menganggap pengguna sudah keluar dan menyediakan percobaan ulang.

## 5. Pengelolaan akun SR oleh SUPERADMIN

**Gerbang:** `/admin/users/*` dan `/admin/periods` memakai [layout administrator](../../../apps/web/src/app/(authenticated)/admin/users/layout.tsx): tanpa sesi → login, wajib password → rotasi, bukan SUPERADMIN → dashboard. Ketersediaan aksi UI tetap bukan pengganti pemeriksaan server.

Sumber: [daftar akun](../../../apps/web/src/features/identity/accounts/account-list.tsx), [pembuatan akun](../../../apps/web/src/features/identity/accounts/account-create-form.tsx), [aksi akun](../../../apps/web/src/features/identity/accounts/account-actions.tsx), [modal bersama](../../../apps/web/src/features/identity/accounts/account-modal.tsx).

### ID-09 — Menemukan akun dan memperbarui daftar

1. Buka `/admin/users`; tab awal `Akun SR`, tab lain `Akun DT` (lihat PRD DT).
2. Frontend memuat snapshot akun dan referensi organisasi. Pencarian nama/NIM bersifat langsung, case-insensitive, pada data lokal yang sudah dimuat.
3. Pilih chip status Semua/Aktif/Belum mulai/Belum ada periode/Diarsipkan manual/Diarsipkan atau Purna. Filter departemen tersedia dalam sheet; pilihan langsung memperbarui state, sedangkan `Terapkan` menutup sheet. Reset menghapus pencarian/filter dan kembali ke halaman pertama.
4. Hasil ditampilkan sebagai kartu mobile atau tabel desktop. `Detail akun` membuka informasi tambahan pada kartu; aksi Edit/Arsip/Reset/Hak Akses tersedia per akun. Paginasi lokal 20 akun per halaman, tombol batas disabled.
5. Hasil kosong menawarkan `Hapus filter`, atau `Tambah akun` ketika tidak ada filter. Kegagalan snapshot/ref memuat pesan dan retry; koneksi paused memberi informasi kemungkinan data belum terbaru.
6. Tombol perbarui secara eksplisit memuat ulang akun/referensi dan menginvalidasi periode. Cache snapshot tidak otomatis refetch saat fokus/reconnect; hasil pencarian bukan bukti data server terbaru.

### ID-10 — Membuat satu akun SR

1. Dari `Tambah akun` buka `/admin/users/new`; tunggu referensi organisasi dan daftar periode. Referensi gagal memiliki retry; jika belum ada periode, pengguna perlu membuatnya pada pengelolaan periode.
2. Pilih periode menjabat, isi nama lengkap, NIM, email, departemen, jabatan dan gedung. Mengubah departemen mengosongkan jabatan; daftar jabatan disaring berdasarkan departemen.
3. Validasi UI: seluruh pilihan/input wajib; nama maksimum 200 karakter dan tidak hanya spasi; NIM 3–30 huruf/angka/titik/underscore; email berformat email. Jabatan disabled sebelum departemen dipilih.
4. Pilih `Buat akun SR`. Submit ganda ditahan dan kontrol dikunci selama `Membuat akun…`.
5. Sukses mengganti form menjadi ringkasan nama/NIM/email dan password sementara sekali tampil. `Salin password` memberi status berhasil atau meminta salin manual jika clipboard gagal. Password berada pada state komponen, bukan cache query.
6. Pilih `Selesai dan kembali ke daftar`; state kredensial dibersihkan lalu kembali `/admin/users`. Frontend menjelaskan kewajiban mengganti password saat login pertama.
7. NIM/email duplikat, kombinasi departemen-jabatan salah, dan referensi nonaktif mempunyai pesan khusus. Kegagalan tidak terklasifikasi menyatakan hasil belum pasti dan meminta memeriksa daftar sebelum mencoba lagi.

### ID-11 — Edit, aktivasi kembali, dan pengarsipan

1. Pilih Edit pada akun → modal berisi nama, email, departemen, jabatan, gedung, dan checkbox `Aktifkan akun`. NIM tidak dapat diubah melalui modal ini.
2. Tunggu referensi; jika gagal, tersedia retry dan simpan disabled. Mengganti departemen mengosongkan jabatan. Field nama wajib/maksimum 200, email wajib/berformat email, serta pilihan organisasi/gedung wajib.
3. `Simpan perubahan` mengirim versi `updatedAt` yang dibuka bersama perubahan. Sukses menutup modal, toast, dan invalidasi daftar. Error/conflict ditampilkan lewat pesan query, modal tetap terbuka; jangan menganggap versi lama pasti tersimpan.
4. Untuk arsip, pilih ikon Hapus pada akun aktif → modal `Hapus dan arsipkan akun?`, berisi konsekuensi akun tidak dapat login/sesi diakhiri dan riwayat dipertahankan.
5. `Arsipkan akun` mengirim aksi; sukses menutup modal dan memperbarui daftar. Akun nonaktif tidak membuka modal arsip lagi. Aktivasi kembali tersedia melalui Edit, sementara eligibilitas periode tetap aturan terpisah.
6. Modal dapat ditutup sebelum proses; saat busy, tombol tutup dan penutupan melalui perubahan state dialog ditahan. Tidak ada penghapusan permanen riwayat pada flow ini.

### ID-12 — Reset password akun SR

Sumber: [reset administrator](../../../apps/web/src/features/identity/accounts/account-password-reset.tsx).

1. Pilih ikon reset pada baris/kartu akun → modal konfirmasi menjelaskan sesi akan diakhiri dan password wajib diganti pada login berikutnya.
2. `Konfirmasi reset password` mengunci modal selama permintaan. Sukses menampilkan password sementara dalam modal, bukan langsung menutupnya.
3. Salin melalui clipboard atau manual; status salinan ditampilkan. Tutup modal menghapus password dari state; membuka ulang tidak memuat kembali password tersebut.
4. Error tetap membuka modal dan mengingatkan hasil mungkin belum pasti; reset baru diperlukan bila perlu kredensial baru. Penelusuran tidak menjalankan reset terhadap akun nyata.

### ID-13 — Memberi atau mencabut izin tambahan

Sumber: [dialog hak akses](../../../apps/web/src/features/identity/permissions/account-permissions-dialog.tsx).

1. Pilih `Kelola Hak Akses` → dialog memuat ulang hak akses target, menunggu data pascamount yang cocok dengan userId target.
2. Baca identitas, katalog izin, status eksplisit, izin bawaan jabatan, serta akses efektif. Katalog kosong diberi penjelasan; tidak diasumsikan tersedia editor role/SUPERADMIN universal.
3. Centang izin yang eligible untuk grant. Checkbox izin intrinsik dikunci; akun yang tidak memenuhi syarat tidak dapat diberi grant baru, tetapi grant tersimpan masih dapat dicabut.
4. Simpan hanya aktif bila ada perubahan yang valid. Pencabutan pertama membuka peringatan dan mengganti CTA menjadi `Cabut Izin`; `Batal` membatalkan tahap konfirmasi, sedangkan klik konfirmasi mengirim perubahan.
5. Sukses memperbarui data/menampilkan toast dan mempertahankan dialog. Setelah sukses maupun gagal frontend menginvalidasi query; kegagalan refresh juga diberitahukan. Conflict, target tidak eligible, akun hilang dan izin intrinsik memiliki pesan tersendiri.
6. Grant lama yang tidak berlaku atau sudah intrinsik dapat dibersihkan; UI menjelaskan pencabutan grant tidak mencabut izin bawaan jabatan. Pilihan operator dipertahankan ketika permintaan gagal.

## 6. Periode menjabat SR

Sumber: [workspace periode](../../../apps/web/src/features/identity/periods/period-workspace.tsx), [form dan konfirmasi periode](../../../apps/web/src/features/identity/periods/account-period-manager.tsx).

### ID-14 — Membuat dan memperpanjang periode

1. Buka `/admin/periods`, pilih `Tambah periode` → modal nama/kategori (wajib, maksimum 100), tanggal mulai dan tanggal akhir (wajib, akhir tidak sebelum mulai).
2. `Buat periode` mengirim data; sukses menutup modal, memilih periode baru sebagai tujuan, menghapus input dan memperbarui daftar periode/akun. Loading, daftar periode kosong dan kegagalan query masing-masing memiliki state; retry tersedia saat gagal.
3. Untuk perpanjangan pilih periode → ikon perpanjang. Modal memperlihatkan tanggal akhir saat ini dan cakupan seluruh anggota.
4. Isi tanggal akhir baru; konfirmasi disabled jika sama atau lebih awal dari tanggal lama. `Konfirmasi perpanjangan seluruh anggota` mengirim aksi; sukses memperbarui data dan menutup modal.
5. UI menyatakan tanggal memakai WIB dan termasuk hari terakhir. Error mutasi mempertahankan modal, meminta pembaruan data jika hasil belum pasti. Tidak ada aksi hapus periode atau pemendekan tanggal di UI ini.

### ID-15 — Menetapkan anggota dan melanjutkan ke periode berikutnya

1. Pilih periode tujuan. Mengubah periode mengosongkan pilihan anggota dan input perpanjangan.
2. Cari nama/NIM pada snapshot lokal; pilih checkbox individual atau `Pilih halaman ini` pada halaman berisi maksimal 20 akun. Seleksi lintas halaman dapat terkumpul sampai 200 akun; `Hapus pilihan` mengosongkannya.
3. Checkbox disabled sebelum periode dipilih, untuk anggota yang sudah ditetapkan, atau jika batas 200 tercapai. Akun manual nonaktif ditandai, bukan diam-diam diaktifkan kembali.
4. Pilih `Tinjau penetapan` setelah ada periode dan anggota serta query tidak gagal. Modal menampilkan jumlah, nama/NIM, tujuan dan rentang tanggal, serta keterangan riwayat lama tetap tersimpan.
5. `Konfirmasi penetapan` mengirim daftar userId. Sukses menampilkan jumlah anggota baru, mengosongkan seleksi dan memperbarui query. Error tidak menghapus seleksi dan mengingatkan untuk memuat ulang jika hasil belum pasti.
6. Perpanjangan jabatan ke periode baru memakai akun yang sama melalui penetapan ini; bukan membuat akun baru. Tidak ada editor hapus keanggotaan periode per orang pada frontend ini.

## 7. Akun Ditmawa, backup, dan alat pengembangan

### ID-16 — Membuat akun Ditmawa

Sumber: [form Ditmawa](../../../apps/web/src/features/identity/accounts/ditmawa-account-form.tsx).

1. SUPERADMIN membuka `/admin/users/ditmawa` dari submenu akun.
2. Isi nama (wajib/maksimum 200), username (3–30 huruf/angka/titik/underscore), dan email (wajib/format email), lalu `Buat akun Ditmawa`.
3. Selama proses kontrol dikunci. Sukses menampilkan nama, username dan password sementara sekali tampil, dengan tombol salin dan fallback manual. Form dikosongkan; tautan kembali menuju daftar akun.
4. Duplikat username/email dan hasil pembuatan belum terkonfirmasi ditampilkan sebagai toast. Tidak ada daftar, edit, reset password Ditmawa, atau assignment pengawasan pada form ini; jangan menyamakan tab daftar SR dengan daftar akun Ditmawa.
5. Login dan rotasi wajib mengikuti ID-02/05; dashboard khususnya ada pada [PRD Ditmawa](../dashboard/ditmawa-prd.md).

### ID-17 — Mengunduh backup melalui UI admin

Sumber: [backup database](../../../apps/web/src/features/identity/accounts/database-backup.tsx).

1. Pada bagian bawah `/admin/users`, buka disclosure `Backup database` dan baca keterangan isi sensitif untuk pemulihan manual.
2. Pilih `Unduh backup data`; frontend mengirim POST berautentikasi ke endpoint backup dan menampilkan `Menyiapkan backup…` dengan tombol terkunci.
3. Respons sukses harus berisi blob tidak kosong; frontend memulai unduhan `.dump` menggunakan nama respons yang sesuai pola, atau nama fallback, kemudian toast meminta memastikan unduhan selesai.
4. 409 → backup lain berjalan; 401/403 → akses ditolak; kegagalan server/jaringan/blob kosong → pesan kegagalan. Tidak ada UI restore, penjadwalan backup, atau bukti file tersimpan pada disk pengguna hanya dari toast ini.

### ID-18 — Mode evaluator (khusus konfigurasi pengembangan)

Sumber: [konfigurasi evaluator](../../../apps/web/src/features/identity/evaluator/evaluator-config.ts), [bar evaluator](../../../apps/web/src/features/identity/evaluator/evaluator-bar.tsx).

1. Bar hanya dapat tersedia bila konfigurasi evaluator pengembangan valid; konfigurasi menolaknya pada production. Ketersediaan nyata environment tidak diperiksa.
2. Klik label role → seluruh pilihan disabled dan role tujuan bertuliskan `Masuk…`; browser POST id role ke endpoint evaluator, bukan mengedit role akun dari UI.
3. Sukses me-reload pathname saat ini; jika berasal dari `/` atau `/login`, pindah ke `/dashboard`. Role baru tetap melalui guard halaman tujuan. Kegagalan memberi toast dan membuka kembali pilihan.
4. Ini alat pengembangan, bukan flow pergantian role pengguna produksi. Tidak ada konfigurasi akun atau kredensial evaluator yang dibuat/diubah dalam pendokumentasian ini.
