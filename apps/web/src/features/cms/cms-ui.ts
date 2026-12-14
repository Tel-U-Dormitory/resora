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
	CMS_MEDIA_NOT_FOUND: "Media sudah tidak ada di galeri.",
	CMS_DELETE_CONFIRMATION_REQUIRED:
		'Ketik "hapus konten" untuk menghapus permanen konten yang sudah terbit atau ditarik.',
	CMS_MEDIA_IN_USE:
		"Media ini masih dipakai konten, tur foto, atau video kegiatan. Lepaskan dari sana dulu, lalu hapus.",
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
	CMS_PHOTO_FOCUS_INVALID:
		"Format titik fokus harus dua persentase 0..100, contoh: 58% 45%.",
	CMS_PHOTO_TOUR_MINIMUM_REQUIRED:
		"Tur foto membutuhkan minimal 3 foto udara (aerial) dan 2 foto dekat (close-ups) untuk diterbitkan.",
	CMS_DATE_INVALID: "Tanggal dan waktu kegiatan tidak valid.",
	CMS_YOUTUBE_URL_INVALID:
		"Tautan YouTube tidak valid. Gunakan tautan youtube.com/watch, youtu.be, atau youtube.com/shorts.",
	CMS_VIDEO_INVALID: "File bukan video MP4 (H.264/AAC) yang valid.",
	CMS_VIDEO_TOO_LARGE: "Ukuran video melebihi batas maksimum 100 MB.",
	CMS_VIDEO_DURATION_EXCEEDED: "Durasi video melebihi batas maksimum 5 menit.",
	CMS_VIDEO_NOT_FASTSTART:
		"Durasi video tidak terbaca. Ekspor ulang MP4 dengan opsi faststart (moov di awal file).",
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

export type EditorDraftTarget = {
	id: string;
	version: number;
};

export type PersistDraftResult<TUpdateResult = void> = EditorDraftTarget & {
	createdNow: boolean;
	updateResult?: TUpdateResult;
};

/**
 * Persists editor state without creating duplicate drafts on retry.
 * Once `create` succeeds, `onTargetChange` records the authoritative `{ id, version }`
 * immediately so a subsequent publish failure retries the same draft.
 */
export async function persistEditorDraft<TPayload, TUpdateResult>(params: {
	target: EditorDraftTarget | null;
	dirty: boolean;
	payload: TPayload;
	create: (
		payload: TPayload,
	) => Promise<{ contentId: string; version: number }>;
	update: (
		input: TPayload & { contentId: string; expectedVersion: number },
	) => Promise<{ version: number } & TUpdateResult>;
	onTargetChange: (target: EditorDraftTarget) => void;
	onBaselineSynced: () => void;
}): Promise<PersistDraftResult<TUpdateResult>> {
	if (!params.target) {
		const created = await params.create(params.payload);
		const nextTarget = { id: created.contentId, version: created.version };
		params.onTargetChange(nextTarget);
		params.onBaselineSynced();
		return { ...nextTarget, createdNow: true };
	}
	if (!params.dirty) {
		return { ...params.target, createdNow: false };
	}
	const updated = await params.update({
		contentId: params.target.id,
		expectedVersion: params.target.version,
		...params.payload,
	});
	const nextTarget = { id: params.target.id, version: updated.version };
	params.onTargetChange(nextTarget);
	params.onBaselineSynced();
	return { ...nextTarget, createdNow: false, updateResult: updated };
}

export class PublishAfterCreateError extends Error {
	readonly target: EditorDraftTarget;
	readonly causeError: unknown;

	constructor(target: EditorDraftTarget, causeError: unknown) {
		super(cmsErrorMessage(causeError));
		this.name = "PublishAfterCreateError";
		this.target = target;
		this.causeError = causeError;
	}
}

export async function publishEditorDraft<
	TPayload,
	TUpdateResult,
	TPublishResult extends { version: number },
>(params: {
	target: EditorDraftTarget | null;
	dirty: boolean;
	payload: TPayload;
	create: (
		payload: TPayload,
	) => Promise<{ contentId: string; version: number }>;
	update: (
		input: TPayload & { contentId: string; expectedVersion: number },
	) => Promise<{ version: number } & TUpdateResult>;
	publish: (input: {
		contentId: string;
		expectedVersion: number;
	}) => Promise<TPublishResult>;
	onTargetChange: (target: EditorDraftTarget) => void;
	onBaselineSynced: () => void;
	onUpdateResult?: (result: TUpdateResult) => void;
}): Promise<{ target: EditorDraftTarget; publishResult: TPublishResult }> {
	const saved = await persistEditorDraft(params);
	if (saved.updateResult !== undefined) {
		params.onUpdateResult?.(saved.updateResult);
	}
	try {
		const publishResult = await params.publish({
			contentId: saved.id,
			expectedVersion: saved.version,
		});
		const publishedTarget = { id: saved.id, version: publishResult.version };
		params.onTargetChange(publishedTarget);
		return { target: publishedTarget, publishResult };
	} catch (error) {
		if (saved.createdNow) {
			throw new PublishAfterCreateError(
				{ id: saved.id, version: saved.version },
				error,
			);
		}
		throw error;
	}
}
