/** Pemetaan kode kesalahan API penilaian ke pesan Bahasa Indonesia yang jelas. */
const PENILAIAN_ERROR_MESSAGES: Record<string, string> = {
	EVALUATION_DUPLICATE_SUBMISSION:
		"Nilai untuk rekan ini sudah pernah dikirim dan tidak dapat dikirim ulang.",
	DEPARTMENT_EVALUATION_ALREADY_FILLED:
		"Penilaian departemen untuk anggota ini sudah diisi oleh penilai lain.",
	SELF_EVALUATION_NOT_ALLOWED: "Kamu tidak dapat menilai diri sendiri.",
	EVENT_NOT_FINISHED:
		"Kegiatan belum selesai sehingga penilaian belum dapat diisi.",
	EVENT_EVALUATION_CLOSED:
		"Batas waktu pengisian penilaian kegiatan ini sudah berakhir.",
	EVALUATION_PERIOD_FINALIZED:
		"Periode penilaian sudah dikunci sehingga nilai baru tidak dapat dikirim.",
	EVALUATION_PERIOD_IN_REVISION:
		"Periode penilaian sedang dalam tahap revisi. Hubungi HCO bila ada koreksi.",
	EVALUATION_TARGET_NOT_ALLOWED:
		"Target tidak termasuk daftar yang dapat kamu nilai pada tugas ini.",
	DEPARTMENT_EVALUATOR_NOT_ALLOWED:
		"Peran kamu tidak memiliki wewenang menilai departemen pada periode ini.",
	DEPARTMENT_QUARTER_LOCKED:
		"Triwulan departemen yang dipilih sudah dikunci atau tidak sesuai periode aktif.",
	EVALUATION_ACCESS_DENIED:
		"Akun ini tidak memiliki akses ke modul penilaian SR.",
	SR_IDENTITY_REQUIRED:
		"Rekap pribadi hanya tersedia untuk akun Student Representative (SR) aktif.",
	SR_EVALUATOR_IDENTITY_REQUIRED:
		"Tugas penilaian hanya tersedia untuk akun Student Representative (SR) aktif.",
	PERIOD_EVENT_NOT_FOUND:
		"Kegiatan penilaian tidak ditemukan pada periode ini.",
	EVALUATION_PERIOD_NOT_FOUND: "Periode penilaian tidak ditemukan.",
};

export function penilaianErrorMessage(
	error: unknown,
	fallback = "Gagal memproses penilaian. Periksa koneksi lalu coba lagi.",
): string {
	if (!error || typeof error !== "object") return fallback;
	const raw =
		"message" in error && typeof error.message === "string"
			? error.message.trim()
			: "";
	if (!raw) return fallback;
	if (raw in PENILAIAN_ERROR_MESSAGES) {
		return PENILAIAN_ERROR_MESSAGES[raw] ?? fallback;
	}
	for (const [code, message] of Object.entries(PENILAIAN_ERROR_MESSAGES)) {
		if (raw.includes(code)) return message;
	}
	return fallback;
}
