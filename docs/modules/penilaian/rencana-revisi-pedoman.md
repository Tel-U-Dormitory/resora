# Rencana Implementasi Revisi Pedoman Penilaian

**Tanggal:** 22 Desember 2026 · **Basis kode:** `redesign` @ `5e4eb4f`
**Aturan:** [`pedoman-penilaian-by-hco.md`](./pedoman-penilaian-by-hco.md) (revisi 22 Des 2026) dan amandemen A-11.
**Status:** Tahap 1–5 terimplementasi di working tree (22 Des 2026), belum dirilis. Tahap 6 masih rencana. Migrasi Tahap 3 (`20261222034518_flexible_gform_scores`), Tahap 4 (`20261222040101_committee_position_bonus`), dan Tahap 5 (`20261222042713_scheduled_period_lock`) sudah diterapkan ke `resora-dev` (22 Des 2026, `pnpm db:migrate dev`); belum ke produksi.

## Selisih kode sebelum Tahap 1

| Aturan | Kode sekarang | Perlu |
|---|---|---|
| Komunikasi mengganti Sikap | Kolom dan field `attitude`, label "Sikap" di UI | Ganti label dan field |
| Soal fleksibel, skala 100 | 20/10 soal dikunci di `forms.contracts.ts`, impor, Sheets, dan CHECK database; total mentah disimpan | Longgarkan validasi dan normalkan skor |
| Bonus jabatan | Tidak ada | Kolom baru, perhitungan, layar |
| Transaksi poin dihapus | Service, router, kontrak, dan tampilan rekap masih ada; tidak ada layar pengajuan | Hapus |
| Sidak bawaan 10, dapat diatur | `sidakMaxPoints` tersimpan per periode, tetapi hanya dipakai fallback; event RESORA tetap 10 | Pakai di perhitungan utama dan sediakan input |
| Toleransi 15 menit | Sudah sesuai | Tidak ada |
| Koreksi kehadiran dan poin manual | Koreksi waktu hadir dan izin sudah ada; ubah poin langsung belum | Tambah koreksi poin |
| Akses hanya anggota HCO | `eligibleForEvaluationSetupGrant` menerima SR departemen mana pun | Persempit |
| Revisi hanya Kadep HCO/Superadmin | `openEvaluationRevision` juga menerima pemegang akses | Persempit |
| Finalisasi otomatis H+7 | Manual, dan ditolak jika data belum lengkap | Job terjadwal dan snapshot parsial |
| Kategori event dipilih saat dibuat | Diturunkan dari kata kunci atau diatur di Kelola | Tambah pilihan di form kegiatan |

## Urutan kerja

Tiap tahap satu PR, dengan migrasi yang hanya menambah atau melonggarkan sampai Tahap 6.

### Tahap 1 — Hapus transaksi poin dan persempit akses (selesai)
- Hapus prosedur, service, kontrak, dan tampilan transaksi poin. **Tabelnya dibiarkan dulu.** Fallback kehadiran di `penilaian-points.service.ts` tetap dipertahankan.
- Batasi hak konfigurasi ke anggota HCO; batasi revisi ke Kadep HCO dan Superadmin.
- **Selesai bila:** tes otorisasi menolak SR non-HCO dan menolak pemegang akses yang membuka revisi. Hak lama milik SR non-HCO tidak lagi berlaku.
- Kolom `net_adjustment_points` pada snapshot diisi 0 sampai dibuang di Tahap 6.
- Bukti 22 Des 2026: tes unit dan integrasi penilaian/izin lulus; e2e lokal membuktikan SR non-HCO ditolak sebagai penerima hak, dan pemegang hak ditolak membuka revisi. Hak lama SR non-HCO diuji tidak berlaku pada tes integrasi.

### Tahap 2 — Komunikasi dan Sidak (selesai)
- Ganti label dan field `attitude` di API, UI, ekspor, draf tersimpan, dan tes.
- Pakai `sidakMaxPoints` pada perhitungan kehadiran utama dan tambahkan inputnya di Kelola.
- **Hasil cek 22 Des 2026 (baca saja):** produksi belum memiliki nilai event maupun departemen, jadi label Sikap lama tidak perlu dipertahankan.
- Kolom database tetap bernama `attitude`; hanya field dan label yang berganti, sehingga tidak ada migrasi. Draf lama di perangkat memakai nilai awal 85 untuk Komunikasi.
- Satu batas Sidak dipakai di rekap, halaman Poin kehadiran, CSV, Beranda, dan dashboard Ditmawa. Kegiatan memakai periode yang memuat tanggalnya. Mengubah batas ikut menskalakan kehadiran cadangan Sidak pada periode itu.
- **Sebelum rilis:** periode "penilaian" di produksi memiliki `sidak_max_points = 100`. Pastikan angkanya, karena setelah rilis setiap Sidak di periode itu bernilai maksimal 100 poin.

