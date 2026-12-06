# Fase 5 — kesiapan build dan deployment

Frontend berada di repository landing-page-asrama dan mempunyai Dockerfile standalone
Node 24/non-root. Health /healthz memeriksa proses landing sendiri, bukan database/CMS.
Build memakai lockfile sendiri dan tidak mengambil konten CMS. Backend mempertahankan
Dockerfile existing; sharp runtime dieksternalkan agar binary dimuat dari paket aslinya.

Konfigurasi aktif hanya berasal dari .env aplikasi. Tidak ada profil database,
launcher override, Compose alternatif, secret JSON/CSV, atau fallback environment.
Database dan kredensial tidak dipilih oleh alat pengujian. Perubahan target, migration,
seed atau reset memerlukan instruksi eksplisit pengguna. Lihat [workflow .env](local-development.md).

Tidak menyediakan overlay Compose, profil DB pengujian atau runtime alternatif sebagai
bagian integrasi ini. Pengujian container sebelumnya membuktikan koneksi API, timeout
sekitar 5 detik dan landing tetap hidup ketika CMS tidak tersedia; helper sementara telah
dihapus. Sebelum deployment: verifikasi DNS/TLS/ingress, media, rate limit, monitoring dan
UAT menggunakan konfigurasi .env yang ditentukan pengguna. Deployment belum dilakukan.
Rollback menggunakan image sebelumnya dan .env yang disetujui; tidak mereset database.

Keputusan production: NOT READY sampai pemeriksaan operasional selesai.
