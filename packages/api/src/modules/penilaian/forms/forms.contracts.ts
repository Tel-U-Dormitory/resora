import { z } from "zod";
import {
	externalRespondentRoles,
	GFORM_MAX_QUESTIONS,
	normalizedGformScore,
	plainEvaluationText,
	respondentRoleSchema,
} from "../penilaian.contracts";

// Browser-safe contracts and pure rules for P3 custom evaluation forms
// (docs/modules/penilaian/forms-prd.md). The server re-validates everything.

export const FORM_MAX_QUESTIONS = GFORM_MAX_QUESTIONS;
/** Marks server validation messages that are safe to show to users verbatim. */
export const FORM_VALIDATION_PREFIX = "FORM_VALIDATION: ";
export const SHORT_TEXT_MAX = 200;
export const PARAGRAPH_MAX = 2000;

export const formAudienceSchema = z.enum(["SR", "EXTERNAL"]);
export const formRespondentRoleSchema = respondentRoleSchema;
export const formTargetScopeSchema = z.enum(["BUILDING", "DEPARTMENT", "ALL"]);
export const formLinkedComponentSchema = z.enum([
	"NONE",
	"SR_MABA",
	"EXTERNAL_ASUS_DITMAWA",
]);
export const formQuestionKindSchema = z.enum([
	"SCALE_5",
	"CHOICE",
	"SHORT_TEXT",
	"PARAGRAPH",
]);

export type FormAudience = z.infer<typeof formAudienceSchema>;
export type FormRespondentRole = z.infer<typeof formRespondentRoleSchema>;
export type FormTargetScope = z.infer<typeof formTargetScopeSchema>;
export type FormLinkedComponent = z.infer<typeof formLinkedComponentSchema>;
export type FormQuestionKind = z.infer<typeof formQuestionKindSchema>;

export const formQuestionInputSchema = z
	.object({
		kind: formQuestionKindSchema,
		title: plainEvaluationText(1, 300),
		description: plainEvaluationText(1, 500, true).nullable().default(null),
		required: z.boolean().default(true),
		options: z
			.array(plainEvaluationText(1, 120))
			.max(10)
			.nullable()
			.default(null),
	})
	.strict();
export type FormQuestionInput = z.infer<typeof formQuestionInputSchema>;

const formSettingsShape = {
	title: plainEvaluationText(1, 160),
	description: plainEvaluationText(1, 1000, true).nullable().default(null),
	audience: formAudienceSchema,
	respondentRole: formRespondentRoleSchema,
	targetScope: formTargetScopeSchema,
	linkedComponent: formLinkedComponentSchema.default("NONE"),
	cycleNumber: z.number().int().min(1).max(12).default(1),
	opensAt: z.iso.datetime({ offset: true }),
	closesAt: z.iso.datetime({ offset: true }),
};

export const createFormSchema = z
	.object({ evaluationPeriodId: z.uuid(), ...formSettingsShape })
	.strict();

export const updateFormSchema = z
	.object({ formId: z.uuid(), ...formSettingsShape })
	.strict();

export const saveFormQuestionsSchema = z
	.object({
		formId: z.uuid(),
		questions: z.array(formQuestionInputSchema).max(FORM_MAX_QUESTIONS),
	})
	.strict();

export const formIdSchema = z.object({ formId: z.uuid() }).strict();
export const listFormsSchema = z
	.object({ evaluationPeriodId: z.uuid() })
	.strict();

export const formTargetResultSchema = z
	.object({ formId: z.uuid(), targetUserId: z.string().min(1).max(64) })
	.strict();

export const excludeFormResponseSchema = z
	.object({
		responseId: z.uuid(),
		reason: plainEvaluationText(1, 500, true),
	})
	.strict();

export const restoreFormResponseSchema = excludeFormResponseSchema;

const answersSchema = z.record(
	z.uuid(),
	z.union([z.number().int().min(0).max(10), z.string().max(PARAGRAPH_MAX)]),
);

export const submitSrFormSchema = z
	.object({
		formId: z.uuid(),
		targetUserId: z.string().min(1).max(64),
		answers: answersSchema,
	})
	.strict();

export const publicTokenSchema = z.string().regex(/^[A-Za-z0-9_-]{16,64}$/);

export const publicFormSchema = z.object({ token: publicTokenSchema }).strict();

export const publicTargetsSchema = z
	.object({ token: publicTokenSchema, buildingCode: z.string().min(1).max(32) })
	.strict();

export const submitPublicFormSchema = z
	.object({
		token: publicTokenSchema,
		respondentNim: plainEvaluationText(3, 32),
		respondentName: plainEvaluationText(2, 120),
		buildingCode: z.string().min(1).max(32),
		targetUserId: z.string().min(1).max(64),
		answers: answersSchema,
		// Honeypot: real browsers leave this empty.
		website: z.string().max(200).optional(),
	})
	.strict();

/** Score 0–100 of one response over its answered scale questions; null without any. */
export function responseScore(
	questions: Array<{ id: string; kind: FormQuestionKind }>,
	answers: Record<string, number | string>,
) {
	const values = questions
		.filter((question) => question.kind === "SCALE_5")
		.map((question) => answers[question.id])
		.filter((value): value is number => typeof value === "number");
	return values.length
		? normalizedGformScore(
				values.reduce((sum, value) => sum + value, 0),
				values.length,
			)
		: null;
}

