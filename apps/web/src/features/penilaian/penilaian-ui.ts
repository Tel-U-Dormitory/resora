import { FORM_VALIDATION_PREFIX } from "@resora/api/modules/penilaian/forms.contracts";
import {
	EVALUATION_STATUS_LABELS,
	type EvaluationReadinessStatus,
	type gformSourceTypeSchema,
	parseGformCsv,
} from "@resora/api/modules/penilaian/penilaian.contracts";
import { TRPCClientError } from "@trpc/client";
import type { z } from "zod";

const numberFormatter = new Intl.NumberFormat("id-ID", {
	maximumFractionDigits: 2,
});

export function formatPenilaianScore(value: number | null | undefined): string {
	if (value === null || value === undefined || !Number.isFinite(value)) {
		return "—";
	}
	return numberFormatter.format(value);
}

export function formatTargetSubtitle(input: {
	departmentCode: string;
	committeeDivision?: string | null;
	committeePosition?: string | null;
	fallbackLabel?: string | null;
}): string {
	const committeeParts = [
		input.committeeDivision?.trim(),
		input.committeePosition?.trim(),
	].filter(Boolean);
	if (committeeParts.length > 0) {
		const [division, position] = committeeParts;
		const committeeLabel = position ? `${division} (${position})` : division;
		return `${input.departmentCode} · Panitia: ${committeeLabel}`;
	}
	if (input.fallbackLabel?.trim()) {
		return `${input.departmentCode} · ${input.fallbackLabel.trim()}`;
	}
	return input.departmentCode;
}

export type ParsedMissingComponent = {
	kind: "event" | "department" | "gform" | "other";
	badge: string;
	title: string;
};

const EVENT_CATEGORY_BADGE: Record<string, string> = {
	ANNUAL: "Event Tahunan · 25%",
	MONTHLY: "Event Bulanan · 10%",
	WEEKLY: "Event Mingguan · 10%",
};

export function parseMissingComponent(raw: string): ParsedMissingComponent {
	const trimmed = raw.trim();
	const eventMatch = /^Event\s+(ANNUAL|MONTHLY|WEEKLY)\s*:\s*(.+)$/i.exec(
		trimmed,
	);
	if (eventMatch) {
		const category = (eventMatch[1] ?? "").toUpperCase();
		return {
			kind: "event",
			badge: EVENT_CATEGORY_BADGE[category] ?? "Event",
			title: (eventMatch[2] ?? "").trim(),
		};
	}
	if (/penilaian departemen/i.test(trimmed)) {
		return {
			kind: "department",
			badge: "Departemen · 25%",
			title: "Penilaian dari Kadep / Inti belum masuk",
		};
	}
	if (/gform|formulir/i.test(trimmed)) {
		return {
			kind: "gform",
			badge: "Formulir · 50%",
			title: "Nilai formulir / GForm segedung belum masuk",
		};
	}
	return {
		kind: "other",
		badge: "Komponen Wajib",
		title: trimmed,
	};
}

export function formatPeriodDisplayName(name: string): string {
	const cleaned = name
		.replace(
			/\s*\((?:aktif|berjalan|final|terbuka|revisi(?:\s+terbuka)?|ditutup)\)\s*$/i,
			"",
		)
		.trim();
	return cleaned || name.trim();
}

export function formatPeriodStatusLabel(
	status:
		| "OPEN"
		| "FINAL"
		| "REVISING"
		| "BELUM_FINAL"
		| EvaluationReadinessStatus,
): string {
	if (status === "OPEN") return "Terbuka (Berjalan)";
	if (status === "FINAL") return "Final";
	if (status === "REVISING") return "Revisi Terbuka";
	if (status === "BELUM_FINAL") return "Belum Final";
	return EVALUATION_STATUS_LABELS[status] ?? status;
}

