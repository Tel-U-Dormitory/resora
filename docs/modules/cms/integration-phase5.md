# Fase 5 — container dan kesiapan deployment

> Koreksi repository: lokasi apps/landing dan command pnpm --filter landing pada laporan
> ini merupakan snapshot sebelum pemisahan. Source frontend kini di landing-page-asrama.
> Gunakan [laporan pemisahan](repository-separation.md) untuk lokasi dan command terbaru;
> hasil tes snapshot ini tidak otomatis menjadi bukti pengujian setelah pemindahan.

Tanggal: 6 Desember 2026. Branch: feat/cms-landing-page-integration, resora-v2.
Status: persiapan dan verifikasi teknis container selesai; gate operasional di bawah tetap terbuka.
**Deployment production: NOT READY.**
Tidak ada deployment, push image, migration remote, perubahan storage production atau konfigurasi ingress production.

## Kondisi awal dan perubahan

Landing belum memiliki image tersendiri. CMS sudah memiliki Dockerfile dan Compose production,
namun network ingress hanya menjangkau web CMS; public CMS belum diteruskan oleh web.

- apps/landing/Dockerfile: build Node 24, pnpm frozen lockfile, standalone Next.js,
  runtime non-root, aset/font lokal, tanpa credential backend atau koneksi CMS saat build.
- apps/landing/next.config.ts: standalone dengan tracing root workspace dan tanpa header powered-by.
- layout.tsx dan site-url.ts: SITE_URL dibaca saat request. Origin produksi wajib HTTPS;
  HTTP hanya untuk loopback pengujian. CMS_API_BASE_URL tetap server-only dan runtime.
- /healthz: liveness aplikasi sendiri, tanpa query CMS/DB. CMS mati tidak membuat health gagal.
- docker-compose.landing.yml: template image immutable, network reverse proxy eksternal,
  tidak membuka host port, rotasi log. Overlay same-host menghubungkan network CMS existing.
- api-rewrites.ts di web CMS meneruskan /api/public/cms/:path* ke backend existing.
  Harus rebuild image web untuk menerapkan rewrite ini pada jalur lintas server.
- docker-compose.cms-container-test.yml dan scripts/cms-container-{prepare,migrate,check}.ts:
  stack pengujian terisolasi, PostgreSQL/volume/network baru, tanpa credential R2 dan DB remote.
  Migrator menolak selain host postgres:5432/database resora_cms_container_test.
- tsdown.config.ts mengeksternalkan sharp; server mendeklarasikan sharp 0.35.5 sebagai
  dependency runtime langsung. Image awal gagal karena bundle memindahkan lokasi resolusi
  binary native. Paket sharp sendiri berhasil dimuat di image; perbaikan mempertahankan
  paket beserta binary aslinya. Tidak mengubah versi sharp atau perilaku pengolahan gambar.
- Dua test dashboard memakai fileURLToPath agar path workspace berisi spasi valid.
  Biome mengabaikan .claude lokal; isi konfigurasi pengguna tidak diubah.
- Docker context mengecualikan konfigurasi agent lokal, env values, private data dan cache.

## Menjalankan bukti lokal

Dari root resora-v2, Docker daemon aktif dan Node 24/pnpm tersedia:

```sh
bun --no-env-file scripts/cms-container-prepare.ts
docker compose -f docker-compose.cms-container-test.yml build landing migrate
docker compose -f docker-compose.cms-container-test.yml up -d --no-build --wait
bun --no-env-file scripts/cms-container-check.ts
docker compose -f docker-compose.cms-container-test.yml ps -a
```

Landing pengujian di http://127.0.0.1:3202. CMS/DB hanya memakai alias jaringan Docker;
backend tidak diberi host port. Credentials sintetis mode 600 di .private/cms-container,
tidak perlu dibagikan. Probe membuat dua container sementara bernama khusus, menghentikan
lalu memulai kembali **hanya server stack pengujian**, dan membersihkan dua container tersebut.
Hentikan stack dengan `docker compose -f docker-compose.cms-container-test.yml stop`;
volume dipertahankan. Tidak memakai down -v/reset.

## Runtime dan build

| Variable | Lokasi/waktu | Nilai contoh |
| --- | --- | --- |
| CMS_API_BASE_URL | server landing, runtime | https://cms.example.com/api/public/cms |
| SITE_URL | server landing, runtime | https://dorm.example.com |
| PUBLIC_CONTENT_FIXTURES | runtime, harus 0 | 0 |
| LANDING_IMAGE | operator Compose | registry/image@sha256:reviewed-digest |
| LANDING_PROXY_NETWORK | operator Compose | network reverse proxy existing |
| CMS_NETWORK | overlay same-host saja | network aplikasi CMS existing |

