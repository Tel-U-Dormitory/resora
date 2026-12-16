# Kontrak API Fase 6 — kebutuhan konsumen landing page

> **Checkpoint Phase 0.** Bagian di bawah mempertahankan kontrak kebutuhan konsumen. Implementasi terkini memakai prefix `/api/v1/public/cms` dengan endpoint yang tercatat di [inventaris runtime](../../audit/phase-0/runtime-inventory.md#express-public-reads). Lihat [CMS implementation](implementation.md) untuk pemetaan field, editorial event, media foto/video dan batas verifikasinya.

Tanggal: 6 Desember 2026. Versi kontrak: 0.1.0.

**Status: kontrak frontend ditetapkan untuk handoff backend; endpoint belum diimplementasikan.**
Pengguna mengarahkan agar kebutuhan landing page menjadi acuan, kontrak yang belum ada
dibuat di frontend, dan backend menyesuaikan. Kontrak ini menggantikan usulan bentuk
response pada laporan inspeksi Fase 6. Ini tidak menyatakan API sudah tersedia atau
mengubah aturan otorisasi/publikasi internal.

Sumber mesin: [OpenAPI 3.1](https://github.com/Tel-U-Dormitory/landing-page-asrama/blob/feat/cms-landing-page-integration/docs/phase6-public-api.openapi.json).
Tipe DTO dan mapping konsumen: [phase6-contracts.ts](https://github.com/Tel-U-Dormitory/landing-page-asrama/blob/feat/cms-landing-page-integration/src/features/public-content/phase6-contracts.ts).
Source frontend berada di repository mandiri landing-page-asrama; backend berada di resora-v2.

> **Catatan audit P00, 9 Desember 2026:** dokumen ini kontrak target historis versi 0.1.0,
> bukan canonical OpenAPI backend yang telah final. Baseline bisnis terbaru: kegiatan
> editorial CMS; semua gedung aktif dan SR aktif roster periode berjalan otomatis dari
> Identity. JSON OpenAPI/DTO belum diubah P00; video, slug/role/period dan consumer foto
> masih pekerjaan P01. Lihat implementation canonical pada repository masing-masing.

## Cakupan dan bukti frontend

| Konsumen | Field yang dipakai | Sumber aktual |
| --- | --- | --- |
| Beranda dan /events | slug, title, summary, startsAt | features/events/model.ts; EventCard; app/(public-site)/page.tsx |
| /events/[slug] | field kartu + description plain text | app/(public-content)/events/[slug]/page.tsx |
| /senior-resident | enam field publik; filter gedung | features/senior-residents/model.ts; resident-card.tsx |
| /asrama building explorer | slug, name, campusCode, officialName, group; urutan | features/site-content/buildings.ts; building-explorer.tsx |
| /asrama | dormLife dan srOrganization: intro, items title/text | features/site-content/content.ts |
| /senior-resident | srRoles: intro, items title/text | features/site-content/content.ts |
| Tur foto existing | URL/alt, focus, title, narrative, urutan | features/site-content/story.ts; cinematic-sections.tsx |

Tidak menambah peserta event, lokasi/tiket, foto/bio SR, statistik gedung, page builder,
hero editor, navigasi/footer editor, atau detail profil SR yang belum diminta frontend.
Tidak mengubah kontrak berita/dokumentasi/pengumuman/prestasi existing.

## Ketentuan umum

- Semua endpoint publik GET/read-only, tanpa login/cookie/auth credential.
- Base API origin dikonfigurasi server-only pada adapter Next.js saat implementasi.
  Path non-CMS tidak ditambahkan ke CMS_API_BASE_URL yang berakhiran /api/public/cms.
  Nama env baru belum ditambahkan karena adapter domain belum dihubungkan.
- Respons JSON langsung, tanpa wrapper data. List berpaginasi memakai items/page/pageSize/total;
  katalog kecil yang tidak berpaginasi memakai items saja.
- Semua key wajib dikirim. Field teks opsional secara editorial dikirim null, bukan dihilangkan;
  mapper frontend mengubah null menjadi undefined bila model view existing membutuhkannya.
- Slug lowercase ASCII, angka dan tanda hubung, maksimum 240 karakter; stabil setelah edit.
  Slug publik tidak boleh mengandung NIM/identitas akun. Timestamp ISO 8601 dengan zona waktu.
- Semua teks plain text. Frontend merender sebagai teks React, bukan HTML/Markdown.
- Field API menggunakan allowlist eksplisit; additionalProperties=false pada schema.
  Mapper hanya memilih field view yang diperlukan, tidak menyebarkan objek backend.
- Cache-Control: no-store pada respons konten dan error aplikasi. Fetch no-store,
  credentials omit, redirect error, timeout 5 detik; tidak fallback ke fixture ketika API gagal.
- Query tidak dikenal, berulang, atau tidak valid → 400 INVALID_QUERY; slug detail malformed,
  tidak ada atau belum publik → 404 NOT_FOUND. GET list sukses tanpa hasil → 200/items kosong.
- Metode tulis → 405 METHOD_NOT_ALLOWED. Dependency/server gagal → 503
  PUBLIC_CONTENT_UNAVAILABLE. Ingress limit → 429 RATE_LIMITED dengan Retry-After.
  Body error hanya { "code": "..." }, tanpa stack, SQL, akun atau URL sensitif.
  Adapter harus tetap menangani non-JSON/500/502/504 dari proxy sebagai error sumber.
- HEAD/OPTIONS dapat disediakan seperti router CMS existing; tidak ada endpoint mutasi publik.
  Tidak perlu credentialed CORS untuk komunikasi server Next.js ke backend.

## Event

```http
GET /api/public/events?page=1&pageSize=12
GET /api/public/events/test-kegiatan-asrama
```

page default 1, rentang 1..10000; pageSize default 12, rentang 1..50.
Urutan global **startsAt DESC, slug ASC** sesuai label beranda existing “Kegiatan terbaru”
dan fixture frontend yang menampilkan tanggal terbaru lebih dahulu. Tidak menambahkan
filter agenda mendatang/status baru yang belum dipakai UI. Total adalah seluruh hasil
publik yang memenuhi eligibility backend, dihitung sebelum pagination. Halaman lewat akhir
mengembalikan items kosong dengan total/page/pageSize yang benar, bukan data halaman lain.
Beranda kelak meminta pageSize=3, /events memakai 12 dan pagination existing sebagai pola.

List:

```json
{
  "items": [{
    "slug": "test-kegiatan-asrama",
    "title": "[TEST] Kegiatan asrama",
    "summary": null,
    "startsAt": "2026-12-06T01:00:00Z"
  }],
  "page": 1,
  "pageSize": 12,
  "total": 1
}
```

Detail langsung:

```json
{
  "slug": "test-kegiatan-asrama",
  "title": "[TEST] Kegiatan asrama",
  "summary": null,
  "startsAt": "2026-12-06T01:00:00Z",
  "description": "[TEST] Deskripsi publik berupa teks biasa."
}
```

Summary/description dapat null; title dan startsAt wajib valid. List tidak membawa description.
Tidak ada rosterCriteria, participants, attendance, createdByUserId atau status operasional.
Baseline roadmap 9 Desember 2026: kegiatan ditulis manual sebagai konten editorial CMS,
bukan publikasi record Events operasional. Hanya lifecycle PUBLISHED CMS yang dikirim;
tidak ada approval queue, sinkronisasi/pembatalan berdasarkan status Events, atau penyalinan
isi internal otomatis. Metadata foto/video merupakan perluasan P01/P06/P07, belum ada
pada DTO/renderer event existing. Semantik tanggal/waktu dan pagination perlu difinalisasi P01.

## Profil Senior Resident

```http
GET /api/public/senior-residents
GET /api/public/senior-residents?building=gedung-1
```

```json
{
  "items": [{
    "slug": "test-profil-sr",
    "name": "[TEST] Nama publik SR",
    "role": "Senior Resident",
    "buildingSlug": "gedung-1",
    "buildingName": "Gedung 1",
    "periodLabel": "2026/2027"
  }]
}
```

Tepat enam field, semua string nonblank. Building filter menggunakan slug yang sama dengan
katalog; gedung valid tanpa profil dan slug gedung tidak ditemukan menghasilkan items kosong.
Filter malformed → 400. Tidak ada endpoint detail profil karena frontend tidak memerlukannya.
List kecil belum memerlukan pagination. Urutan: urutan gedung katalog, name ASC dengan
kolasi Indonesia, slug ASC untuk tie-break. Seluruh filter diterapkan di backend.

Baseline roadmap 9 Desember 2026: semua SR aktif dalam roster periode berjalan tampil
otomatis melalui public interface Identity, tanpa profil duplikat atau approval/toggle
individual. Public allowlist tetap tepat enam field; NIM, email, telepon, user ID, room,
status akun, password flags, foto dan audit tidak masuk DTO. Backend menetapkan sumber
role/periodLabel dan public slug yang stabil. Gunakan kalender periode resmi backend
(tanggal inklusif Asia/Jakarta), bukan Date+24 jam pada mapper fixture. Overlap periode
masih memerlukan desain P01; frontend tidak memilih periode aktif dari data privat.

## Katalog gedung

```http
GET /api/public/buildings
```

```json
{
  "items": [{
    "slug": "gedung-1",
    "name": "Gedung 1",
    "campusCode": "A01",
    "officialName": "Laag",
    "group": "Putra",
    "sortOrder": 6
  }]
}
```

Semua field wajib; group adalah Putra atau Putri, sortOrder integer >= 0, unik dalam katalog.
API mengembalikan items terurut sortOrder ASC. Katalog target mencakup seluruh gedung Identity aktif secara otomatis (tanpa toggle), termasuk gedung yang
belum mempunyai SR. Initial expected catalog mengikuti 18 gedung frontend:
A–F kemudian 1–12, sortOrder 0..17. API jangan melakukan inner join yang menghilangkan
building tanpa profil. Slug harus sama pada profil SR, query filter dan explorer.

Dua konsumen: toPublicBuilding memilih slug/name untuk filter SR; toExplorerBuilding
mempertahankan campusCode/officialName/group untuk explorer. Dengan demikian backend
menyesuaikan kebutuhan FE lengkap, tidak memangkas informasi yang sudah tampil.
Backend belum punya campusCode/officialName; sumber/migrasi metadata perlu disiapkan dari
katalog frontend yang telah ada dan divalidasi, bukan ditebak dari UUID/keanggotaan SR.

## Konten halaman

```http
GET /api/public/cms/pages/asrama
GET /api/public/cms/pages/senior-resident
```

/asrama:

```json
{
  "slug": "asrama",
  "sections": [
    {
      "key": "dorm-life",
      "intro": "Gambaran kehidupan di Asrama Putra dan Putri Telkom University.",
      "items": [{ "title": "Hunian dan fasilitas", "text": null }]
    },
    {
      "key": "sr-organization",
      "intro": "Organisasi Senior Resident yang mendampingi kehidupan asrama.",
      "items": [{ "title": "Struktur organisasi", "text": null }]
    }
  ]
}
```

/senior-resident memakai slug senior-resident dan tepat satu section key sr-roles.
Section memiliki intro string (boleh kosong), items array berurutan; title nonblank,
text string atau null. Jumlah kartu boleh berubah dan items kosong valid. Tidak membuat
field sortOrder kartu karena urutan array cukup untuk renderer InfoGrid existing.
Section key dan urutannya tetap: dorm-life lalu sr-organization; sr-roles pada halaman SR.
Key bukan label UI yang dapat diubah editor. Tidak membuat section baru secara dinamis.
Respons slug harus sama dengan request; slug lain → 404. Dokumen halaman belum dipublish
→ 404, bukan memakai artikel terbaru dari kategori KEHIDUPAN_ASRAMA/ORGANISASI_SR.

Mapping menggunakan toInfoItems. Judul halaman, heading section, hero, CTA, layout,
logo/navigasi/footer dan metadata umum tetap milik frontend. Tidak mengasumsikan intro
baru selalu ditampilkan: intro mengikuti slot existing yang memang dirender halaman.

## Tur foto existing

```http
GET /api/public/cms/photo-tours/asrama
```

```json
{
  "slug": "asrama",
  "aerial": [
    {"image": {"url": "https://media.example.test/test/udara-1.webp", "alt": "[TEST] Foto kawasan asrama", "width": 1600, "height": 900}, "title": "[TEST] Foto kawasan asrama", "narrative": "", "focus": "58% 45%", "sortOrder": 0},
    {"image": {"url": "https://media.example.test/test/udara-2.webp", "alt": "[TEST] Foto kawasan asrama", "width": 1600, "height": 900}, "title": "[TEST] Foto kawasan asrama", "narrative": "", "focus": "58% 45%", "sortOrder": 1},
    {"image": {"url": "https://media.example.test/test/udara-3.webp", "alt": "[TEST] Foto kawasan asrama", "width": 1600, "height": 900}, "title": "[TEST] Foto kawasan asrama", "narrative": "", "focus": "58% 45%", "sortOrder": 2}
  ],
  "closeUps": [
    {"image": {"url": "https://media.example.test/test/dekat-1.webp", "alt": "[TEST] Foto kawasan asrama", "width": 1600, "height": 900}, "title": "[TEST] Foto kawasan asrama", "narrative": "", "focus": "58% 45%", "sortOrder": 0},
    {"image": {"url": "https://media.example.test/test/dekat-2.webp", "alt": "[TEST] Foto kawasan asrama", "width": 1600, "height": 900}, "title": "[TEST] Foto kawasan asrama", "narrative": "", "focus": "58% 45%", "sortOrder": 1}
  ]
}
```

**Temuan audit P00:** minimum 3/2 pada OpenAPI belum cukup untuk seluruh UI existing.
HomeScenes memakai 4/4, cover profil SR mengakses closeUps[2], dan dekorasi footer
mengakses closeUps[3]. P01/P08 harus membuat semua consumer resilient; P00 tidak
mengubah minimum/schema atau kode renderer. Test mapper 4/4 yang lulus bukan bukti aman 3/2.

Kontrak target historis membutuhkan minimal 3 aerial dan 2 closeUps. CinematicHero existing
mengakses aerial[0], aerial[2] dan closeUps[1]; syarat ini berasal dari source frontend,
bukan aturan kuota foto baru. Sebelum publish, CMS harus memvalidasi kelengkapan, atau
implementasi frontend berikutnya perlu terlebih dahulu menghapus ketergantungan indeks.
Tidak menghubungkan response parsial langsung ke komponen saat ini.

Array terurut sortOrder ASC dan nilainya unik dalam masing-masing kelompok; mapper
membuat salinan terurut, tanpa mengubah payload sumber. Image memakai public rendition
HTTPS, alt nonblank, width/height integer positif, tanpa query/fragment/credentials/signed URL.
Private original tidak boleh dikirim. focus tepat dua persentase 0..100, bukan CSS bebas;
narrative boleh string kosong untuk foto dekat seperti source existing. toPhotos memetakan
image.url → src, image.alt → alt, narrative → text dan mempertahankan focus/title.

Hero saat ini berbagi sebagian aset tur. Kontrak tidak menambah hero management atau
mengubah perilakunya; pemakaian aset bersama perlu dipertahankan saat wiring. Next/image
belum memiliki remotePatterns untuk domain gambar baru: hostname media yang direview
harus dikonfigurasi pada implementasi, jangan membuka semua host agar URL contoh bekerja.

## Handoff dan verifikasi

Yang sudah dibuat: OpenAPI, DTO TypeScript, mapping ke model existing dan contract tests.
Backend dapat mengimplementasikan schema/public read/editor workflow mengikuti response
ini tanpa menebak kebutuhan halaman. Contoh konten berlabel TEST bersifat dokumentasi,
tidak dipublish ke database/storage. Tidak ada dependency/env/migration baru.

Yang belum dibuat: endpoint BE, command editor, schema publikasi, adapter HTTP domain
Fase 6 dan wiring halaman ke API tersebut. Source runtime tetap menggunakan perilaku
existing supaya endpoint yang belum tersedia tidak merusak landing page. Persetujuan
bentuk kontrak frontend tidak sama dengan persetujuan publikasi semua data internal.

Urutan berikutnya: backend kontrak → eligibility/publication policy → public endpoint →
runtime validation DTO → server-only adapter → mapping/wiring → integration test lokal → UAT.
Test harus mencakup query/error, pagination global, allowlist/PII, periode Jakarta, unpublish,
gedung tanpa profil, missing/invalid slot, urutan/kelengkapan foto dan regresi CMS inti.