export function penilaianStatusBadgeClass(status: string): string {
	switch (status) {
		case "FINAL":
		case "APPROVED":
		case "VALID":
		case "MEMENUHI_STANDAR":
		case "SIAP_DIFINALISASI":
			return "border-border bg-[var(--success-tint)] text-success";
		case "OPEN":
		case "REVISING":
		case "PENDING":
		case "DUPLICATE":
		case "BELUM_LENGKAP":
		case "BELUM_FINAL":
			return "border-border bg-[var(--warning-tint)] text-warning";
		case "REJECTED":
		case "INVALID":
		case "PERLU_PENINGKATAN":
			return "border-border bg-[var(--danger-tint)] text-danger";
		default:
			return "border-border bg-surface-subtle text-text-secondary";
	}
}

export function buildGformCsvPreviewRows(
	csvText: string,
	sourceType: z.infer<typeof gformSourceTypeSchema>,
) {
	return parseGformCsv(csvText, sourceType).filter(
		(row) =>
			row.respondentKey.trim().length > 0 &&
			row.targetNim.trim().length > 0 &&
			row.answers.length > 0,
	);
}

export function sampleGformCsvTemplate(
	sourceType: z.infer<typeof gformSourceTypeSchema>,
): string {
	const count = sourceType === "SR_MABA" ? 20 : 10;
	const qCols = Array.from({ length: count }, (_, idx) => `q${idx + 1}`).join(
		",",
	);
	const sampleVals = Array.from({ length: count }, () => "4").join(",");
	const role = sourceType === "SR_MABA" ? "MABA" : "ASUS";
	return `respondent_id,respondent_role,target_nim,building_code,${qCols},comment\nresp-001,${role},1301220001,A1,${sampleVals},Kinerja baik\n`;
}

export function triggerCsvDownload(filename: string, content: string): void {
	const blob = new Blob([content], { type: "text/csv;charset=utf-8;" });
	const url = URL.createObjectURL(blob);
	const link = document.createElement("a");
	link.href = url;
	link.download = filename;
	document.body.append(link);
	link.click();
	link.remove();
	URL.revokeObjectURL(url);
}

