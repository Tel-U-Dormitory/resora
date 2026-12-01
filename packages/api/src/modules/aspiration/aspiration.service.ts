import { createHmac, randomBytes } from "node:crypto";
import type { ActiveIdentity } from "@resora/auth/sr-access";
import type { Database, DatabaseTransaction } from "@resora/db";
import {
	aspirationAudits,
	aspirationNotes,
	aspirationSubmissionCounters,
	aspirations,
} from "@resora/db/schema/aspiration";
import { TRPCError } from "@trpc/server";
import {
	and,
	asc,
	count,
	desc,
	eq,
	gte,
	ilike,
	isNull,
	lt,
	or,
	sql,
} from "drizzle-orm";
import type { z } from "zod";
import {
	canManageAspiration,
	canSubmitAspiration,
	getActiveBuilding,
	getActiveBuildings,
	getBuildingNames,
	getLiveOperationalIdentity,
	getUserDisplayNames,
} from "../identity/identity.public";
import {
	ASPIRATION_DAILY_LIMIT,
	ASPIRATION_MIN_INTERVAL_SECONDS,
	ASPIRATION_TRANSITIONS,
	type AspirationCategory,
	type AspirationPublicationStatus,
	type AspirationStatus,
	type aspirationListSchema,
	type aspirationNoteSchema,
	type aspirationPublicDraftSchema,
	type aspirationSensitivitySchema,
	type aspirationStatusSchema,
	type aspirationSubmitSchema,
	type aspirationTransitionSchema,
	type aspirationWithdrawSchema,
} from "./aspiration.contracts";

type Tx = DatabaseTransaction;
type Aspiration = typeof aspirations.$inferSelect;

function fail(
	message: string,
	code:
		| "FORBIDDEN"
		| "NOT_FOUND"
		| "BAD_REQUEST"
		| "CONFLICT"
		| "PRECONDITION_FAILED"
		| "TOO_MANY_REQUESTS",
): never {
	throw new TRPCError({ code, message });
}

async function dbNow(tx: Tx) {
	const result = await tx.execute<{ now: Date }>(
		sql`SELECT clock_timestamp() AS now`,
	);
	const now = new Date(result.rows[0]?.now ?? Number.NaN);
	if (!Number.isFinite(now.getTime())) throw Error("Database time unavailable");
	return now;
}

/** Calendar date in Asia/Jakarta (UTC+7, no DST) as YYYY-MM-DD. */
export function wibDate(value: Date) {
	return new Date(value.getTime() + 7 * 3600_000).toISOString().slice(0, 10);
}

function wibDayStart(date: string) {
	return new Date(`${date}T00:00:00+07:00`);
}

/**
 * Pseudonymous anti-spam key. The account ID never reaches the counter table,
 * and without the server secret the key cannot be recomputed from an ID list.
 */
export function aspirationSubjectKey(secret: string, userId: string) {
	return createHmac("sha256", secret)
		.update(`resora:aspiration-quota:v1:${userId}`)
		.digest("hex");
}

function referenceCode() {
	const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
	return `ASP-${Array.from(randomBytes(6), (byte) => alphabet[byte & 31]).join("")}`;
}

function escapeLike(value: string) {
	return value.replace(/[\\%_]/g, (character) => `\\${character}`);
}

// ---------------------------------------------------------------------------
// Submission (FR-ASP-001..005, 019, 021)
// ---------------------------------------------------------------------------

function precheckSubmitter(identity: ActiveIdentity) {
	if (!canSubmitAspiration(identity))
		fail("ASPIRATION_SUBMIT_DENIED", "FORBIDDEN");
}

async function requireSubmitter(tx: Tx, identity: ActiveIdentity) {
	const live = await getLiveOperationalIdentity(tx, identity.userId);
	if (!live || !canSubmitAspiration(live))
		fail("ASPIRATION_SUBMIT_DENIED", "FORBIDDEN");
	return live;
}

function requireSecret(secret: string | undefined): string {
	if (!secret) fail("ASPIRATION_UNAVAILABLE", "PRECONDITION_FAILED");
	return secret;
}

async function usedToday(tx: Tx, subjectKey: string, day: string) {
	const [row] = await tx
		.select({
			used: aspirationSubmissionCounters.submissionCount,
			last: aspirationSubmissionCounters.lastSubmittedAt,
		})
		.from(aspirationSubmissionCounters)
		.where(
			and(
				eq(aspirationSubmissionCounters.subjectKey, subjectKey),
				eq(aspirationSubmissionCounters.windowDate, day),
			),
		);
	return row ?? { used: 0, last: null };
}

