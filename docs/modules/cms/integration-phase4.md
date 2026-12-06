# Fase 4 — verifikasi integrasi

Pengujian sebelumnya membuktikan draft tidak publik, publish/edit/unpublish terlihat
melalui HTTP/SSR, pagination tidak menduplikasi item, dan gambar dapat diganti/ditarik.
HTTP 500/503, timeout, payload invalid dan sumber tidak tersedia menampilkan error aman,
bukan data palsu. Error SSR streaming dapat mempertahankan status 200 dengan digest.
Tidak ada klaim browser automation, aksesibilitas visual atau UAT manual selesai.

Konfigurasi aktif hanya berasal dari .env aplikasi. Tidak ada profil database,
launcher override, Compose alternatif, secret JSON/CSV, atau fallback environment.
Database dan kredensial tidak dipilih oleh alat pengujian. Perubahan target, migration,
seed atau reset memerlukan instruksi eksplisit pengguna. Lihat [workflow .env](local-development.md).

Launcher, dataset, credential export dan profil sementara bukan bagian workflow sekarang.
CORS upload browser R2, UAT manual dan staging tetap perlu pembuktian terpisah.