const errorMessages: Record<string, string> = {
	EVENT_NOT_FINISHED:
		"Event belum selesai. Penilaian rekan dibuka setelah event berakhir.",
	EVENT_IN_OTHER_PERIOD:
		"Event ini sudah dikategorikan di periode penilaian lain, jadi tidak boleh dihitung dua kali.",
	POINT_SELF_TRANSACTION_NOT_ALLOWED:
		"Kamu tidak dapat mengajukan poin untuk dirimu sendiri.",
	POINT_SELF_DECISION_NOT_ALLOWED:
		"Pengajuan poin yang kamu buat sendiri atau yang menyangkut dirimu harus diputuskan pengurus HCO lain.",
	SELF_CORRECTION_NOT_ALLOWED:
		"Kamu tidak dapat mengoreksi nilai milikmu sendiri.",
	EVALUATION_ACCESS_DENIED: "Kamu belum memiliki akses ke modul Penilaian SR.",
	HCO_REQUIRED:
		"Aksi ini hanya dapat dilakukan oleh pengurus HCO aktif atau SUPERADMIN.",
	HCO_KADEP_OR_SUPERADMIN_REQUIRED:
		"Aksi tata kelola periode ini hanya dapat dilakukan oleh Kadep HCO atau SUPERADMIN.",
	EVALUATION_PERIOD_NOT_FOUND: "Periode evaluasi tidak ditemukan.",
	EVALUATION_PERIOD_EXISTS:
		"Periode menjabat tersebut sudah memiliki periode evaluasi.",
	EVALUATION_PERIOD_NAME_EXISTS: "Nama periode evaluasi sudah digunakan.",
	EVALUATION_PERIOD_FINALIZED:
		"Periode sudah berstatus FINAL. Buka revisi terlebih dahulu untuk mengubah data.",
	EVALUATION_PERIOD_ALREADY_FINAL: "Periode evaluasi sudah berstatus FINAL.",
	EVALUATION_INCOMPLETE_CANNOT_FINALIZE:
		"Finalisasi ditolak karena masih ada SR aktif dengan komponen wajib belum lengkap.",
	EVALUATION_PREFINAL_ACCESS_DENIED:
		"Hasil sementara sebelum FINAL hanya dapat diakses oleh HCO, Inti, dan SUPERADMIN.",
	EVALUATION_TARGET_ACCESS_DENIED:
		"Kamu hanya dapat melihat rekap penilaian milikmu sendiri.",
	EVALUATION_ANALYTICS_ACCESS_DENIED:
		"Analitik periode hanya dapat diakses oleh HCO, Inti, SUPERADMIN, atau Kadep setelah FINAL.",
	SELF_EVALUATION_NOT_ALLOWED: "Penilai tidak dapat menilai diri sendiri.",
	NOT_EVENT_PARTICIPANT:
		"Kamu bukan peserta terdaftar pada event ini sehingga tidak dapat memberi nilai.",
	TARGET_NOT_EVENT_PARTICIPANT:
		"Target bukan peserta terdaftar pada event ini.",
	EVENT_NOT_EVALUATABLE_FOR_PERIOD:
		"Event harus berstatus PUBLISHED atau CLOSED dan masuk rentang periode.",
	DUPLICATE_SCORE_SUBMISSION:
		"Penilaian untuk target ini sudah dikirim dan tidak dapat dikirim ulang.",
	DEPARTMENT_EVALUATION_FORBIDDEN:
		"Kamu tidak berwenang menilai kinerja departemen anggota SR ini.",
	GFORM_ROWS_INVALID:
		"Format jawaban GForm pada CSV tidak valid. Pastikan jumlah dan rentang pertanyaan sesuai.",
	GFORM_IMPORT_HAS_INVALID_OR_DUPLICATE:
		"Impor ditolak karena masih ada baris tidak valid atau duplikat tanpa melewati duplikat.",
	POINT_PROPOSAL_KADEP_REQUIRED:
		"Pengajuan poin tambahan/pengurangan hanya untuk Kadep atau SUPERADMIN.",
	POINT_APPROVAL_HCO_OR_INTI_REQUIRED:
		"Persetujuan transaksi poin hanya dapat dilakukan oleh HCO, Inti, atau SUPERADMIN.",
	POINT_TRANSACTION_ALREADY_DECIDED:
		"Transaksi poin ini sudah diputuskan sebelumnya.",
	CORRECTION_REQUIRES_REVISION_OR_OPEN:
		"Koreksi nilai hanya diizinkan saat periode berstatus OPEN atau REVISING.",
	PASSWORD_CHANGE_REQUIRED: "Ganti password terlebih dahulu untuk melanjutkan.",
	FORM_NOT_FOUND: "Formulir penilaian tidak ditemukan.",
	FORM_LOCKED:
		"Pertanyaan dan pengaturan utama formulir terkunci setelah dipublikasikan.",
	FORM_CLOSED: "Formulir sudah ditutup dan tidak dapat diubah.",
	FORM_NOT_OPEN: "Formulir belum dibuka atau sudah ditutup.",
	FORM_NOT_DRAFT: "Aksi ini hanya berlaku saat formulir berstatus Draft.",
	FORM_NOT_PUBLISHED: "Formulir belum dipublikasikan.",
	FORM_SELF_EVALUATION: "Responden tidak dapat menilai diri sendiri.",
	FORM_TARGET_NOT_ELIGIBLE:
		"SR target tidak termasuk dalam cakupan formulir ini.",
	FORM_ANSWER_INCOMPLETE: "Masih ada pertanyaan wajib yang belum dijawab.",
	FORM_ANSWER_INVALID: "Ada jawaban yang tidak sesuai format atau rentang.",
	FORM_ALREADY_SUBMITTED: "Kamu sudah pernah menilai SR ini.",
	FORM_HAS_RESPONSES:
		"Formulir yang sudah memiliki respons tidak dapat dihapus.",
	FORM_RESPONSE_EXCLUDED: "Respons ini sudah dikecualikan.",
	FORM_RESPONSE_ACTIVE: "Respons ini sudah aktif.",
	FORM_RESPONSE_DUPLICATE_COMPONENT:
		"Sudah ada respons lain dari responden dan target yang sama di komponen penilaian.",
	FORM_RATE_LIMITED:
		"Terlalu banyak permintaan dalam waktu singkat. Coba lagi sebentar.",
	EVALUATION_WEIGHTS_LOCKED:
		"Bobot penilaian dikunci sesuai Pedoman §2 dan tidak dapat diubah.",
	EVENT_EVALUATION_CLOSED:
		"Tenggat penilaian event sudah lewat. Hubungi HCO bila nilai perlu dimasukkan.",
	EVALUATION_PERIOD_IN_REVISION:
		"Periode sedang direvisi HCO. Nilai tidak dapat dikirim sampai revisi selesai.",
	DEPARTMENT_EVALUATION_ALREADY_FILLED:
		"Anggota ini sudah dinilai oleh penilai lain pada triwulan ini.",
	MANUAL_EVALUATOR_NOT_VALID_FOR_TARGET:
		"Penilai yang dipilih bukan penilai sah untuk anggota ini di event tersebut.",
	ATTENDANCE_FALLBACK_COVERED_BY_RESORA_EVENT:
		"Kegiatan ini sudah tercatat lewat absensi RESORA untuk anggota tersebut, sehingga tidak boleh diinput ulang.",
	EVALUATOR_NOT_IN_EVENT_ROSTER:
		"Anda tidak memiliki target penilaian di event ini.",
	TARGET_NOT_IN_EVENT_ROSTER:
		"SR ini tidak terdaftar sebagai peserta/panitia event tersebut, sehingga tidak bisa dinilai di event ini.",
	TARGET_SR_NOT_IN_PERIOD_ROSTER:
		"SR ini tidak terdaftar di roster periode kepengurusan ini.",
};

