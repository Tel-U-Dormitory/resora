import {
	DAILY_LOG_ACTIVITY_LABELS,
	DAILY_LOG_CONTEXT_LABELS,
	DAILY_LOG_REVIEW_LABELS,
	type DailyLogActivityType,
	type DailyLogReviewStatus,
} from "@resora/api/modules/daily-log/daily-log.contracts";
import { TRPCClientError } from "@trpc/client";
import type { Tone } from "@/components/native/list";
import { ImageUploadError } from "@/utils/image-upload";

export {
	DAILY_LOG_ACTIVITY_LABELS,
	DAILY_LOG_ACTIVITY_TYPES,
	DAILY_LOG_BODY_MAX,
	DAILY_LOG_CONTEXT_LABELS,
	DAILY_LOG_CONTEXT_TYPES,
	DAILY_LOG_IMAGE_TYPES,
	DAILY_LOG_REVIEW_LABELS,
	DAILY_LOG_REVIEW_STATUSES,
	DAILY_LOG_REVIEW_TARGETS,
	DAILY_LOG_SUMMARY_MAX,
	type DailyLogActivityType,
	type DailyLogContextType,
	type DailyLogFeedScope,
	type DailyLogReviewStatus,
} from "@resora/api/modules/daily-log/daily-log.contracts";

export const reviewTone: Record<DailyLogReviewStatus, Tone> = {
	MENUNGGU: "info",
	DITINJAU: "neutral",
	PERLU_TINDAK_LANJUT: "warning",
	SELESAI: "success",
};

export const activityTone: Record<DailyLogActivityType, Tone> = {
	PENDAMPINGAN: "primary",
	KEGIATAN_GEDUNG: "success",
	KOORDINASI: "accent",
	KEJADIAN: "danger",
	LAINNYA: "neutral",
};

export const activityShortLabel: Record<DailyLogActivityType, string> = {
	PENDAMPINGAN: "Pendampingan",
	KEGIATAN_GEDUNG: "Kegiatan gedung",
	KOORDINASI: "Koordinasi",
	KEJADIAN: "Kejadian",
	LAINNYA: "Lainnya",
};

export const historyActionLabel: Record<string, string> = {
	SUBMITTED: "Laporan dikirim",
	CORRECTED: "Laporan dikoreksi",
	REVIEW_CHANGED: "Status review diubah",
	NOTE_ADDED: "Catatan tindak lanjut ditambahkan",
	CANDIDATE_CHANGED: "Penanda calon publikasi diubah",
};

const fieldLabels: Record<string, string> = {
	contextType: "Konteks",
	contextBuildingId: "Gedung",
	contextDepartmentCode: "Departemen",
	contextEventTitle: "Kegiatan",
	activityDate: "Tanggal",
	activityType: "Jenis",
	location: "Lokasi",
	summary: "Ringkasan",
	body: "Uraian",
	isRestricted: "Akses",
	mediaCount: "Foto",
};

function describeValue(field: string, value: unknown) {
	if (value === null || value === undefined || value === "") return "kosong";
	if (field === "activityType")
		return DAILY_LOG_ACTIVITY_LABELS[value as DailyLogActivityType] ?? value;
	if (field === "contextType")
		return (
			DAILY_LOG_CONTEXT_LABELS[
				value as keyof typeof DAILY_LOG_CONTEXT_LABELS
			] ?? value
		);
	if (field === "isRestricted") return value ? "Terbatas" : "Internal";
	if (field === "activityDate") return formatActivityDate(String(value));
	return String(value);
}

/** Human readable lines for one history entry. */
export function historyDetail(entry: {
	action: string;
	before: Record<string, unknown> | null;
	after: Record<string, unknown> | null;
}): string[] {
	if (entry.action === "REVIEW_CHANGED") {
		const from = entry.before?.reviewStatus as DailyLogReviewStatus | undefined;
		const to = entry.after?.reviewStatus as DailyLogReviewStatus | undefined;
		return to
			? [
					`${from ? DAILY_LOG_REVIEW_LABELS[from] : "—"} → ${DAILY_LOG_REVIEW_LABELS[to]}`,
				]
			: [];
	}
	if (entry.action === "CANDIDATE_CHANGED")
		return [
			entry.after?.publicationCandidate
				? "Ditandai layak dipublikasikan"
				: "Penanda layak publikasi dilepas",
		];
	if (entry.action === "CORRECTED") {
		const after = entry.after ?? {};
		const lines = Object.keys(after)
			// Building ID/department code changes are summarised by their context label.
			.filter(
				(field) => field !== "contextBuildingId" && field !== "contextEventId",
			)
			.map((field) => {
				const label = fieldLabels[field] ?? field;
				if (field === "body") return "Uraian diperbarui";
				if (field === "mediaCount") return `Foto: ${after[field]} terlampir`;
				return `${label}: ${describeValue(field, entry.before?.[field])} → ${describeValue(field, after[field])}`;
			});
		return lines.length ? lines : ["Tidak ada perubahan isi"];
	}
	return [];
}

const activityDateFormat = new Intl.DateTimeFormat("id-ID", {
	timeZone: "UTC",
	weekday: "short",
	day: "numeric",
	month: "short",
	year: "numeric",
});
const dateTime = new Intl.DateTimeFormat("id-ID", {
	timeZone: "Asia/Jakarta",
	day: "numeric",
	month: "short",
	hour: "2-digit",
	minute: "2-digit",
});

/** `activityDate` is a calendar date (YYYY-MM-DD) without a time zone. */
export function formatActivityDate(value: string) {
	return activityDateFormat.format(new Date(`${value}T00:00:00Z`));
}

