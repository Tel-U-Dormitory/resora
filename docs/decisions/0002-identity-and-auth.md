# ADR 0002: Identitas, masuk dengan NIM, dan superadmin

10 Oktober 2026, terakhir diubah 24 Desember 2026, berlaku.

**Keputusan.**

- Satu akun punya satu aktor utama. Departemen, jabatan, dan gedung adalah penugasan, bukan jenis akun.
- SR masuk dengan NIM dan sandi. Akun dibuat lewat impor atau superadmin, tanpa pendaftaran sendiri.
- Superadmin adalah hak tambahan yang tercatat, bukan aktor. Superadmin pertama adalah akun `SYSTEM_ADMIN` tersendiri.
- Hak dihitung dari isi database saat itu, bukan dari isi sesi.

**Alasan.** Penugasan SR berganti tiap periode. Kalau hak menempel di sesi, orang yang sudah selesai menjabat masih bisa mengakses data.

**Akibat.**

- Mencabut hak berlaku di permintaan berikutnya, dengan harga satu pembacaan identitas per permintaan.
- Perubahan sensitif membaca ulang hak di dalam transaksinya.
