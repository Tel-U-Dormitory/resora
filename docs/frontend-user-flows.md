# Peta user flow frontend RESORA

## Cakupan dan cara membaca

Snapshot awal **6 Desember 2026** berasal dari `resora-v2/` pada `ef5d140` beserta working tree saat itu. Tabel diperbarui untuk checkpoint Phase 0 `0cf4cdd` pada 16 Desember 2026. Repositori frontend publik terpisah berada di luar observasi ini.

Indeks mencakup **57 file halaman** App Router, termasuk alias dan satu route dinamis Ditmawa dengan tujuh slug. Dua handler HTTP Next.js dicatat terpisah di [inventaris runtime](audit/phase-0/runtime-inventory.md). Flow detail tetap berada di PRD. Bukti checkpoint berasal dari pembacaan kode.

## PRD tujuan per modul

| Modul/capability | PRD yang memuat flow detail | Cakupan fitur |
| --- | --- | --- |
| Identity, autentikasi dan administrasi | [Identitas, Akun dan Navigasi](modules/identity/prd.md) | Sambutan, login, pemulihan/rotasi password, shell, Profil, tema, keluar, akun SR/Ditmawa, hak akses, periode SR, backup UI dan evaluator development |
| Events | [NEED-001 — bagian flow frontend](modules/need-001/prd.md) | Agenda, pencarian, draft/recovery, jadwal/lokasi/roster, publikasi, edit biasa/advanced, sesi/QR, scoring, administrasi dan audit |
| Committee | [NEED-001](modules/need-001/prd.md) | Daftar/buat/ubah/hapus, divisi, bulk anggota SR/DT, penugasan dan pengeluaran anggota |
| Activity / event registration | [NEED-001](modules/need-001/prd.md) | Event departemen, konfigurasi kuota/jadwal/kelas, pendaftaran/batal peserta, riwayat, rekap dan CSV |
| Attendance | [NEED-001](modules/need-001/prd.md) | Kamera/galeri, lokasi, retry/diagnosis, check-in, rekap/manual/koreksi/audit, CSV, riwayat dan matriks poin |
| Broadcast | [NEED-001](modules/need-001/prd.md) | Inbox, widget, detail, pencarian, riwayat, terbit/edit/arsip |
| Penilaian | [Penilaian §10](modules/penilaian/prd.md) | Rekap periode/tahunan, tugas menilai otomatis, poin (read-only kehadiran + transaksi poin), analitik, ekspor, konfigurasi awal (4 triwulan & master jabatan), input manual berizin (`EVALUATION_MANUAL_MANAGE`), Google Sheets read-only, moderasi komentar, finalisasi/revisi |
| Forms | [Formulir §11](modules/penilaian/forms-prd.md) | Builder, pertanyaan, preview, publikasi/tutup/hapus, tautan, pengisian SR/publik, hasil, respons dan pengecualian |
| Dorm Team | [DT §8](modules/dt/prd.md) | Calon/aktivasi/tolak, detail/audit, penugasan/perpanjangan/akhir/arsip, kredensial, event/rekap/portal dan Akun DT admin |
| Aspirasi | [Aspirasi §6](modules/aspirasi/prd.md) | Kebijakan, kirim/kuota, filter, transisi/status, sensitif, catatan/audit dan maker-checker publikasi |
| Berita Acara / Daily-log | [Berita Acara §7](modules/berita-acara/prd.md) | Feed/filter, compose/draft/koreksi/hapus, foto, detail/review/catatan/audit, gedung, ringkasan/CSV |
| CMS | [CMS §6](modules/cms/prd.md) | Daftar/filter, artikel/prestasi, editor/media/sampul, preview, simpan, publish/unpublish, sinkronisasi dan audit |
| Pelanggaran | [Pelanggaran §10](modules/pelanggaran/prd.md) | Live CRUD/bukti/konfirmasi/audit/arsip, analitik serta preview sintetis terpisah |
| Clean-Dorm | [Clean-Dorm](modules/clean-dorm/prd.md) | Workspace kamar, penilaian/konflik/media, simpan/lanjut draf, finalisasi, baca final, buat/ubah periode |
| Dashboard RESORA | [Dashboard RESORA](modules/dashboard/prd.md) | Cakupan Personal/Manajemen, detail KPI/grafik/tabel, CSV pribadi, shortcut, kegiatan, kepanitiaan dan pengumuman |
| Dashboard Ditmawa | [Ditmawa §10](modules/dashboard/ditmawa-prd.md) | Overview, periode, organisasi, kegiatan, kehadiran/poin, kinerja, pelanggaran, kebersihan dan berita acara agregat |

