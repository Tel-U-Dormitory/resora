# ADR 0003: Absensi QR terikat sesi dan lokasi

10 Oktober 2026, terakhir diubah 24 Desember 2026, berlaku.

**Keputusan.**

- Undangan disimpan sebagai salinan saat kegiatan terbit. Laporan memuat semua undangan, termasuk yang tidak hadir.
- QR berisi tantangan acak yang ditandatangani HMAC, terikat pada satu sesi, dan bisa dicabut. Kode 6 digit diturunkan dari tantangan yang sama dan berganti tiap 60 detik.
- Hadir dihitung dari waktu server. Lokasi diperiksa di server terhadap titik dan radius kegiatan.
- Bila GPS atau kamera gagal, Kadep HCO mencatat manual dengan alasan. Catatan asal tidak ditimpa, perubahannya masuk riwayat.

**Alasan.** QR mudah difoto dan disebar. Undangan, akun aktif, dan lokasi membuat foto QR saja tidak cukup.

**Akibat.**

- Kunci tanda tangan diturunkan dari `BETTER_AUTH_SECRET`; menggantinya membatalkan QR.
- Lokasi dari browser tetap bisa dipalsukan. Ini pencegah, bukan bukti mutlak.
- Titik GPS hanya disimpan untuk scan yang berhasil dan tidak dikirim ke layar mana pun.
