# Fase 3 — integrasi CMS inti

Berita dan dokumentasi menggunakan list gabungan dengan pagination global. Pengumuman
mendapat fallback ringkasan teks dari backend; prestasi memakai daftar PRESTASI. Adapter
server-only memvalidasi DTO, memakai timeout 5 detik, no-store dan error terklasifikasi.
Draft/konten ditarik tidak tampil; slug pengumuman/prestasi tidak menjadi detail berita.
Isi plain text dan field publik diproyeksikan eksplisit. Tidak ada migration baru.

Konfigurasi aktif hanya berasal dari .env aplikasi. Tidak ada profil database,
launcher override, Compose alternatif, secret JSON/CSV, atau fallback environment.
Database dan kredensial tidak dipilih oleh alat pengujian. Perubahan target, migration,
seed atau reset memerlukan instruksi eksplisit pengguna. Lihat [workflow .env](local-development.md).

Verifikasi sebelumnya mencakup 13 konten berita/dokumentasi, pengumuman, prestasi,
edit/publish/unpublish, gambar dan pagination. Script/profil pengujian sementara telah
dihapus. Hasil historis tidak dianggap bukti production/UAT visual.
