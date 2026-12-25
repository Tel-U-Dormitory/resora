# ADR 0007: Antarmuka 3.0.0 dan PWA tanpa menyimpan data

24 Desember 2026, berlaku.

**Keputusan.**

- Antarmuka lama diganti seluruhnya mengikuti prototipe 3.0.0. Tampilan dan perilaku prototipe menjadi acuan; backend yang menyesuaikan.
- Aplikasi bisa dipasang sebagai PWA. Service worker hanya menyimpan kerangka halaman dan aset, tidak pernah menyimpan jawaban API.
- Pembaruan ditawarkan ke pengguna, tidak dipaksakan di tengah pekerjaan.

**Alasan.** Pengguna memakai HP dan sering berpindah jaringan, jadi aplikasi harus tetap terbuka saat sinyal hilang. Tetapi HP bisa dipinjam atau dipakai bergantian, sehingga nilai, laporan, dan data orang tidak boleh tertinggal di perangkat.

**Akibat.**

- Saat luring, aplikasi terbuka dan menjelaskan keadaannya, tetapi datanya tidak tersedia.
- Halaman yang alamatnya memuat kode (tiket, pendaftaran, formulir, verifikasi, reset sandi) tidak disimpan.
- Service worker mati saat pengembangan, jadi perilaku luring hanya bisa dicoba di build produksi.
- Perubahan desain besar butuh persetujuan pemilik proyek.
