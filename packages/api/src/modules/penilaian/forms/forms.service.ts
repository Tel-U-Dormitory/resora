import { randomBytes } from "node:crypto";
import type { ActiveIdentity } from "@resora/auth/sr-access";
import type { Database, DatabaseTransaction } from "@resora/db";
import {
	evaluationAudits,
	evaluationFormQuestions,
	evaluationFormResponses,
	evaluationForms,
	evaluationGformResponses,
	evaluationPeriods,
} from "@resora/db/schema/penilaian";
import { TRPCError } from "@trpc/server";
import {
	and,
	asc,
	count,
	desc,
	eq,
	gt,
	inArray,
	isNull,
	lt,
	ne,
} from "drizzle-orm";
import type { z } from "zod";
import {
	getLiveOperationalIdentity,
	readSrPeriodEvaluationRoster,
} from "../../identity/identity.public";
import { invalidatePeriodRecapCache } from "../penilaian-cache";
import {
	canManageRoutineEvaluation,
	canViewCommentsAndEvaluatorIdentity,
	isActiveValidSr,
} from "../penilaian-policy";
import {
	checkAnswers,
	type createFormSchema,
	type excludeFormResponseSchema,
	FORM_VALIDATION_PREFIX,
	type formIdSchema,
	formSettingsErrors,
	type formTargetResultSchema,
	type listFormsSchema,
	normalizeNim,
	type publicFormSchema,
	type publicTargetsSchema,
	publishErrors,
	responseScore,
	type saveFormQuestionsSchema,
	type submitPublicFormSchema,
	type submitSrFormSchema,
	type updateFormSchema,
} from "./forms.contracts";

type Tx = DatabaseTransaction;
type Identity = ActiveIdentity | null | undefined;
type FormRow = typeof evaluationForms.$inferSelect;
type QuestionRow = typeof evaluationFormQuestions.$inferSelect;
type RosterMember = Awaited<
	ReturnType<typeof readSrPeriodEvaluationRoster>
>[number];

function fail(
	code: "FORBIDDEN" | "NOT_FOUND" | "BAD_REQUEST" | "CONFLICT",
	message: string,
): never {
	throw new TRPCError({ code, message });
}

function failValidation(errors: string[]): never {
	// Prefixed so the client shows only these human messages, never raw input errors.
	throw new TRPCError({
		code: "BAD_REQUEST",
		message: `${FORM_VALIDATION_PREFIX}${errors.join(" ")}`,
	});
}

function isUniqueViolation(error: unknown) {
	const failure = error as { code?: string; cause?: { code?: string } };
	return (failure.code ?? failure.cause?.code) === "23505";
}

/** PUBLISHED forms past closesAt behave as CLOSED without a write. */
export function effectiveFormStatus(
	form: Pick<FormRow, "status" | "opensAt" | "closesAt">,
	now = new Date(),
) {
	if (form.status !== "PUBLISHED") return form.status;
	if (now >= form.closesAt) return "CLOSED" as const;
	return "PUBLISHED" as const;
}

function acceptsResponses(form: FormRow, now = new Date()) {
	return effectiveFormStatus(form, now) === "PUBLISHED" && now >= form.opensAt;
}

async function requireManager(tx: Tx, identity: Identity) {
	if (!identity) fail("FORBIDDEN", "HCO_REQUIRED");
	const live = await getLiveOperationalIdentity(tx, identity.userId);
	if (!live || !canManageRoutineEvaluation(live))
		fail("FORBIDDEN", "HCO_REQUIRED");
	return live;
}

async function readPeriod(
	tx: Tx,
	periodId: string,
	lock: boolean | "update" = false,
) {
	const query = tx
		.select({
			id: evaluationPeriods.id,
			srPeriodId: evaluationPeriods.srPeriodId,
			status: evaluationPeriods.status,
			name: evaluationPeriods.name,
		})
		.from(evaluationPeriods)
		.where(eq(evaluationPeriods.id, periodId));
	const [period] =
		lock === "update"
			? await query.for("update")
			: lock
				? await query.for("share")
				: await query;
	if (!period) fail("NOT_FOUND", "EVALUATION_PERIOD_NOT_FOUND");
	return period;
}

async function readForm(
	tx: Tx,
	where: { id: string } | { token: string },
	lock: "update" | "share" | null = null,
) {
	const query = tx
		.select()
		.from(evaluationForms)
		.where(
			"id" in where
				? eq(evaluationForms.id, where.id)
				: eq(evaluationForms.publicToken, where.token),
		);
	const [form] = lock ? await query.for(lock) : await query;
	return form ?? null;
}

async function readQuestions(tx: Tx, formId: string) {
	return tx
		.select()
		.from(evaluationFormQuestions)
		.where(eq(evaluationFormQuestions.formId, formId))
		.orderBy(asc(evaluationFormQuestions.position));
}

function questionDto(question: QuestionRow) {
	return {
		id: question.id,
		kind: question.kind,
		title: question.title,
		description: question.description,
		required: question.required,
		options: question.options ?? null,
	};
}