Events, Committee, Activity, Attendance dan Broadcast tetap diletakkan dalam PRD NEED-001 yang sudah menaungi alur terkait; tidak dibuat persyaratan bisnis duplikat. PRD Identity, Clean-Dorm dan Dashboard RESORA ditambahkan karena sebelumnya belum ada `prd.md` khusus yang menampung seluruh flow frontend tersebut. Dokumen foundation, requirement dan keputusan lama tetap dipertahankan.

## Inventaris semua halaman frontend

Baris berkelompok berikut menyebut setiap path dari file halaman yang ditemukan, termasuk alias dan layar pengembangan. Kurung siku menunjukkan parameter route, bukan URL yang dapat dibuka tanpa nilainya.

| Route dari `apps/web/src/app` | Dokumentasi flow/status |
| --- | --- |
| `/` | Identity ID-01; sambutan portal dan switch maskot |
| `/login` | Identity ID-02; login bersama dan redirect sesi |
| `/forgot-password` | Identity ID-03; permintaan tautan |
| `/reset-password` | Identity ID-04; token hash dan password baru |
| `/change-password` | Identity ID-05; rotasi wajib, jika tidak wajib redirect Profil |
| `/i/[token]` | Identity ID-19; kartu identitas publik dari QR, projection minimal dan eligibility live |
| `/profile` | Identity ID-05/07/08; riwayat/pengaturan/password/keluar |
| `/admin/users` | Identity ID-09/11/12/13/17 dan DT §8.10; SR/DT/backup |
| `/admin/users/new` | Identity ID-10; pembuatan akun SR |
| `/admin/users/ditmawa` | Identity ID-16; pembuatan akun pengawas |
| `/admin/periods` | Identity ID-14/15; periode dan penetapan SR |
| `/dashboard` | Dashboard RESORA atau Ditmawa sesuai aktor |
| `/ditmawa/[halaman]` | Ditmawa: `organisasi`, `kegiatan`, `kehadiran`, `kinerja`, `pelanggaran`, `kebersihan`, `berita-acara`; slug lain 404 |
| `/events` | NEED-001; agenda, manage, DT, pendaftaran dan riwayat lewat parameter `view` |
| `/events/new` | NEED-001; draft biasa, DT atau registrasi lewat parameter |
| `/events/[eventId]` | NEED-001; detail/kelola/absensi, kartu registrasi, perizinan event (modal, bukti foto/video wajib), status `Izin` + detail izin dan verifikasi HCO (tab Kehadiran), dan penilaian event |
| `/events/[eventId]/edit` | NEED-001; draft/advanced edit |
| `/events/[eventId]/registration` | NEED-001; konfigurasi dan laporan registrasi |
| `/events/points` | NEED-001; gerbang lalu redirect `/penilaian?tab=points`. Ringkasan aktif; keterjangkauan matriks penuh dicatat sebagai CF-05 |
| `/committees` | NEED-001; daftar dan dialog kepanitiaan |
| `/committees/[committeeId]` | NEED-001; divisi, keanggotaan dan pemeliharaan |
| `/scan` | NEED-001; scanner/galeri (pojok kanan atas)/lokasi/izin/hasil/recovery/diagnosis |
| `/attendance/history` | NEED-001; riwayat pribadi, sheet detail, dan perizinan kehadiran (modal; default kegiatan terdekat berikutnya, bukti foto/video wajib, aturan pasca-event darurat) |
| `/broadcasts` | NEED-001; Inbox aktif, pengelolaan; DT diarahkan ke portal DT |
| `/broadcasts/history` | NEED-001; pengumuman lampau/arsip baca-saja |
| `/penilaian` | Penilaian/Forms; tab sesuai capability |
| `/penilaian/isi` | Forms; formulir dan target penilaian SR |
| `/f/[token]` | Forms; pengisian eksternal publik tanpa layout login |
| `/dt` | DT; workspace pengelola atau portal anggota |
| `/aspirasi` | Aspirasi; kebijakan/kirim, atau redirect pengelola |
| `/aspirasi/kelola` | Aspirasi; daftar/filter/ringkasan |
| `/aspirasi/kelola/[aspirationId]` | Aspirasi; moderasi, catatan, audit dan publikasi |
| `/berita-acara` | Berita Acara; feed semua/milik saya/review. Rollout menu publik reguler tetap Segera hadir sesuai PM-05 |
| `/berita-acara/tulis` | Berita Acara; buat atau edit via query `id` |
| `/berita-acara/[logId]` | Berita Acara; detail/aksi sesuai hak |
| `/berita-acara/gedung/[buildingId]` | Berita Acara; riwayat dan konteks gedung |
| `/berita-acara/ringkasan` | Berita Acara; pengawasan dan CSV |
| `/cms` | CMS; daftar/filter/sinkronisasi |
| `/cms/new` | CMS; artikel atau prestasi baru |
| `/cms/[contentId]` | CMS; editor/detail/preview/publikasi/audit |
| `/cms/buildings` | CMS §7; metadata gedung dan fallback dari Identity |
| `/cms/senior-residents` | CMS §7; preview roster publik dari Identity |
| `/cms/pages` | CMS §7; informasi terstruktur dan publikasi section |
| `/cms/photo-tour` | CMS §7; tur foto, urutan, fokus dan renditions |
| `/cms/events` | CMS §7; daftar editorial |
| `/cms/events/new` | CMS §7; buat konten event editorial |
| `/cms/events/[contentId]` | CMS §7; detail, edit, media dan publikasi event editorial |
| `/violations` | Pelanggaran aktual; daftar aktif |
| `/violations/new` | Pelanggaran aktual; buat dan konfirmasi gedung |
| `/violations/[reportId]` | Pelanggaran aktual; detail/bukti/edit/hapus/audit |
| `/violations/history` | Pelanggaran aktual; daftar hapus |
| `/violations/dashboard` | Pelanggaran aktual; rekap/statistik/tren |
| `/pelanggaran` | Preview sintetis khusus development/test, bukan jalur tRPC aktual |
| `/kebersihan-kamar` | Clean-Dorm CD-01; periode/gedung/kamar/progres |
| `/kebersihan-kamar/inspeksi/[periodId]/[roomId]` | Clean-Dorm CD-02–05; draf/media/final |
| `/kebersihan-kamar/periode` | Clean-Dorm CD-06/07; kelola periode |
| `/design-system` | Katalog komponen internal non-production, bukan modul bisnis |

