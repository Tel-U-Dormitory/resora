# PRD modul Clean-Dorm — user flow frontend saat ini

## 1. Batas dokumentasi

Snapshot awal **8 Desember 2026** (`resora-v2` historis); direkonsiliasi pada Phase 0 (16 Desember 2026 WIB) terhadap `main@4b8dea71d99b60d250ec24f06856e60656f5c046`. Dokumen ini merinci antarmuka terimplementasi dan melengkapi [foundation](foundation.md), [spesifikasi draf](inspection-drafts.md), dan [PRD utama](../../prd.md). Ketiganya tetap menjadi rujukan persyaratan; observasi kode tidak mengubah persetujuan bisnis.

## 2. Akses dan peta halaman

| Halaman | Aktor/gerbang frontend | Tujuan |
| --- | --- | --- |
| `/kebersihan-kamar?periode=<id>` | Sesi aktif, selesai rotasi password, aktor SR; selain SR kembali dashboard | Gedung penempatan, periode, progres dan kamar |
| `/kebersihan-kamar/inspeksi/<periodId>/<roomId>` | Gerbang SR yang sama; eligibilitas target juga bergantung respons API | Isi/lanjutkan draf atau baca laporan terkirim |
| `/kebersihan-kamar/periode` | Route memeriksa sesi/rotasi; komponen menunggu `management`, `null` berarti tidak berhak | Membuat atau mengubah periode inspeksi |

Sumber: [workspace route](../../../apps/web/src/app/(authenticated)/kebersihan-kamar/page.tsx), [route inspeksi](../../../apps/web/src/app/(authenticated)/kebersihan-kamar/inspeksi/[periodId]/[roomId]/page.tsx), [route pengelolaan](../../../apps/web/src/app/(authenticated)/kebersihan-kamar/periode/page.tsx). Tombol pengelolaan pada workspace mengikuti `canManage` dari API; pada navigasi sidebar, `SUPERADMIN` juga memiliki entri **Kebersihan Kamar** (`/kebersihan-kamar/periode`) di grup **Senior Resident**. Ini bukan klaim bahwa setiap SR atau setiap pemilik URL berhak mengelola periode; backend tetap menentukan izin dan cakupan gedung. `canManagePeriods` menerima KADEP Adaptif, SUPERADMIN sah, atau identitas operasional dengan grant aktif `CLEAN_DORM_PERIOD_MANAGE`. `hasCleanDormPeriodGrant` memeriksa grant yang belum dicabut; provisioning melalui katalog/API/UI Identity belum tersedia (PM-04/CF-03). Target yang disetujui adalah integrasi grant/revoke teraudit, tanpa mengarang eligibility penerima/penerbit sebelum ditetapkan.

## 3. CD-01 — Memilih periode dan kamar

Sumber: [CleanDormWorkspace](../../../apps/web/src/features/clean-dorm/workspace.tsx).