async function audit(
	tx: Tx,
	values: {
		periodId: string;
		actorUserId: string;
		entityType: "FORM" | "FORM_RESPONSE";
		entityId: string;
		action: string;
		reason: string;
		targetUserId?: string | null;
		beforeState?: Record<string, unknown> | null;
		afterState?: Record<string, unknown> | null;
	},
) {
	await tx.insert(evaluationAudits).values({
		evaluationPeriodId: values.periodId,
		targetUserId: values.targetUserId ?? null,
		entityType: values.entityType,
		entityId: values.entityId,
		actorUserId: values.actorUserId,
		action: values.action,
		reason: values.reason,
		beforeState: values.beforeState ?? null,
		afterState: values.afterState ?? null,
	});
}

function activeRoster(roster: RosterMember[]) {
	return roster.filter((member) => member.isActive);
}

/** Targets an SR respondent may evaluate under the form's scope (never self). */
export function srTargetsInScope(
	form: Pick<FormRow, "targetScope">,
	respondent: { userId: string; departmentCode: string | null },
	roster: RosterMember[],
) {
	const self = roster.find((member) => member.userId === respondent.userId);
	return activeRoster(roster).filter((member) => {
		if (member.userId === respondent.userId) return false;
		if (form.targetScope === "BUILDING")
			return (
				Boolean(self?.currentBuildingCode) &&
				member.currentBuildingCode === self?.currentBuildingCode
			);
		if (form.targetScope === "DEPARTMENT")
			return (
				Boolean(respondent.departmentCode) &&
				member.currentDepartmentCode === respondent.departmentCode
			);
		return true;
	});
}

function targetDto(member: RosterMember) {
	return {
		userId: member.userId,
		name: member.name,
		buildingCode: member.currentBuildingCode,
		buildingName: member.currentBuildingName,
		departmentName: member.currentDepartmentName,
	};
}

function paragraphComment(
	questions: QuestionRow[],
	normalized: Record<string, number | string>,
) {
	const parts = questions
		.filter((q) => q.kind === "PARAGRAPH")
		.map((q) => normalized[q.id])
		.filter((value): value is string => typeof value === "string");
	return parts.length ? parts.join("\n\n").slice(0, 2000) : null;
}

/**
 * Stores one response and, for linked forms, its component copy in the same
 * transaction (FORM-20). Duplicate pairs are rejected (FORM-14).
 */
async function storeResponse(
	tx: Tx,
	form: FormRow,
	questions: QuestionRow[],
	input: {
		respondentKey: string;
		respondentUserId: string | null;
		respondentName: string;
		target: RosterMember;
		buildingCode: string | null;
		answers: Record<string, number | string>;
	},
) {
	const { missing, invalid, normalized, scaleValues } = checkAnswers(
		questions.map((q) => ({
			id: q.id,
			kind: q.kind,
			required: q.required,
			options: q.options ?? null,
		})),
		input.answers,
	);
	if (invalid.length) fail("BAD_REQUEST", "FORM_ANSWER_INVALID");
	if (missing.length) fail("BAD_REQUEST", "FORM_ANSWER_INCOMPLETE");
	const scaleTotal = scaleValues.length
		? scaleValues.reduce((sum, value) => sum + value, 0)
		: null;

	let gformResponseId: string | null = null;
	try {
		if (form.linkedComponent !== "NONE") {
			// Pedoman §13.9: a response without scale answers is not a 0 score.
			if (scaleTotal === null)
				fail("BAD_REQUEST", "FORM_LINKED_RESPONSE_WITHOUT_SCALE");
			const [copy] = await tx
				.insert(evaluationGformResponses)
				.values({
					evaluationPeriodId: form.evaluationPeriodId,
					sourceType: form.linkedComponent,
					cycleNumber: form.cycleNumber,
					sourceReference: `FORM:${form.id}`,
					respondentKey: input.respondentKey,
					respondentRole: form.respondentRole,
					targetUserId: input.target.userId,
					buildingCode: input.buildingCode,
					answers: scaleValues,
					totalScore: scaleTotal,
					comment: paragraphComment(questions, normalized),
					// The publishing HCO account stands in as importer for form-sourced rows.
					importedByUserId: form.createdByUserId,
				})
				.returning({ id: evaluationGformResponses.id });
			gformResponseId = copy?.id ?? null;
		}
		const [stored] = await tx
			.insert(evaluationFormResponses)
			.values({
				formId: form.id,
				respondentKey: input.respondentKey,
				respondentUserId: input.respondentUserId,
				respondentName: input.respondentName,
				targetUserId: input.target.userId,
				buildingCode: input.buildingCode,
				answers: normalized,
				scaleTotal,
				gformResponseId,
			})
			.returning({ id: evaluationFormResponses.id });
		return { responseId: stored?.id ?? null };
	} catch (error) {
		if (isUniqueViolation(error)) fail("CONFLICT", "FORM_ALREADY_SUBMITTED");
		throw error;
	}
}

// ---------------------------------------------------------------------------
// HCO management (FORM-01 … FORM-10)
// ---------------------------------------------------------------------------

