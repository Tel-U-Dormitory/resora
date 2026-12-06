# Verifikasi integrasi dua repository

Hasil historis setelah pemisahan: frontend 32 tes lulus, backend 787 tes lulus, dan enam
integration test DB lulus pada saat izin pengujian tersebut masih berlaku. Functional
HTTP/SSR membuktikan publish/edit/unpublish, draft 404, union pagination, pengumuman,
prestasi, media dan plain-text escaping. Seluruh publikasi sintetis telah ditarik.

Failure tests membuktikan HTTP 500/503, timeout, JSON/DTO invalid dan sumber dihentikan
menghasilkan fallback tampilan/error boundary aman tanpa detail privat. Container landing
non-root tetap hidup saat CMS berhenti. Tidak mengklaim browser/visual UAT atau staging.
Helper, credential export, profil dan konfigurasi alternatif yang dahulu dipakai sudah
dihapus dan tidak lagi menjadi command yang bisa dijalankan.

Konfigurasi aktif hanya berasal dari .env aplikasi. Tidak ada profil database,
launcher override, Compose alternatif, secret JSON/CSV, atau fallback environment.
Database dan kredensial tidak dipilih oleh alat pengujian. Perubahan target, migration,
seed atau reset memerlukan instruksi eksplisit pengguna. Lihat [workflow .env](local-development.md).

Verifikasi koreksi saat ini hanya memakai unit tests tanpa database, lint/typecheck/build,
serta pembacaan HTTP layanan yang sudah memakai .env. Tidak menjalankan integration
suite yang melakukan migration/seed database tanpa instruksi baru.
