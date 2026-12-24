# Implementasi: Pelanggaran

Status: selesai dan dipakai layar 3.1.0. Kebutuhannya ada di [PRD](prd.md).

## Cara kerja

- `packages/api/src/modules/violations/violations.service.ts` menyimpan laporan, foto KTM, dan riwayatnya dalam satu alur. Haknya di `violations-policy.ts`.
- Orang yang dilaporkan dikenali dari NIM yang sudah dirapikan (`normalizeStudentNim`), jadi laporan berulang terkumpul di satu orang.
- `violations-oversight.ts` memberi angka ringkasan tanpa identitas untuk halaman Ditmawa.
- Rekap di layar dihitung dari daftar yang sudah dimuat (`apps/web/src/features/violations/rekap.tsx`).

## Keputusan teknis

- Foto KTM disimpan di R2 yang tertutup. Bila laporannya gagal tersimpan, fotonya dihapus lagi.
- Cara merapikan NIM harus sama dengan yang dipakai migrasi lama. Mengubahnya membuat orang yang sama terpecah menjadi dua.
- Riwayat perubahan ditulis di transaksi yang sama dengan perubahannya.

## Keterbatasan

- Tanpa pengaturan R2, laporan tidak bisa dibuat karena foto KTM wajib.
- NIM tidak dicocokkan dengan data kampus.

## Mengubah dan menguji

- Menambah jenis pelanggaran berarti mengubah `violations.contracts.ts`, label di `apps/web/src/features/violations/jenis.ts`, dan batasan di database lewat migrasi.
- Jalankan tesnya langsung:

  ```bash
  bun --no-env-file test packages/api/src/modules/violations
  ```

<!-- OTOMATIS:MULAI -->
## Isi kode

Diisi `pnpm run context`. Jangan disunting tangan.

### Halaman

- `/pelanggaran`
- `/pelanggaran/[id]`

### Prosedur tRPC

| Router | Membaca | Mengubah |
| --- | --- | --- |
| `violations` | `list`, `detail` | `create`, `update`, `remove` |

### Tabel database

`violations_reports`, `violations_audits`, `violations_upload_intents`, `violations_offenders`

### Kode galat

| Kode dari server | Kalimat di layar |
| --- | --- |
| `GEDUNG_TIDAK_ADA` | Gedungnya nggak ketemu. Muat ulang halaman, ya. |
| `LAPORAN_BUKAN_HAK` | Akunmu belum punya akses untuk ini. |
| `LAPORAN_TIDAK_ADA` | Datanya nggak ketemu atau sudah dihapus. Muat ulang halaman, ya. |

### Berkas dan isinya

**`apps/web/src/features/violations`**

| Berkas | Yang diekspor |
| --- | --- |
| `formulir.tsx` | `FormulirPelanggaran` |
| `halaman-pelanggaran.tsx` | `HalamanPelanggaran` |
| `jenis.ts` | `JENIS`, `PILIHAN_JENIS` |
| `public.ts` | meneruskan ekspor atau tipe saja |
| `rekap.tsx` | `Rekap` |

**`packages/api/src/modules/violations`**

| Berkas | Yang diekspor |
| --- | --- |
| `violations-oversight.ts` | `readViolationAggregate` |
| `violations-policy.ts` | `canReadViolations`, `canCreateViolation`, `canMutateViolation` |
| `violations.contracts.ts` | `VIOLATION_TYPES`, `normalizeStudentNim`, `createViolationSchema`, `updateViolationSchema`, `violationIdSchema`, `removeViolationSchema` |
| `violations.public.ts` | meneruskan ekspor atau tipe saja |
| `violations.router.ts` | `violationsRouter` |
| `violations.service.ts` | `listViolations`, `violationDetail`, `createViolation`, `updateViolation`, `removeViolation` |

### Tes

- `packages/api/src/modules/violations/tests/integration/violations.integration.test.ts`
- `packages/api/src/modules/violations/violations-policy.test.ts`
<!-- OTOMATIS:SELESAI -->