export async function listForms(
	db: Database,
	identity: Identity,
	input: z.infer<typeof listFormsSchema>,
) {
	return db.transaction(async (tx) => {
		await requireManager(tx, identity);
		await readPeriod(tx, input.evaluationPeriodId);
		const forms = await tx
			.select()
			.from(evaluationForms)
			.where(eq(evaluationForms.evaluationPeriodId, input.evaluationPeriodId))
			.orderBy(desc(evaluationForms.createdAt));
		if (!forms.length) return [];
		const ids = forms.map((form) => form.id);
		const [questionCounts, responseCounts] = await Promise.all([
			tx
				.select({ formId: evaluationFormQuestions.formId, total: count() })
				.from(evaluationFormQuestions)
				.where(inArray(evaluationFormQuestions.formId, ids))
				.groupBy(evaluationFormQuestions.formId),
			tx
				.select({ formId: evaluationFormResponses.formId, total: count() })
				.from(evaluationFormResponses)
				.where(
					and(
						inArray(evaluationFormResponses.formId, ids),
						isNull(evaluationFormResponses.excludedAt),
					),
				)
				.groupBy(evaluationFormResponses.formId),
		]);
		const questionsBy = new Map(questionCounts.map((r) => [r.formId, r.total]));
		const responsesBy = new Map(responseCounts.map((r) => [r.formId, r.total]));
		return forms.map((form) => ({
			id: form.id,
			title: form.title,
			audience: form.audience,
			respondentRole: form.respondentRole,
			linkedComponent: form.linkedComponent,
			status: effectiveFormStatus(form),
			opensAt: form.opensAt.toISOString(),
			closesAt: form.closesAt.toISOString(),
			questionCount: questionsBy.get(form.id) ?? 0,
			responseCount: responsesBy.get(form.id) ?? 0,
		}));
	});
}

export async function getForm(
	db: Database,
	identity: Identity,
	input: z.infer<typeof formIdSchema>,
) {
	return db.transaction(async (tx) => {
		await requireManager(tx, identity);
		const form = await readForm(tx, { id: input.formId });
		if (!form) fail("NOT_FOUND", "FORM_NOT_FOUND");
		const [period, questions, [responses]] = await Promise.all([
			readPeriod(tx, form.evaluationPeriodId),
			readQuestions(tx, form.id),
			tx
				.select({ total: count() })
				.from(evaluationFormResponses)
				.where(eq(evaluationFormResponses.formId, form.id)),
		]);
		return {
			id: form.id,
			evaluationPeriodId: form.evaluationPeriodId,
			periodStatus: period.status,
			title: form.title,
			description: form.description,
			audience: form.audience,
			respondentRole: form.respondentRole,
			targetScope: form.targetScope,
			linkedComponent: form.linkedComponent,
			cycleNumber: form.cycleNumber,
			status: effectiveFormStatus(form),
			opensAt: form.opensAt.toISOString(),
			closesAt: form.closesAt.toISOString(),
			publicToken: form.audience === "EXTERNAL" ? form.publicToken : null,
			hasResponses: (responses?.total ?? 0) > 0,
			questions: questions.map(questionDto),
		};
	});
}

export async function createForm(
	db: Database,
	identity: Identity,
	input: z.infer<typeof createFormSchema>,
) {
	const errors = formSettingsErrors(input);
	if (errors.length) failValidation(errors);
	return db.transaction(async (tx) => {
		const actor = await requireManager(tx, identity);
		const period = await readPeriod(tx, input.evaluationPeriodId, true);
		if (period.status === "FINAL")
			fail("CONFLICT", "EVALUATION_PERIOD_FINALIZED");
		const [form] = await tx
			.insert(evaluationForms)
			.values({
				evaluationPeriodId: period.id,
				title: input.title,
				description: input.description,
				audience: input.audience,
				respondentRole: input.respondentRole,
				targetScope: input.targetScope,
				linkedComponent: input.linkedComponent,
				cycleNumber: input.cycleNumber,
				opensAt: new Date(input.opensAt),
				closesAt: new Date(input.closesAt),
				publicToken: randomBytes(18).toString("base64url"),
				createdByUserId: actor.userId,
			})
			.returning({ id: evaluationForms.id });
		if (!form) fail("CONFLICT", "FORM_NOT_CREATED");
		await audit(tx, {
			periodId: period.id,
			actorUserId: actor.userId,
			entityType: "FORM",
			entityId: form.id,
			action: "FORM_CREATED",
			reason: "Formulir penilaian dibuat",
			afterState: { title: input.title, audience: input.audience },
		});
		return { formId: form.id };
	});
}

