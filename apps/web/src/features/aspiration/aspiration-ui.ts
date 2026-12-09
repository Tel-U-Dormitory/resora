import {
	ASPIRATION_STATUS_LABELS,
	type AspirationCategory,
	type AspirationPublicationStatus,
	type AspirationStatus,
} from "@resora/api/modules/aspiration/aspiration.contracts";
import { TRPCClientError } from "@trpc/client";
import type { Tone } from "@/components/native/list";

export {
	ASPIRATION_BODY_MAX,
	ASPIRATION_BODY_MIN,
	ASPIRATION_CATEGORIES,
	ASPIRATION_CATEGORY_LABELS,
	ASPIRATION_DAILY_LIMIT,
	ASPIRATION_PUBLICATION_LABELS,
	ASPIRATION_PUBLICATION_STATUSES,
	ASPIRATION_REJECTION_LABELS,
	ASPIRATION_REJECTION_REASONS,
	ASPIRATION_STATUS_LABELS,
	ASPIRATION_STATUSES,
	type AspirationCategory,
	type AspirationPublicationStatus,
	type AspirationRejectionReason,
	type AspirationStatus,
} from "@resora/api/modules/aspiration/aspiration.contracts";

export const statusTone: Record<AspirationStatus, Tone> = {
	MASUK: "info",
	DITINJAU: "warning",
	DITINDAKLANJUTI: "primary",
	SELESAI: "success",
	DITOLAK: "neutral",
};

export const publicationTone: Record<AspirationPublicationStatus, Tone> = {
	NONE: "neutral",
	CANDIDATE: "accent",
	PUBLISHED: "success",
	WITHDRAWN: "warning",
};

export const categoryTone: Record<AspirationCategory, Tone> = {
	SARAN: "info",
	KRITIK: "warning",
	APRESIASI: "success",
	KELUHAN: "danger",
};

export const categoryHint: Record<AspirationCategory, string> = {
	SARAN: "Ide untuk perbaikan",
	KRITIK: "Hal yang perlu dibenahi",
	APRESIASI: "Hal baik yang perlu diakui",
	KELUHAN: "Masalah yang kamu alami",
};

// Verb labels for moderator status actions (FR-ASP-009/010).
export const statusActionLabel: Record<AspirationStatus, string> = {
	MASUK: "Kembalikan ke Masuk",
	DITINJAU: "Tandai ditinjau",
	DITINDAKLANJUTI: "Tandai ditindaklanjuti",
	SELESAI: "Tandai selesai",
	DITOLAK: "Tolak aspirasi",
};

export const historyActionLabel: Record<string, string> = {
	SUBMITTED: "Aspirasi masuk",
	STATUS_CHANGED: "Status diubah",
	SENSITIVITY_CHANGED: "Penanda sensitif diubah",
	NOTE_ADDED: "Catatan internal ditambahkan",
	PUBLIC_DRAFT_SAVED: "Teks publikasi disimpan",
	PUBLIC_DRAFT_DISCARDED: "Pengajuan publikasi dibatalkan",
	PUBLISHED: "Diterbitkan ke website",
	WITHDRAWN: "Ditarik dari website",
};

const dateTime = new Intl.DateTimeFormat("id-ID", {
	timeZone: "Asia/Jakarta",
	day: "numeric",
	month: "short",
	year: "numeric",
	hour: "2-digit",
	minute: "2-digit",
});
const shortDate = new Intl.DateTimeFormat("id-ID", {
	timeZone: "Asia/Jakarta",
	day: "numeric",
	month: "short",
});

export function formatWib(value: Date | string | null | undefined) {
	return value ? `${dateTime.format(new Date(value))} WIB` : "—";
}

export function formatShortDate(value: Date | string) {
	return shortDate.format(new Date(value));
}

export function historyDetail(entry: {
	action: string;
	beforeState: Record<string, unknown> | null;
	afterState: Record<string, unknown> | null;
}) {
	const status = entry.afterState?.status as AspirationStatus | undefined;
	if (entry.action === "STATUS_CHANGED" && status) {
		const from = entry.beforeState?.status as AspirationStatus | undefined;
		const label = (value: AspirationStatus) =>
			ASPIRATION_STATUS_LABELS[value] ?? value;
		return from ? `${label(from)} → ${label(status)}` : label(status);
	}
	if (entry.action === "SENSITIVITY_CHANGED")
		return entry.afterState?.isSensitive
			? "Ditandai sensitif"
			: "Penanda sensitif dilepas";
	if (
		entry.action === "WITHDRAWN" &&
		typeof entry.afterState?.reason === "string"
	)
		return `Alasan: ${entry.afterState.reason}`;
	return null;
}

const errorMessages: Record<string, string> = {
	ASPIRATION_SUBMIT_DENIED:
		"Akun kamu belum bisa mengirim aspirasi. Fitur ini untuk SR dan DT yang aktif.",
	ASPIRATION_ACCESS_DENIED:
		"Akun kamu tidak memiliki akses mengelola aspirasi. Hanya Departemen HCO dan Superadmin.",
	ASPIRATION_UNAVAILABLE:
		"Layanan aspirasi belum siap di server. Coba lagi nanti atau hubungi admin sistem.",
	ASPIRATION_DAILY_LIMIT:
		"Kamu sudah mengirim 3 aspirasi hari ini. Kirim lagi besok.",
	ASPIRATION_TOO_FREQUENT:
		"Tunggu sekitar satu menit sebelum mengirim aspirasi berikutnya.",
	ASPIRATION_TARGET_INVALID:
		"Gedung tujuan sudah tidak tersedia. Pilih tujuan lain.",
	ASPIRATION_NOT_FOUND: "Aspirasi tidak ditemukan.",
	ASPIRATION_VERSION_CONFLICT:
		"Aspirasi ini baru saja diubah pengelola lain. Muat ulang lalu coba lagi.",
	ASPIRATION_TRANSITION_INVALID:
		"Perubahan ini tidak berlaku untuk status saat ini. Muat ulang halaman.",
	ASPIRATION_WITHDRAW_FIRST:
		"Aspirasi sedang tampil di website. Tarik dari website terlebih dahulu.",
	ASPIRATION_SENSITIVE:
		"Aspirasi sensitif tidak bisa dipublikasikan. Lepas penanda sensitif bila memang aman.",
	ASPIRATION_SELF_PUBLISH:
		"Teks ini kamu siapkan sendiri. Minta pengelola lain untuk memeriksa dan menerbitkannya.",
	ASPIRATION_REJECTED: "Aspirasi yang ditolak tidak bisa dipublikasikan.",
	ASPIRATION_TEXT_INVALID: "Ada karakter yang tidak didukung pada teks.",
};

export function aspirationErrorMessage(error: unknown) {
	if (error instanceof TRPCClientError) {
		const known = errorMessages[error.message];
		if (known) return known;
		if (error.data?.code === "BAD_REQUEST")
			return "Periksa kembali isian, lalu coba lagi.";
	}
	if (error instanceof TypeError)
		return "Koneksi terputus. Periksa internet lalu coba lagi.";
	return "Permintaan tidak dapat diproses. Coba lagi.";
}

export function isConflict(error: unknown) {
	return (
		error instanceof TRPCClientError &&
		error.message === "ASPIRATION_VERSION_CONFLICT"
	);
}
