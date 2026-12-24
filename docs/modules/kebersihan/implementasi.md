# Implementasi: Kebersihan kamar

Status: selesai dan dipakai layar 3.1.0. Kebutuhannya ada di [PRD](prd.md).

## Cara kerja

- `clean-dorm.service.ts` mengurus kamar dan periode, `room-report.ts` mengurus draf dan kiriman, `clean-dorm-progress.ts` menghitung kemajuan untuk Ditmawa. Ketiganya di `packages/api/src/modules/clean-dorm/`.
- Saat periode dibuat, daftar kamar tiap gedung disalin sebagai sasaran. Salinan itu menandai gedung mana yang ikut.
- Alamat kamar di layar berbentuk `KODEGEDUNG-idkamar`, supaya halaman tahu gedungnya sebelum data datang.
- Draf memakai baris yang sama dengan laporan akhirnya, hanya statusnya berbeda.

## Keputusan teknis

- Pembuatan periode diproses bergiliran lewat kunci database, sehingga dua periode yang bertumpuk tidak bisa lolos bersamaan.
- Kelengkapan diperiksa dua kali: skema masukan di server dan tombol di layar.
- Hari terakhir periode dihitung penuh sampai tengah malam WIB.

## Keterbatasan

- Gedung sebuah periode tidak bisa diganti. Bila salah, akhiri periodenya dan buat yang baru.
- Laporan yang sudah terkirim tidak bisa dibuka lagi lewat aplikasi.

## Mengubah dan menguji

- Halaman `apps/web/src/features/clean-dorm/halaman-kebersihan.tsx` adalah contoh pola yang baik untuk ditiru modul lain.
- Untuk mencoba di database lokal, ada [skrip data rekaan](../../perintah.md#operator).
- Tesnya tes integrasi dan butuh [database uji](../../perintah.md#tes-integrasi):

  ```bash
  bun --no-env-file test packages/api/src/modules/clean-dorm
  ```

<!-- OTOMATIS:MULAI -->
## Isi kode

Diisi `pnpm run context`. Jangan disunting tangan.

### Halaman

- `/kebersihan`
- `/kebersihan/[id]`

### Prosedur tRPC

| Router | Membaca | Mengubah |
| --- | --- | --- |
| `cleanDorm` | `view`, `periods`, `task` | `saveDraft`, `submit`, `saveRoom`, `setRoomActive`, `savePeriod` |

### Tabel database

`clean_dorm_floors`, `clean_dorm_rooms`, `clean_dorm_periods`, `clean_dorm_room_targets`, `clean_dorm_inspections`, `clean_dorm_media`, `clean_dorm_upload_intents`

### Kode galat

| Kode dari server | Kalimat di layar |
| --- | --- |
| `GEDUNG_BELUM_ADA_KAMAR` | Gedung ini belum punya daftar kamar. Isi kamarnya dulu, ya. |
| `GEDUNG_TIDAK_ADA` | Gedungnya nggak ketemu. Muat ulang halaman, ya. |
| `KAMAR_GEDUNG_LAIN` | Kamu hanya bisa memeriksa kamar di gedungmu. |
| `KAMAR_SUDAH_ADA` | Nomor kamar itu sudah ada di gedung ini. |
| `KAMAR_SUDAH_TERKIRIM` | Laporan kamar ini sudah dikirim. |
| `LAPORAN_BERUBAH` | Ada yang baru mengubah datanya. Muat ulang, lalu coba lagi, ya. |
| `LAPORAN_BUKAN_HAK` | Akunmu belum punya akses untuk ini. |
| `LAPORAN_TIDAK_ADA` | Datanya nggak ketemu atau sudah dihapus. Muat ulang halaman, ya. |
| `PERIODE_BENTROK` | Ada periode lain di gedung yang sama pada tanggal itu. |
| `PERIODE_TIDAK_BUKA` | Periode inspeksinya sedang tidak dibuka. |

### Berkas dan isinya

**`apps/web/src/features/clean-dorm`**

| Berkas | Yang diekspor |
| --- | --- |
| `bagian.tsx` | `STATUS`, `PERIODE`, `statusKamar`, `NILAI`, `tanggalPendek`, `IsianNilai`, `NilaiTerbaca`, `PetaKamar` |
| `halaman-kebersihan.tsx` | `HalamanKebersihan` |
| `kelola.tsx` | `DaftarPeriode`, `FormulirPeriode`, `FormulirKamar` |
| `laporan.tsx` | `LaporanKamar` |
| `public.ts` | meneruskan ekspor atau tipe saja |

**`packages/api/src/modules/clean-dorm`**

| Berkas | Yang diekspor |
| --- | --- |
| `clean-dorm-progress.ts` | `readPeriods`, `withProgress`, `readPeriodScores`, `readCleanDormTask` |
| `clean-dorm.contracts.ts` | `roomAddress`, `viewRoomsSchema`, `draftReportSchema`, `finalReportSchema`, `saveRoomSchema`, `setRoomActiveSchema`, `savePeriodSchema` |
| `clean-dorm.public.ts` | meneruskan ekspor atau tipe saja |
| `clean-dorm.router.ts` | `cleanDormRouter` |
| `clean-dorm.service.ts` | `viewRooms`, `listPeriods`, `lockOwnRoom`, `saveRoom`, `setRoomActive`, `savePeriod` |
| `room-report.ts` | `saveReport` |

### Tes

- `packages/api/src/modules/clean-dorm/tests/integration/clean-dorm.integration.test.ts`
<!-- OTOMATIS:SELESAI -->