### Tahap 3 — Formulir fleksibel (selesai)
- Terima jumlah soal sesuai formulir. Simpan jumlah jawaban mentah dan skor skala 100.
- Longgarkan CHECK `evaluation_gform_responses_score_valid`, termasuk jalur impor dan Google Sheets.
- Skor SR+Maba lama dengan 20 soal tidak berubah. Skor eksternal lama (maksimum 50) perlu dikonversi ke skala 100.
- **Selesai bila:** formulir 10, 15, 18, dan 20 soal tersimpan, dan 72 dari 18 soal menghasilkan 80.
- `total_score` tetap jumlah mentah. `normalized_score` dihitung database dari jawaban, jadi baris lama ikut terisi dan keduanya tidak bisa berbeda.
- CHECK menerima 1–40 jawaban. Migrasi juga mengalikan dua rata-rata eksternal pada snapshot lama (selalu 10 soal); nilai total tidak berubah.
- Formulir tertaut perlu minimal satu soal skala dan semuanya wajib. Impor membawa `questionCount` dan membaca `q1..qN` dari header; baris dengan jawaban kosong ditolak, bukan dihitung sebagai formulir yang lebih pendek.
- **Hasil cek 22 Des 2026 (baca saja):** produksi belum memiliki respons, formulir, maupun snapshot.
- **Urutan rilis:** terapkan migrasi sebelum kode baru, karena rekap membaca `normalized_score`.
- Bukti: tes integrasi menyimpan formulir 10, 15, 18, dan 20 soal (84, 80, 80, 85); migrasi diuji pada data lama (85 tetap 85, eksternal 42 menjadi 84); e2e formulir publik 18 soal menghasilkan 80/100 dan 40 poin berbobot.

### Tahap 4 — Bonus jabatan dan kategori event
- Simpan bonus PIC di `committees` dan bonus Kadiv di `committee_divisions`, terisi dari nilai bawaan pedoman §8.1.
- Tambah pilihan kategori di form kegiatan; bonus mengikuti kategori event utama.
- Tambahkan bonus ke total, rekap, ekspor, cetak, dan snapshot. Simpan rinciannya per kepanitiaan.
- **Keputusan implementasi (22 Des 2026):**
  - Bonus disimpan sebagai pengganti (`null` = ikut bawaan kategori, angka = diatur HCO).
  - Event utama ditandai di `events.is_committee_main_event`, satu per kepanitiaan. HCO memilihnya sendiri di halaman kepanitiaan (diputuskan 22 Des 2026); tidak ada yang otomatis. Selama belum dipilih, bonus tidak dihitung dan rekap menampilkan peringatan bila kegiatannya sudah selesai.
  - Pilihan kategori kegiatan: Tahunan, Bulanan, Mingguan, atau "Rapat atau briefing (tidak dinilai)".
  - Event dianggap batal bila tidak pernah ditutup atau ditutup sebelum waktu mulai. Mengarsipkan event tidak membatalkannya.
  - Penerima bonus dibaca dari susunan panitia saat rekap dihitung, dan dibekukan di snapshot saat periode dikunci.
  - PIC atau Kadiv tidak dapat mengubah bonusnya sendiri, kategori, maupun event utama kepanitiaannya.
- **Selesai bila:** contoh pedoman §10.2 menghasilkan 163,5; event batal tidak memberi bonus; bonus tidak ganda jika kepanitiaan punya beberapa sesi.