export async function updateForm(
	db: Database,
	identity: Identity,
	input: z.infer<typeof updateFormSchema>,
) {
	const errors = formSettingsErrors(input);
	if (errors.length) failValidation(errors);
	return db.transaction(async (tx) => {
		await requireManager(tx, identity);
		const form = await readForm(tx, { id: input.formId }, "update");
		if (!form) fail("NOT_FOUND", "FORM_NOT_FOUND");
		const period = await readPeriod(tx, form.evaluationPeriodId, true);
		if (period.status === "FINAL")
			fail("CONFLICT", "EVALUATION_PERIOD_FINALIZED");
		const status = effectiveFormStatus(form);
		if (status === "CLOSED") fail("CONFLICT", "FORM_CLOSED");
		if (status === "PUBLISHED") {
			// FORM lifecycle: only title, description and closing time stay editable.
			const locked =
				input.audience !== form.audience ||
				input.respondentRole !== form.respondentRole ||
				input.targetScope !== form.targetScope ||
				input.linkedComponent !== form.linkedComponent ||
				input.cycleNumber !== form.cycleNumber ||
				new Date(input.opensAt).getTime() !== form.opensAt.getTime();
			if (locked) fail("CONFLICT", "FORM_LOCKED");
			if (new Date(input.closesAt) <= new Date())
				fail("BAD_REQUEST", "FORM_CLOSE_IN_PAST");
		}
		await tx
			.update(evaluationForms)
			.set({
				title: input.title,
				description: input.description,
				audience: input.audience,
				respondentRole: input.respondentRole,
				targetScope: input.targetScope,
				linkedComponent: input.linkedComponent,
				cycleNumber: input.cycleNumber,
				opensAt: new Date(input.opensAt),
				closesAt: new Date(input.closesAt),
			})
			.where(eq(evaluationForms.id, form.id));
		return { formId: form.id };
	});
}

export async function saveFormQuestions(
	db: Database,
	identity: Identity,
	input: z.infer<typeof saveFormQuestionsSchema>,
) {
	for (const [index, question] of input.questions.entries()) {
		if (question.kind === "CHOICE" && (question.options?.length ?? 0) < 2)
			failValidation([`Pertanyaan ${index + 1}: pilihan minimal 2 opsi.`]);
	}
	return db.transaction(async (tx) => {
		await requireManager(tx, identity);
		const form = await readForm(tx, { id: input.formId }, "update");
		if (!form) fail("NOT_FOUND", "FORM_NOT_FOUND");
		const period = await readPeriod(tx, form.evaluationPeriodId, true);
		if (period.status === "FINAL")
			fail("CONFLICT", "EVALUATION_PERIOD_FINALIZED");
		if (form.status !== "DRAFT") fail("CONFLICT", "FORM_LOCKED");
		await tx
			.delete(evaluationFormQuestions)
			.where(eq(evaluationFormQuestions.formId, form.id));
		if (input.questions.length)
			await tx.insert(evaluationFormQuestions).values(
				input.questions.map((question, position) => ({
					formId: form.id,
					position,
					kind: question.kind,
					title: question.title,
					description: question.description,
					required: question.required,
					options: question.kind === "CHOICE" ? question.options : null,
				})),
			);
		return { count: input.questions.length };
	});
}

export async function publishForm(
	db: Database,
	identity: Identity,
	input: z.infer<typeof formIdSchema>,
) {
	return db.transaction(async (tx) => {
		const actor = await requireManager(tx, identity);
		const form = await readForm(tx, { id: input.formId }, "update");
		if (!form) fail("NOT_FOUND", "FORM_NOT_FOUND");
		if (form.status !== "DRAFT") fail("CONFLICT", "FORM_NOT_DRAFT");
		// UPDATE lock serializes publications in a period for the cycle check below.
		const period = await readPeriod(tx, form.evaluationPeriodId, "update");
		if (period.status === "FINAL")
			fail("CONFLICT", "EVALUATION_PERIOD_FINALIZED");
		const questions = await readQuestions(tx, form.id);
		const errors = publishErrors(form, questions);
		if (form.linkedComponent !== "NONE") {
			// Pedoman §5.4: SR and Maba responses of one wave are averaged together.
			// Overlapping published forms of the same component must share a cycle,
			// otherwise the calculator would add the 50% weight once per cycle.
			const clash = await tx
				.select({
					title: evaluationForms.title,
					cycleNumber: evaluationForms.cycleNumber,
				})
				.from(evaluationForms)
				.where(
					and(
						eq(evaluationForms.evaluationPeriodId, form.evaluationPeriodId),
						eq(evaluationForms.linkedComponent, form.linkedComponent),
						eq(evaluationForms.status, "PUBLISHED"),
						ne(evaluationForms.id, form.id),
						ne(evaluationForms.cycleNumber, form.cycleNumber),
						lt(evaluationForms.opensAt, form.closesAt),
						gt(evaluationForms.closesAt, form.opensAt),
					),
				)
				.limit(1);
			if (clash[0])
				errors.push(
					`Formulir "${clash[0].title}" untuk komponen yang sama berjalan di waktu yang sama dengan siklus ${clash[0].cycleNumber}. Gunakan siklus ${clash[0].cycleNumber} agar respons SR dan Maba dirata-rata bersama, bukan dihitung dua kali.`,
				);
		}
		if (form.closesAt <= new Date())
			errors.push("Waktu tutup sudah lewat. Ubah waktu tutup dulu.");
		if (errors.length) failValidation(errors);
		await tx
			.update(evaluationForms)
			.set({ status: "PUBLISHED", publishedAt: new Date() })
			.where(eq(evaluationForms.id, form.id));
		await audit(tx, {
			periodId: form.evaluationPeriodId,
			actorUserId: actor.userId,
			entityType: "FORM",
			entityId: form.id,
			action: "FORM_PUBLISHED",
			reason: "Formulir penilaian dipublikasikan",
		});
		return { formId: form.id };
	});
}

