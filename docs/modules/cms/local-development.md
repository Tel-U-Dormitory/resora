# Development dan UAT — mengikuti .env aplikasi

Aturan pengguna, 6 Desember 2026: database dan kredensial sensitif hanya berasal dari
`.env` aplikasi melalui loader existing. Jangan membuat/memilih database sendiri, profil
JSON/CSV, salinan credential, fallback secret, launcher override, migration atau seed.
Jika `.env` hilang/tidak konsisten/tidak dapat dipakai, berhenti dan minta arahan pengguna.

## Sumber konfigurasi

- Backend RESORA: apps/server/.env, dibaca loader Varlock existing melalui env.server.ts.
- Panel RESORA: apps/web/.env. Database/R2/auth secret tidak dipindah ke frontend.
- Landing page: repository mandiri landing-page-asrama/.env, dibaca Next.js existing.
  Pengguna menyetujui CMS_API_BASE_URL=http://localhost:3000/api/public/cms dan
  SITE_URL=http://localhost:3002. File ini tidak berisi credential database.
- .env.schema/.env.example tetap menjadi schema/template, bukan sumber secret alternatif.

## Menjalankan

Dari apps/server, gunakan perintah existing:

```sh
bun run dev
```

Listener backend existing memakai port 3000. Ikuti BETTER_AUTH_URL dan CORS_ORIGIN
pada .env; jangan mengganti nilainya dari script. Konfigurasi saat koreksi ini:
BETTER_AUTH_URL=http://localhost:3000 dan CORS_ORIGIN=http://localhost:3101.
Karena itu panel dijalankan pada origin yang sudah ditetapkan .env:

```sh
# Dari apps/web:
bun ./node_modules/next/dist/bin/next dev --port 3101
# Dari repository landing-page-asrama:
bun run dev
```

Tidak ada DATABASE_URL, auth/R2 credential atau profil database yang diinjeksi melalui
perintah di atas. Jika konfigurasi .env kemudian berubah, konfirmasikan kembali origin/
port yang sesuai, jangan otomatis mengganti database atau menyalin secret.

## Batas konfigurasi

Tidak ada launcher pengalihan, profil database/kredensial, credential export atau
cache aplikasi khusus lingkungan tambahan. Container pengujian buatan integrasi telah
dihentikan; data/volume tidak dihapus. Gunakan perintah existing di atas saja.

Pengujian yang memerlukan target lain, penulisan database atau credential baru harus
mendapatkan instruksi pengguna. CORS upload R2 dan UAT manual tetap perlu diverifikasi
secara terpisah; ini bukan alasan membuat konfigurasi alternatif.