export async function aspirationSubmissionContext(
	db: Database,
	secret: string | undefined,
	identity: ActiveIdentity,
) {
	precheckSubmitter(identity);
	const key = requireSecret(secret);
	return db.transaction(async (tx) => {
		const live = await requireSubmitter(tx, identity);
		const now = await dbNow(tx);
		const { used } = await usedToday(
			tx,
			aspirationSubjectKey(key, live.userId),
			wibDate(now),
		);
		return {
			buildings: await getActiveBuildings(tx),
			dailyLimit: ASPIRATION_DAILY_LIMIT,
			remainingToday: Math.max(0, ASPIRATION_DAILY_LIMIT - used),
		};
	});
}

export async function submitAspiration(
	db: Database,
	secret: string | undefined,
	identity: ActiveIdentity,
	input: z.infer<typeof aspirationSubmitSchema>,
) {
	precheckSubmitter(identity);
	const key = requireSecret(secret);
	return db.transaction(async (tx) => {
		const live = await requireSubmitter(tx, identity);
		if (
			input.targetBuildingId &&
			!(await getActiveBuilding(tx, input.targetBuildingId, true))
		)
			fail("ASPIRATION_TARGET_INVALID", "BAD_REQUEST");
		const now = await dbNow(tx);
		const day = wibDate(now);
		const subjectKey = aspirationSubjectKey(key, live.userId);
		// Data minimisation: counters are only needed for the current WIB day.
		await tx
			.delete(aspirationSubmissionCounters)
			.where(lt(aspirationSubmissionCounters.windowDate, day));
		// Atomic quota consume: the conditional upsert returns no row when the daily
		// limit or the minimum interval would be exceeded.
		const consumed = await tx
			.insert(aspirationSubmissionCounters)
			.values({
				subjectKey,
				windowDate: day,
				submissionCount: 1,
				lastSubmittedAt: now,
			})
			.onConflictDoUpdate({
				target: [
					aspirationSubmissionCounters.subjectKey,
					aspirationSubmissionCounters.windowDate,
				],
				set: {
					submissionCount: sql`${aspirationSubmissionCounters.submissionCount} + 1`,
					lastSubmittedAt: now,
				},
				setWhere: sql`${aspirationSubmissionCounters.submissionCount} < ${ASPIRATION_DAILY_LIMIT} AND ${aspirationSubmissionCounters.lastSubmittedAt} <= ${new Date(now.getTime() - ASPIRATION_MIN_INTERVAL_SECONDS * 1000)}`,
			})
			.returning({ used: aspirationSubmissionCounters.submissionCount });
		if (!consumed.length) {
			const { used } = await usedToday(tx, subjectKey, day);
			fail(
				used >= ASPIRATION_DAILY_LIMIT
					? "ASPIRATION_DAILY_LIMIT"
					: "ASPIRATION_TOO_FREQUENT",
				"TOO_MANY_REQUESTS",
			);
		}
		// Minute precision for every stored timestamp of the submission itself.
		const submittedAt = new Date(Math.floor(now.getTime() / 60_000) * 60_000);
		const [created] = await tx
			.insert(aspirations)
			.values({
				referenceCode: referenceCode(),
				category: input.category,
				body: input.body,
				targetBuildingId: input.targetBuildingId,
				submittedAt,
				updatedAt: submittedAt,
			})
			.returning({ id: aspirations.id });
		if (!created) throw Error("Aspiration insert failed");
		await tx.insert(aspirationAudits).values({
			aspirationId: created.id,
			actorUserId: null,
			action: "SUBMITTED",
			beforeState: null,
			afterState: { status: "MASUK", category: input.category },
			createdAt: submittedAt,
		});
		// Deliberately no aspiration ID or reference: nothing for the submitter to
		// hold that ties them to the record.
		return {
			received: true as const,
			remainingToday: Math.max(
				0,
				ASPIRATION_DAILY_LIMIT - (consumed[0]?.used ?? ASPIRATION_DAILY_LIMIT),
			),
		};
	});
}

// ---------------------------------------------------------------------------
// Management (FR-ASP-006..018, 020)
// ---------------------------------------------------------------------------