export async function closeForm(
	db: Database,
	identity: Identity,
	input: z.infer<typeof formIdSchema>,
) {
	return db.transaction(async (tx) => {
		const actor = await requireManager(tx, identity);
		const form = await readForm(tx, { id: input.formId }, "update");
		if (!form) fail("NOT_FOUND", "FORM_NOT_FOUND");
		if (form.status !== "PUBLISHED") fail("CONFLICT", "FORM_NOT_PUBLISHED");
		await tx
			.update(evaluationForms)
			.set({ status: "CLOSED", closedAt: new Date() })
			.where(eq(evaluationForms.id, form.id));
		await audit(tx, {
			periodId: form.evaluationPeriodId,
			actorUserId: actor.userId,
			entityType: "FORM",
			entityId: form.id,
			action: "FORM_CLOSED",
			reason: "Formulir penilaian ditutup",
		});
		return { formId: form.id };
	});
}

export async function deleteForm(
	db: Database,
	identity: Identity,
	input: z.infer<typeof formIdSchema>,
) {
	return db.transaction(async (tx) => {
		await requireManager(tx, identity);
		const form = await readForm(tx, { id: input.formId }, "update");
		if (!form) fail("NOT_FOUND", "FORM_NOT_FOUND");
		if (form.status !== "DRAFT") fail("CONFLICT", "FORM_NOT_DRAFT");
		const [responses] = await tx
			.select({ total: count() })
			.from(evaluationFormResponses)
			.where(eq(evaluationFormResponses.formId, form.id));
		if ((responses?.total ?? 0) > 0) fail("CONFLICT", "FORM_HAS_RESPONSES");
		await tx.delete(evaluationForms).where(eq(evaluationForms.id, form.id));
		return { formId: form.id };
	});
}

/** FORM-07/08: progress and per-target summary, without respondent identity. */
export async function getFormResults(
	db: Database,
	identity: Identity,
	input: z.infer<typeof formIdSchema>,
) {
	return db.transaction(async (tx) => {
		await requireManager(tx, identity);
		const form = await readForm(tx, { id: input.formId });
		if (!form) fail("NOT_FOUND", "FORM_NOT_FOUND");
		const period = await readPeriod(tx, form.evaluationPeriodId);
		const [roster, questions, responses] = await Promise.all([
			readSrPeriodEvaluationRoster(tx, period.srPeriodId),
			readQuestions(tx, form.id),
			tx
				.select({
					respondentKey: evaluationFormResponses.respondentKey,
					targetUserId: evaluationFormResponses.targetUserId,
					answers: evaluationFormResponses.answers,
					excludedAt: evaluationFormResponses.excludedAt,
				})
				.from(evaluationFormResponses)
				.where(eq(evaluationFormResponses.formId, form.id)),
		]);
		const valid = responses.filter((r) => !r.excludedAt);
		const byTarget = new Map<string, { count: number; scores: number[] }>();
		for (const response of valid) {
			const entry = byTarget.get(response.targetUserId) ?? {
				count: 0,
				scores: [],
			};
			entry.count += 1;
			const score = responseScore(questions, response.answers);
			if (score !== null) entry.scores.push(score);
			byTarget.set(response.targetUserId, entry);
		}
		const targets = activeRoster(roster)
			.map((member) => {
				const entry = byTarget.get(member.userId);
				return {
					...targetDto(member),
					responseCount: entry?.count ?? 0,
					averageScore: entry?.scores.length
						? entry.scores.reduce((a, b) => a + b, 0) / entry.scores.length
						: null,
				};
			})
			.sort(
				(a, b) =>
					b.responseCount - a.responseCount || a.name.localeCompare(b.name),
			);
		return {
			formId: form.id,
			status: effectiveFormStatus(form),
			responseCount: valid.length,
			excludedCount: responses.length - valid.length,
			respondentCount: new Set(valid.map((r) => r.respondentKey)).size,
			targetsWithResponses: byTarget.size,
			targets,
		};
	});
}

/** FORM-08/09: per-question aggregates plus individual responses (HCO/SUPERADMIN). */
export async function getFormTargetResult(
	db: Database,
	identity: Identity,
	input: z.infer<typeof formTargetResultSchema>,
) {
	return db.transaction(async (tx) => {
		const actor = await requireManager(tx, identity);
		const form = await readForm(tx, { id: input.formId });
		if (!form) fail("NOT_FOUND", "FORM_NOT_FOUND");
		const [questions, responses] = await Promise.all([
			readQuestions(tx, form.id),
			tx
				.select()
				.from(evaluationFormResponses)
				.where(
					and(
						eq(evaluationFormResponses.formId, form.id),
						eq(evaluationFormResponses.targetUserId, input.targetUserId),
					),
				)
				.orderBy(desc(evaluationFormResponses.submittedAt)),
		]);
		const valid = responses.filter((r) => !r.excludedAt);
		// Pedoman §9.1: the evaluated SR sees totals, never who answered.
		const showIdentity =
			canViewCommentsAndEvaluatorIdentity(actor) &&
			input.targetUserId !== actor.userId;
		const perQuestion = questions.map((question) => {
			const values = valid
				.map((r) => r.answers[question.id])
				.filter((value) => value !== undefined);
			if (question.kind === "SCALE_5") {
				const numbers = values.filter(
					(v): v is number => typeof v === "number",
				);
				return {
					...questionDto(question),
					answered: numbers.length,
					average: numbers.length
						? numbers.reduce((a, b) => a + b, 0) / numbers.length
						: null,
					distribution: [1, 2, 3, 4, 5].map(
						(score) => numbers.filter((n) => n === score).length,
					),
				};
			}
			if (question.kind === "CHOICE") {
				return {
					...questionDto(question),
					answered: values.length,
					average: null,
					distribution: (question.options ?? []).map(
						(_, index) => values.filter((v) => v === index).length,
					),
				};
			}
			return {
				...questionDto(question),
				answered: values.length,
				average: null,
				distribution: null,
			};
		});
		return {
			formId: form.id,
			targetUserId: input.targetUserId,
			perQuestion,
			responses: showIdentity
				? responses.map((r) => ({
						id: r.id,
						respondentName: r.respondentName,
						respondentKey: r.respondentKey,
						submittedAt: r.submittedAt.toISOString(),
						scaleTotal: r.scaleTotal,
						score: responseScore(questions, r.answers),
						answers: r.answers,
						excluded: r.excludedAt
							? {
									at: r.excludedAt.toISOString(),
									reason: r.exclusionReason ?? "",
								}
							: null,
					}))
				: [],
		};
	});
}

