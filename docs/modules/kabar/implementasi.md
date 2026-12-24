# Implementasi: Inbox dan pengumuman

Status: selesai dan dipakai layar 3.1.0. Kebutuhannya ada di [PRD](prd.md).

## Cara kerja

- Satu tabel dan satu router untuk dua kanal, dibedakan kolom `channel`. Hak baca dan tulis tiap kanal ada di satu daftar di `packages/api/src/modules/broadcast/broadcast.service.ts`.
- Aktif atau riwayat dihitung dari waktu berakhirnya, jadi tidak butuh tugas berkala.
- Rute `/inbox` dan `/pengumuman` memakai komponen yang sama, dengan kanal dari `apps/web/src/features/broadcast/kanal.ts`.
- Tanda belum dibaca disimpan di perangkat lewat `apps/web/src/lib/tanda-baca.ts`, dipisah per akun.
- Alamat di isi kabar dijadikan tautan dengan `linkify-react`.
- Kabar baru dikirim ke perangkat oleh [modul notifikasi](../notifikasi/implementasi.md).
- Modul penilaian menerbitkan pengingat lewat `broadcast.public.ts`.

## Keputusan teknis

- Tanda baca tidak dikirim ke server: menyimpannya berarti satu tulisan per orang per kabar, sedangkan tidak ada yang membutuhkan laporannya.
- Mengubah lama tayang selalu dihitung dari terbit pertama, supaya kabar tidak bisa diperpanjang tanpa batas.
- Isi berupa teks polos, bukan HTML.

## Keterbatasan

- Berpindah HP membuat kabar tampak belum dibaca lagi.

## Mengubah dan menguji

- `pnpm run test:broadcast`.

<!-- OTOMATIS:MULAI -->
## Isi kode

Diisi `pnpm run context`. Jangan disunting tangan.

### Halaman

- `/inbox`
- `/inbox/[id]`
- `/pengumuman`
- `/pengumuman/[id]`

### Prosedur tRPC

| Router | Membaca | Mengubah |
| --- | --- | --- |
| `broadcast` | `list` | `create`, `update`, `archive` |

### Tabel database

`broadcasts`

### Kode galat

| Kode dari server | Kalimat di layar |
| --- | --- |
| `BROADCAST_ACCESS_DENIED` | Akun ini tidak berhak mengubahnya. |
| `BROADCAST_NOT_FOUND` | Isinya tidak ditemukan atau sudah berakhir. Muat ulang halaman, ya. |

### Berkas dan isinya

**`apps/web/src/features/broadcast`**

| Berkas | Yang diekspor |
| --- | --- |
| `formulir.tsx` | `FormulirKabar` |
| `halaman.tsx` | `HalamanKabar` |
| `kabar.tsx` | `Kabar` |
| `kanal.ts` | `KANAL` |
| `public.ts` | meneruskan ekspor atau tipe saja |

**`packages/api/src/modules/broadcast`**

| Berkas | Yang diekspor |
| --- | --- |
| `broadcast.contracts.ts` | `BROADCAST_CHANNELS`, `listBroadcastsSchema`, `createBroadcastSchema`, `updateBroadcastSchema`, `broadcastIdSchema` |
| `broadcast.public.ts` | `readLatestSystemNotice`, `listFreshBroadcasts` |
| `broadcast.router.ts` | `broadcastRouter` |
| `broadcast.service.ts` | `isBroadcastActive`, `listBroadcasts`, `createBroadcast`, `updateBroadcast`, `archiveBroadcast`, `createSystemBroadcast` |

### Tes

- `packages/api/src/modules/broadcast/broadcast.test.ts`
- `packages/api/src/modules/broadcast/tests/integration/broadcast.integration.test.ts`
<!-- OTOMATIS:SELESAI -->