function precheckManager(identity: ActiveIdentity) {
	if (!canManageAspiration(identity))
		fail("ASPIRATION_ACCESS_DENIED", "FORBIDDEN");
}

async function requireManager(tx: Tx, identity: ActiveIdentity) {
	const live = await getLiveOperationalIdentity(tx, identity.userId);
	if (!live || !canManageAspiration(live))
		fail("ASPIRATION_ACCESS_DENIED", "FORBIDDEN");
	return live;
}

async function lockAspiration(
	tx: Tx,
	aspirationId: string,
	expectedVersion?: number,
) {
	const [row] = await tx
		.select()
		.from(aspirations)
		.where(eq(aspirations.id, aspirationId))
		.for("update");
	if (!row) fail("ASPIRATION_NOT_FOUND", "NOT_FOUND");
	if (expectedVersion !== undefined && row.version !== expectedVersion)
		fail("ASPIRATION_VERSION_CONFLICT", "CONFLICT");
	return row;
}

async function audit(
	tx: Tx,
	row: Pick<Aspiration, "id">,
	actorUserId: string,
	action:
		| "STATUS_CHANGED"
		| "SENSITIVITY_CHANGED"
		| "NOTE_ADDED"
		| "PUBLIC_DRAFT_SAVED"
		| "PUBLIC_DRAFT_DISCARDED"
		| "PUBLISHED"
		| "WITHDRAWN",
	beforeState: Record<string, unknown> | null,
	afterState: Record<string, unknown> | null,
	now: Date,
) {
	await tx.insert(aspirationAudits).values({
		aspirationId: row.id,
		actorUserId,
		action,
		beforeState,
		afterState,
		createdAt: now,
	});
}

const listFields = {
	id: aspirations.id,
	referenceCode: aspirations.referenceCode,
	category: aspirations.category,
	status: aspirations.status,
	excerpt: sql<string>`left(${aspirations.body}, 180)`,
	targetBuildingId: aspirations.targetBuildingId,
	isSensitive: aspirations.isSensitive,
	publicationStatus: aspirations.publicationStatus,
	submittedAt: aspirations.submittedAt,
	updatedAt: aspirations.updatedAt,
};

export async function listAspirations(
	db: Database,
	identity: ActiveIdentity,
	input: z.infer<typeof aspirationListSchema>,
) {
	precheckManager(identity);
	return db.transaction(async (tx) => {
		await requireManager(tx, identity);
		const query = input.query ? `%${escapeLike(input.query)}%` : null;
		const filter = and(
			input.category ? eq(aspirations.category, input.category) : undefined,
			input.status ? eq(aspirations.status, input.status) : undefined,
			input.publicationStatus
				? eq(aspirations.publicationStatus, input.publicationStatus)
				: undefined,
			input.sensitive !== undefined
				? eq(aspirations.isSensitive, input.sensitive)
				: undefined,
			input.targetBuildingId === "GENERAL"
				? isNull(aspirations.targetBuildingId)
				: input.targetBuildingId
					? eq(aspirations.targetBuildingId, input.targetBuildingId)
					: undefined,
			input.from
				? gte(aspirations.submittedAt, wibDayStart(input.from))
				: undefined,
			input.to
				? lt(
						aspirations.submittedAt,
						new Date(wibDayStart(input.to).getTime() + 86_400_000),
					)
				: undefined,
			query
				? or(
						ilike(aspirations.body, query),
						ilike(aspirations.referenceCode, query),
					)
				: undefined,
		);
		const rows = await tx
			.select(listFields)
			.from(aspirations)
			.where(filter)
			.orderBy(desc(aspirations.submittedAt), desc(aspirations.id))
			.limit(input.limit)
			.offset(input.offset);
		const [total] = await tx
			.select({ value: count() })
			.from(aspirations)
			.where(filter);
		const buildingNames = await getBuildingNames(
			tx,
			rows.flatMap((row) =>
				row.targetBuildingId ? [row.targetBuildingId] : [],
			),
		);
		return {
			items: rows.map((row) => ({
				...row,
				category: row.category as AspirationCategory,
				status: row.status as AspirationStatus,
				publicationStatus: row.publicationStatus as AspirationPublicationStatus,
				targetBuildingName: row.targetBuildingId
					? (buildingNames.get(row.targetBuildingId) ?? null)
					: null,
			})),
			total: total?.value ?? 0,
		};
	});
}