1. SR masuk dari menu Kebersihan Kamar; frontend memuat workspace pribadi, menampilkan gedung penempatan dan nama pemeriksa. Tidak ada pemilih gedung untuk berpindah inspeksi ke gedung lain.
2. Saat loading ditampilkan `Memuat data gedung…`; gagal → pesan error dan retry. Sukses tanpa periode → `Belum ada periode untuk gedung ini`, menunggu pengelola membuka periode.
3. Parameter `periode` tunggal menjadi pilihan awal. Tanpa pilihan eksplisit, frontend memilih periode pertama berstatus `OPEN`. Parameter yang tidak ditemukan tidak diam-diam diganti periode lain; tidak ada target terpilih. Jika tidak ada OPEN, pengguna memilih periode melalui dropdown.
4. Pilih periode; dropdown menampilkan nama dan status. Halaman memuat target kamar untuk kombinasi gedung dan periode, dengan loading/error/retry tersendiri.
5. Setelah target tersedia, baca jumlah diperiksa/target, persentase progres, jumlah terkirim, draf dan tersisa. Progres menggunakan `inspectedCount` respons API; jangan menyamakannya dengan jumlah final saja.
6. Kamar dikelompokkan per lantai. Tile menampilkan label serta `Belum diperiksa`/`Draf`/`Terkirim` dan dapat dibuka pada route inspeksi. Lantai tanpa kamar, inventory kosong, serta periode tanpa target memiliki pesan kosong berbeda.
7. Aksi utama memilih draf pertama untuk `Lanjutkan inspeksi`; jika tidak ada draf, memilih kamar pertama yang belum FINALIZED untuk `Catat inspeksi`. Jika semua final atau tidak ada target, aksi ini tidak ditampilkan. Status waktu tetap diperiksa lagi pada form/API.
8. Ketika belum ada periode/target terpilih, inventory gedung tampil per lantai lengkap dengan status aktif/nonaktif (`isActive`, `inactiveReason`). SR penempatan gedung dapat menginisialisasi kamar default 4 lantai (`initDefaultRooms`: Lantai 1 `101–122`, Lantai 2–4 `201–224` / `301–324` / `401–424`), menambah/mengubah nama kamar (`createRoom`, `updateRoom`), serta menonaktifkan/mengaktifkan kembali kamar melalui menu titik 3 dengan modal alasan nonaktif (default `Staf`) secara optimistic UI. Kembali dari inspeksi mempertahankan periode melalui `?periode=`; mengganti dropdown workspace sendiri hanya mengubah state komponen.

## 4. CD-02 — Membuka dan mengisi draf inspeksi

Sumber: [InspectionDraftForm dan CleanDormInspection](../../../apps/web/src/features/clean-dorm/inspection-form.tsx), [kontrak field yang diimpor UI](../../../packages/api/src/modules/clean-dorm/clean-dorm.contracts.ts).

1. Buka tile kamar. Frontend menunggu pembacaan draf pascamount untuk target tersebut; loading → form belum tampil; gagal → pesan dan retry. Kembali menuju daftar kamar periode yang sama.
2. Baca kamar, gedung, lantai, dan badge periode. `Detail inspeksi` membuka bottom sheet berisi nama SR, asal gedung, periode/jadwal dan penjelasan skala 1–5.
3. Form editable hanya jika periode `OPEN`, draf belum `finalizedAt`, dan tidak ada error akses/precondition yang memblokir. Jika di luar periode, tampil pemberitahuan pencatatan hanya dapat disimpan selama periode berlangsung. Bila juga belum ada draf, tampil `Belum ada laporan inspeksi`.
4. Pilih rating 1–5 untuk tiga bagian: Kondisi kebersihan toilet, Kondisi kebersihan kamar tidur, dan Aroma ruangan. Setiap bagian menampilkan nilai dipilih dan label Sangat Buruk/Buruk/Cukup/Baik/Sangat Baik, atau Belum dinilai.
5. Isi deskripsi opsional masing-masing bagian, maksimum 2.000 karakter. Tidak ada field kasur tersendiri pada form saat ini.
6. Jawab apakah ada konflik antar penghuni: Tidak atau Iya. Iya membutuhkan deskripsi kendala untuk final; Tidak membuat deskripsi disabled/kosong pada tampilan dan dikirim sebagai `null` saat simpan. Deskripsi dibatasi 2.000 karakter.
7. Tambah foto/video per bagian mengikuti CD-03. Pengisian belum lengkap tetap dapat disimpan sebagai draf; kelengkapan lengkap diperlukan sebelum final.
8. Nilai yang ditampilkan adalah `Nilai draf tersimpan` atau `Nilai final` dari respons server, bukan kalkulasi langsung dari rating yang baru diklik. Tanpa skor, halaman menyatakan nilai tersedia setelah ketiga penilaian disimpan.

## 5. CD-03 — Mengunggah, melihat, dan melepas lampiran