### Tahap 5 — Koreksi poin dan finalisasi otomatis (selesai)
- Tambah koreksi poin kehadiran per kegiatan: alasan wajib, tercatat, bukan milik sendiri, ditolak saat periode terkunci. Status kehadiran juga harus ditolak saat terkunci.
- Longgarkan kolom nilai di `evaluation_result_snapshots` agar boleh kosong, dan `finalized_by_user_id` agar kosong berarti sistem.
- Tambah job di server dengan pola `reconcileEventSessions`: idempoten, mengunci baris periode, dan aman jika ada dua server berjalan.
- Kirim pengingat sebelum penguncian, dan sediakan pengaturan jadwal di Kelola.
- **Selesai bila:** periode lewat H+7 terkunci sekali saja; data kurang tampil "Belum lengkap" tanpa total resmi; revisi membuat versi baru.
- **Keputusan implementasi (22 Des 2026):**
  - Jadwal disimpan per periode di `evaluation_periods.lock_schedule`: bawaan kunci H+7, pengingat H+3 dan H+6. Penilai mendapat H+7 penuh; penguncian terjadi pukul 00.00 WIB hari berikutnya.
  - Pengingat berupa pengumuman RESORA yang terlihat semua pengguna, berisi jumlah penilai yang belum selesai tanpa nama. Bila semua sudah mengisi, pengingat tidak dikirim. Pengingat yang terlewat saat server mati tidak ditumpuk.
  - Periode yang sudah berakhir saat migrasi dijalankan tidak dikunci otomatis; HCO menguncinya sendiri atau menyalakan jadwalnya.
  - Revisi tidak pernah dikunci otomatis. Mengunci manual dengan data belum lengkap hanya boleh setelah periode berakhir atau saat revisi, dan harus dicentang.
  - Setelah periode aktif terkunci dan berakhir, triwulan yang memuat hari ini otomatis menjadi periode aktif.
  - Koreksi poin disimpan di `attendance_adjustments` (hanya bisa ditambah). Poin tidak boleh melebihi batas kegiatan dan bisa dikembalikan ke aturan. Perubahan izin oleh HCO tercatat di tabel yang sama.
  - Saat terkunci, koreksi poin, status hadir, tinjauan izin, dan klasifikasi kegiatan ditolak. Check-in dan pengajuan izin oleh SR tidak ikut ditolak.
- Bukti: tes integrasi menjalankan dua proses bersamaan dan periode terkunci satu kali, pengingat terkirim satu kali per jadwal, SR tanpa data lengkap tidak punya total, dan revisi menjadi versi 2 dengan versi 1 utuh. Migrasi diuji pada data lama. E2e lokal desktop dan HP lulus.

### Perbaikan setelah audit (22 Des 2026, selesai di lokal)
- **Hak dan identitas:** kehadiran cadangan butuh hak koreksi kehadiran dan tidak bisa untuk diri sendiri. Komentar, respons formulir, impor, dan audit yang menyangkut diri sendiri tidak membuka identitas penilai. Pembaca di luar HCO tidak melihat penilai asli pada audit nilai manual.
- **Event batal** (ditutup sebelum waktu mulai) tidak dinilai, tidak memberi poin, dan tidak membuat SR "Belum lengkap", walau sudah berkategori.
- **Periode tanpa tanggal** dianggap sepanjang masa jabatannya. Bila sudah terkunci, periode itu memberi jalan kepada triwulan yang sedang berjalan. Kuncinya juga tidak menahan koreksi kehadiran dan bonus pada tanggal yang sudah tercakup periode bertanggal; status periode bertanggal itulah yang berlaku. Tanggal periode tidak bisa dikosongkan.
- **Lengkapi nilai yang kosong** (Kelola › Kunci) dan **Komentar penilaian** (Kelola › Komentar) tersedia. Komentar langsung tampil anonim; HCO menyembunyikan yang melanggar.
- **Delegasi:** KADEP HCO dapat memberi hak koreksi kehadiran dan pengaturan penilaian. Hak nilai manual tetap diberikan Superadmin.
- **Responden KKA dan Help Desk** tersedia di formulir, impor CSV, dan Google Sheets, dengan aturan yang sama seperti ASUS/Ditmawa. Migrasi `20261222063310_external_form_respondents` sudah dijalankan di `resora-dev` (22 Des 2026), belum di produksi.

### Tahap 6 — Hapus tabel transaksi poin
- **Butuh izin terpisah.** Cek jumlah baris, ekspor bila ada isinya, baru hapus. Tidak dapat dibatalkan.

## Verifikasi tiap tahap
Tes unit dan integrasi di database lokal, typecheck, lint, lalu pemeriksaan browser dengan data sintetis untuk perubahan tampilan. Migrasi database remote selalu butuh izin tersendiri.

## Yang masih terbuka
1. ~~Waktu dan kanal pengingat~~ Disetujui PM 22 Des 2026: H+3 dan H+6 lewat pengumuman RESORA yang terlihat semua pengguna.
2. Nama penyetuju revisi di HCO, untuk dicantumkan di pedoman.
