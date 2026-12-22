const MESSAGES: Record<string, string> = {
	COMMITTEE_DUPLICATE: "Nama itu sudah dipakai. Pakai nama lain.",
	COMMITTEE_NOT_EMPTY:
		"Kepanitiaan masih punya divisi, anggota, atau kegiatan. Kosongkan dulu.",
	COMMITTEE_NOT_FOUND: "Kepanitiaan tidak ditemukan. Muat ulang halaman.",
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
	fallback = "Gagal menyimpan. Periksa isian lalu coba lagi.",
) {
	const raw = error instanceof Error ? error.message : "";
	for (const [code, text] of Object.entries(MESSAGES))
		if (raw.includes(code)) return text;
	return fallback;
}