1. Pada toilet atau kamar tidur pilih `Tambah foto/video`; masing-masing wajib minimal satu lampiran siap untuk final. Lampiran aroma bersifat opsional. Maksimal dua item per bagian, termasuk item yang sedang diunggah/gagal dalam state lokal.
2. Pemilih berkas menerima JPG/JPEG, PNG, WebP, MP4, WebM dan MOV; jenis dapat diinferensikan dari ekstensi bila MIME kosong. Gambar dipersiapkan melalui utilitas unggah, kemudian ukuran payload divalidasi 1 byte sampai 10 MB; video memakai file langsung.
3. Setiap file segera mendapat tile lokal/preview dan status `Mengunggah…`. Alur aktual: minta upload intent → unggah ke URL bertanda tangan → konfirmasi complete upload → simpan mediaId/status siap pada state form. Unggah selesai belum berarti lampiran sudah terkait pada draf tersimpan.
4. Pengguna dapat melihat gambar atau menjalankan kontrol video. Bila URL preview tidak tersedia, tampil `Pratinjau tidak tersedia`.
5. Format/ukuran/unggah/konfirmasi gagal → pesan pada item tersebut. Tidak ada tombol retry file khusus; hapus item gagal lalu tambahkan kembali. File melebihi slot yang tersisa tidak dimasukkan oleh handler.
6. Ikon hapus melepas item dari daftar lokal tanpa dialog konfirmasi; perubahan daftar baru dipersistenkan saat `Simpan draf`. Aksi ini tidak membuktikan objek penyimpanan langsung dihapus.
7. Bila `attachmentsAvailable=false`, tombol tambah tidak tersedia dan tampil peringatan penyimpanan media belum dikonfigurasi. UI tetap mewajibkan media toilet/kamar untuk final; tidak ada bypass kelengkapan saat penyimpanan tidak tersedia.
8. Selama ada unggahan, aksi simpan/final dan input penilaian yang menggunakan state busy tidak dapat digunakan. Status error file sendiri tidak otomatis dihitung sebagai media siap.

**Batas penguncian kontrol:** tombol tambah/hapus media memakai `editable`, bukan `busy`. Karena itu kontrol media dapat tetap tersedia selama mutasi simpan/final berlangsung; jangan menganggap seluruh form terkunci seragam. Respons sukses simpan mengganti daftar media dari hasil server. **CF-18:** perubahan media yang dibuat setelah snapshot submit berpotensi hilang atau menjadi upload tak terpasang. Target Phase 1: kontrol dan handler tambah/hapus media harus menolak interaksi selama save/finalize pending, tanpa merusak mekanisme unggah paralel yang sah; uji perubahan terlambat dan kegagalan request.

## 6. CD-04 — Menyimpan dan melanjutkan draf

1. Setelah mengisi sebagian atau seluruh data, pilih `Simpan draf`; tidak perlu menunggu semua rating/konflik/media lengkap, tetapi harus editable dan tidak busy/conflict.
2. Frontend mengirim target, versi draf sebelumnya (atau `null` untuk baru), rating, deskripsi, konflik dan hanya mediaId berstatus siap. Tombol menjadi `Menyimpan…`.
3. Sukses mengganti state draf/deskripsi/konflik/media dengan respons tersimpan, menginvalidasi query Clean-Dorm dan menampilkan `Draf disimpan` bila tidak ada perubahan baru.
4. Keluar dan membuka kamar kembali memuat draf server. Perubahan yang hanya ada pada state form **tidak** mempunyai autosave lokal, dialog pemulihan, atau peringatan meninggalkan halaman di komponen ini. Spesifikasi pemulihan draf pada dokumen lain tidak menjadi bukti implementasi.
5. Error biasa/BAD_REQUEST ditampilkan pada halaman. CONFLICT menghentikan simpan/final dan menawarkan `Muat ulang draf`; reload memuat versi server dan me-remount form. Tidak ada merge otomatis perubahan lokal dengan versi terbaru.
6. PRECONDITION_FAILED/FORBIDDEN/UNAUTHORIZED memblokir edit dan memberi tombol reload. Jika jaringan gagal setelah permintaan, kode tidak menyediakan rekonsiliasi hasil khusus; pengguna perlu membaca ulang data sebelum menyimpulkan hasilnya.