async function setExclusion(
	db: Database,
	identity: Identity,
	input: z.infer<typeof excludeFormResponseSchema>,
	exclude: boolean,
) {
	return db.transaction(async (tx) => {
		const actor = await requireManager(tx, identity);
		const [response] = await tx
			.select()
			.from(evaluationFormResponses)
			.where(eq(evaluationFormResponses.id, input.responseId))
			.for("update");
		if (!response) fail("NOT_FOUND", "FORM_RESPONSE_NOT_FOUND");
		if (response.targetUserId === actor.userId)
			fail("FORBIDDEN", "SELF_CORRECTION_NOT_ALLOWED");
		const form = await readForm(tx, { id: response.formId }, "share");
		if (!form) fail("NOT_FOUND", "FORM_NOT_FOUND");
		const period = await readPeriod(tx, form.evaluationPeriodId, true);
		// FORM-21: after FINAL, changes go through openRevision first.
		if (period.status === "FINAL")
			fail("CONFLICT", "EVALUATION_PERIOD_FINALIZED");
		if (exclude === Boolean(response.excludedAt))
			fail(
				"CONFLICT",
				exclude ? "FORM_RESPONSE_EXCLUDED" : "FORM_RESPONSE_ACTIVE",
			);

		let gformResponseId = response.gformResponseId;
		try {
			if (exclude && gformResponseId) {
				await tx
					.delete(evaluationGformResponses)
					.where(eq(evaluationGformResponses.id, gformResponseId));
				gformResponseId = null;
			}
			if (!exclude && form.linkedComponent !== "NONE") {
				const questions = await readQuestions(tx, form.id);
				const scaleValues = questions
					.filter((q) => q.kind === "SCALE_5")
					.map((q) => response.answers[q.id])
					.filter((v): v is number => typeof v === "number");
				if (response.scaleTotal === null || scaleValues.length === 0)
					fail("BAD_REQUEST", "FORM_LINKED_RESPONSE_WITHOUT_SCALE");
				const [copy] = await tx
					.insert(evaluationGformResponses)
					.values({
						evaluationPeriodId: form.evaluationPeriodId,
						sourceType: form.linkedComponent,
						cycleNumber: form.cycleNumber,
						sourceReference: `FORM:${form.id}`,
						respondentKey: response.respondentKey,
						respondentRole: form.respondentRole,
						targetUserId: response.targetUserId,
						buildingCode: response.buildingCode,
						answers: scaleValues,
						totalScore: response.scaleTotal,
						comment: paragraphComment(questions, response.answers),
						importedByUserId: form.createdByUserId,
					})
					.returning({ id: evaluationGformResponses.id });
				gformResponseId = copy?.id ?? null;
			}
		} catch (error) {
			// An imported row for the same respondent/target already counts.
			if (isUniqueViolation(error))
				fail("CONFLICT", "FORM_RESPONSE_DUPLICATE_COMPONENT");
			throw error;
		}

		await tx
			.update(evaluationFormResponses)
			.set(
				exclude
					? {
							excludedAt: new Date(),
							excludedByUserId: actor.userId,
							exclusionReason: input.reason,
							gformResponseId,
						}
					: {
							excludedAt: null,
							excludedByUserId: null,
							exclusionReason: null,
							gformResponseId,
						},
			)
			.where(eq(evaluationFormResponses.id, response.id));
		await audit(tx, {
			periodId: form.evaluationPeriodId,
			actorUserId: actor.userId,
			entityType: "FORM_RESPONSE",
			entityId: response.id,
			targetUserId: response.targetUserId,
			action: exclude ? "FORM_RESPONSE_EXCLUDED" : "FORM_RESPONSE_RESTORED",
			reason: input.reason,
			beforeState: { excluded: Boolean(response.excludedAt) },
			afterState: { excluded: exclude },
		});
		return {
			responseId: response.id,
			excluded: exclude,
			evaluationPeriodId: form.evaluationPeriodId,
		};
	});
}