Landing tidak membutuhkan DATABASE_URL, auth secret, R2 key atau env CMS.
NEXT_PUBLIC_SITE_URL hanya fallback development; gunakan SITE_URL untuk production.
Image yang sama dapat dipromosikan staging ke production dengan env runtime berbeda.
Jangan memakai localhost untuk backend pada container landing.

Satu server: overlay same-host, CMS_API_BASE_URL=http://server:3000/api/public/cms,
CMS_NETWORK berisi nama network CMS yang benar. Jangan mempublikasikan port database.
Server berbeda: CMS_API_BASE_URL=https://cms.example.com/api/public/cms; DNS harus dapat
beresolusi dari container landing. Reverse proxy CMS meneruskan /api/public/cms/* melalui
web CMS ke server. Tidak perlu berbagi network Docker antar-server.

## Ketahanan, logging dan monitoring

Adapter existing membatasi request 5 detik, no-store, credentials omit, redirect error.
Tidak menambahkan retry otomatis yang dapat melipatgandakan beban. HTTP 5xx, jaringan,
timeout, JSON dan DTO invalid dibedakan dalam kode log aman. Detail 404 berbeda dari error.
Beranda menampilkan fallback aman; list/detail memakai error boundary. Error SSR setelah
streaming dimulai dapat berstatus HTTP 200: monitor digest/boundary dan log, bukan status saja.

Liveness /healthz hanya proses Next. Pantau dependency secara terpisah dari lokasi landing:
GET taxonomy dan GET contents?pageSize=1 berkala dengan timeout 5 detik; periksa status,
schema, latensi dan header cache. Alert setelah kegagalan berulang, jangan restart landing
karena outage CMS. Monitor error rate CMS, pool DB, jumlah 429, latensi dan R2 public GET.
Konfigurasi monitoring eksternal belum dipasang; operator harus memilih tujuan alert.
Log aplikasi hanya kode/status; jangan log credential, body CMS privat atau signed URL.
Compose membatasi log menjadi 3 berkas masing-masing 10 MB.

Rate limiting disiapkan pada reverse proxy CMS, **belum diterapkan**. Kandidat awal untuk
staging adalah 50 request/detik per IP dengan burst 100 pada lokasi public CMS saja,
respons 429 dan tanpa cache konten. Nilai wajib dikalibrasi dengan concurrency SSR dan
load test: seluruh pengguna landing berbagi IP egress server. Jangan memakai limit login
untuk public API. Pisahkan zone/public API dari auth, panel admin dan media. Contoh direktif
Nginx (zone di http context, location digabung dengan proxy rules yang sudah direview):

```nginx
limit_req_zone $binary_remote_addr zone=cms_public:10m rate=50r/s;
# pada location /api/public/cms/ milik vhost CMS:
limit_req zone=cms_public burst=100 nodelay;
limit_req_status 429;
```

Ini contoh konfigurasi operator, bukan instruksi mengganti seluruh config NPM. Backend
GET-only tetap otoritas metode, validasi dan allowlist; proxy tidak mengubah hak akses.

## Rencana pengujian staging HTTPS

Staging belum tersedia/diotorisasi dan **belum diuji**. Sebelum production:

1. Pilih DNS CMS dan landing, jaringan ingress, immutable image dan secret runtime staging.
2. Sertifikat TLS valid untuk kedua hostname, chain lengkap, redirect HTTP ke HTTPS;
   jangan menonaktifkan verifikasi sertifikat. Firewall membuka 443 ingress dan egress
   DNS/HTTPS/DB yang diperlukan; DB/internal API tidak dipublikasikan sembarangan.
3. Dari container landing verifikasi DNS dan TLS CMS, public taxonomy/list/detail,
   no-store, query invalid 400 dan draft/unpublished 404. Uji public rewrite pada web CMS.
4. Pakai editor/storage staging yang disetujui. Publish/edit/unpublish sintetis berlabel
   pengujian; periksa perubahan pada request berikutnya, pagination dan isolasi kategori.
5. Uji GET URL gambar publik dari browser dan server; private original tidak terbuka.
   Uji upload browser/CORS untuk origin CMS staging dengan PUT/content-type/if-none-match.
6. Uji timeout, HTTP 5xx, 429 dan outage CMS; landing tetap hidup dan tidak membocorkan error.
7. UAT manual desktop/mobile, keyboard, screen reader, layout/gambar/error state;
   tidak menganggap SSR/unit test sebagai bukti visual. Ukur rate limit/latensi pada beban nyata.
8. Catat bukti health, log, API, media dan persetujuan UAT; baru tinjau ulang keputusan readiness.

## Deployment dan rollback (rencana saja)

Simpan digest backend, web CMS dan landing sebelumnya serta env runtime di secret store.
Rilis backend kompatibel lebih dahulu (categories/fallback/no-store, single-category tetap
valid); tidak ada migration baru untuk integrasi inti ini. Rebuild/rilis web CMS yang memiliki
public rewrite, verifikasi API dari luar ingress. Lalu jalankan landing dengan digest dan
SITE_URL/CMS_API_BASE_URL yang direview. Verifikasi /healthz, API, berita/detail/pengumuman/
prestasi, gambar, edit dan unpublish. Deployment ini tetap memerlukan instruksi eksplisit.

Rollback landing: kembalikan digest landing sebelumnya dengan env yang kompatibel,
verifikasi health dan halaman. Pertahankan backend baru yang kompatibel jika sehat.
Rollback backend: koordinasikan rollback landing lebih dahulu bila image backend lama belum
mendukung categories; jangan membiarkan adapter baru menanyakan union pada backend lama.
Kembalikan web/backend dengan pasangan digest yang telah diuji, jangan rollback DB atau
menghapus bucket untuk mengatasi masalah aplikasi. Tidak ada rollback migration baru di fase ini.
Rendition lama dapat memiliki cache immutable satu tahun; siapkan purge/expiry terpisah
sebelum menjanjikan penarikan gambar yang pernah disimpan cache.

## Verifikasi dan outstanding risks

Hasil aktual (semua pada lingkungan lokal, bukan staging):

| Pemeriksaan | Hasil |
| --- | --- |
| Docker build landing tanpa konfigurasi/koneksi CMS | PASS |
| Docker build server setelah sharp dieksternalkan | PASS |
| Compose up --wait: postgres, server, landing healthy; migrator exit 0 | PASS |
| GET public CMS melalui alias cms-backend dari landing, DTO valid/no-store | PASS |
| Runtime non-root, tidak ada berkas env values pada image landing | PASS |
| Server CMS dihentikan: health landing 200, home 200/fallback aman | PASS |
| Image landing sama, origin HTTPS dan upstream runtime berbeda | PASS |
| Upstream 500/503: error boundary, health 200, tanpa detail privat | PASS |
| Upstream lambat 7 detik: timeout terukur 5110 ms, health 200 | PASS |
| Regresi offline workspace | 812 PASS, 0 FAIL, 9746 assertions, 118 files |
| Biome root | PASS; 34 warning dan 1 info existing, 0 error |
| ESLint landing, architecture gate, tsc server dan 3 script container | PASS |
| Template Compose landing + same-host dengan env placeholder | PASS (config --quiet) |

Command gate: `bun --no-env-file scripts/test-offline.ts`, `biome check .`,
`pnpm --filter landing run lint`, `bun --no-env-file scripts/check-architecture.ts`,
`tsc --noEmit -p apps/server/tsconfig.json`; script container memakai tsc --ignoreConfig
dengan target/module ESNext, bundler resolution, types bun, skipLibCheck dan noEmit.
Build Docker landing juga menjalankan validasi tipe Next.js.

Bukti mesin privat berada di
.private/cms-container (build.log, server-rebuild.log, results.json, offline.log, biome.log).

- CORS upload browser R2 development tetap blocker yang sudah dikecualikan pengguna
  untuk melanjutkan fase; tidak dianggap lulus atau diperbaiki.
- Akses gambar pada browser/UAT manual belum diverifikasi. GET media via HTTP pada fase
  sebelumnya sudah lulus; keduanya merupakan bukti berbeda.
- Staging TLS/DNS/firewall, rate limit, monitor dan ingress publik belum diterapkan/diuji.
- Rewrite public CMS lulus unit test. Editor lokal native tidak memasang API_UPSTREAM_URL
  sehingga probe route tersebut pada :3101 menghasilkan 404; launcher native memakai
  backend langsung dan tidak diubah untuk memaksakan proxy. Jalur web CMS dengan
  API_UPSTREAM_URL production tetap wajib dibuktikan pada staging setelah rebuild web.
- Image backend memakai pola existing menyalin workspace/node_modules; optimasi ukuran
  dan pipeline publikasi landing belum dilakukan. Tidak mengubah workflow deployment otomatis existing.

Fase persiapan container dapat selesai dengan keputusan production NOT READY; kelanjutan
Fase 6 tidak memberikan izin deployment maupun mengganti keputusan bisnis domain publik.
