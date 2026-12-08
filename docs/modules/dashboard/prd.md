# PRD Dashboard RESORA — user flow frontend saat ini

## 1. Batas dan sumber

Snapshot **6 Desember 2026**, penelusuran statis frontend `resora-v2`. Persyaratan P1-04 tetap mengikuti [PRD utama](../../prd.md) dan dokumen DASH di folder ini. Dokumen ini menjelaskan perilaku kode, tidak menyatakan UAT/rilis atau menambahkan persetujuan bisnis. Flow dashboard aktor Ditmawa dirinci terpisah pada [PRD Ditmawa](ditmawa-prd.md).

Sumber utama: [pemilihan dashboard berdasarkan sesi](../../../apps/web/src/features/identity/server/sr-dashboard.tsx), [metrik API aktual](../../../apps/web/src/features/dashboard/live-dashboard-metrics.tsx), [detail metrik](../../../apps/web/src/features/dashboard/dashboard-metrics.tsx), [mode dan koneksi](../../../apps/web/src/features/dashboard/dashboard-preview-context.tsx).

## 2. DASH-FE-01 — Membuka Beranda dan memilih cakupan

1. Pengguna membuka `/dashboard` setelah login; sesi tidak ada → login, wajib ganti password → rotasi. Aktor Ditmawa mendapatkan komponen oversight sendiri.
2. SR, DT dan SYSTEM_ADMIN mendapatkan salam/nama serta badge aktor. Mode manajemen tersedia jika sesi mempunyai `canManageBroadcast`, `canAccessPenilaianWorkspace`, atau SUPERADMIN; akun ini default ke Manajemen, lainnya Personal.
3. Pilih Personal/Manajemen untuk mengganti `?mode=`. Mode yang tidak diizinkan/tidak dikenal jatuh ke default yang diizinkan; pilihan mode tidak memberi hak baca backend baru.
4. Metrik mengambil data dari API modul sumber secara terpisah. Penilaian dibaca untuk SR/SUPERADMIN, Pelanggaran untuk SR/SUPERADMIN; query kepanitiaan/kehadiran pribadi hanya berjalan pada mode Personal. DT tidak diberi metrik Penilaian/Pelanggaran aktual oleh props halaman.
5. Offline menampilkan banner bahwa data yang sudah dimuat mungkin belum terbaru. Sumber yang loading/gagal/tidak tersedia tampil sebagai state sendiri; tidak ada transaksi simpan data pada ringkasan dashboard.
6. Halaman runtime menetapkan `previewFixtures=null` dan `simulateRequests=false`. Komponen bernama PreviewProvider juga mengatur mode URL dashboard aktual; namanya bukan bukti seluruh dashboard adalah demo.

## 3. DASH-FE-02 — Membaca ringkasan Personal

1. Pada mode Personal, baca tile Nilai akhir (jika boleh membaca Penilaian), Kegiatan dihadiri, Kepanitiaan aktif, serta Pelanggaran bulan ini (jika boleh membaca Pelanggaran).
2. Nilai akhir menampilkan nilai final pribadi, label memenuhi standar/perlu peningkatan, dan komponen berbobot yang tersedia. Data belum dinilai, periode belum ada, unavailable, forbidden atau error mempunyai pesan; tidak dipaksa menjadi nol.
3. Grafik Statistik Penilaian memakai komponen Tahunan/Bulanan/Mingguan/Departemen/GForm yang bernilai bukan null. Footer menunjukkan nilai berbobot, evaluasi kegiatan eksternal jika tersedia, dan penyesuaian poin sebagai informasi terpisah.
4. Kehadiran menampilkan hadir/tidak hadir dari total kegiatan relevan pada periode menjabat, persentase bila total > 0, dan total poin. Persentase bukan persentase poin.
5. Kepanitiaan memakai membership pribadi; tile jumlah tidak memiliki handler membuka detail. [Kartu keaktifan](../../../apps/web/src/features/dashboard/dashboard-committee-card.tsx) menampilkan nama kepanitiaan, divisi dan jabatan sebagai daftar baca-saja; loading, gagal, atau belum bergabung memiliki pesan. Barisnya bukan tautan edit anggota.
6. Pelanggaran menggunakan rentang bulan kalender berjalan di Asia/Jakarta yang diinisialisasi saat mount: jumlah laporan aktif, gedung terdampak dan gedung terbanyak. Tidak ada pemilih rentang tanggal langsung pada tile Beranda.

## 4. DASH-FE-03 — Membaca ringkasan Manajemen

