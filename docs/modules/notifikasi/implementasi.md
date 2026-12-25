# Implementasi: Notifikasi

Status: kode selesai, belum dirilis. Kebutuhannya ada di [PRD](prd.md), alasannya di [ADR 0008](../../decisions/0008-push-notifications.md).

## Cara kerja

- Server mengirim lewat Web Push dengan pustaka `web-push`. Kuncinya `VAPID_PUBLIC_KEY` dan `VAPID_PRIVATE_KEY`; tanpa keduanya fitur ini mati sendiri dan bagian lain tetap jalan.
- Isi dan penerima tiap notifikasi disusun di `packages/api/src/application/notifications.ts`. `apps/server/src/index.ts` menjalankannya berkala: kabar 15 detik, kegiatan 1 menit, tugas dan sorotan 10 menit. Pengingat tugas baru cukup ditambahkan sebagai satu aturan di `DAILY`.
- Perangkat terikat ke baris sesi di `push_subscriptions`. Sesi dihapus berarti perangkatnya ikut terhapus.
- `push_deliveries` mencatat pasangan orang dan kabar **sebelum** dikirim, jadi dua server pun tidak mengirim ganda. Bila gagal sementara, catatannya dilepas supaya dicoba lagi.
- `apps/web/public/pekerja.js` menerima push. Bila RESORA sedang dilihat, isinya diserahkan ke aplikasi (`apps/web/src/components/notifikasi.tsx`); bila tidak, tampil sebagai notifikasi perangkat.
- Tautan di isi kabar dikenali dengan `linkifyjs`. Nama tombolnya, misalnya "Buka Spreadsheet", ditentukan `linkLabel` di `notification.contracts.ts`.
- Pilihan nyala dan topik disimpan di perangkat per akun (`apps/web/src/lib/notifikasi.ts`), lalu topik yang dibisukan dikirim ke server saat mendaftar.
- Kartu pengenalan (`notifikasi`) dan coach mark di Profil ada di `apps/web/src/lib/whats-new.tsx`.
- Nada, ikon Galih, spanduk, dan lencana ada di `apps/web/public/assets/notif`.

## Keputusan teknis

- Alamat push hanya diterima dari layanan peramban yang dikenal, supaya server tidak bisa disuruh memanggil alamat sembarangan.
- Hak akun dibaca ulang tepat sebelum mengirim, karena akun bisa nonaktif atau berganti peran sejak perangkat didaftarkan.
- Kabar tidak memakai spanduk Galih: di Android, gambar menggantikan teks panjang saat notifikasi ditarik. Spanduk hanya untuk kegiatan dan tugas yang teksnya pendek.
- Isi dipotong agar muat 3.800 bita, karena layanan push menolak lebih dari 4 KB.
- Safari mencabut izin bila push tidak menampilkan notifikasi, jadi di sana notifikasi perangkat selalu tampil.

## Keterbatasan

- **Nada sendiri tidak bisa dipasang dari web saat RESORA ditutup.** Bunyinya mengikuti HP. Nada RESORA berbunyi bila aplikasinya terbuka. Di Android, pengguna bisa mengunduh nadanya dan memilihnya di pengaturan notifikasi. iPhone selalu memakai nada bawaan.
- iPhone dan iPad perlu iOS 16.4 ke atas dan RESORA dipasang ke Layar Utama. Di sana Galih, spanduk, dan tombol tautan tidak tampil; ketuk notifikasinya, lalu tekan tautan di halaman kabar.
- Alamat di dalam teks notifikasi tidak bisa ditekan langsung, karena itu dibuatkan tombol.
- Pendaftaran pertama di profil peramban baru bisa makan belasan detik, menunggu layanan push peramban.
- Pengiriman berkala hanya jalan di server yang terus menyala, tidak di Vercel.
- Belum dicoba di HP fisik. Pengiriman sungguhan baru diuji dengan Chrome di komputer.

## Angka di ikon aplikasi

Badging API (`lib/angka-ikon.ts`). Bekerja di iPhone (PWA terpasang, notifikasi diizinkan) serta Chrome dan Edge di Windows dan Mac. Android dan Linux tidak mendukungnya dari web, jadi tetap mengikuti titik bawaan perangkat.

- Saat RESORA terbuka: jumlah broadcast dan pengumuman sistem yang belum dibaca, sama dengan titik di dalam aplikasi (paling banyak 20 per jenis). Hilang setelah dibaca.
- Saat tertutup atau di belakang: service worker mengisinya dengan jumlah notifikasi yang masih ada di baki, karena tanda baca tersimpan di `localStorage` yang tidak bisa dibacanya.
- Halaman masuk menghapusnya.


## Mengubah dan menguji

- `pnpm run test:notification`. Tes integrasinya butuh `RESORA_API_TEST_DB_URL`.
- Service worker mati di `pnpm run dev`. Coba lewat build produksi di `localhost` atau alamat HTTPS, lalu ketuk **Coba kirim** di Profil.

<!-- OTOMATIS:MULAI -->
## Isi kode

Diisi `pnpm run context`. Jangan disunting tangan.

### Halaman


### Prosedur tRPC

| Router | Membaca | Mengubah |
| --- | --- | --- |
| `notification` | `publicKey` | `subscribe`, `unsubscribe`, `test`, `seen` |

### Tabel database

`push_subscriptions`, `push_deliveries`

### Kode galat

| Kode dari server | Kalimat di layar |
| --- | --- |
| `NOTIFIKASI_BELUM_SIAP` | Notifikasinya belum disiapkan di server. |

### Berkas dan isinya

**`apps/web/src/components`**

| Berkas | Yang diekspor |
| --- | --- |
| `notifikasi.tsx` | `useNotifikasiAplikasi`, `useTawaranNotifikasi`, `KartuNotifikasi` |

**`apps/web/src/lib`**

| Berkas | Yang diekspor |
| --- | --- |
| `nada.ts` | `NADA`, `nadaNyala`, `aturNada`, `siapkanNada`, `bunyikanNada` |
| `notifikasi.ts` | `bacaPilihan`, `usePilihanNotifikasi`, `kesiapan`, `nyalakanNotifikasi`, `matikanNotifikasi`, `aturTopik`, `segarkanNotifikasi`, `lepaskanSebelumKeluar`, dan 3 lagi |

**`packages/api/src/application`**

| Berkas | Yang diekspor |
| --- | --- |
| `notifications.ts` | `notifyBroadcasts`, `notifyEvents`, `notifyPersonal` |

**`packages/api/src/modules/notification`**

| Berkas | Yang diekspor |
| --- | --- |
| `notification.contracts.ts` | `NOTIFICATION_TOPICS`, `subscribeSchema`, `endpointSchema`, `seenSchema`, `linkLabel`, `findLinks` |
| `notification.public.ts` | meneruskan ekspor atau tipe saja |
| `notification.router.ts` | `notificationRouter` |
| `notification.service.ts` | `highlightKey`, `subscribe`, `unsubscribe`, `claimDeliveries`, `releaseDelivery`, `listSubscribers`, `deliver`, `sendTest`, dan 1 lagi |
| `push-sender.ts` | `encodeMessage`, `createPushSender` |

### Tes

- `packages/api/src/modules/notification/notification.test.ts`
- `packages/api/src/modules/notification/tests/integration/notification.integration.test.ts`
<!-- OTOMATIS:SELESAI -->
