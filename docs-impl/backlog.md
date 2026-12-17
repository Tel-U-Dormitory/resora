# Backlog Backend — Temuan Implementasi Frontend

Daftar fitur/prosedur yang dibutuhkan layar pada rencana namun **belum tersedia di backend** (`RESORA-NEW/packages/api`). Di UI, seluruh item di bawah ditampilkan secara jujur sebagai **belum tersedia** tanpa mock yang mengaburkan.

## Modul Absensi & Scan QR (Fase 5)

| ID Backlog | Layar Terdampak | Keterangan Kekurangan Backend | Perlakuan UI Saat Ini |
|---|---|---|---|
| **B-8** | `ABS-01` (`/scan`) | Kode cadangan 5 karakter berputar setiap 30 detik (pola EISD) belum memiliki prosedur tRPC. Prosedur `attendance.checkIn` saat ini hanya menerima `qrToken` penuh. | Tab **Kode manual** menerima token QR penuh ke `attendance.checkIn`, disertai catatan eksplisit bahwa kode pendek 5 karakter belum tersedia di backend. |
| **B-1, B-2, B-3** | `ABS-01` (`/scan`), `/daftar/[token]`, `/tiket/[kode]` | Pendaftaran publik peserta eksternal tanpa login (`B-1`), penerbitan & pemindaian QR personal peserta oleh seluruh SR aktif (`B-2`), serta pembaruan kebijakan pendaftaran (`B-3`) belum ada di backend. | Segmen **Peserta luar** di `/scan` menampilkan `EmptyState` jujur bahwa pemindaian QR peserta eksternal menunggu dukungan backend (`B-1`..`B-3`). |
| **Gap DT-Izin** | `ABS-05` (`/kegiatan/[id]/izin`), `ABS-06` (`/kegiatan?segmen=riwayat`) | `attendance.submitExcuseRequest`, `excuseUploadIntent`, `completeExcuseUpload`, dan `listMyExcuseRequests` di backend terkunci ke `canAccessPersonalSr` (khusus SR; `DT` ditolak `SR_ACCESS_REQUIRED`), berbeda dengan `fitur-absensi-scan-qr.md` yang mencantumkan `SR, DT`. | Untuk akun tanpa izin `excuse.submit` (DT), halaman `/kegiatan/[id]/izin` dan tab izin di Riwayat menampilkan informasi jujur bahwa pengajuan izin khusus DT belum dibuka di backend. |
| **Gap Offline-Queue** | `ABS-01` (`/scan`) | Tidak ada antrean check-in offline maupun penyimpanan token tertunda di backend (`fitur-absensi-scan-qr.md:30`). | Saat koneksi terputus, tampil pesan jelas untuk memeriksa jaringan lalu mencoba lagi tanpa antrean palsu. |
