# ADR 0008: Notifikasi lewat Web Push

24 Desember 2026, berlaku.

**Keputusan.**

- Notifikasi perangkat memakai Web Push dengan kunci VAPID milik sendiri, bukan layanan pihak ketiga seperti OneSignal atau aplikasi native.
- Pendaftaran perangkat terikat ke sesi masuk. Sesi berakhir, pendaftarannya hilang.
- Server hanya mencatat alamat push, kunci enkripsinya, topik yang dibisukan, dan kabar yang sudah dikirim.

**Alasan.** RESORA sudah berupa PWA, dan Web Push bekerja di Android, komputer, dan iPhone tanpa toko aplikasi. HP bisa dipakai bergantian, jadi notifikasi akun lama tidak boleh tetap muncul. Isi notifikasi terenkripsi sampai ke perangkat, sehingga Google atau Apple hanya meneruskannya.

**Akibat.**

- Nada khusus tidak bisa dipasang dari web saat aplikasi ditutup. Itu baru mungkin dengan aplikasi native.
- Kunci VAPID harus tetap. Menggantinya membuat perangkat perlu mendaftar ulang, yang terjadi sendiri saat RESORA dibuka lagi.
- Pengiriman butuh server yang terus menyala.