## 7. CD-05 — Finalisasi dan membaca laporan terkirim

1. Lengkapi ketiga rating, status konflik (dan deskripsi bila Iya), minimal satu media siap toilet serta kamar tidur.
2. Simpan draf terlebih dahulu. `Kirim laporan` hanya aktif jika draf ada, editable, semua syarat lengkap, tidak ada perubahan yang belum disimpan, tidak mengunggah, dan tidak conflict. Petunjuk kekurangan serta kebutuhan menyimpan perubahan ditampilkan.
3. Pilih `Kirim laporan`; halaman membuka konfirmasi inline bahwa laporan yang dikirim tidak dapat diubah. `Batal` menutup konfirmasi dan tetap pada draf.
4. `Ya, kirim laporan` mengirim target dan versi draf. Saat `Mengirim…`, tombol aksi dikunci.
5. Sukses mengubah draf ke hasil final, menutup konfirmasi, menginvalidasi data modul, menampilkan pesan berhasil dan banner laporan terkunci. Rating, deskripsi, konflik serta media menjadi baca-saja.
6. Buka tile `Terkirim` di lain waktu untuk membaca data final yang sama. Tidak ada aksi buka revisi, hapus laporan, ekspor laporan kamar, atau penggantian pemeriksa pada frontend ini.
7. Kegagalan final memakai pesan serta pemblokiran/reload yang sama dengan CD-04; konfirmasi tidak menjadi bukti final sampai respons sukses diterima.

## 8. CD-06 — Membuat periode inspeksi

Sumber: [CleanDormManagement](../../../apps/web/src/features/clean-dorm/period-management.tsx).

1. Pengelola memilih `Kelola periode` dari workspace, atau membuka `/kebersihan-kamar/periode`. Komponen memuat akses management; `null` menampilkan tidak memiliki akses dan tidak membuka form. Query gagal menyediakan retry.
2. Isi Nama periode (wajib, maksimum 120), Mulai (WIB), Selesai (WIB), dan centang gedung yang diperiksa. Tanggal memakai input datetime-local termasuk detik, dikonversi dari WIB ke ISO saat dikirim.
3. Pilih minimal satu gedung. Backend menolak gedung nonaktif atau gedung tanpa kamar aktif; target dibuat atomik bersama periode. UI menerangkan cakupan adalah kamar aktif (`is_active = true`) pada gedung terpilih saat disimpan; kamar nonaktif otomatis dikecualikan dari target periode baru. Tidak ada pemilih kamar individual dalam form ini.
4. `Simpan periode` memvalidasi selesai harus sesudah mulai serta minimal satu gedung. Kesalahan tampil di area tanggal/gedung; permintaan tidak dikirim.
5. Data valid dikirim melalui createPeriod, tombol menunjukkan `Menyimpan…`. Sukses menginvalidasi query, mereset form ke mode tambah, dan menampilkan toast `Periode disimpan`.
6. Daftar kanan/bawah menampilkan nama, badge status, jadwal dan `Ubah`. Jika belum ada periode, tampil empty state. Tidak ada tombol publish/open/close manual; UI menampilkan status dari API berdasarkan waktu database (UPCOMING sebelum mulai, OPEN mulai inklusif sampai akhir eksklusif, ENDED sejak waktu akhir).

## 9. CD-07 — Mengubah periode