// Aggregate counts only (FR-ASP-018): no per-identity or per-time breakdown.
export async function aspirationSummary(
	db: Database,
	identity: ActiveIdentity,
) {
	precheckManager(identity);
	return db.transaction(async (tx) => {
		await requireManager(tx, identity);
		const rows = await tx
			.select({
				category: aspirations.category,
				status: aspirations.status,
				value: count(),
			})
			.from(aspirations)
			.groupBy(aspirations.category, aspirations.status);
		const [flags] = await tx
			.select({
				sensitive: sql<number>`count(*) FILTER (WHERE ${aspirations.isSensitive})::int`,
				published: sql<number>`count(*) FILTER (WHERE ${aspirations.publicationStatus} = 'PUBLISHED')::int`,
			})
			.from(aspirations);
		return {
			cells: rows.map((row) => ({
				category: row.category as AspirationCategory,
				status: row.status as AspirationStatus,
				count: row.value,
			})),
			sensitive: flags?.sensitive ?? 0,
			published: flags?.published ?? 0,
			// Reference data for the target filter.
			buildings: await getActiveBuildings(tx),
		};
	});
}

export async function aspirationDetail(
	db: Database,
	identity: ActiveIdentity,
	aspirationId: string,
) {
	precheckManager(identity);
	return db.transaction(async (tx) => {
		const live = await requireManager(tx, identity);
		const [row] = await tx
			.select()
			.from(aspirations)
			.where(eq(aspirations.id, aspirationId));
		if (!row) fail("ASPIRATION_NOT_FOUND", "NOT_FOUND");
		const notes = await tx
			.select()
			.from(aspirationNotes)
			.where(eq(aspirationNotes.aspirationId, row.id))
			.orderBy(asc(aspirationNotes.createdAt), asc(aspirationNotes.id));
		const audits = await tx
			.select()
			.from(aspirationAudits)
			.where(eq(aspirationAudits.aspirationId, row.id))
			.orderBy(asc(aspirationAudits.createdAt), asc(aspirationAudits.id));
		const names = await getUserDisplayNames(tx, [
			...notes.map((note) => note.authorUserId),
			...audits.flatMap((entry) =>
				entry.actorUserId ? [entry.actorUserId] : [],
			),
			...(row.publishedByUserId ? [row.publishedByUserId] : []),
			...(row.publicDraftByUserId ? [row.publicDraftByUserId] : []),
		]);
		const buildingNames = await getBuildingNames(
			tx,
			row.targetBuildingId ? [row.targetBuildingId] : [],
		);
		const status = row.status as AspirationStatus;
		return {
			id: row.id,
			referenceCode: row.referenceCode,
			category: row.category as AspirationCategory,
			body: row.body,
			targetBuildingId: row.targetBuildingId,
			targetBuildingName: row.targetBuildingId
				? (buildingNames.get(row.targetBuildingId) ?? null)
				: null,
			status,
			rejectionReason: row.rejectionReason,
			isSensitive: row.isSensitive,
			sensitiveNote: row.sensitiveNote,
			publicationStatus: row.publicationStatus as AspirationPublicationStatus,
			publicTitle: row.publicTitle,
			publicBody: row.publicBody,
			publishedAt: row.publishedAt,
			publishedByName: row.publishedByUserId
				? (names.get(row.publishedByUserId) ?? null)
				: null,
			publicDraftByName: row.publicDraftByUserId
				? (names.get(row.publicDraftByUserId) ?? null)
				: null,
			// Maker-checker hint for the UI; publishAspiration enforces it.
			preparedByViewer: row.publicDraftByUserId === live.userId,
			withdrawnAt: row.withdrawnAt,
			withdrawalReason: row.withdrawalReason,
			version: row.version,
			submittedAt: row.submittedAt,
			updatedAt: row.updatedAt,
			allowedTransitions: ASPIRATION_TRANSITIONS[status] ?? [],
			notes: notes.map((note) => ({
				id: note.id,
				body: note.body,
				authorName: names.get(note.authorUserId) ?? null,
				createdAt: note.createdAt,
			})),
			history: audits.map((entry) => ({
				id: entry.id,
				action: entry.action,
				// The submission entry has no actor by design.
				actorName: entry.actorUserId
					? (names.get(entry.actorUserId) ?? null)
					: null,
				beforeState: entry.beforeState,
				afterState: entry.afterState,
				createdAt: entry.createdAt,
			})),
		};
	});
}