1. Pilih Manajemen bila tersedia. Tile menampilkan rata-rata nilai SR, jumlah sudah dinilai, belum dinilai, dan Pelanggaran bulan ini jika diizinkan.
2. Ringkasan Penilaian membedakan final dengan `Berjalan (pra-final)`, serta kelengkapan. Ringkasan tidak mengubah/finalisasi periode evaluasi.
3. Grafik Progres Penilaian membandingkan jumlah sudah/belum dinilai. Grafik departemen mengambil analitik periode evaluasi yang diberikan ringkasan; departemen dengan rata-rata non-null diurutkan dari rata-rata tertinggi.
4. Jika tidak ada rata-rata departemen yang dapat ditampilkan, kartu memakai ring kelengkapan dari summary; tidak menciptakan data departemen. Error analitik sekunder tidak otomatis berarti semua summary gagal.
5. Tile rata-rata dan Pelanggaran membuka detail melalui handler. Tile jumlah sudah/belum dinilai hanya menampilkan angka, tidak mempunyai aksi klik tersendiri.
6. Kehadiran manajemen pada detail masih fallback `Data belum tersedia` karena wrapper hanya memasok ringkasan kehadiran Personal. Kebersihan juga masih placeholder `Segera hadir` pada metrik Dashboard RESORA meskipun modul inspeksi sudah ada; metrik/tab Kebersihan hanya disertakan untuk aktor SR, sedangkan DT/SYSTEM_ADMIN disaring keluar. Tidak mengklaim keduanya sudah memiliki agregat live di dashboard ini.

## 5. DASH-FE-04 — Membuka detail metrik dan kembali

1. Klik tile interaktif Nilai/Penilaian, Kegiatan dihadiri (bila summary siap), Pelanggaran, atau `Lihat detail` Penilaian.
2. Frontend membuka tampilan detail dalam halaman yang sama, menambahkan `?detail=assessment|attendance|violations` serta entri browser history, kemudian menggulir ke atas. Deep link parameter valid dibaca saat mount; `cleanliness` tidak dapat dibuka sebagai detail.
3. Detail memperlihatkan cakupan, periode, rincian KPI, dan state sumber. Bila nilai ready, pengguna dapat memilih tampilan `Grafik` atau `Tabel`; tabel menampilkan indikator/nilai/konteks termasuk satuan dan proporsi yang relevan.
4. Tab detail berpindah antar Penilaian/Kehadiran/Pelanggaran memakai data metrik yang tersedia dan mengganti entri detail aktif. Bila aktor SR, tab Kebersihan berlabel `Segera hadir` dan disabled; DT/SYSTEM_ADMIN tidak mendapat tab tersebut. Header detail mobile juga menyediakan toggle tema terang/gelap yang mengikuti [pengaturan tema bersama](../identity/prd.md).
5. `Buka halaman modul` mengarah ke `/penilaian` untuk capability Penilaian/manajemen, `/attendance/history` untuk Kehadiran Personal, `/penilaian?tab=points` untuk Kehadiran Manajemen, dan `/violations/dashboard` untuk Pelanggaran. Izin tetap diperiksa modul tujuan; mode manajemen dashboard tidak menjamin semua tautan dapat dibaca.
6. Tombol kembali/breadcrumb dan Back browser menutup detail atau mengikuti entri riwayat, lalu mengembalikan ringkasan. Perubahan mode tidak menjadi operasi mutasi data.
7. State loading/error/forbidden/missing_period/not_assessed/unavailable menjelaskan kondisi sumber pada area detail. Retry khusus tersedia pada komponen request simulasi; jangan menyatakan semua kartu live mempunyai tombol retry. Reload halaman tetap cara memuat ulang bila tidak ada aksi lokal.

## 6. DASH-FE-05 — Mengunduh rekap Penilaian pribadi

1. Pada mode Personal dengan summary Penilaian ready dan nilai final bukan null, ikon `Unduh Rekap Penilaian Pribadi (CSV)` muncul pada kartu statistik; CTA yang sama tersedia pada detail Penilaian.
2. Klik → frontend meminta `penilaian.exportRecapCsv` untuk periode summary dan `aggregateOnly=false`; tombol loading/disabled selama permintaan.
3. Respons filename/content diteruskan ke utilitas unduh CSV. Gagal → toast pesan error, tombol kembali aktif.
4. Ini CSV rekap pribadi aktual; bukan ekspor seluruh dashboard atau ekspor PDF/Excel produksi.

## 7. DASH-FE-06 — Menindaklanjuti shortcut

Sumber: [DashboardActions](../../../apps/web/src/features/dashboard/dashboard-actions.tsx).