export async function excludeFormResponse(
	db: Database,
	identity: Identity,
	input: z.infer<typeof excludeFormResponseSchema>,
) {
	const { evaluationPeriodId, ...result } = await setExclusion(
		db,
		identity,
		input,
		true,
	);
	invalidatePeriodRecapCache(evaluationPeriodId);
	return result;
}

export async function restoreFormResponse(
	db: Database,
	identity: Identity,
	input: z.infer<typeof excludeFormResponseSchema>,
) {
	const { evaluationPeriodId, ...result } = await setExclusion(
		db,
		identity,
		input,
		false,
	);
	invalidatePeriodRecapCache(evaluationPeriodId);
	return result;
}

// ---------------------------------------------------------------------------
// SR respondents (FORM-11 … FORM-14)
// ---------------------------------------------------------------------------

async function requireSrRespondent(tx: Tx, identity: Identity) {
	if (!identity) fail("FORBIDDEN", "SR_REQUIRED");
	const live = await getLiveOperationalIdentity(tx, identity.userId);
	if (!live || !isActiveValidSr(live)) fail("FORBIDDEN", "SR_REQUIRED");
	return live;
}

async function srTaskContext(
	tx: Tx,
	form: FormRow,
	respondentUserId: string,
	departmentCode: string | null,
) {
	const period = await readPeriod(tx, form.evaluationPeriodId);
	const roster = await readSrPeriodEvaluationRoster(tx, period.srPeriodId);
	const targets = srTargetsInScope(
		form,
		{ userId: respondentUserId, departmentCode },
		roster,
	);
	const done = await tx
		.select({ targetUserId: evaluationFormResponses.targetUserId })
		.from(evaluationFormResponses)
		.where(
			and(
				eq(evaluationFormResponses.formId, form.id),
				eq(evaluationFormResponses.respondentUserId, respondentUserId),
			),
		);
	return {
		period,
		roster,
		targets,
		done: new Set(done.map((d) => d.targetUserId)),
	};
}

export async function listMyOpenForms(db: Database, identity: Identity) {
	return db.transaction(async (tx) => {
		const sr = await requireSrRespondent(tx, identity);
		const now = new Date();
		const forms = await tx
			.select()
			.from(evaluationForms)
			.innerJoin(
				evaluationPeriods,
				eq(evaluationPeriods.id, evaluationForms.evaluationPeriodId),
			)
			.where(
				and(
					eq(evaluationForms.audience, "SR"),
					eq(evaluationForms.status, "PUBLISHED"),
				),
			)
			.orderBy(asc(evaluationForms.closesAt));
		const open = forms.filter(
			(row) =>
				row.evaluation_periods.status !== "FINAL" &&
				acceptsResponses(row.evaluation_forms, now),
		);
		const result = [];
		for (const { evaluation_forms: form } of open) {
			const { targets, done } = await srTaskContext(
				tx,
				form,
				sr.userId,
				sr.departmentCode,
			);
			if (!targets.length) continue;
			result.push({
				id: form.id,
				title: form.title,
				closesAt: form.closesAt.toISOString(),
				targetCount: targets.length,
				doneCount: targets.filter((t) => done.has(t.userId)).length,
			});
		}
		return result;
	});
}

export async function getSrFormTask(
	db: Database,
	identity: Identity,
	input: z.infer<typeof formIdSchema>,
) {
	return db.transaction(async (tx) => {
		const sr = await requireSrRespondent(tx, identity);
		const form = await readForm(tx, { id: input.formId });
		if (!form || form.audience !== "SR" || form.status === "DRAFT")
			fail("NOT_FOUND", "FORM_NOT_FOUND");
		const { period, targets, done } = await srTaskContext(
			tx,
			form,
			sr.userId,
			sr.departmentCode,
		);
		const questions = await readQuestions(tx, form.id);
		return {
			id: form.id,
			title: form.title,
			description: form.description,
			closesAt: form.closesAt.toISOString(),
			open: period.status !== "FINAL" && acceptsResponses(form),
			questions: questions.map(questionDto),
			targets: targets.map((target) => ({
				...targetDto(target),
				done: done.has(target.userId),
			})),
		};
	});
}

export async function submitSrForm(
	db: Database,
	identity: Identity,
	input: z.infer<typeof submitSrFormSchema>,
) {
	let periodId: string | null = null;
	const result = await db.transaction(async (tx) => {
		const sr = await requireSrRespondent(tx, identity);
		const form = await readForm(tx, { id: input.formId }, "share");
		if (!form || form.audience !== "SR" || form.status === "DRAFT")
			fail("NOT_FOUND", "FORM_NOT_FOUND");
		periodId = form.evaluationPeriodId;
		const period = await readPeriod(tx, form.evaluationPeriodId, true);
		if (period.status === "FINAL" || !acceptsResponses(form))
			fail("CONFLICT", "FORM_NOT_OPEN");
		if (input.targetUserId === sr.userId)
			fail("BAD_REQUEST", "FORM_SELF_EVALUATION");
		const roster = await readSrPeriodEvaluationRoster(tx, period.srPeriodId);
		const target = srTargetsInScope(
			form,
			{ userId: sr.userId, departmentCode: sr.departmentCode },
			roster,
		).find((member) => member.userId === input.targetUserId);
		if (!target) fail("BAD_REQUEST", "FORM_TARGET_NOT_ELIGIBLE");
		const questions = await readQuestions(tx, form.id);
		const self = roster.find((member) => member.userId === sr.userId);
		return storeResponse(tx, form, questions, {
			respondentKey: normalizeNim(sr.nim),
			respondentUserId: sr.userId,
			respondentName: self?.name ?? sr.nim,
			target,
			buildingCode: target.currentBuildingCode,
			answers: input.answers,
		});
	});
	if (periodId) invalidatePeriodRecapCache(periodId);
	return result;
}