function assertPublishable(row: Aspiration) {
	if (row.isSensitive) fail("ASPIRATION_SENSITIVE", "BAD_REQUEST");
	if (row.status === "DITOLAK") fail("ASPIRATION_REJECTED", "BAD_REQUEST");
}

export async function updateAspirationStatus(
	db: Database,
	identity: ActiveIdentity,
	input: z.infer<typeof aspirationStatusSchema>,
) {
	precheckManager(identity);
	return db.transaction(async (tx) => {
		const live = await requireManager(tx, identity);
		const row = await lockAspiration(
			tx,
			input.aspirationId,
			input.expectedVersion,
		);
		const from = row.status as AspirationStatus;
		if (!ASPIRATION_TRANSITIONS[from]?.includes(input.status))
			fail("ASPIRATION_TRANSITION_INVALID", "BAD_REQUEST");
		if (input.status === "DITOLAK" && row.publicationStatus === "PUBLISHED")
			fail("ASPIRATION_WITHDRAW_FIRST", "BAD_REQUEST");
		const now = await dbNow(tx);
		await tx
			.update(aspirations)
			.set({
				status: input.status,
				rejectionReason:
					input.status === "DITOLAK" ? (input.rejectionReason ?? null) : null,
				version: row.version + 1,
				updatedAt: now,
			})
			.where(eq(aspirations.id, row.id));
		await audit(
			tx,
			row,
			live.userId,
			"STATUS_CHANGED",
			{ status: from },
			{
				status: input.status,
				...(input.rejectionReason
					? { rejectionReason: input.rejectionReason }
					: {}),
			},
			now,
		);
		return { aspirationId: row.id, version: row.version + 1 };
	});
}

export async function setAspirationSensitivity(
	db: Database,
	identity: ActiveIdentity,
	input: z.infer<typeof aspirationSensitivitySchema>,
) {
	precheckManager(identity);
	return db.transaction(async (tx) => {
		const live = await requireManager(tx, identity);
		const row = await lockAspiration(
			tx,
			input.aspirationId,
			input.expectedVersion,
		);
		if (row.isSensitive === input.isSensitive && !input.isSensitive)
			fail("ASPIRATION_TRANSITION_INVALID", "BAD_REQUEST");
		if (input.isSensitive && row.publicationStatus === "PUBLISHED")
			fail("ASPIRATION_WITHDRAW_FIRST", "BAD_REQUEST");
		const now = await dbNow(tx);
		await tx
			.update(aspirations)
			.set({
				isSensitive: input.isSensitive,
				sensitiveNote: input.isSensitive ? input.note : null,
				version: row.version + 1,
				updatedAt: now,
			})
			.where(eq(aspirations.id, row.id));
		await audit(
			tx,
			row,
			live.userId,
			"SENSITIVITY_CHANGED",
			{ isSensitive: row.isSensitive },
			{ isSensitive: input.isSensitive },
			now,
		);
		return { aspirationId: row.id, version: row.version + 1 };
	});
}

export async function addAspirationNote(
	db: Database,
	identity: ActiveIdentity,
	input: z.infer<typeof aspirationNoteSchema>,
) {
	precheckManager(identity);
	return db.transaction(async (tx) => {
		const live = await requireManager(tx, identity);
		const row = await lockAspiration(tx, input.aspirationId);
		const now = await dbNow(tx);
		const [note] = await tx
			.insert(aspirationNotes)
			.values({
				aspirationId: row.id,
				authorUserId: live.userId,
				body: input.body,
				createdAt: now,
			})
			.returning({ id: aspirationNotes.id });
		await audit(
			tx,
			row,
			live.userId,
			"NOTE_ADDED",
			null,
			{ noteId: note?.id ?? null },
			now,
		);
		return { noteId: note?.id ?? null };
	});
}