export function penilaianErrorMessage(error: unknown): string {
	if (error instanceof TRPCClientError) {
		const mapped = errorMessages[error.message];
		if (mapped) return mapped;
		// Only explicitly marked form validation text is shown verbatim; raw tRPC/Zod
		// input errors (JSON) fall through to the generic message below.
		if (
			error.data?.code === "BAD_REQUEST" &&
			error.message.startsWith(FORM_VALIDATION_PREFIX)
		) {
			return error.message.slice(FORM_VALIDATION_PREFIX.length).trim();
		}
		switch (error.data?.code) {
			case "UNAUTHORIZED":
				return "Sesi telah berakhir. Silakan masuk kembali.";
			case "FORBIDDEN":
				return "Kamu belum memiliki izin untuk tindakan penilaian ini.";
			case "BAD_REQUEST":
				return "Periksa kembali data penilaian atau format yang diisi.";
			case "NOT_FOUND":
				return "Data periode, formulir, atau anggota tidak ditemukan.";
			case "CONFLICT":
				return "Data telah berubah atau sudah pernah dikirim sebelumnya. Muat ulang halaman.";
			case "TOO_MANY_REQUESTS":
				return "Terlalu banyak permintaan dalam waktu singkat. Coba lagi sebentar.";
			case "PRECONDITION_FAILED":
				return "Syarat kelengkapan sebelum finalisasi belum terpenuhi.";
		}
	}
	return "Layanan penilaian belum dapat memproses permintaan. Silakan coba kembali.";
}

const MONTHS_ID = [
	"Jan",
	"Feb",
	"Mar",
	"Apr",
	"Mei",
	"Jun",
	"Jul",
	"Agu",
	"Sep",
	"Okt",
	"Nov",
	"Des",
] as const;

function parseIsoDate(value: string | null | undefined) {
	const match = value ? /^(\d{4})-(\d{2})-(\d{2})/.exec(value) : null;
	if (!match) return null;
	const [, year, month, day] = match;
	const monthIndex = Number(month) - 1;
	if (monthIndex < 0 || monthIndex > 11) return null;
	return { year, month: MONTHS_ID[monthIndex], day: String(Number(day)) };
}

