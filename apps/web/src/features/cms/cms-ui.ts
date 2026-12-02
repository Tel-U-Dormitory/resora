import {
	CMS_CATEGORY_LABELS,
	CMS_SECTION_LABELS,
	CMS_STATUS_LABELS,
	type CmsCategory,
	type CmsSection,
	type CmsStatus,
} from "@resora/api/modules/cms/cms.contracts";
import { TRPCClientError } from "@trpc/client";

export {
	CMS_CATEGORIES,
	CMS_CATEGORY_LABELS,
	CMS_IMAGE_TYPES,
	CMS_MAX_IMAGE_BYTES,
	CMS_MAX_IMAGES,
	CMS_SECTION_LABELS,
	CMS_SECTIONS,
	CMS_STATUS_LABELS,
	CMS_STATUSES,
	type CmsCategory,
	type CmsSection,
	type CmsStatus,
} from "@resora/api/modules/cms/cms.contracts";

export function contentTypeLabel(
	section: CmsSection,
	category: CmsCategory | null,
) {
	return section === "PRESTASI" || !category
		? CMS_SECTION_LABELS[section]
		: CMS_CATEGORY_LABELS[category];
}

export const statusBadgeClass: Record<CmsStatus, string> = {
	DRAFT: "border-border bg-surface-subtle text-text-secondary",
	PUBLISHED: "border-border bg-[var(--success-tint)] text-success",
	UNPUBLISHED: "border-border bg-[var(--warning-tint)] text-warning",
};

export function statusLabel(status: CmsStatus) {
	return CMS_STATUS_LABELS[status];
}

export function formatWib(value: Date | string | null | undefined) {
	if (!value) return "—";
	return `${new Intl.DateTimeFormat("id-ID", {
		timeZone: "Asia/Jakarta",
		day: "numeric",
		month: "short",
		year: "numeric",
		hour: "2-digit",
		minute: "2-digit",
	}).format(new Date(value))} WIB`;
}

export const auditActionLabel: Record<string, string> = {
	CREATED: "Membuat draft",
	UPDATED: "Mengubah konten",
	PUBLISHED: "Menerbitkan",
	UNPUBLISHED: "Menarik dari website",
};

const errorMessages: Record<string, string> = {
	CMS_ACCESS_DENIED:
		"Akun Anda tidak memiliki akses CMS. Hanya Departemen Media dan Superadmin yang dapat mengelola konten.",
	CMS_CONTENT_NOT_FOUND: "Konten tidak ditemukan atau sudah tidak tersedia.",
	CMS_VERSION_CONFLICT:
		"Konten ini baru saja diubah orang lain. Muat ulang untuk melihat versi terbaru sebelum menyimpan.",
	CMS_TRANSITION_INVALID:
		"Status konten sudah berubah. Muat ulang halaman lalu coba lagi.",
	CMS_STORAGE_UNAVAILABLE:
		"Penyimpanan gambar belum dikonfigurasi di server. Simpan tanpa gambar atau hubungi admin sistem.",
	CMS_MEDIA_NOT_ATTACHABLE:
		"Ada gambar yang tidak bisa dipakai. Unggah ulang gambar dari perangkat Anda.",
	CMS_IMAGE_INVALID:
		"File bukan gambar JPG, PNG, atau WebP yang valid. Pilih gambar lain.",
	CMS_UPLOAD_INTENT_INVALID:
		"Sesi unggah sudah kedaluwarsa. Pilih gambar lagi.",
	CMS_CATEGORY_INVALID: "Pilih kategori untuk artikel.",
	CMS_TEXT_INVALID: "Ada karakter yang tidak didukung pada teks.",
};

export function cmsErrorMessage(error: unknown) {
	if (error instanceof TRPCClientError) {
		const known = errorMessages[error.message];
		if (known) return known;
		if (error.data?.code === "BAD_REQUEST")
			return "Periksa kembali isian. Judul minimal 3 karakter dan isi wajib diisi.";
	}
	if (
		error instanceof Error &&
		error.message &&
		!error.message.startsWith("CMS_")
	)
		return error.message;
	return "Permintaan tidak dapat diproses. Coba lagi.";
}

// Paragraphs are separated by a blank line; the landing page receives the same text.
export function toParagraphs(body: string) {
	return body
		.split(/\n\s*\n/)
		.map((part) => part.trim())
		.filter(Boolean);
}