// FR-ASP-012/013: select for publication with an edited, de-identified public text.
export async function saveAspirationPublicDraft(
	db: Database,
	identity: ActiveIdentity,
	input: z.infer<typeof aspirationPublicDraftSchema>,
) {
	precheckManager(identity);
	return db.transaction(async (tx) => {
		const live = await requireManager(tx, identity);
		const row = await lockAspiration(
			tx,
			input.aspirationId,
			input.expectedVersion,
		);
		assertPublishable(row);
		// Live text is never edited in place: withdraw first, then a second
		// manager reviews and republishes (maker-checker).
		if (row.publicationStatus === "PUBLISHED")
			fail("ASPIRATION_WITHDRAW_FIRST", "BAD_REQUEST");
		const next: AspirationPublicationStatus = "CANDIDATE";
		const now = await dbNow(tx);
		await tx
			.update(aspirations)
			.set({
				publicationStatus: next,
				publicTitle: input.publicTitle,
				publicBody: input.publicBody,
				publicDraftByUserId: live.userId,
				version: row.version + 1,
				updatedAt: now,
			})
			.where(eq(aspirations.id, row.id));
		await audit(
			tx,
			row,
			live.userId,
			"PUBLIC_DRAFT_SAVED",
			{ publicationStatus: row.publicationStatus },
			{ publicationStatus: next },
			now,
		);
		return { aspirationId: row.id, version: row.version + 1 };
	});
}

export async function discardAspirationPublicDraft(
	db: Database,
	identity: ActiveIdentity,
	input: z.infer<typeof aspirationTransitionSchema>,
) {
	precheckManager(identity);
	return db.transaction(async (tx) => {
		const live = await requireManager(tx, identity);
		const row = await lockAspiration(
			tx,
			input.aspirationId,
			input.expectedVersion,
		);
		if (
			row.publicationStatus !== "CANDIDATE" &&
			row.publicationStatus !== "WITHDRAWN"
		)
			fail("ASPIRATION_TRANSITION_INVALID", "BAD_REQUEST");
		const now = await dbNow(tx);
		await tx
			.update(aspirations)
			.set({
				publicationStatus: "NONE",
				publicTitle: null,
				publicBody: null,
				publicDraftByUserId: null,
				version: row.version + 1,
				updatedAt: now,
			})
			.where(eq(aspirations.id, row.id));
		await audit(
			tx,
			row,
			live.userId,
			"PUBLIC_DRAFT_DISCARDED",
			{ publicationStatus: row.publicationStatus },
			{ publicationStatus: "NONE" },
			now,
		);
		return { aspirationId: row.id, version: row.version + 1 };
	});
}

export async function publishAspiration(
	db: Database,
	identity: ActiveIdentity,
	input: z.infer<typeof aspirationTransitionSchema>,
) {
	precheckManager(identity);
	return db.transaction(async (tx) => {
		const live = await requireManager(tx, identity);
		const row = await lockAspiration(
			tx,
			input.aspirationId,
			input.expectedVersion,
		);
		if (
			row.publicationStatus !== "CANDIDATE" &&
			row.publicationStatus !== "WITHDRAWN"
		)
			fail("ASPIRATION_TRANSITION_INVALID", "BAD_REQUEST");
		assertPublishable(row);
		if (row.publicDraftByUserId === live.userId)
			fail("ASPIRATION_SELF_PUBLISH", "FORBIDDEN");
		const now = await dbNow(tx);
		await tx
			.update(aspirations)
			.set({
				publicationStatus: "PUBLISHED",
				publishedAt: now,
				publishedByUserId: live.userId,
				version: row.version + 1,
				updatedAt: now,
			})
			.where(eq(aspirations.id, row.id));
		await audit(
			tx,
			row,
			live.userId,
			"PUBLISHED",
			{ publicationStatus: row.publicationStatus },
			{ publicationStatus: "PUBLISHED" },
			now,
		);
		return { aspirationId: row.id, version: row.version + 1 };
	});
}

export async function withdrawAspiration(
	db: Database,
	identity: ActiveIdentity,
	input: z.infer<typeof aspirationWithdrawSchema>,
) {
	precheckManager(identity);
	return db.transaction(async (tx) => {
		const live = await requireManager(tx, identity);
		const row = await lockAspiration(
			tx,
			input.aspirationId,
			input.expectedVersion,
		);
		if (row.publicationStatus !== "PUBLISHED")
			fail("ASPIRATION_TRANSITION_INVALID", "BAD_REQUEST");
		const now = await dbNow(tx);
		await tx
			.update(aspirations)
			.set({
				publicationStatus: "WITHDRAWN",
				withdrawnAt: now,
				withdrawalReason: input.reason,
				version: row.version + 1,
				updatedAt: now,
			})
			.where(eq(aspirations.id, row.id));
		await audit(
			tx,
			row,
			live.userId,
			"WITHDRAWN",
			{ publicationStatus: "PUBLISHED" },
			{ publicationStatus: "WITHDRAWN", reason: input.reason },
			now,
		);
		return { aspirationId: row.id, version: row.version + 1 };
	});
}