type FormSettings = {
	audience: FormAudience;
	respondentRole: FormRespondentRole;
	targetScope: FormTargetScope;
	linkedComponent: FormLinkedComponent;
	opensAt: string | Date;
	closesAt: string | Date;
};

/** Combination rules shared by the editor and the server; empty = valid. */
export function formSettingsErrors(settings: FormSettings) {
	const errors: string[] = [];
	if (settings.audience === "SR" && settings.respondentRole !== "SR")
		errors.push("Formulir untuk SR harus memakai peran responden SR.");
	if (settings.audience === "EXTERNAL" && settings.respondentRole === "SR")
		errors.push(
			"Formulir eksternal memakai peran Maba, ASUS, Ditmawa, KKA, atau Help Desk.",
		);
	if (settings.audience === "EXTERNAL" && settings.targetScope === "DEPARTMENT")
		errors.push("Cakupan sedepartemen hanya untuk responden SR.");
	if (settings.linkedComponent === "SR_MABA") {
		if (!["SR", "MABA"].includes(settings.respondentRole))
			errors.push("Komponen GForm SR/Maba hanya untuk responden SR atau Maba.");
		if (settings.targetScope !== "BUILDING")
			errors.push("Komponen GForm SR/Maba wajib menilai SR segedung.");
	}
	if (
		settings.linkedComponent === "EXTERNAL_ASUS_DITMAWA" &&
		!externalRespondentRoles.some((role) => role === settings.respondentRole)
	)
		errors.push(
			"Komponen Evaluasi Eksternal hanya untuk responden ASUS, Ditmawa, KKA, atau Help Desk.",
		);
	if (new Date(settings.closesAt) <= new Date(settings.opensAt))
		errors.push("Waktu tutup harus setelah waktu buka.");
	return errors;
}

/** Rules a form must satisfy before publication; empty = publishable. */
export function publishErrors(
	settings: FormSettings,
	questions: Array<Pick<FormQuestionInput, "kind" | "required" | "options">>,
) {
	const errors = formSettingsErrors(settings);
	if (questions.length === 0) errors.push("Tambahkan minimal satu pertanyaan.");
	for (const [index, question] of questions.entries()) {
		if (question.kind === "CHOICE") {
			const options = question.options ?? [];
			if (options.length < 2)
				errors.push(`Pertanyaan ${index + 1}: pilihan minimal 2 opsi.`);
		}
	}
	// Pedoman §5.1: any question count, but every scale answer must be present.
	if (settings.linkedComponent !== "NONE") {
		const scales = questions.filter((q) => q.kind === "SCALE_5");
		if (questions.length > 0 && scales.length === 0)
			errors.push(
				"Komponen tertaut membutuhkan minimal satu pertanyaan skala.",
			);
		if (scales.some((q) => !q.required))
			errors.push("Semua pertanyaan skala pada komponen tertaut wajib diisi.");
	}
	return errors;
}

type QuestionForAnswer = {
	id: string;
	kind: FormQuestionKind;
	required: boolean;
	options: string[] | null;
};

/**
 * Validates answers against questions. Returns ids of unanswered required
 * questions, invalid answers, and the normalized answers + scale values in
 * question order.
 */
export function checkAnswers(
	questions: QuestionForAnswer[],
	answers: Record<string, number | string>,
) {
	const missing: string[] = [];
	const invalid: string[] = [];
	const normalized: Record<string, number | string> = {};
	const scaleValues: number[] = [];
	const known = new Set(questions.map((q) => q.id));
	for (const key of Object.keys(answers))
		if (!known.has(key)) invalid.push(key);

	for (const question of questions) {
		const raw = answers[question.id];
		const empty =
			raw === undefined || (typeof raw === "string" && raw.trim() === "");
		if (empty) {
			if (question.required) missing.push(question.id);
			continue;
		}
		if (question.kind === "SCALE_5") {
			if (
				typeof raw !== "number" ||
				!Number.isInteger(raw) ||
				raw < 1 ||
				raw > 5
			)
				invalid.push(question.id);
			else {
				normalized[question.id] = raw;
				scaleValues.push(raw);
			}
		} else if (question.kind === "CHOICE") {
			const count = question.options?.length ?? 0;
			if (
				typeof raw !== "number" ||
				!Number.isInteger(raw) ||
				raw < 0 ||
				raw >= count
			)
				invalid.push(question.id);
			else normalized[question.id] = raw;
		} else {
			const max =
				question.kind === "SHORT_TEXT" ? SHORT_TEXT_MAX : PARAGRAPH_MAX;
			if (typeof raw !== "string" || raw.trim().length > max)
				invalid.push(question.id);
			else normalized[question.id] = raw.trim();
		}
	}
	return { missing, invalid, normalized, scaleValues };
}

export function normalizeNim(value: string) {
	return value.trim().toLowerCase().replace(/\s+/g, "");
}

export const scaleLabels = [
	"Sangat Kurang",
	"Kurang",
	"Cukup",
	"Baik",
	"Sangat Baik",
] as const;
