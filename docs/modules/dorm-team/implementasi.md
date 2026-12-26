# Implementasi: Dorm Team

Status: selesai dan dipakai layar 3.0.0. Kebutuhannya ada di [PRD](prd.md).

## Cara kerja

- `packages/api/src/modules/dt/dt.service.ts` mengurus keanggotaan. Semua perubahan status lewat satu fungsi yang mengunci baris, memeriksa status awal, dan menulis riwayat.
- `packages/api/src/application/dt/` menambahkan partisipasi kegiatan, karena datanya milik modul absensi. Router-nya di `packages/api/src/transport/dt.router.ts`.
- Skor dihitung saat dibaca oleh `application/dt/scores.ts` dari undangan dan catatan kehadiran, dengan aturan di `dt-score.ts`. Asas dan poin disimpan di kolom `dt_asas` dan `dt_points` tabel `events`.
- Asas dan poin diisi di kartu "Poin Dorm Team" pada halaman kegiatan (`skor.tsx`), setelah kegiatannya disimpan sebagai draf atau diterbitkan. Formulir buat kegiatan tidak menanyakannya.
- Cakupan hak dibaca dari database di setiap permintaan (`readDtMemberScope` di modul identitas): semua gedung, gedung sendiri, atau tidak ada. Gedung keanggotaan diperiksa setelah barisnya dikunci.
- Akun dan sandi sementara dibuat lewat pintu publik modul [identitas](../identitas/implementasi.md).
- Saat DT masuk, `packages/auth/src/sr-access.ts` membaca keanggotaan untuk memastikan masa tugasnya masih berlaku.

## Keputusan teknis

- "Habis" dihitung oleh `dtState`, tidak disimpan, sehingga tidak ada tugas berkala yang bisa terlambat.
- Pembacaan `dt_memberships` oleh `packages/auth` adalah satu-satunya pengecualian batas modul, dicatat di [ADR 0006](../../decisions/0006-modular-monolith.md).
- Penugasan gedung disimpan sebagai riwayat tersendiri: yang lama ditutup, yang baru dibuka.
- Gedung yang diubah dari layar akun hanya ikut pindah pada keanggotaan calon atau aktif. Riwayat yang sudah ditolak, berakhir, atau diarsipkan tidak disentuh.
- Aktivasi memeriksa ulang gedung calon, karena gedungnya bisa dinonaktifkan setelah pendaftaran.
- Skor tidak disimpan. Asas atau poin yang diisi belakangan langsung ikut terhitung, dan perubahannya tercatat di `event_audit_logs`, kecuali pada draf supaya draf tetap bisa dihapus.

## Keterbatasan

- Email sandi sementara tidak dikirim otomatis. Pengelola menyampaikannya sendiri.
- Di layar, `dtMemberScope` dari sesi menjadi hak `dt.members` (gedung sendiri) dan `dt.manage` (semua gedung). SR gedung tidak melihat tombol Perpanjang dan Arsipkan, filter gedung, atau pilihan pindah gedung.
- Kegiatan khusus DT dikelola di modul [kegiatan](../kegiatan-absensi/prd.md), bukan di sini.
- Di Kelola DT, peringkat yang dilihat SR gedung hanya dihitung di antara DT gedungnya. Peringkat semua gedung ada di `/leaderboard`.
- `dt.leaderboard` tidak mengirim id anggota maupun daftar kegiatannya, karena terbuka untuk semua SR dan DT.
- Peran panitia dibaca dari undangan kepanitiaan. DT yang membantu di luar kepanitiaan tercatat sebagai peserta.
- Triwulan masa jabatan SR yang sudah lewat belum bisa dibuka.

## Mengubah dan menguji

- Jalankan tesnya langsung:

  ```bash
  bun --no-env-file test packages/api/src/modules/dt
  ```

<!-- OTOMATIS:MULAI -->
## Isi kode

Diisi `pnpm run context`. Jangan disunting tangan.

### Halaman

- `/dt`
- `/dt/[id]`
- `/leaderboard`

### Prosedur tRPC

