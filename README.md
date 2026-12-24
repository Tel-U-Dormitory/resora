# RESORA

Aplikasi Senior Resident Asrama Telkom University: kegiatan dan absensi, penilaian, kabar, laporan asrama, dan pengelolaan situs asrama. Satu aplikasi web yang bisa dipasang di HP (PWA) dengan satu API.

## Mulai cepat

Butuh Node.js 24, Bun, pnpm 10.33.4, dan Docker.

```bash
pnpm install --frozen-lockfile
```

Salin `.env.example` menjadi `.env` di `apps/server` dan `apps/web`, isi nilainya ([panduan](docs/setup.md)), lalu:

```bash
pnpm run dev
```

Web ada di `http://localhost:3001`, API di `http://localhost:3000`.

## Baca dari sini

| Kamu mau | Buka |
| --- | --- |
| Tahu kondisi proyek sekarang | [CONTEXT.md](CONTEXT.md) |
| Tahu aturan mengerjakan (orang maupun agent) | [AGENTS.md](AGENTS.md) |
| Mencari letak kode | [Struktur folder](docs/struktur-folder.md) |
| Mencari perintah atau cara mengetes | [Perintah](docs/perintah.md) |
| Memahami satu fitur | [Dokumen modul](docs/README.md#modul) |
| Merilis | [Deployment](docs/deployment.md) |
| Dokumen lainnya | [Indeks](docs/README.md) |

## Isi repo

| Folder | Isi |
| --- | --- |
| `apps/web` | Antarmuka, Next.js |
| `apps/server` | Server Express di Bun: tRPC, auth, API publik, tugas berkala |
| `packages/api` | Aturan bisnis per modul |
| `packages/auth` | Better Auth dan pembacaan identitas aktif |
| `packages/db` | Skema Drizzle dan migrasi |
| `packages/storage` | Berkas di Cloudflare R2 |
| `packages/ui` | Token dan komponen bersama |
| `packages/config` | Konfigurasi bersama dan penjaga arsitektur |
| `docs` | Dokumentasi, satu folder per modul |
| `scripts` | Pemeriksa kode dan dokumen |
| `tests` | Uji beban |
| `deploy` | Contoh ingress produksi |

Rinciannya di [struktur folder](docs/struktur-folder.md).
