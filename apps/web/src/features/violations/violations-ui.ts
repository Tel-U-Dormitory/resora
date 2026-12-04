import {
	VIOLATION_TYPE_LABELS,
	VIOLATION_TYPES,
	type ViolationType,
} from "@resora/api/modules/violations/violations.contracts";

export { VIOLATION_TYPE_LABELS, VIOLATION_TYPES, type ViolationType };

/**
 * Chart colour per violation type: fixed by type (never by rank), the five
 * named types take the categorical slots in contract order and "Lainnya"
 * (or an unknown value) takes the neutral "other" colour.
 */
export type ViolationChartToken =
	| "--chart-1"
	| "--chart-2"
	| "--chart-3"
	| "--chart-4"
	| "--chart-5"
	| "--chart-other";
const VIOLATION_CHART_TOKENS: ViolationChartToken[] = [
	"--chart-1",
	"--chart-2",
	"--chart-3",
	"--chart-4",
	"--chart-5",
];
export function violationTypeChartToken(
	value: string | null | undefined,
): ViolationChartToken {
	const named: string[] = VIOLATION_TYPES.filter((type) => type !== "LAINNYA");
	const index = value ? named.indexOf(value) : -1;
	return VIOLATION_CHART_TOKENS[index] ?? "--chart-other";
}

export function violationTypeLabel(value: string | null | undefined) {
	return value && value in VIOLATION_TYPE_LABELS
		? VIOLATION_TYPE_LABELS[value as ViolationType]
		: null;
}

export function violationError(error: unknown) {
	const message = error instanceof Error ? error.message : "";
	const code = (error as { data?: { code?: string } } | null)?.data?.code;
	if (code === "UNAUTHORIZED") return "Sesi berakhir. Silakan masuk kembali.";
	const messages: Record<string, string> = {
		VIOLATIONS_ACCESS_DENIED:
			"Akun ini tidak memiliki akses ke data pelanggaran.",
		VIOLATION_SR_REPORTER_REQUIRED:
			"Hanya SR aktif yang dapat membuat laporan.",
		VIOLATION_NOT_OWNER:
			"Hanya pelapor atau SUPERADMIN yang dapat mengubah laporan ini.",
		VIOLATION_NOT_FOUND: "Laporan tidak ditemukan atau sudah tidak tersedia.",
		VIOLATION_ALREADY_DELETED: "Laporan ini sudah dihapus.",
		VIOLATION_VERSION_CONFLICT:
			"Laporan berubah sejak dibuka. Muat ulang sebelum menyimpan.",
		VIOLATION_KTM_INVALID:
			"File KTM tidak valid. Gunakan JPG, PNG, atau WEBP maksimal 10 MiB.",
		VIOLATIONS_STORAGE_UNAVAILABLE: "Penyimpanan bukti belum dikonfigurasi.",
		VIOLATION_UPLOAD_INTENT_INVALID:
			"Waktu unggah habis. Pilih ulang file KTM.",
		VIOLATION_BUILDING_CONFIRMATION_STALE:
			"Penugasan gedung berubah. Muat ulang halaman.",
		VIOLATIONS_BUILDING_UNAVAILABLE: "Gedung yang dipilih sudah tidak aktif.",
		VIOLATION_IDEMPOTENCY_CONFLICT:
			"Pengiriman sebelumnya berbeda. Muat ulang lalu coba kembali.",
		VIOLATIONS_FUTURE_DATE_NOT_ALLOWED:
			"Tanggal kejadian tidak boleh di masa depan.",
		VIOLATION_UPDATE_EMPTY:
			"Ubah minimal satu data atau lampirkan foto KTM baru.",
		VIOLATIONS_DATE_RANGE_INVALID:
			"Tanggal mulai tidak boleh melebihi tanggal akhir.",
		VIOLATION_HISTORY_ACCESS_DENIED:
			"Akun ini tidak memiliki akses ke riwayat audit laporan tersebut.",
	};
	return (
		messages[message] ??
		"Permintaan belum dapat diproses. Periksa isian dan koneksi, lalu coba kembali."
	);
}

export function formatViolationDate(value: string | Date) {
	return new Intl.DateTimeFormat("id-ID", {
		dateStyle: "medium",
		timeZone: "Asia/Jakarta",
	}).format(
		typeof value === "string"
			? new Date(`${value.slice(0, 10)}T00:00:00+07:00`)
			: value,
	);
}

export function todayInJakarta() {
	const parts = new Intl.DateTimeFormat("en-CA", {
		timeZone: "Asia/Jakarta",
		year: "numeric",
		month: "2-digit",
		day: "2-digit",
	}).formatToParts(new Date());
	const values = Object.fromEntries(
		parts.map(({ type, value }) => [type, value]),
	);
	return `${values.year}-${values.month}-${values.day}`;
}