1. SR/DT memperoleh kartu `Perlu tindakan Anda`; SYSTEM_ADMIN tidak memperoleh kartu ini. Form penilaian terbuka hanya diambil untuk SR.
2. Form dengan `doneCount < targetCount` menampilkan judul dan jumlah SR belum dinilai. Klik menuju `/penilaian/isi`; pemilihan form/target dilanjutkan pada [flow Forms](../penilaian/forms-prd.md).
3. Kegiatan PUBLISHED/VISIBLE dengan tanggal awal–akhir mencakup hari ini WIB ditampilkan sebagai kegiatan hari ini. Klik menuju `/events/<id>`; shortcut tidak mengklaim pengguna belum scan karena list tidak membawa status scan.
4. Loading menampilkan `Memuat tindakan…`; kegagalan salah satu query menyatakan sebagian data gagal dan meminta reload. Item dari sumber yang sukses tetap dapat muncul. Tanpa item dan tanpa loading/error → `Tidak ada tindakan tertunda saat ini`.

## 8. DASH-FE-07 — Kegiatan mendatang dan riwayat pribadi

Sumber: [DashboardActivities](../../../apps/web/src/features/dashboard/dashboard-activities.tsx).

1. Kegiatan Mendatang mengambil daftar kegiatan nonarsip, menyaring PUBLISHED/VISIBLE dengan startsAt >= waktu sekarang, mengurutkan waktu mulai terdekat, lalu menampilkan maksimal empat.
2. Klik kartu membuka `/events/<id>`, sedangkan `Lihat jadwal` membuka `/events`. Loading memakai skeleton; kosong memiliki pesan belum ada kegiatan mendatang.
3. Query gagal menampilkan pesan dan `Coba kembali`. Jika refresh gagal tetapi cache tersedia dan bukan forbidden, kartu lama masih ditampilkan dengan penjelasan pembaruan gagal. Forbidden tidak menampilkan cache kegiatan tersebut.
4. Pada mode Personal untuk SR/DT, Riwayat Kehadiran mengambil maksimal lima item pribadi. Baris membuka detail event; `Lihat semua` menuju `/attendance/history`. Loading, kosong, forbidden dan gagal/retry dibedakan.
5. Riwayat pribadi dan kartu kepanitiaan tidak ditampilkan dalam mode Manajemen. Kegiatan mendatang tetap merujuk sumber attendance; dashboard tidak menyediakan pembuat event atau editor undangan dalam kartu ini.

## 9. DASH-FE-08 — Membaca dan mengelola pengumuman dari Beranda

1. Beranda memasang BroadcastFeed view `LATEST` untuk selain DT; capability `canManageBroadcast` menentukan ada/tidaknya aksi kelola pada feed.
2. Baca pengumuman terkini, buka riwayat/aksi pengelola yang tersedia, lalu ikuti [flow Broadcast NEED-001](../need-001/prd.md). Pada mode Personal/Manajemen komponen ini tetap memakai feed aktual, bukan data fixture.
3. DT tidak melihat feed ini dari Beranda. Jangan menganggap hilangnya feed berarti ada pengaturan notifikasi akun yang dapat diubah dari dashboard.

## 10. Batas preview, fitur belum terhubung, dan verifikasi

Sumber: [dialog ekspor contoh](../../../apps/web/src/features/dashboard/dashboard-export-dialog.tsx), [kontrak dashboard](../../../apps/web/src/features/dashboard/dashboard.contracts.ts).

- Komponen mendukung fixture sintetis dan skenario loading/error/offline untuk pengembangan; bila fixture dipasang, UI memberi label `Preview sintetis · Bukan data nyata`. Halaman `/dashboard` saat ini tidak memasok fixture atau pemilih skenario.
- `Ekspor contoh` PDF/XLSX hanya aktif bila fixture ada, mode manajemen, izin mode tersedia, data ready dan metadata ekspor tersedia. Dialog memilih format yang diizinkan, periode contoh terkunci, request dapat dibatalkan ketika ditutup, lalu mengunduh file contoh. Kode ini bukan fitur ekspor PDF/XLSX live.
- Tidak ada filter global periode lintas modul pada Beranda SR/DT/admin: Penilaian mengikuti periode evaluasi dari sumber, kehadiran mengikuti periode menjabat, Pelanggaran mengikuti bulan berjalan.
- Modul Sarana, Prestasi, Projects, dan survei/fitur mendatang yang disabled di launcher tidak mempunyai flow operasional hanya karena labelnya ada. Inventaris lengkap dan batas modul ada pada [peta flow frontend](../../frontend-user-flows.md).
- Penelusuran tidak menjalankan browser, API, ekspor aktual, database, atau UAT. Flow mendeskripsikan kode pada tanggal snapshot; data dan keberhasilan runtime belum diverifikasi dalam pekerjaan ini.
