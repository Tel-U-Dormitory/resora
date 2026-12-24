# ADR 0006: Modular monolit yang diperiksa mesin

6 November 2026, diperbarui 2 dan 24 Desember 2026, berlaku.

**Keputusan.** Satu aplikasi dan satu database, dibagi menjadi modul dengan pemilik yang jelas. Modul lain hanya boleh memakai `<modul>.public.ts` atau `<modul>.contracts.ts`, dan hanya pemilik yang membaca tabelnya. `pnpm run check:architecture` menolak pelanggarannya.

**Alasan.** Layanan terpisah terlalu mahal untuk tim kecil, tetapi tanpa batas kode cepat saling terikat. Aturan yang hanya tertulis akan dilanggar, jadi mesin yang menjaga.

**Aturan turunan.**

- Ketergantungan antarmodul tidak melingkar. Identity paling bawah dan tidak bergantung pada modul lain.
- Fungsi publik mengembalikan data, bukan query atau tabel. Transaksi boleh diteruskan sebagai argumen.
- Alur yang memakai beberapa pemilik ada di `application/`, router-nya di `transport/`.
- Router modul hanya dipasang di `packages/api/src/routers/index.ts`.
- `utils/` hanya alat teknis, tanpa aturan bisnis, izin, atau tabel.
- Pembacaan gabungan dilakukan per kelompok, bukan satu query per baris.
- Setiap modul punya dokumennya di `docs/modules`, dan `pnpm run check:docs` menolak kode yang belum masuk dokumen mana pun.

**Pengecualian.** Hanya satu: `packages/auth/src/sr-access.ts` membaca `dt_memberships`, karena mengenali DT terjadi sebelum kode modul berjalan.

**Akibat.** Menambah modul butuh sedikit pendaftaran, tetapi dampak perubahan mudah ditebak dan modul bisa dipisah nanti bila perlu.
