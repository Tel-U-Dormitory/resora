# Fase 6 — kontrak berdasarkan frontend

Kontrak frontend sudah tersedia untuk event, enam field profil SR, katalog gedung lengkap,
dua halaman dengan slot tetap, dan tur foto. Backend/public endpoint serta wiring domain
perluasan belum diimplementasikan. Tidak menganggap status publikasi internal sebagai
persetujuan internet; eligibility dan izin editor tetap keputusan bisnis yang eksplisit.

Sumber kanonik: [kontrak Fase 6](landing-page-phase6-api-contract.md). DTO/mapping dan
OpenAPI berada di repository frontend mandiri. Halaman yang belum mempunyai API tetap
kosong; tidak memakai jalur fixture runtime. Data sintetis hanya berada pada unit test.

Konfigurasi aktif hanya berasal dari .env aplikasi. Tidak ada profil database,
launcher override, Compose alternatif, secret JSON/CSV, atau fallback environment.
Database dan kredensial tidak dipilih oleh alat pengujian. Perubahan target, migration,
seed atau reset memerlukan instruksi eksplisit pengguna. Lihat [workflow .env](local-development.md).

Kontrak sebelumnya diuji dengan contoh valid/invalid, allowlist SR, metadata gedung,
slot halaman dan urutan/fokus foto. Kontrak bukan bukti endpoint baru sudah tersedia.