## Alat pengembangan dan permukaan yang tidak menjadi fitur bisnis

- `/design-system` berada di layout autentikasi dan mengembalikan 404 pada production. [Katalog](../apps/web/src/app/(authenticated)/design-system/catalog.tsx) memperlihatkan contoh komponen/state serta interaksi lokalnya untuk pengembangan, bukan penyimpanan data operasional atau UAT modul. [Route](../apps/web/src/app/(authenticated)/design-system/page.tsx) tidak memiliki guard SUPERADMIN tambahan.
- Bar evaluator, bila konfigurasi development valid, berpindah sesi melalui `/api/evaluator/session`; flow dan batasnya tercatat pada Identity ID-18. Pendokumentasian tidak mengaktifkan atau mengubah konfigurasi tersebut.
- Menu `Segera hadir` adalah kontrol disabled sesuai [konfigurasi navigasi](../apps/web/src/config/navigation.ts). Label Sarana, Prestasi, Projects atau fitur mendatang tidak dianggap modul operasional tanpa route/handler; kebutuhan historisnya tetap pada PRD utama. Prestasi yang **sudah** ada sebagai tipe konten CMS dibedakan dari modul Prestasi tersendiri.
- Public landing website asrama ada di repository lain. CMS/Aspirasi mencatat aksi penerbitan dari konsol dan batas propagasi, tanpa mengklaim penelusuran frontend publik di repository tersebut.

## Hasil verifikasi dokumentasi

Pemeriksaan dilakukan terhadap cakupan route, keberadaan target tautan relatif, keutuhan prefix PRD lama dan kebersihan diff. Tidak menjalankan build/typecheck/test runtime karena perubahan hanya dokumentasi; tidak ada kode, konfigurasi, dependency, schema, kredensial atau data yang diubah. Keberhasilan flow aktual, perangkat fisik, aksesibilitas render, pengiriman email, file unduhan, unggahan storage, dan otorisasi backend tetap membutuhkan verifikasi sesuai acceptance/UAT yang berwenang.