/**
 * Formats a pair of `YYYY-MM-DD` dates as a short Indonesian range, e.g.
 * "1 Sep – 25 Nov 2026"; the year is shown once when both ends share it.
 * Unparseable values fall back to the raw text (or "—").
 */
export function formatDateRange(
	startsOn: string | null | undefined,
	endsOn: string | null | undefined,
) {
	const start = parseIsoDate(startsOn);
	const end = parseIsoDate(endsOn);
	const full = (
		date: ReturnType<typeof parseIsoDate>,
		raw: string | null | undefined,
	) => (date ? `${date.day} ${date.month} ${date.year}` : raw || "—");
	if (start && end && start.year === end.year)
		return `${start.day} ${start.month} – ${end.day} ${end.month} ${end.year}`;
	return `${full(start, startsOn)} – ${full(end, endsOn)}`;
}

const AUDIT_ACTION_LABELS: Record<string, string> = {
	PERIOD_CREATED: "Periode dibuat",
	PERIOD_CONFIG_UPDATED: "Konfigurasi periode diubah",
	PERIOD_ACTIVATED: "Periode diaktifkan",
	PERIOD_FINALIZED: "Periode difinalisasi",
	REVISION_OPENED: "Revisi dibuka",
	SCORE_CORRECTED: "Nilai dikoreksi",
	PERIOD_EVENT_ADDED: "Event masuk penilaian",
	PERIOD_EVENT_UPDATED: "Kategori event diubah",
	EVENT_SCORE_SUBMITTED: "Nilai event dikirim",
	DEPARTMENT_SCORE_SUBMITTED: "Nilai departemen dikirim",
	GFORM_IMPORTED: "Data GForm diimpor",
	ATTENDANCE_FALLBACK_RECORDED: "Kehadiran cadangan dicatat",
	POINT_TRANSACTION_PROPOSED: "Transaksi poin diajukan",
	POINT_TRANSACTION_APPROVED: "Transaksi poin disetujui",
	POINT_TRANSACTION_REJECTED: "Transaksi poin ditolak",
	FORM_CREATED: "Formulir dibuat",
	FORM_PUBLISHED: "Formulir diterbitkan",
	FORM_CLOSED: "Formulir ditutup",
	FORM_RESPONSE_EXCLUDED: "Jawaban formulir dikecualikan",
	FORM_RESPONSE_RESTORED: "Jawaban formulir dipulihkan",
};

/** Human label for an evaluation audit action; unknown codes are humanized. */
export function formatAuditActionLabel(action: string) {
	const known = AUDIT_ACTION_LABELS[action];
	if (known) return known;
	const words = action.toLowerCase().split("_").filter(Boolean).join(" ");
	return words ? words[0].toUpperCase() + words.slice(1) : action;
}

const lockDateFormatter = new Intl.DateTimeFormat("id-ID", {
	dateStyle: "medium",
	timeStyle: "short",
});

/** Explains why an event evaluation cannot be submitted yet (or anymore). */
export function eventLockMessage(task: {
	canSubmit: boolean;
	eventEnded: boolean;
	endsAt: string;
	evaluationClosesAt?: string | null;
}) {
	if (task.canSubmit) return undefined;
	if (!task.eventEnded)
		return `Penilaian dibuka setelah event selesai (${lockDateFormatter.format(new Date(task.endsAt))}).`;
	if (
		task.evaluationClosesAt &&
		new Date(task.evaluationClosesAt).getTime() < Date.now()
	)
		return `Tenggat penilaian sudah lewat (${lockDateFormatter.format(new Date(task.evaluationClosesAt))}). Hubungi HCO bila nilai Anda perlu dimasukkan.`;
	return "Periode sudah final atau sedang direvisi HCO. Nilai tidak dapat dikirim.";
}
