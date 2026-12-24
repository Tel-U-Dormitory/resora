# ADR 0005: Docker, Coolify, dan migrasi terpisah

10 Oktober 2026, terakhir diubah 10 Desember 2026, berlaku.

**Keputusan.**

- Dua image Docker (server dan web) dibangun GitHub Actions, ditandai SHA commit, dan dipasang lewat Coolify.
- Database produksi di Supabase, di luar server aplikasi.
- Migrasi dijalankan orang, sebelum kode baru dipasang. Workflow menolak rilis yang membawa migrasi sampai itu dinyatakan selesai.

**Alasan.** Tag SHA membuat jelas apa yang sedang berjalan dan rollback tinggal memilih SHA lama. Migrasi otomatis terlalu berisiko untuk data pengguna asli.

**Akibat.**

- Skema baru harus cocok dengan kode lama selama masa pergantian.
- SSO dan integrasi data kampus ditunda.

Langkahnya ada di [deployment](../deployment.md).
