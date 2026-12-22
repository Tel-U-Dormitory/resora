const KELOLA_ERROR_MESSAGES: Record<string, string> = {
	HCO_KADEP_OR_SUPERADMIN_REQUIRED:
		"Akun ini tidak berhak melakukan aksi ini. Membuka revisi hanya untuk KADEP HCO dan Superadmin; pengaturan lain juga untuk anggota HCO yang diberi hak setup.",
	EVALUATION_SETUP_ADMIN_REQUIRED:
		"Hanya KADEP HCO atau Superadmin yang dapat memberi atau mencabut hak setup penilaian.",
	SUPERADMIN_REQUIRED: "Hak ini hanya dapat diatur oleh Superadmin.",
	PERMISSION_TARGET_INELIGIBLE:
		"Akun ini belum memenuhi syarat menerima hak tersebut.",
	HCO_REQUIRED: "Hanya anggota HCO aktif yang dapat melakukan aksi ini.",
	EVALUATION_MANUAL_MANAGE_REQUIRED:
		"Akun ini tidak berhak mengisi nilai manual. Minta hak nilai manual kepada Superadmin.",
	MANUAL_ACCESS_REQUIRED:
		"Akun ini tidak berhak mencatat kehadiran manual. Minta hak koreksi kehadiran kepada Kadep HCO.",
	SELF_ATTENDANCE_EDIT_NOT_ALLOWED:
		"Kamu tidak dapat mencatat kehadiranmu sendiri.",
	SELF_MODERATION_NOT_ALLOWED:
		"Komentar tentang dirimu dimoderasi oleh anggota HCO lain.",
	COMMENT_RECORD_NOT_FOUND: "Komentar tidak ditemukan. Muat ulang halaman.",
	MANUAL_EVALUATION_TARGET_INCOMPLETE:
		"Data nilai belum lengkap. Pilih penilai atau triwulan lebih dulu.",
	MANUAL_EVALUATOR_NOT_VALID_FOR_TARGET:
		"Penilai yang dipilih tidak bertugas menilai SR ini.",
	TARGET_NOT_IN_EVENT_ROSTER: "SR ini tidak terdaftar pada kegiatan tersebut.",
	EVENT_CANCELLED: "Kegiatan ini dibatalkan sehingga tidak dinilai.",
	EVALUATION_PREFINAL_ACCESS_DENIED:
		"Akun ini tidak memiliki akses ke data pra-final semua SR.",
	EVALUATION_TARGET_ACCESS_DENIED:
		"Kamu tidak berhak melihat detail penilaian SR tersebut.",
	EVALUATION_PERIOD_FINALIZED:
		"Periode sudah dikunci. Buka revisi terlebih dahulu untuk mengubah data.",
	EVALUATION_PERIOD_ALREADY_FINAL: "Periode penilaian ini sudah dikunci.",
	EVALUATION_PERIOD_NOT_FINAL:
		"Revisi hanya dapat dibuka pada periode yang sudah dikunci.",
	EVALUATION_INCOMPLETE_CANNOT_FINALIZE:
		"Masih ada nilai yang belum lengkap. Periode yang sudah berakhir bisa tetap dikunci lewat pilihan “Kunci walau belum lengkap”.",
	EVALUATION_FINALIZED_OPEN_REVISION_REQUIRED:
		"Periode sudah dikunci. Buka revisi dulu sebelum mengoreksi skor.",
	EVALUATION_REMINDER_AFTER_LOCK:
		"Hari pengingat tidak boleh setelah hari kunci.",
	SELF_CORRECTION_NOT_ALLOWED:
		"Kamu tidak dapat mengoreksi skor milik sendiri.",
	EVALUATION_SCORE_NOT_FOUND: "Data skor yang dipilih tidak ditemukan.",
	EVALUATION_PERIOD_NOT_FOUND: "Periode penilaian tidak ditemukan.",
	EVALUATION_PERIOD_UPDATE_EMPTY:
		"Tidak ada perubahan konfigurasi yang dikirim.",
	EVALUATION_DATE_RANGE_INVALID: "Tanggal selesai harus setelah tanggal mulai.",
	EVALUATION_SCHEDULE_RANGE_INVALID:
		"Rentang tanggal jadwal instrumen tidak valid.",
	ACCOUNT_NOT_FOUND: "Akun SR yang dipilih tidak ditemukan.",
};

export function kelolaErrorMessage(
	error: unknown,
	fallback = "Gagal memproses permintaan. Periksa data lalu coba lagi.",
): string {
	if (!error || typeof error !== "object") return fallback;
	const raw =
		"message" in error && typeof error.message === "string"
			? error.message.trim()
			: "";
	if (!raw) return fallback;
	if (raw in KELOLA_ERROR_MESSAGES) {
		return KELOLA_ERROR_MESSAGES[raw] ?? fallback;
	}
	for (const [code, message] of Object.entries(KELOLA_ERROR_MESSAGES)) {
		if (raw.includes(code)) return message;
	}
	return fallback;
}
