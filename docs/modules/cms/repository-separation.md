# Pemisahan repository

RESORA memiliki backend CMS, panel editor dan akses database/storage. Landing-page-asrama
memiliki website publik, adapter HTTP server-side, DTO/kontrak frontend dan image sendiri.
Keduanya memakai branch feat/cms-landing-page-integration pada Git masing-masing.
Source landing, dependency importer, symlink workspace dan cache khusus landing tidak
berada dalam RESORA. Komunikasi hanya lewat API; tidak berbagi node_modules.

Konfigurasi aktif hanya berasal dari .env aplikasi. Tidak ada profil database,
launcher override, Compose alternatif, secret JSON/CSV, atau fallback environment.
Database dan kredensial tidak dipilih oleh alat pengujian. Perubahan target, migration,
seed atau reset memerlukan instruksi eksplisit pengguna. Lihat [workflow .env](local-development.md).

Source integrasi dipertahankan pada repository frontend, bukan dibuang. Manifest dan
bun.lock frontend sendiri tetap dipakai. Tidak ada launcher lintas checkout atau Compose
overlay untuk menjalankan alternatif konfigurasi. Bukti perilaku ada di
[laporan pengujian](cross-repository-verification.md).