| Router | Membaca | Mengubah |
| --- | --- | --- |
| `dt` | `list`, `mine`, `scores`, `myScore`, `leaderboard` | `setEventScore`, `save`, `activate`, `reject`, `assign`, `extend`, `resetPassword`, `end`, `archive` |

### Tabel database

`dt_memberships`, `dt_assignment_histories`, `dt_audits`

### Kode galat

| Kode dari server | Kalimat di layar |
| --- | --- |
| `DT_GEDUNG_NONAKTIF` | Gedung calon ini sudah nonaktif. Ganti gedungnya dulu. |
| `DT_MASA_LEWAT` | Tanggal akhirnya sudah lewat. Ubah datanya dulu. |
| `DT_SKOR_TANPA_DT` | Kegiatan ini tidak mengundang Dorm Team. |
| `DT_SUDAH_ADA` | NIM ini sudah terdaftar di Dorm Team dan belum berakhir. |
| `GEDUNG_TIDAK_ADA` | Gedungnya nggak ketemu. Muat ulang halaman, ya. |
| `INVALID_PERIOD_DATES` | Tanggal selesai tidak boleh sebelum tanggal mulai. |
| `LAPORAN_BERUBAH` | Ada yang baru mengubah datanya. Muat ulang, lalu coba lagi, ya. |
| `LAPORAN_BUKAN_HAK` | Akunmu belum punya akses untuk ini. |
| `LAPORAN_TIDAK_ADA` | Datanya nggak ketemu atau sudah dihapus. Muat ulang halaman, ya. |
| `PERIOD_MUST_EXTEND` | Pilih tanggal setelah masa sekarang berakhir. |

### Berkas dan isinya

**`apps/web/src/features/dt`**

| Berkas | Yang diekspor |
| --- | --- |
| `halaman-dt.tsx` | `HalamanDt` |
| `halaman-leaderboard.tsx` | `HalamanLeaderboard` |
| `lembar.tsx` | `FormulirCalon`, `LembarTugas`, `LembarPerpanjang` |
| `public.ts` | meneruskan ekspor atau tipe saja |
| `skor.tsx` | `DAFTAR_ASAS`, `namaTriwulan`, `RincianSkor`, `KartuPoinDt` |

**`packages/api/src/application/dt`**

| Berkas | Yang diekspor |
| --- | --- |
| `index.ts` | `listMembersWithParticipation`, `ownMembershipWithParticipation` |
| `scores.ts` | `listMemberScores`, `readLeaderboard`, `ownScore`, `setEventScore` |

**`packages/api/src/modules/dt`**

| Berkas | Yang diekspor |
| --- | --- |
| `dt-directory.ts` | `readActiveDtDirectory`, `getAllDtUserIds`, `countCandidates` |
| `dt-score.ts` | `scoreAttendance`, `rankScores` |
| `dt.contracts.ts` | `dtState`, `dtAsasSchema`, `setEventScoreSchema`, `scoreQuarterSchema`, `leaderboardSchema`, `memberIdSchema`, `memberReasonSchema`, `saveCandidateSchema`, dan 2 lagi |
| `dt.public.ts` | `getActiveDtDirectory`, `getActiveDtCandidate` |
| `dt.service.ts` | `listMembers`, `listLeaderboardMembers`, `ownMembership`, `readMemberBuildings`, `saveCandidate`, `activateMember`, `rejectCandidate`, `assignMember`, dan 5 lagi |

**`packages/api/src/transport`**

| Berkas | Yang diekspor |
| --- | --- |
| `dt.router.ts` | `dtRouter` |

### Tes

- `packages/api/src/modules/dt/dt-score.test.ts`
- `packages/api/src/modules/dt/dt.test.ts`
- `packages/api/src/modules/dt/tests/integration/dt-access.integration.test.ts`
- `packages/api/src/modules/dt/tests/integration/dt-score.integration.test.ts`
- `packages/api/src/modules/dt/tests/integration/dt.integration.test.ts`
<!-- OTOMATIS:SELESAI -->
