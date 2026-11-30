# PRD — Modul Aspirasi Anonim (PX-02)

**Baseline sumber diperiksa:** 30 November 2026 (WIB), tab `PX-02 Aspirasi Anonim` (gid 402) pada [FR Modul Sistem](https://docs.google.com/spreadsheets/d/1oDqX5oEaxT7wscJVUJHIsRL_y6rlSXeiVOiDTx2hr2Y/edit?gid=402#gid=402) — FR-ASP-001 s.d. 021, semua berstatus *Approved* oleh PM.
**Status:** implemented dan teruji lokal (CLI + browser lokal, data sintetis). Belum UAT, belum migration ke DEV, belum rilis.

## 1. Keputusan desain (30 November 2026)

Sheet menandai beberapa aktor/kebijakan sebagai "perlu ACC". Atas arahan pengguna (30 Nov 2026) keputusan diambil berdasarkan best practice dan dicatat di sini; PM tetap dapat mengubahnya. Aturan aktor terisolasi di `packages/api/src/modules/identity/identity-policy.ts`.

| # | Topik | Keputusan | Alasan (best practice) |
| --- | --- | --- | --- |
| D1 | Pengirim (FR-ASP-001) | `canSubmitAspiration`: SR aktif dan DT aktif. Maba/penghuni lain ikut **setelah** mereka memiliki akun RESORA; tidak ada formulir publik tanpa login. | Kanal tanpa autentikasi tidak bisa dibatasi per orang (spam/serangan); login hanya dipakai untuk eligibility dan rate limit, bukan disimpan bersama aspirasi. |
| D2 | Pengelola & moderator (FR-ASP-006..011, 017..020) | `canManageAspiration`: seluruh SR aktif Departemen HCO dan `SUPERADMIN` sah. | Konsisten dengan kewenangan HCO lain; satu departemen bertanggung jawab, akses diperiksa live di server. |
| D3 | Publikasi (FR-ASP-012..015) | **Maker-checker:** penerbit harus berbeda dari orang yang terakhir menyimpan teks publik (`ASPIRATION_SELF_PUBLISH`; juga CHECK DB). Teks yang sedang terbit tidak disunting langsung: tarik → sunting → diterbitkan pengelola lain. Penarikan cukup satu orang. | Four-eyes untuk konten publik yang berisiko privasi; tindakan pengamanan (take-down) tidak boleh terhambat persetujuan kedua. |
| D4 | Kategori (FR-ASP-002) | `SARAN`, `KRITIK`, `APRESIASI`, `KELUHAN` (kode + CHECK DB). | Sesuai usulan FR. |
| D5 | Tujuan (FR-ASP-003) | Seluruh asrama (umum) atau satu gedung aktif. Pengelompokan penerima per departemen tidak dibuat. | Data gedung sudah ada; routing per departemen menambah aturan akses tanpa kebutuhan terkonfirmasi (YAGNI). |
| D6 | Status (FR-ASP-010) | `MASUK → DITINJAU → DITINDAKLANJUTI → SELESAI`, plus `DITOLAK` (spam / menyerang privasi / tidak relevan) yang dapat dikembalikan ke Ditinjau. | Status usulan FR; penolakan dapat dikoreksi. |
| D7 | Anti-spam (FR-ASP-019) | Maks. 3 aspirasi per akun per hari WIB, jeda 60 detik, konstanta di kode. Penghitung hari sebelumnya dihapus otomatis. | Proporsional tanpa mengekspos identitas; minimisasi data. UI konfigurasi ditunda sampai ada kebutuhan nyata. |
| D8 | Pembukaan identitas (FR-ASP-004) | Sistem **tidak dapat** membuka identitas pengirim, termasuk untuk penyalahgunaan. Penyalahgunaan ditangani dengan penolakan, penanda sensitif, dan rate limit. | Privacy by design: klaim anonim di UI benar secara teknis (FR-ASP-021). |
| D9 | Retensi | Aspirasi, catatan, dan riwayat disimpan selama masa operasional; tidak ada hapus permanen dari aplikasi. | Jejak audit moderasi; kebijakan purge mengikuti keputusan retensi sistem (PRD §6.4, masih TBD). |

## 2. Cakupan FR

| FR | Implementasi |
| --- | --- |
| 001, 003 | `/aspirasi` (menu "Aspirasi Anonim" untuk SR/DT). Form: jenis, tujuan, isi (10–2000 karakter). |
| 002 | Pemilih jenis 2×2 dengan ikon dan petunjuk. |
| 004, 021 | Ringkasan privasi di atas form + bottom sheet "Kebijakan privasi & moderasi"; centang persetujuan wajib (`acknowledgedPolicy: true` divalidasi server). |
| 005 | Layar konfirmasi tanpa menjanjikan tindak lanjut; tidak ada nomor/ID yang dikembalikan ke pengirim. |
| 006, 007 | `/aspirasi/kelola`: cari isi/kode, chip status, sheet filter (jenis, tujuan, rentang tanggal WIB, publikasi, sensitif), Muat lagi. |
| 008 | `/aspirasi/kelola/[id]`: detail tanpa field identitas apa pun. |
| 009, 010 | Tombol transisi status; tolak dengan alasan. Optimistic concurrency (`expectedVersion`). |
| 011 | Catatan internal (tidak pernah dikirim ke API publik). |
| 012, 013 | "Ajukan publikasi": teks publik terpisah (judul opsional) disunting dari isi asli → `CANDIDATE`; penyusun tercatat (`public_draft_by_user_id`). |
| 014, 016 | "Terbitkan" oleh pengelola lain (D3) → `PUBLISHED`. API publik `GET /api/public/aspirasi/items` dan `/taxonomy` (tanpa kredensial, cache 60 dtk) hanya mengirim `id, category, categoryLabel, title, body (teks publik), publishedAt`. |
| 015 | "Tarik dari website" dengan alasan → `WITHDRAWN`. |
| 017 | Riwayat moderasi (audit append-only); entri "Aspirasi masuk" tanpa aktor. |
| 018 | Ringkasan agregat jumlah per status dan per jenis + jumlah sensitif/terbit. |
| 019 | Lihat D7; pesan jelas untuk pengirim saat batas tercapai. |
| 020 | Penanda sensitif + catatan. Aspirasi sensitif/ditolak tidak bisa diajukan/diterbitkan (service + CHECK `aspirations_published_safe`). Yang sedang terbit harus ditarik dulu. |

Integrasi tampilan di landing page (FR-CMS-012) tetap di layanan landing page terpisah; RESORA hanya menyediakan API baca publik.

## 3. Data (tabel milik modul `aspiration`)

`aspirations`, `aspiration_notes`, `aspiration_audits`, `aspiration_submission_counters` — migration `20261130065414_aspiration_foundation`.

## 4. Desain anonimitas (sumber kebenaran untuk klaim di UI)

Setiap klaim di sheet kebijakan (`aspiration-submit.tsx` → `PolicyContent`) harus sesuai bagian ini; ubah keduanya bersamaan.

- Baris `aspirations` **tidak memiliki** kolom, foreign key, atau audit yang menunjuk akun pengirim. Audit `SUBMITTED` memiliki `actor_user_id = NULL` (dipaksa CHECK).
- `submitted_at`, `updated_at` awal dan waktu audit kiriman dibulatkan ke menit.
- Pengirim tidak menerima ID/kode aspirasi.
- Penghitung dari hari sebelumnya dihapus otomatis saat ada kiriman berikutnya.
- Anti-spam memakai `aspiration_submission_counters` dengan kunci HMAC-SHA256(secret server, user ID). Tabel ini tidak menyimpan user ID maupun ID aspirasi. Secret = secret auth server (`anonymousKeySecret` di context); rotasi secret mereset penghitung.
- **Batas yang diketahui:** operator dengan akses database *dan* secret server, atau log infrastruktur (reverse proxy) yang mencatat waktu request per sesi, secara teoretis dapat mengorelasikan waktu kiriman. Aplikasi tidak menulis log per request. Isi tulisan sendiri juga dapat membuka identitas — UI mengingatkan pengirim.

## 5. Tindak lanjut

- PM dapat meninjau ulang keputusan D1–D9; perubahan aktor cukup di `identity-policy.ts`.
- Kebijakan retensi/purge sistem (D9) mengikuti keputusan PRD §6.4.
- Penerapan migration ke DEV memerlukan persetujuan terpisah.
- UAT PM, uji perangkat nyata, dan pemeriksaan dark mode manual.
