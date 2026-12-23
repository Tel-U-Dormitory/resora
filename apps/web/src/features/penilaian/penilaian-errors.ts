/** Pemetaan kode kesalahan API penilaian ke pesan Bahasa Indonesia yang jelas. */
const PENILAIAN_ERROR_MESSAGES: Record<string, string> = {
	EVALUATION_DUPLICATE_SUBMISSION:
		"Nilai untuk rekan ini sudah pernah dikirim dan tidak bisa dikirim ulang.",
	DEPARTMENT_EVALUATION_ALREADY_FILLED:
		"Penilaian departemen untuk anggota ini sudah diisi oleh penilai lain.",
	SELF_EVALUATION_NOT_ALLOWED:
		"Menilai diri sendiri? Nice try. Pilih orang lain, ya.",
	EVENT_NOT_FINISHED:
		"Kegiatan belum selesai sehingga penilaian belum bisa diisi.",
	EVENT_EVALUATION_CLOSED:
		"Batas waktu pengisian penilaian kegiatan ini sudah berakhir.",
	EVALUATION_PERIOD_FINALIZED:
		"Periode penilaian sudah dikunci sehingga nilai baru tidak bisa dikirim.",
	EVALUATION_PERIOD_IN_REVISION:
		"Periode penilaian sedang dalam tahap revisi. Hubungi HCO bila ada koreksi.",
	EVALUATION_ACCESS_DENIED:
		"Akun ini tidak memiliki akses ke modul penilaian SR.",
	SR_IDENTITY_REQUIRED:
		"Rekap pribadi hanya tersedia untuk akun Student Representative (SR) aktif.",
	SR_EVALUATOR_IDENTITY_REQUIRED:
		"Tugas penilaian hanya tersedia untuk akun Student Representative (SR) aktif.",
	EVALUATION_PERIOD_NOT_FOUND: "Periode penilaian tidak ditemukan.",
};

export function penilaianErrorMessage(
	error: unknown,
	fallback = "Gagal memproses penilaian. Cek koneksimu, lalu coba lagi.",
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
