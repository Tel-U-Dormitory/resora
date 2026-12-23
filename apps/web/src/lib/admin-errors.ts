const MESSAGES: Record<string, string> = {
	MEDIA_DIPAKAI: "Ada media yang masih dipakai. Lepas dulu dari kontennya.",
	LAPORAN_TIDAK_ADA:
		"Datanya nggak ketemu atau sudah dihapus. Muat ulang halaman, ya.",
	LAPORAN_BUKAN_HAK: "Akunmu belum punya akses untuk ini.",
	LAPORAN_BERUBAH:
		"Ada yang baru mengubah datanya. Muat ulang, lalu coba lagi, ya.",
	ALASAN_WAJIB: "Tulis alasannya dulu.",
	DT_SUDAH_ADA: "NIM ini sudah terdaftar di Dorm Team dan belum berakhir.",
	DT_MASA_LEWAT: "Tanggal akhirnya sudah lewat. Ubah datanya dulu.",
	PERIOD_MUST_EXTEND: "Pilih tanggal setelah masa sekarang berakhir.",
	KAMAR_GEDUNG_LAIN: "Kamu hanya bisa memeriksa kamar di gedungmu.",
	KAMAR_SUDAH_TERKIRIM: "Laporan kamar ini sudah dikirim.",
	KAMAR_BELUM_LENGKAP: "Laporannya belum lengkap.",
	KAMAR_SUDAH_ADA: "Nomor kamar itu sudah ada di gedung ini.",
	PERIODE_TIDAK_BUKA: "Periode inspeksinya sedang tidak dibuka.",
	PERIODE_BENTROK: "Ada periode lain di gedung yang sama pada tanggal itu.",
	PENDAFTARAN_PENUH: "Yah, kuotanya baru saja penuh.",
	PENDAFTARAN_TUTUP: "Pendaftarannya sudah ditutup.",
	PENDAFTARAN_WAKTU: "Waktu tutup harus setelah waktu buka.",
	ACARA_WAKTU: "Masa selesai sebelum mulai? Cek lagi waktunya.",
	PERANGKAT_SUDAH_DAFTAR:
		"Perangkat ini sudah dipakai mendaftar di kegiatan ini. Minta panitia menambahkan orang lain.",
	EMAIL_SUDAH_ADA:
		"Email ini sudah terdaftar di kegiatan ini. Buka tiketnya dari perangkat yang kamu pakai mendaftar, atau minta tautannya ke panitia.",
	PESERTA_DI_DAFTAR:
		"Email atau NIM ini sudah terdaftar. Cari orangnya di daftar peserta.",
	PESERTA_SUDAH_ADA:
		"NIM atau nomor identitas ini sudah terdaftar di kegiatan ini.",
	KUOTA_KURANG: "Kuotanya lebih kecil dari jumlah yang sudah mendaftar.",
	SCAN_BUKAN_HARINYA: "Scan hanya bisa pada hari kegiatan.",
	LAPORAN_TANGGAL: "Tanggalnya masih di masa depan. Cek lagi, ya.",
	ASPIRASI_KUOTA: "Kamu sudah kirim 3 aspirasi hari ini. Lanjut besok, ya.",
	ASPIRASI_JEDA: "Napas dulu 1 menit, baru kirim lagi. Tulisanmu aman di sini.",
	ASPIRASI_SEDANG_TERBIT:
		"Aspirasi ini sedang terbit. Tarik dulu sebelum mengubahnya.",
	ASPIRASI_PENYUSUN_SAMA:
		"Teks ini kamu yang menyusun, jadi pengelola lain yang menerbitkan.",
	BROADCAST_ACCESS_DENIED: "Akun ini tidak berhak mengubahnya.",
	BROADCAST_NOT_FOUND:
		"Isinya tidak ditemukan atau sudah berakhir. Muat ulang halaman, ya.",
	COMMITTEE_DUPLICATE: "Nama itu sudah ada yang punya. Cari yang lain, ya.",
	COMMITTEE_NOT_EMPTY:
		"Kepanitiaan masih punya divisi, anggota, atau kegiatan. Kosongkan dulu.",
	COMMITTEE_NOT_FOUND: "Kepanitiaan tidak ditemukan. Muat ulang halaman, ya.",
	COMMITTEE_MEMBER_INELIGIBLE:
		"Anggota itu tidak aktif atau tidak memenuhi syarat.",
	COMMITTEE_REFERENCE_IN_USE:
		"Masih dipakai kegiatan atau penilaian, jadi tidak bisa dihapus.",
	COMMITTEE_BONUS_MANAGE_REQUIRED:
		"Bonus jabatan hanya bisa diatur Kadep HCO, Superadmin, atau anggota HCO yang diberi akses.",
	COMMITTEE_BONUS_SELF_EDIT_DENIED:
		"Kamu tidak bisa mengubah bonus jabatanmu sendiri. Minta HCO lain.",
	COMMITTEE_MAIN_EVENT_INVALID:
		"Event itu tidak bisa menjadi event utama. Pilih event lain.",
	EVALUATION_PERIOD_FINALIZED:
		"Periode penilaiannya sudah terkunci. Buka revisi dulu untuk mengubahnya.",
	COMMITTEE_ACCESS_DENIED: "Akun ini tidak berhak mengelola kepanitiaan.",
	EVALUATION_MANUAL_MANAGE_REQUIRED:
		"Master jabatan hanya bisa diubah pemegang hak konfigurasi penilaian.",
	COMMITTEE_POSITION_CODE_INVALID:
		"Kode jabatan: 2–32 karakter huruf besar, angka, atau garis bawah.",
	COMMITTEE_POSITION_CODE_RESERVED: "Kode itu dicadangkan sistem.",
	SUPERADMIN_REQUIRED: "Hanya Superadmin yang bisa melakukan ini.",
	NIM_OR_EMAIL_EXISTS: "NIM atau email sudah terdaftar.",
	NIM_EXISTS: "NIM atau username ini sudah dipakai akun lain.",
	EMAIL_EXISTS: "Email ini sudah dipakai akun lain.",
	PERIOD_NAME_EXISTS: "Nama periode sudah dipakai.",
	PERIOD_NOT_FOUND: "Periode tidak ditemukan.",
	INVALID_PERIOD_DATES: "Tanggal selesai tidak boleh sebelum tanggal mulai.",
	PERMISSION_TARGET_INELIGIBLE: "Akun ini tidak memenuhi syarat untuk hak itu.",
	PERMISSION_ALREADY_INTRINSIC:
		"Akun ini sudah punya hak itu lewat jabatannya.",
	"Data akun sudah berubah":
		"Data akun sudah berubah. Muat ulang daftar lalu coba lagi.",
	INVALID_CREDENTIAL_ACCOUNT: "Akun ini tidak bisa direset kata sandinya.",
};

/** Pesan galat server → kalimat Indonesia; kode tak dikenal → pesan umum. */
export function adminErrorMessage(
	error: unknown,
	fallback = "Belum tersimpan. Cek isiannya, lalu coba lagi.",
) {
	const raw = error instanceof Error ? error.message : "";
	for (const [code, text] of Object.entries(MESSAGES))
		if (raw.includes(code)) return text;
	return fallback;
}