1. Pilih `Ubah` pada daftar; form diisi nama dan jadwal periode, fokus diarahkan ke nama, judul berubah `Ubah periode`.
2. Gedung tidak dapat diganti dalam mode edit; hanya nama/jadwal dikirim bersama periodId dan versi. `Batal` mengembalikan mode tambah dan membersihkan feedback.
3. `Simpan periode` menjalankan validasi waktu yang sama, lalu update. Sukses mereset form dan memperbarui daftar; error BAD_REQUEST/CONFLICT/NOT_FOUND memakai pesan server, lainnya pesan query.
4. Pada CONFLICT daftar management dimuat ulang; tidak ada merge otomatis. Input edit tetap mengacu state yang dibuka sampai pengguna memilih ulang/membatalkan. Tombol edit dan Batal mengikuti pending; jangan mengasumsikan seluruh field form dikunci karena hanya tombol memakai loading.
5. Tidak ada aksi hapus periode, penerbitan permission pengelola melalui form ini, atau flow ekspor pada halaman ini. Pengelolaan inventaris lantai/kamar gedung dilakukan oleh SR melalui workspace `/kebersihan-kamar`. Kebutuhan lain tetap mengikuti dokumen foundation dan keputusan produk terpisah.

## 10. Batas verifikasi

Semua flow di atas ditelusuri dari kode frontend dan kontrak yang diimpor langsung oleh UI. Tidak dilakukan unggahan, simpan/finalisasi, pembuatan periode, pengecekan kredensial, browser, atau pengujian database. Ringkasan agregat Clean-Dorm di dashboard Ditmawa hanya menghitung inspeksi finalized dan tidak membawa nomor kamar, identitas pemeriksa, media atau catatan konflik. Ini merupakan flow baca terpisah pada [PRD Ditmawa](../dashboard/ditmawa-prd.md).

## 11. Phase 0 — Baseline rekonsiliasi dan target audit kode

- **PM-01–03:** Plus Jakarta Sans, shell 1200px, token Design System v2 (bottom sheet 24px). Ini target konsistensi bersama, bukan klaim seluruh computed style sudah diuji.
- **PM-04 / CF-03 (High):** pertahankan KADEP Adaptif, SUPERADMIN sah dan grant aktif `CLEAN_DORM_PERIOD_MANAGE`. Bukti: `packages/api/src/modules/clean-dorm/clean-dorm.service.ts:44–64`, `identity/identity.public.ts:173–190`, `identity/permission-catalog.ts:7–10`. Katalog Identity sekarang hanya memuat dua permission manual HCO; belum ada alur provisioning/pencabutan grant Clean-Dorm dalam aplikasi. Tetapkan eligibility dan issuer yang sah, pastikan revoke berlaku pada request berikutnya, audit grant/revoke, dan uji akses negatif. Grant pengelolaan periode bukan hak menjadi pemeriksa.
- **CF-19 (High, cakupan administratif):** SYSTEM_ADMIN sudah dapat mengelola periode melalui `/kebersihan-kamar/periode`, tetapi workspace inventory/inspeksi dan `requireInspector` masih khusus SR dengan gedung penempatan. Target kebijakan full administrative access: admin dapat membaca laporan dan mengelola inventory lintas gedung lewat konteks gedung eksplisit dan jalur administratif teraudit. Jangan membuat assignment SR palsu, menulis inspeksi seolah SR, mengubah laporan final, atau menambah fitur revisi/penghapusan yang belum disetujui. Validasi cakupan akses administratif detail pada Phase 1; operasi pribadi SR tetap assignment-scoped.
- **CF-18 (Medium):** gap kontrol media saat mutasi, dijelaskan di CD-03. Bukti `inspection-form.tsx:529–605`.
- **Inventory dan inspeksi:** pertahankan ID FR-CLEAN-001, FR-CLEAN-003–010, FR-CLEAN-011–019 dari foundation sesuai status aslinya (FR-CLEAN-002 removed; FR-CLEAN-018 deferred). Draft parsial memakai versi dan ownership; finalisasi memerlukan tiga rating, status konflik, deskripsi bila ada konflik, serta minimal satu lampiran toilet dan kamar tidur. Skor dan status laporan berasal dari backend. Tidak ada auto-restore, purge, ekspor, atau reopen final baru yang disahkan oleh rekonsiliasi ini.
- `foundation.md`, `inspection-drafts.md`, `implementation.md` dan `local-uat.md` tetap referensi historis/teknis; akan diselaraskan pada P0.3. Tidak ada pengujian runtime baru, upload R2, migrasi, atau perubahan kode.
