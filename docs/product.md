# Produk

RESORA dipakai Senior Resident (SR) asrama Telkom University untuk mengurus kegiatan, kehadiran, penilaian, dan laporan asrama di satu tempat. Sebagian besar dipakai lewat HP.

## Pengguna

| Aktor | Keterangan |
| --- | --- |
| `SR` | Pengguna utama. Punya departemen, jabatan, gedung, dan periode menjabat |
| `DT` | Dorm Team, mahasiswa yang membantu selama masa tugasnya |
| `DITMAWA` | Memantau, tidak mengubah data |
| `SYSTEM_ADMIN` | Akun pengelola sistem, bukan SR |
| Tanpa akun | Pendaftar kegiatan, pengisi formulir, dan pembaca situs asrama |

**Superadmin** adalah hak tambahan pada `SYSTEM_ADMIN` atau SR yang masih bertugas, bukan jenis akun.

Departemen: INTI, ADAPTIF, SOSIAL, AKADEMIK, SPIRITUAL, HCO, MEDIA, RND. Jabatan INTI: Ketum, Waketum, Sekretaris, Bendahara. Jabatan departemen lain: Kadep, Sekdep, Anggota.

## Siapa boleh apa

| Siapa | Boleh |
| --- | --- |
| Semua SR aktif | Hadir di kegiatan, isi penilaian yang ditugaskan, inDorm, pelanggaran, aspirasi, kebersihan gedungnya, scan peserta luar |
| HCO | Kelola kegiatan internal, kepanitiaan, aspirasi, izin SR; baca poin |
| Kadep HCO | Ditambah catat hadir manual, koreksi poin, atur klasifikasi nilai kegiatan, periode penilaian, dan buka revisi |
| ADAPTIF | Dorm Team semua gedung, kegiatan, absensi, dan izin DT, serta periode kebersihan, untuk Kadep atau anggota yang diberi izin |
| MEDIA | Kelola website asrama |
| INTI dan Kadep | Kirim pesan ke Inbox; kelola kegiatan peserta luar (Kadep hanya departemennya) |
| DT | Scan hadir, ajukan izin, inDorm, aspirasi, data dirinya |
| Ditmawa | Ringkasan `/ditmawa` dan membaca inDorm |
| Superadmin | Semua pengelolaan di atas, administrasi akun, pengumuman sistem, cadangan database |

Lima izin bisa diberikan per orang: catat hadir manual, nilai manual, dan pengaturan penilaian (anggota HCO), serta periode kebersihan dan PIC Dorm Team (anggota ADAPTIF).

Sumber aturan di kode: server `packages/api/src/modules/identity/identity-policy.ts` dan `packages/api/src/modules/identity/permission-catalog.ts`; layar `apps/web/src/lib/rbac.ts`. Server yang memutuskan, layar hanya menyembunyikan.

## Isi aplikasi

| Kebutuhan | Modul |
| --- | --- |
| Siapa bertugas dan boleh apa | [Akun dan identitas](modules/identitas/prd.md) |
| Hadir di kegiatan, izin, poin | [Kegiatan dan absensi](modules/kegiatan-absensi/prd.md) |
| Susunan panitia dan bonus | [Kepanitiaan](modules/kepanitiaan/prd.md) |
| Nilai kinerja SR | [Penilaian](modules/penilaian/prd.md) |
| Kegiatan untuk orang tanpa akun | [Peserta luar](modules/peserta-luar/prd.md) |
| Pesan pengurus dan info aplikasi | [Inbox dan pengumuman](modules/kabar/prd.md) |
| Kabar yang sampai ke HP | [Notifikasi](modules/notifikasi/prd.md) |
| Cerita sehari-hari | [inDorm](modules/indorm/prd.md) |
| Suara penghuni tanpa nama | [Aspirasi](modules/aspirasi/prd.md) |
| Catatan pelanggaran | [Pelanggaran](modules/pelanggaran/prd.md) |
| Inspeksi kamar | [Kebersihan kamar](modules/kebersihan/prd.md) |
| Mahasiswa bantu asrama | [Dorm Team](modules/dorm-team/prd.md) |
| Situs publik asrama | [Website asrama](modules/website-asrama/prd.md) |
| Apa yang harus dikerjakan sekarang | [Beranda dan Ditmawa](modules/beranda/prd.md) |

## Aturan umum

- Waktu mengikuti WIB dan jam server, bukan jam HP.
- Perubahan penting (koreksi, hapus, tolak) wajib beralasan dan tercatat siapa pelakunya.
- Data yang belum lengkap ditulis "belum lengkap", tidak dianggap nol.
- Akun nonaktif atau di luar periode menjabat langsung kehilangan akses, walau sesinya masih ada.

## Istilah

| Istilah | Arti |
| --- | --- |
| inDorm | Linimasa momen asrama, rute dan nama lamanya "berita acara" |
| Peserta luar | Orang tanpa akun yang mendaftar kegiatan |
| Sidak | Inspeksi mendadak, kategori kegiatan dengan poin sendiri |
| Izin 5K | Kesehatan, keluarga, kuliah, kegiatan kampus resmi, kondisi darurat |
| Panitia | Tim satu kegiatan: PIC, Kadiv, Wakadiv, sekretaris, bendahara, anggota |
| Tur foto | Foto udara dan dekat di situs asrama |

## Di luar cakupan

SSO kampus, integrasi data kampus, dan pembayaran.