// ---------------------------------------------------------------------------
// Public (no login) respondents (FORM-15 … FORM-19)
// ---------------------------------------------------------------------------

type PublicState = "OPEN" | "NOT_YET" | "CLOSED" | "NOT_FOUND";

function publicState(
	form: FormRow | null,
	periodFinal: boolean,
	now = new Date(),
): PublicState {
	if (!form || form.audience !== "EXTERNAL" || form.status === "DRAFT")
		return "NOT_FOUND";
	if (periodFinal || effectiveFormStatus(form, now) === "CLOSED")
		return "CLOSED";
	if (now < form.opensAt) return "NOT_YET";
	return "OPEN";
}

async function readPublicForm(tx: Tx, token: string, lock = false) {
	const form = await readForm(tx, { token }, lock ? "share" : null);
	if (!form) return { form: null, period: null, state: "NOT_FOUND" as const };
	const period = await readPeriod(tx, form.evaluationPeriodId, lock);
	return { form, period, state: publicState(form, period.status === "FINAL") };
}

export async function getPublicForm(
	db: Database,
	input: z.infer<typeof publicFormSchema>,
) {
	return db.transaction(async (tx) => {
		const { form, period, state } = await readPublicForm(tx, input.token);
		if (!form || !period || state === "NOT_FOUND")
			return { state: "NOT_FOUND" as const };
		if (state !== "OPEN") {
			return {
				state,
				title: form.title,
				opensAt: form.opensAt.toISOString(),
				closesAt: form.closesAt.toISOString(),
			};
		}
		// D-F3 (provisional): only building codes/names that have SR targets.
		const roster = activeRoster(
			await readSrPeriodEvaluationRoster(tx, period.srPeriodId),
		);
		const buildings = new Map<string, string>();
		for (const member of roster)
			if (member.currentBuildingCode)
				buildings.set(
					member.currentBuildingCode,
					member.currentBuildingName ?? member.currentBuildingCode,
				);
		const questions = await readQuestions(tx, form.id);
		return {
			state: "OPEN" as const,
			title: form.title,
			opensAt: form.opensAt.toISOString(),
			closesAt: form.closesAt.toISOString(),
			description: form.description,
			questions: questions.map(questionDto),
			buildings: [...buildings.entries()]
				.map(([code, name]) => ({ code, name }))
				.sort((a, b) => a.code.localeCompare(b.code)),
		};
	});
}

export async function getPublicTargets(
	db: Database,
	input: z.infer<typeof publicTargetsSchema>,
) {
	return db.transaction(async (tx) => {
		const { form, period, state } = await readPublicForm(tx, input.token);
		if (!form || !period || state !== "OPEN")
			fail("NOT_FOUND", "FORM_NOT_OPEN");
		const roster = activeRoster(
			await readSrPeriodEvaluationRoster(tx, period.srPeriodId),
		);
		// Name + building only (FORM-17); never NIM or other profile data.
		return roster
			.filter((member) => member.currentBuildingCode === input.buildingCode)
			.map((member) => ({ userId: member.userId, name: member.name }))
			.sort((a, b) => a.name.localeCompare(b.name));
	});
}

export async function submitPublicForm(
	db: Database,
	input: z.infer<typeof submitPublicFormSchema>,
) {
	// Honeypot filled → pretend success without storing anything.
	if (input.website?.trim()) return { responseId: null };
	let periodId: string | null = null;
	const result = await db.transaction(async (tx) => {
		const { form, period, state } = await readPublicForm(tx, input.token, true);
		if (!form || !period || state !== "OPEN") fail("CONFLICT", "FORM_NOT_OPEN");
		periodId = form.evaluationPeriodId;
		const roster = activeRoster(
			await readSrPeriodEvaluationRoster(tx, period.srPeriodId),
		);
		const target = roster.find(
			(member) =>
				member.userId === input.targetUserId &&
				member.currentBuildingCode === input.buildingCode,
		);
		if (!target) fail("BAD_REQUEST", "FORM_TARGET_NOT_ELIGIBLE");
		const respondentKey = normalizeNim(input.respondentNim);
		// Never let an external respondent submit as the target themselves.
		if (target.nim && normalizeNim(target.nim) === respondentKey)
			fail("BAD_REQUEST", "FORM_SELF_EVALUATION");
		const questions = await readQuestions(tx, form.id);
		return storeResponse(tx, form, questions, {
			respondentKey,
			respondentUserId: null,
			respondentName: input.respondentName,
			target,
			buildingCode: input.buildingCode,
			answers: input.answers,
		});
	});
	if (periodId) invalidatePeriodRecapCache(periodId);
	return result;
}
