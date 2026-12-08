import {
	type FormAudience,
	type FormLinkedComponent,
	type FormQuestionInput,
	type FormQuestionKind,
	type FormRespondentRole,
	type FormTargetScope,
	requiredScaleCount,
} from "@resora/api/modules/penilaian/forms.contracts";
import type { Tone } from "@/components/native/list";

export type FormStatusValue = "DRAFT" | "PUBLISHED" | "CLOSED";

export const FORM_STATUS_META: Record<
	FormStatusValue,
	{ label: string; tone: Tone }
> = {
	DRAFT: { label: "Draft", tone: "neutral" },
	PUBLISHED: { label: "Terbuka", tone: "success" },
	CLOSED: { label: "Ditutup", tone: "warning" },
};

export const FORM_AUDIENCE_LABELS: Record<FormAudience, string> = {
	SR: "SR (Login)",
	EXTERNAL: "Eksternal (Publik)",
};

export const FORM_ROLE_LABELS: Record<FormRespondentRole, string> = {
	SR: "Senior Resident",
	MABA: "Maba / Penghuni",
	ASUS: "ASUS",
	DITMAWA: "Ditmawa",
};

export const FORM_SCOPE_LABELS: Record<FormTargetScope, string> = {
	BUILDING: "Segedung",
	DEPARTMENT: "Sedepartemen",
	ALL: "Semua SR",
};

export const FORM_COMPONENT_LABELS: Record<FormLinkedComponent, string> = {
	NONE: "Tidak ditautkan (rekap formulir saja)",
	SR_MABA: "GForm SR/Maba (50%)",
	EXTERNAL_ASUS_DITMAWA: "Evaluasi Eksternal (ASUS/Ditmawa)",
};

export const FORM_QUESTION_KIND_LABELS: Record<FormQuestionKind, string> = {
	SCALE_5: "Skala 1–5",
	CHOICE: "Pilihan tunggal",
	SHORT_TEXT: "Teks pendek",
	PARAGRAPH: "Paragraf / komentar",
};

const dateTimeFmt = new Intl.DateTimeFormat("id-ID", {
	day: "numeric",
	month: "short",
	year: "numeric",
	hour: "2-digit",
	minute: "2-digit",
});

export function formatFormDateTime(iso: string | Date): string {
	const date = iso instanceof Date ? iso : new Date(iso);
	if (Number.isNaN(date.getTime())) return "—";
	return `${dateTimeFmt.format(date)} WIB`;
}

/** Human-friendly remaining time for open form lists (FORM-11). */
export function formatRemainingTime(
	closesAtIso: string,
	now = new Date(),
): string {
	const diffMs = new Date(closesAtIso).getTime() - now.getTime();
	if (!Number.isFinite(diffMs) || diffMs <= 0) return "Segera ditutup";
	const totalMinutes = Math.floor(diffMs / 60_000);
	if (totalMinutes < 60) return `${Math.max(1, totalMinutes)} menit lagi`;
	const totalHours = Math.floor(totalMinutes / 60);
	if (totalHours < 24) return `${totalHours} jam lagi`;
	const days = Math.floor(totalHours / 24);
	return `${days} hari lagi`;
}

/** Converts ISO timestamp to HTML datetime-local input value (local timezone). */
export function toDatetimeLocalValue(iso: string | Date): string {
	const d = iso instanceof Date ? iso : new Date(iso);
	if (Number.isNaN(d.getTime())) return "";
	const pad = (n: number) => String(n).padStart(2, "0");
	return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Converts HTML datetime-local input value back to ISO string with offset. */
export function fromDatetimeLocalValue(value: string): string {
	const date = new Date(value);
	if (Number.isNaN(date.getTime())) return value;
	return date.toISOString();
}

/** Quick skeleton generator for linked GForm SR/Maba (20) or Eksternal (10) (FORM-03). */
export function buildScaleTemplateQuestions(
	component: "SR_MABA" | "EXTERNAL_ASUS_DITMAWA",
): FormQuestionInput[] {
	const count = requiredScaleCount(component) ?? 10;
	const prefix =
		component === "SR_MABA" ? "Indikator penilaian SR" : "Indikator eksternal";
	return Array.from({ length: count }, (_, idx) => ({
		kind: "SCALE_5",
		title: `${prefix} ${idx + 1}`,
		description: null,
		required: true,
		options: null,
	}));
}

/** Moves an item one slot up or down without drag-and-drop (mobile safe). */
export function moveItem<T>(
	items: readonly T[],
	index: number,
	direction: -1 | 1,
): T[] {
	const nextIndex = index + direction;
	if (index < 0 || nextIndex < 0 || nextIndex >= items.length) {
		return [...items];
	}
	const copy = [...items];
	const current = copy[index];
	const target = copy[nextIndex];
	if (current === undefined || target === undefined) return copy;
	copy[index] = target;
	copy[nextIndex] = current;
	return copy;
}

export function countAnsweredQuestions(
	questions: ReadonlyArray<{ id: string }>,
	answers: Record<string, number | string>,
): number {
	let answered = 0;
	for (const q of questions) {
		const raw = answers[q.id];
		if (
			raw !== undefined &&
			(typeof raw === "number" ||
				(typeof raw === "string" && raw.trim() !== ""))
		) {
			answered += 1;
		}
	}
	return answered;
}

export function buildPublicFormPath(token: string): string {
	return `/f/${encodeURIComponent(token)}`;
}

export function formatBuildingLabel(
	buildingName?: string | null,
	buildingCode?: string | null,
): string | null {
	const name = buildingName?.trim();
	if (name) return /^gedung\b/i.test(name) ? name : `Gedung ${name}`;
	const code = buildingCode?.trim();
	return code ? `Gedung ${code}` : null;
}
