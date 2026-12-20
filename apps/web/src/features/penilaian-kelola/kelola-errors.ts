const KELOLA_ERROR_MESSAGES: Record<string, string> = {
	HCO_KADEP_OR_SUPERADMIN_REQUIRED:
		"Aksi ini hanya tersedia untuk KADEP HCO, Superadmin, atau pemegang hak setup penilaian.",
	EVALUATION_SETUP_ADMIN_REQUIRED:
		"Hanya KADEP HCO atau Superadmin yang dapat memberi atau mencabut hak setup penilaian.",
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
		"Periode belum dapat dikunci karena masih ada komponen wajib yang belum lengkap.",
	EVALUATION_FINALIZED_OPEN_REVISION_REQUIRED:
		"Periode sudah dikunci. Buka revisi dulu sebelum mengoreksi skor.",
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
