# Kontrak API CMS untuk Landing Page

Diperbarui: 6 Desember 2026 (WIB), Fase 3. **Implemented dan diuji lokal;
belum rilis/staging/UAT.** Keputusan D1–D5 didelegasikan pengguna pada Fase 1.
Frontend berada di repository mandiri `landing-page-asrama`; backend di `resora-v2`.
Branch integrasi dipakai pada masing-masing repository: `feat/cms-landing-page-integration` di resora-v2.

## 1. Cakupan dan arsitektur

Konten inti: BERITA, DOKUMENTASI, PENGUMUMAN, PRESTASI. Event publik, profil SR,
gedung, konten halaman dan tur foto tidak diintegrasikan pada fase ini.

```text
Editor RESORA → tRPC cms.* terproteksi → DB + original media privat
Landing Next.js server → REST /api/public/cms → DTO publik
Browser pengunjung → HTML landing + URL gambar publik HTTPS
```

Server-only entry: landing-page-asrama/src/features/public-content/source.server.ts.
Factory transport/validasi cms-client.ts terpisah agar dapat diuji tanpa runtime
RSC; tidak membaca env atau database sendiri. Aplikasi landing tidak bergantung
pada package DB/API/backend dan tidak meneruskan cookie editor atau credential R2.

Bukti backend: [router](../../../apps/server/src/public-cms.ts),
[schema](../../../packages/api/src/modules/cms/cms.contracts.ts),
[DTO/query](../../../packages/api/src/modules/cms/cms-public-read.ts),
[fallback summary](../../../packages/api/src/modules/cms/cms-public-summary.ts),
[media](../../../packages/api/src/modules/cms/cms-media-sync.ts).
Bukti frontend: [adapter](https://github.com/Tel-U-Dormitory/landing-page-asrama/blob/feat/cms-landing-page-integration/src/features/public-content/cms-client.ts),
[server-only source](https://github.com/Tel-U-Dormitory/landing-page-asrama/blob/feat/cms-landing-page-integration/src/features/public-content/source.server.ts),
[pagination](https://github.com/Tel-U-Dormitory/landing-page-asrama/blob/feat/cms-landing-page-integration/src/features/public-content/pagination.ts).

## 2. Endpoint aktual

Base path `/api/public/cms`, read-only publik tanpa token/cookie. GET/HEAD,
OPTIONS 204; method write menghasilkan 405. CORS `*` tanpa credentials. API publik
terpasang sebelum guard CORS terautentikasi; editor tetap memakai cms.* terproteksi.

| Endpoint GET | Respons |
| --- | --- |
| /taxonomy | {sections:[{code,label}],categories:[{code,label}]} |
| /contents | {items,page,pageSize,total} |
| /contents/:slug | Objek detail langsung, tanpa wrapper data |

Hanya PUBLISHED. Slug unik, stabil setelah perubahan judul, pola
`^[a-z0-9]+(-[a-z0-9]+)*$`, panjang 1–240. Tidak ada endpoint per domain baru.

## 3. Query dan kategori

| Parameter | Ketentuan |
| --- | --- |
| section | Opsional ARTIKEL atau PRESTASI |
| category | Opsional satu kode kategori; kompatibel dengan kontrak lama |
| categories | Opsional CSV, misalnya BERITA,DOKUMENTASI; OR antar-kategori |
| page | Integer 1–10000, default 1 |
| pageSize | Integer 1–50, default 12 |

Schema strict: limit, offset, status, field asing ditolak 400 INVALID_QUERY.
category dan categories tidak boleh bersama. CSV kosong, elemen kosong/kode tidak
valid, array/repeated parameter ditolak; kode duplikat dinormalisasi. Nilai persis
case-sensitive, tanpa normalisasi whitespace kode.

Kategori ARTIKEL: BERITA, DOKUMENTASI, PENGUMUMAN, KEHIDUPAN_ASRAMA, ORGANISASI_SR.
Dua kategori terakhir belum dipetakan ke konten halaman landing. PRESTASI memiliki
category null. Query pasangan PRESTASI/category artikel masih valid secara schema
list dan menghasilkan kosong; create/update tetap mewajibkan pasangan yang benar.

```http
GET /api/public/cms/taxonomy
GET /api/public/cms/contents?section=ARTIKEL&categories=BERITA,DOKUMENTASI&page=1&pageSize=12
GET /api/public/cms/contents?section=ARTIKEL&category=BERITA&page=1&pageSize=12
GET /api/public/cms/contents?section=ARTIKEL&category=PENGUMUMAN&page=1&pageSize=3
GET /api/public/cms/contents?section=PRESTASI&page=1&pageSize=12
GET /api/public/cms/contents/simulasi-artikel-abc234
```

Pagination global di DB: PUBLISHED AND section AND category IN (...), kemudian
`firstPublishedAt DESC,id DESC`, limit dan offset `(page-1)*pageSize`. Total dihitung
pada seluruh hasil filter, bukan jumlah satu halaman. Tidak menggabungkan dua
halaman kategori di frontend. Satu kategori kosong tetap menghasilkan kategori
lain; semua kosong menghasilkan 200/items kosong/total 0. Halaman melewati akhir
API tetap 200/items kosong dengan total aktual. Query list/count terpisah, bukan
snapshot lintas request; publish/unpublish concurrent dapat menggeser pagination.
Republish tidak otomatis menaikkan item karena sorting memakai publikasi pertama.

## 4. DTO dan contoh respons

Contoh sintetis ini bentuk kontrak, bukan data production:

```json
{
  "items": [{
    "slug": "simulasi-artikel-abc234",
    "section": "ARTIKEL",
    "category": "BERITA",
    "title": "SIMULASI artikel",
    "summary": null,
    "coverImage": {"url":"https://media.example.com/cms/synthetic","alt":"Gambar sintetis","width":128,"height":96},
    "publishedAt": "2026-12-06T00:00:00.000Z",
    "updatedAt": "2026-12-06T00:00:00.000Z"
  }],
  "page": 1,
  "pageSize": 12,
  "total": 1
}
```

Detail objek langsung:

```json
{
  "slug":"simulasi-artikel-abc234",
  "section":"ARTIKEL",
  "category":"BERITA",
  "title":"SIMULASI artikel",
  "summary":null,
  "coverImage":null,
  "publishedAt":"2026-12-06T00:00:00.000Z",
  "updatedAt":"2026-12-06T00:00:00.000Z",
  "body":"Isi teks biasa.\n\nParagraf berikutnya.",
  "images":[]
}
```

| Backend | Konsumen |
| --- | --- |
| slug,title | Pertahankan; slug digunakan sebagai key/tautan stabil |
| section,category | Validasi domain sebelum mapping; tidak sekadar percaya slug |
| summary:null/string | Berita/prestasi opsional; pengumuman wajib terisi dari DTO |
| coverImage:null/PublicImage | thumbnail opsional |
| images:PublicImage[] | gallery, seluruh urutan termasuk gambar pertama |
| body | Hanya model detail; tidak dibuat-buat pada model list |
| publishedAt | ISO datetime; tanggal publikasi pertama, null dinormalisasi opsional |
| updatedAt | ISO datetime wajib dalam validasi respons, tidak perlu ditampilkan |

PublicImage: url HTTPS publik tanpa credential/signed query, alt string (CMS masih
mengizinkan kosong), width/height integer positif. Adapter menolak metadata atau
URL tidak valid dan memetakan allowlist; field tambahan upstream tidak diteruskan.
DTO tidak memuat identitas editor/user, object key privat, atau preview signed URL.

## 5. Ringkasan pengumuman dan isi

Summary tetap opsional di editor/DB; aturan publish existing tidak diubah. Untuk
ARTIKEL/PENGUMUMAN saja, summary null mendapat fallback DTO dari body: whitespace
dirapikan menjadi satu spasi, trim, maksimal 400 Unicode code point; bila lebih
panjang, 399 karakter ditambah … (total 400). Summary editor selalu diutamakan.
Fallback sama pada list/detail dan tidak disimpan ulang. Body hanya diambil untuk
fallback pengumuman yang memerlukannya dan tidak masuk DTO list.

Pengumuman tidak memiliki detail page; editor tetap perlu menulis ringkasan yang
lengkap agar pesan penting tidak terpotong. Body artikel tetap plain text; React
merender sebagai teks, bukan HTML/Markdown. Jangan memakai dangerouslySetInnerHTML.

## 6. Perilaku halaman

- Beranda: empat kandidat berita/dokumentasi terbaru; pertama yang bergambar
  menjadi unggulan, atau item pertama jika tanpa gambar. Maksimal satu unggulan,
  tiga tambahan tanpa duplikasi dan tiga pengumuman. Tidak menambah isFeatured.
- Maksimal tiga kegiatan tetap perilaku existing; sumber Events belum diintegrasikan.
- /berita: gabungan BERITA/DOKUMENTASI, 12 per halaman.
- /berita?kategori=pengumuman: ARTIKEL/PENGUMUMAN, 12 per halaman.
- /berita/[slug]: hanya ARTIKEL dengan BERITA/DOKUMENTASI. Slug pengumuman/prestasi
  menjadi 404 pada route ini; mismatch slug/payload invalid tetap error upstream.
- /prestasi: PRESTASI/category null, list paginated saja, tanpa detail baru.
- Pagination mempertahankan kategori, kembali ke page 1 saat berganti tab,
  menormalisasi parameter halaman pengunjung yang salah, dan redirect ke halaman
  terakhir yang tersedia jika melewati akhir. API tetap strict pada query invalid.
- CMS tidak pernah fallback ke fixtures, termasuk saat PUBLIC_CONTENT_FIXTURES=1.
  Flag tersebut hanya mengatur sumber simulasi fitur di luar CMS yang belum punya API.

## 7. Cache, media dan error

| Lapisan | Kebijakan aktual |
| --- | --- |
| API list/detail dan detail 404 | Cache-Control: no-store |
| Taxonomy | public,max-age=60,stale-while-revalidate=60 |
| Next fetch | no-store, credentials omit, redirect error, timeout 5000 ms |
| Route konten | force-dynamic, tautan detail/pagination tanpa prefetch |
| Rendition gambar baru | public,max-age=300,must-revalidate; URL versioned |
| CDN/reverse proxy production | Belum diverifikasi; tidak menjanjikan batas edge sebelum Fase 5 |

Media asli tetap privat. images[0] juga coverImage. Tanpa storage, gambar kosong;
hal ini tidak otomatis menjadi HTTP error. Rendition yang tidak dirujuk konten
PUBLISHED ditarik dari DTO dan dihapus dari origin; kegagalan menjadi pending
retry. Media yang masih dipakai publikasi lain tetap publik. Objek lama yang
pernah memakai immutable setahun tetap memerlukan expiry/purge terpisah. Penarikan
API, penghapusan origin dan expiry cache adalah tiga bukti berbeda; file yang
sudah diunduh pengunjung tidak dapat dicabut. Jangan mengklaim purge production.

| Kasus | API / perilaku adapter |
| --- | --- |
| Query invalid | 400 {"code":"INVALID_QUERY"} |
| Slug invalid, hilang, draft, unpublished | 404 {"code":"NOT_FOUND"}; detail frontend notFound |
| Method tidak diizinkan | 405 {"code":"METHOD_NOT_ALLOWED"} |
| Read DB/storage gagal | 503 {"code":"CMS_UNAVAILABLE"} |
| HTTP error lain/proxy non-JSON | CMS_HTTP_ERROR; bukan empty state/404 |
| Network error | CMS_NETWORK_ERROR |
| Timeout | CMS_TIMEOUT |
| JSON/DTO invalid | CMS_INVALID_RESPONSE |
| Env tidak ada/tidak valid | CMS_NOT_CONFIGURED / CMS_CONFIG_INVALID pada request |
| List kosong sukses | Empty state, bukan error |

Beranda mempertahankan bagian lain melalui safeLoad. Error list/detail masuk
error boundary dengan pesan aman. Logging aplikasi hanya kode/status/konteks
aman; tidak mencetak body upstream, credential atau signed URL. Next production
menyembunyikan detail error dari pengunjung; stack framework dapat ada di log
server privat. Saat error terjadi setelah streaming dimulai, respons daftar dapat
tetap HTTP 200 dengan digest/error boundary; itu tidak dijadikan 404 atau konten kosong.

## 8. Konfigurasi dan status

CMS_API_BASE_URL adalah server-only dan menyertakan /api/public/cms. Native lokal
memakai backend 127.0.0.1:3100, editor 3101 dan landing 3002 (pengecualian port
3000/3001 disetujui pengguna). Container satu server menggunakan DNS service/network;
server berbeda memakai endpoint HTTPS routable dari server Next. NEXT_PUBLIC_SITE_URL
adalah URL landing, sedangkan URL media harus dapat dijangkau browser. Ketiganya
terpisah. Build tidak membutuhkan CMS aktif. Deployment container belum Fase 3.

Rewrite web RESORA belum meneruskan /api/public/cms; jangan menganggap domain editor
langsung menyediakan API ini sebelum routing dibuktikan. Jangan membuka CORS
credentialed untuk koneksi server-to-server. CORS upload R2 test untuk origin 3101
masih ditunda pengguna, bukan syarat read API landing.

D1 filter gabungan, D2 fallback summary, D3 empat kandidat unggulan, D4 cache/timeout,
dan D5 cache media baru telah diimplementasikan dan diuji lokal. D6 penempatan
frontend dipertahankan dalam repository mandiri landing-page-asrama sesuai koreksi pengguna. Tidak ada schema
migration/deploy remote. Baca [workflow lokal](local-development.md),
[laporan Fase 3](integration-phase3.md) dan [laporan Fase 4](integration-phase4.md).
