const FORM_VALIDATION_PREFIX = "FORM_VALIDATION: ";

const FORM_ERROR_MESSAGES: Record<string, string> = {
	HCO_REQUIRED:
		"Hanya pengurus HCO atau Superadmin yang dapat mengelola formulir.",
	SR_REQUIRED: "Pengisian formulir internal hanya untuk akun SR aktif.",
	FORM_NOT_FOUND: "Formulir tidak ditemukan.",
	FORM_NOT_DRAFT: "Aksi ini hanya berlaku untuk formulir berstatus draf.",
	FORM_NOT_PUBLISHED: "Formulir belum diterbitkan atau sudah ditutup.",
	FORM_CLOSED: "Formulir sudah ditutup dan tidak dapat diubah lagi.",
	FORM_LOCKED: "Pertanyaan dan cakupan terkunci setelah formulir diterbitkan.",
	FORM_CLOSE_IN_PAST: "Waktu tutup harus lebih lambat dari waktu sekarang.",
	FORM_HAS_RESPONSES:
		"Formulir yang sudah menerima respons tidak dapat dihapus.",
	FORM_NOT_OPEN: "Formulir sedang tidak dibuka untuk pengisian.",
	FORM_SELF_EVALUATION: "Kamu tidak dapat menilai diri sendiri.",
	FORM_TARGET_NOT_ELIGIBLE:
		"Target tidak termasuk daftar SR yang dapat dinilai pada formulir ini.",
	FORM_DUPLICATE_RESPONSE:
		"Respons untuk SR ini sudah pernah dikirim dan tidak dapat dikirim ulang.",
	FORM_RESPONSE_DUPLICATE_COMPONENT:
		"Respons dari responden ini untuk komponen tertaut sudah tercatat.",
	FORM_RESPONSE_NOT_FOUND: "Respons formulir tidak ditemukan.",
	FORM_RESPONSE_EXCLUDED: "Respons ini sudah dikecualikan.",
	FORM_RESPONSE_ACTIVE: "Respons ini sudah dalam status aktif.",
	FORM_RATE_LIMITED:
		"Terlalu banyak permintaan dari perangkat ini. Tunggu sebentar lalu coba lagi.",
	FORM_RATE_LIMIT_UNAVAILABLE:
		"Layanan pembatas laju sedang sibuk. Coba beberapa saat lagi.",
	SELF_CORRECTION_NOT_ALLOWED:
		"Respons tentang dirimu hanya dapat diubah oleh anggota HCO lain.",
	EVALUATION_PERIOD_FINALIZED:
		"Periode penilaian sudah dikunci sehingga perubahan formulir tidak diizinkan.",
	EVALUATION_PERIOD_NOT_FOUND: "Periode penilaian tidak ditemukan.",
};

export function formErrorMessage(
	error: unknown,
	fallback = "Gagal memproses formulir. Periksa koneksi lalu coba lagi.",
): string {
	if (!error || typeof error !== "object") return fallback;
	const raw =
		"message" in error && typeof error.message === "string"
			? error.message.trim()
			: "";
	if (!raw) return fallback;
	if (raw.startsWith(FORM_VALIDATION_PREFIX)) {
		return raw.slice(FORM_VALIDATION_PREFIX.length).trim() || fallback;
	}
	if (raw in FORM_ERROR_MESSAGES) {
		return FORM_ERROR_MESSAGES[raw] ?? fallback;
	}
	for (const [code, message] of Object.entries(FORM_ERROR_MESSAGES)) {
		if (raw.includes(code)) return message;
	}
	return fallback;
}
