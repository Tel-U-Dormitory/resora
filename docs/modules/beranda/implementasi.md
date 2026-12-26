# Implementasi: Beranda dan Ditmawa

Status: selesai dan dipakai layar 3.0.0. Kebutuhannya ada di [PRD](prd.md).

## Cara kerja

- **Sorotan** dihitung server di `packages/api/src/modules/dashboard/highlights.ts`. Tiap kabar adalah satu aturan dengan bobot; yang terbesar tampil lebih dulu.
- **Tugas** dirangkai di web (`apps/web/src/features/dashboard/tugas.ts`) dari prosedur modul masing-masing.
- **Layanan** membaca daftar menu dari `apps/web/src/lib/rbac.ts`, sumber yang sama dengan menu samping desktop.
- **Ditmawa** memakai `packages/api/src/modules/dashboard/ditmawa-summary.ts`, yang menggabungkan angka dari pintu publik modul lain.

## Keputusan teknis

- Modul ini tidak punya tabel dan tidak membaca tabel modul lain, supaya angkanya tidak berbeda dari sumbernya.
- ID sorotan memuat versi isinya. Karena itu sorotan yang sudah ditutup muncul lagi hanya bila isinya berubah.
- Sorotan yang ditutup diingat di perangkat, bukan di server.

## Keterbatasan

- Prosedur ringkasan hanya menerima akun Ditmawa. Superadmin melihat angkanya di modul masing-masing.
- Data DT di ringkasan Ditmawa hanya menggambarkan keadaan hari ini, jadi kosong untuk periode lampau.

## Mengubah dan menguji

- Menambah sorotan berarti menambah satu fungsi di `highlights.ts`.
- Menambah menu berarti menambah satu baris di `rbac.ts`; HP dan desktop ikut berubah.
- `pnpm run test:dashboard`.

<!-- OTOMATIS:MULAI -->
## Isi kode

Diisi `pnpm run context`. Jangan disunting tangan.

### Halaman

- `/`
- `/beranda`
- `/ditmawa`
- `/layanan`
- `/pemeliharaan`

### Prosedur tRPC

| Router | Membaca | Mengubah |
| --- | --- | --- |
| `dashboard` | `highlights`, `ditmawaSummary` | tidak ada |

### Tabel database

Tidak punya tabel sendiri.

### Kode galat

| Kode dari server | Kalimat di layar |
| --- | --- |
| `LAPORAN_BUKAN_HAK` | Akunmu belum punya akses untuk ini. |

### Berkas dan isinya

**`apps/web/src/features/dashboard`**

| Berkas | Yang diekspor |
| --- | --- |
| `banner.tsx` | `susunBanner`, `Banner`, `RelBeranda` |
| `halaman-beranda.tsx` | `HalamanBeranda` |
| `halaman-ditmawa.tsx` | `HalamanDitmawa` |
| `halaman-layanan.tsx` | `HalamanLayanan` |
| `public.ts` | meneruskan ekspor atau tipe saja |
| `sorotan.tsx` | `Sorotan` |
| `tugas.ts` | meneruskan ekspor atau tipe saja |

**`packages/api/src/modules/dashboard`**

| Berkas | Yang diekspor |
| --- | --- |
| `dashboard.contracts.ts` | `ditmawaSummarySchema` |
| `dashboard.public.ts` | meneruskan ekspor atau tipe saja |
| `dashboard.router.ts` | `dashboardRouter` |
| `ditmawa-summary.ts` | `choosePeriod`, `eventState`, `readDitmawaSummary` |
| `highlights.ts` | `readHighlights` |

### Tes

- `packages/api/src/modules/dashboard/ditmawa-summary.test.ts`
- `packages/api/src/modules/dashboard/tests/integration/dashboard.integration.test.ts`
<!-- OTOMATIS:SELESAI -->