export function formatWib(value: Date | string | null | undefined) {
	return value ? `${dateTime.format(new Date(value))} WIB` : "—";
}

/** Compact relative time like social feeds: "baru saja", "5 mnt", "3 jam", else date. */
export function relativeTime(value: Date | string, now = new Date()) {
	const date = new Date(value);
	const seconds = Math.max(0, (now.getTime() - date.getTime()) / 1000);
	if (seconds < 60) return "baru saja";
	if (seconds < 3600) return `${Math.floor(seconds / 60)} mnt`;
	if (seconds < 86_400) return `${Math.floor(seconds / 3600)} jam`;
	if (seconds < 7 * 86_400) return `${Math.floor(seconds / 86_400)} hr`;
	return new Intl.DateTimeFormat("id-ID", {
		timeZone: "Asia/Jakarta",
		day: "numeric",
		month: "short",
	}).format(date);
}

export function initials(name: string) {
	const parts = name.trim().split(/\s+/).filter(Boolean);
	return (
		(parts[0]?.[0] ?? "S") + (parts.length > 1 ? (parts.at(-1)?.[0] ?? "") : "")
	).toUpperCase();
}

// Stable avatar hue per user so a feed is easy to scan (decorative only).
const avatarTones: Tone[] = ["primary", "accent", "success", "info", "warning"];
export function avatarTone(userId: string): Tone {
	let hash = 0;
	for (const character of userId)
		hash = (hash * 31 + character.charCodeAt(0)) | 0;
	return avatarTones[Math.abs(hash) % avatarTones.length] ?? "primary";
}

const errorMessages: Record<string, string> = {
	DAILY_LOG_ACCESS_DENIED:
		"Akun kamu tidak memiliki akses Berita Acara. Fitur ini untuk SR aktif.",
	DAILY_LOG_WRITE_DENIED: "Hanya SR aktif yang dapat menulis berita acara.",
	DAILY_LOG_CONTEXT_DENIED:
		"Konteks ini di luar penugasanmu. Pilih gedung, departemen, atau kegiatanmu sendiri.",
	DAILY_LOG_CONTEXT_INVALID: "Konteks sudah tidak aktif. Pilih konteks lain.",
	DAILY_LOG_DATE_INVALID:
		"Tanggal aktivitas tidak boleh di masa depan atau lebih dari setahun lalu.",
	DAILY_LOG_NOT_FOUND: "Laporan tidak ditemukan atau tidak dapat kamu lihat.",
	DAILY_LOG_VERSION_CONFLICT:
		"Laporan ini baru saja berubah. Muat ulang lalu coba lagi.",
	DAILY_LOG_LOCKED:
		"Laporan sudah ditandai selesai oleh pengawas dan tidak dapat dikoreksi lagi.",
	DAILY_LOG_EDIT_DENIED: "Hanya pembuat laporan yang dapat menyuntingnya.",
	DAILY_LOG_NOT_DRAFT: "Laporan yang sudah dikirim tidak dapat dihapus.",
	DAILY_LOG_REVIEW_DENIED:
		"Kamu tidak dapat mereview laporan ini. Laporan sendiri tidak bisa direview.",
	DAILY_LOG_NOTE_DENIED: "Catatan tindak lanjut hanya untuk pengawas laporan.",
	DAILY_LOG_CANDIDATE_DENIED:
		"Kamu tidak dapat mengubah penanda publikasi ini.",
	DAILY_LOG_RESTRICTED:
		"Laporan terbatas tidak dapat diajukan sebagai bahan publikasi.",
	DAILY_LOG_OVERSIGHT_DENIED:
		"Ringkasan dan ekspor hanya untuk Pimpinan SR dan KADEP.",
	DAILY_LOG_STORAGE_UNAVAILABLE:
		"Penyimpanan foto belum tersedia di server. Kirim laporan tanpa foto.",
	DAILY_LOG_UPLOAD_INVALID: "Unggahan kedaluwarsa. Pilih foto lagi.",
	DAILY_LOG_IMAGE_INVALID:
		"Foto tidak valid. Gunakan JPG, PNG, atau WebP maksimal 10 MB.",
	DAILY_LOG_MEDIA_INVALID:
		"Ada foto yang tidak dapat dilampirkan. Unggah ulang.",
	DAILY_LOG_PERIOD_INVALID: "Periode kepengurusan tidak ditemukan.",
	DAILY_LOG_TEXT_INVALID: "Ada karakter yang tidak didukung pada teks.",
};

export function dailyLogErrorMessage(error: unknown) {
	if (error instanceof TRPCClientError) {
		const known = errorMessages[error.message];
		if (known) return known;
		if (error.data?.code === "BAD_REQUEST")
			return "Periksa kembali isian, lalu coba lagi.";
	}
	if (error instanceof ImageUploadError) return error.message;
	if (error instanceof TypeError)
		return "Koneksi terputus. Periksa internet lalu coba lagi.";
	return "Permintaan tidak dapat diproses. Coba lagi.";
}

function csvCell(value: unknown) {
	const text = value === null || value === undefined ? "" : String(value);
	// Neutralise spreadsheet formulas (CSV injection) before quoting.
	const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
	return `"${safe.replaceAll('"', '""')}"`;
}

export function toCsv(
	headers: readonly string[],
	rows: ReadonlyArray<readonly unknown[]>,
) {
	return [headers, ...rows]
		.map((row) => row.map(csvCell).join(","))
		.join("\r\n");
}
