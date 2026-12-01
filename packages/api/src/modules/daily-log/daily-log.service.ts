import { randomUUID } from "node:crypto";
import type { ActiveIdentity } from "@resora/auth/sr-access";
import type { Database, DatabaseTransaction } from "@resora/db";
import {
	dailyLogAudits,
	dailyLogMedia,
	dailyLogNotes,
	dailyLogs,
	dailyLogUploadIntents,
} from "@resora/db/schema/daily-log";
import type { ObjectStorage } from "@resora/storage";
import { TRPCError } from "@trpc/server";
import {
	and,
	asc,
	count,
	desc,
	eq,
	gte,
	ilike,
	inArray,
	isNull,
	lte,
	ne,
	or,
	type SQL,
	sql,
} from "drizzle-orm";
import type { z } from "zod";
import { validateUploadedImage } from "../cms/cms.public";
import { listInvitedEventsForUsers } from "../events/events.public";
import {
	canWriteDailyLog,
	type DailyLogOversight,
	dailyLogOversight,
	getActiveBuilding,
	getActiveBuildings,
	getActiveDepartment,
	getActiveDepartments,
	getBuildingNames,
	getLiveOperationalIdentity,
	getUserDisplayNames,
	readScoringPeriods,
	readSrPeriod,
} from "../identity/identity.public";
import {
	DAILY_LOG_EXPORT_LIMIT,
	DAILY_LOG_MAX_IMAGES,
	type DailyLogActivityType,
	type DailyLogContextType,
	type DailyLogReviewStatus,
	type dailyLogCandidateSchema,
	type dailyLogCompleteUploadSchema,
	type dailyLogCreateSchema,
	type dailyLogExportSchema,
	type dailyLogFeedSchema,
	type dailyLogFilterSchema,
	type dailyLogNoteSchema,
	type dailyLogReviewSchema,
	type dailyLogSummarySchema,
	type dailyLogUpdateSchema,
	type dailyLogUploadIntentSchema,
	type dailyLogVersionedSchema,
} from "./daily-log.contracts";

type Tx = DatabaseTransaction;
type DailyLog = typeof dailyLogs.$inferSelect;
type Viewer = {
	userId: string;
	oversight: DailyLogOversight;
	canWrite: boolean;
	buildingId: string | null;
	departmentCode: string | null;
};
type FilterInput = {
	[K in keyof typeof dailyLogFilterSchema]?: z.infer<
		(typeof dailyLogFilterSchema)[K]
	>;
};

// Images are capped at the shared validator's limit (10 MB); the composer
// downsizes photos before upload so this is rarely reached.
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

function fail(
	message: string,
	code:
		| "FORBIDDEN"
		| "NOT_FOUND"
		| "BAD_REQUEST"
		| "CONFLICT"
		| "PRECONDITION_FAILED",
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

function escapeLike(value: string) {
	return value.replace(/[\\%_]/g, (character) => `\\${character}`);
}

// ---------------------------------------------------------------------------
// Access (D1–D4)
// ---------------------------------------------------------------------------

function toViewer(identity: ActiveIdentity): Viewer {
	return {
		userId: identity.userId,
		oversight: dailyLogOversight(identity),
		canWrite: canWriteDailyLog(identity),
		buildingId: identity.actor === "SR" ? identity.buildingId : null,
		departmentCode: identity.actor === "SR" ? identity.departmentCode : null,
	};
}

function precheckAccess(identity: ActiveIdentity) {
	const viewer = toViewer(identity);
	if (!viewer.canWrite && !viewer.oversight)
		fail("DAILY_LOG_ACCESS_DENIED", "FORBIDDEN");
}

async function requireViewer(tx: Tx, identity: ActiveIdentity) {
	const live = await getLiveOperationalIdentity(tx, identity.userId);
	const viewer = live ? toViewer(live) : null;
	if (!viewer || (!viewer.canWrite && !viewer.oversight))
		fail("DAILY_LOG_ACCESS_DENIED", "FORBIDDEN");
	return { viewer, live: live as ActiveIdentity };
}

async function requireWriter(tx: Tx, identity: ActiveIdentity) {
	const { viewer, live } = await requireViewer(tx, identity);
	if (!viewer.canWrite || live.actor !== "SR")
		fail("DAILY_LOG_WRITE_DENIED", "FORBIDDEN");
	return { viewer, live };
}

/** Whether a supervisor's oversight reaches a report (D3). */
export function oversightCovers(
	oversight: DailyLogOversight,
	log: Pick<DailyLog, "contextDepartmentCode" | "authorDepartmentCode">,
) {
	if (!oversight) return false;
	if (oversight.kind === "ALL") return true;
	return (
		log.contextDepartmentCode === oversight.departmentCode ||
		log.authorDepartmentCode === oversight.departmentCode
	);
}

/** Read visibility of one report for a viewer (D4, FR-LOG-009). */
export function canViewLog(
	viewer: Viewer,
	log: Pick<
		DailyLog,
		| "authorUserId"
		| "status"
		| "isRestricted"
		| "contextType"
		| "contextBuildingId"
		| "contextDepartmentCode"
		| "authorDepartmentCode"
	>,
) {
	if (log.authorUserId === viewer.userId) return true;
	if (log.status !== "SUBMITTED") return false;
	if (oversightCovers(viewer.oversight, log)) return true;
	if (!viewer.canWrite || log.isRestricted) return false;
	return (
		log.contextType === "KEGIATAN" ||
		(log.contextBuildingId != null &&
			log.contextBuildingId === viewer.buildingId) ||
		(log.contextDepartmentCode != null &&
			log.contextDepartmentCode === viewer.departmentCode)
	);
}

export function canReviewLog(
	viewer: Viewer,
	log: Pick<
		DailyLog,
		"authorUserId" | "status" | "contextDepartmentCode" | "authorDepartmentCode"
	>,
) {
	return (
		log.status === "SUBMITTED" &&
		log.authorUserId !== viewer.userId &&
		oversightCovers(viewer.oversight, log)
	);
}

/** SQL mirror of canViewLog. */
function visibleCondition(viewer: Viewer): SQL {
	const oversight: SQL | undefined =
		viewer.oversight?.kind === "ALL"
			? sql`true`
			: viewer.oversight?.kind === "DEPARTMENT"
				? or(
						eq(
							dailyLogs.contextDepartmentCode,
							viewer.oversight.departmentCode,
						),
						eq(dailyLogs.authorDepartmentCode, viewer.oversight.departmentCode),
					)
				: undefined;
	const member: SQL | undefined = viewer.canWrite
		? and(
				eq(dailyLogs.isRestricted, false),
				or(
					eq(dailyLogs.contextType, "KEGIATAN"),
					viewer.buildingId
						? eq(dailyLogs.contextBuildingId, viewer.buildingId)
						: undefined,
					viewer.departmentCode
						? eq(dailyLogs.contextDepartmentCode, viewer.departmentCode)
						: undefined,
				),
			)
		: undefined;
	const shared = [oversight, member].filter(Boolean) as SQL[];
	return (
		or(
			eq(dailyLogs.authorUserId, viewer.userId),
			shared.length
				? and(eq(dailyLogs.status, "SUBMITTED"), or(...shared))
				: undefined,
		) ?? sql`false`
	);
}

function reviewQueueCondition(viewer: Viewer): SQL {
	const covers =
		viewer.oversight?.kind === "ALL"
			? sql`true`
			: viewer.oversight?.kind === "DEPARTMENT"
				? or(
						eq(
							dailyLogs.contextDepartmentCode,
							viewer.oversight.departmentCode,
						),
						eq(dailyLogs.authorDepartmentCode, viewer.oversight.departmentCode),
					)
				: sql`false`;
	return (
		and(
			eq(dailyLogs.status, "SUBMITTED"),
			ne(dailyLogs.authorUserId, viewer.userId),
			inArray(dailyLogs.reviewStatus, ["MENUNGGU", "PERLU_TINDAK_LANJUT"]),
			covers,
		) ?? sql`false`
	);
}

async function loadLog(tx: Tx, logId: string, lock = false) {
	const query = tx.select().from(dailyLogs).where(eq(dailyLogs.id, logId));
	const [row] = await (lock ? query.for("update") : query);
	return row ?? null;
}

async function requireVisibleLog(
	tx: Tx,
	viewer: Viewer,
	logId: string,
	lock = false,
) {
	const log = await loadLog(tx, logId, lock);
	// Hidden and missing reports are indistinguishable to the caller.
	if (!log || !canViewLog(viewer, log))
		fail("DAILY_LOG_NOT_FOUND", "NOT_FOUND");
	return log;
}

function requireVersion(log: DailyLog, expectedVersion: number) {
	if (log.version !== expectedVersion)
		fail("DAILY_LOG_VERSION_CONFLICT", "CONFLICT");
}

// ---------------------------------------------------------------------------
// Compose options and context validation (FR-LOG-002, D2)
// ---------------------------------------------------------------------------

async function invitedEvents(tx: Tx, userId: string) {
	const rows = await listInvitedEventsForUsers(tx, [userId]);
	return rows.map((row) => ({
		id: row.eventId,
		title: row.title,
		startsAt: row.startsAt,
	}));
}

export async function dailyLogComposeOptions(
	db: Database,
	storage: ObjectStorage | undefined,
	identity: ActiveIdentity,
) {
	precheckAccess(identity);
	return db.transaction(async (tx) => {
		const { viewer, live } = await requireWriter(tx, identity);
		if (live.actor !== "SR") fail("DAILY_LOG_WRITE_DENIED", "FORBIDDEN");
		const all = viewer.oversight?.kind === "ALL";
		const buildings = (await getActiveBuildings(tx)).filter(
			(row) => all || row.id === live.buildingId,
		);
		const departments = (await getActiveDepartments(tx)).filter(
			(row) => all || row.code === live.departmentCode,
		);
		return {
			ownBuildingId: live.buildingId,
			ownDepartmentCode: live.departmentCode,
			buildings,
			departments,
			events: (await invitedEvents(tx, live.userId)).slice(0, 40),
			maxImages: DAILY_LOG_MAX_IMAGES,
			attachmentsAvailable: Boolean(storage),
			today: wibDate(await dbNow(tx)),
		};
	});
}

type ContextInput = z.infer<typeof dailyLogCreateSchema>["context"];

async function resolveContext(
	tx: Tx,
	viewer: Viewer,
	live: Extract<ActiveIdentity, { actor: "SR" }>,
	context: ContextInput,
) {
	const all = viewer.oversight?.kind === "ALL";
	if (context.type === "GEDUNG") {
		if (!all && context.buildingId !== live.buildingId)
			fail("DAILY_LOG_CONTEXT_DENIED", "FORBIDDEN");
		if (!(await getActiveBuilding(tx, context.buildingId, true)))
			fail("DAILY_LOG_CONTEXT_INVALID", "BAD_REQUEST");
		return {
			contextType: "GEDUNG" as const,
			contextBuildingId: context.buildingId,
			contextDepartmentCode: null,
			contextEventId: null,
			contextEventTitle: null,
		};
	}
	if (context.type === "DEPARTEMEN") {
		if (!all && context.departmentCode !== live.departmentCode)
			fail("DAILY_LOG_CONTEXT_DENIED", "FORBIDDEN");
		if (!(await getActiveDepartment(tx, context.departmentCode, true)))
			fail("DAILY_LOG_CONTEXT_INVALID", "BAD_REQUEST");
		return {
			contextType: "DEPARTEMEN" as const,
			contextBuildingId: null,
			contextDepartmentCode: context.departmentCode,
			contextEventId: null,
			contextEventTitle: null,
		};
	}
	const event = (await invitedEvents(tx, live.userId)).find(
		(row) => row.id === context.eventId,
	);
	if (!event) fail("DAILY_LOG_CONTEXT_DENIED", "FORBIDDEN");
	return {
		contextType: "KEGIATAN" as const,
		contextBuildingId: null,
		contextDepartmentCode: null,
		contextEventId: event.id,
		contextEventTitle: event.title,
	};
}

// The activity may not be dated in the future (WIB) nor more than a year back.
function assertActivityDate(activityDate: string, now: Date) {
	const today = wibDate(now);
	const earliest = wibDate(new Date(now.getTime() - 366 * 86_400_000));
	if (activityDate > today || activityDate < earliest)
		fail("DAILY_LOG_DATE_INVALID", "BAD_REQUEST");
}

// ---------------------------------------------------------------------------
// Attachments (FR-LOG-006)
// ---------------------------------------------------------------------------

function requireStorage(storage: ObjectStorage | undefined): ObjectStorage {
	if (!storage) fail("DAILY_LOG_STORAGE_UNAVAILABLE", "PRECONDITION_FAILED");
	return storage;
}

/** Attach the requested media in order; return keys of media dropped from the log. */
async function replaceMedia(
	tx: Tx,
	userId: string,
	logId: string,
	mediaIds: readonly string[],
) {
	const current = await tx
		.select({
			id: dailyLogMedia.id,
			key: dailyLogMedia.privateObjectKey,
		})
		.from(dailyLogMedia)
		.where(eq(dailyLogMedia.logId, logId))
		.for("update");
	const currentIds = new Set(current.map((row) => row.id));
	const incoming = mediaIds.filter((id) => !currentIds.has(id));
	if (incoming.length) {
		const owned = await tx
			.select({ id: dailyLogMedia.id })
			.from(dailyLogMedia)
			.where(
				and(
					inArray(dailyLogMedia.id, incoming),
					eq(dailyLogMedia.uploaderUserId, userId),
					isNull(dailyLogMedia.logId),
				),
			)
			.for("update");
		if (owned.length !== incoming.length)
			fail("DAILY_LOG_MEDIA_INVALID", "BAD_REQUEST");
	}
	const keep = new Set(mediaIds);
	const removed = current.filter((row) => !keep.has(row.id));
	if (removed.length)
		await tx.delete(dailyLogMedia).where(
			inArray(
				dailyLogMedia.id,
				removed.map((row) => row.id),
			),
		);
	// Clear positions first so the (log, position) unique index never collides.
	if (mediaIds.length)
		await tx
			.update(dailyLogMedia)
			.set({ logId: null, position: null })
			.where(inArray(dailyLogMedia.id, [...mediaIds]));
	for (const [position, id] of mediaIds.entries())
		await tx
			.update(dailyLogMedia)
			.set({ logId, position })
			.where(eq(dailyLogMedia.id, id));
	return removed.map((row) => row.key);
}

async function deleteObjects(
	storage: ObjectStorage | undefined,
	keys: readonly string[],
) {
	if (!storage) return;
	await Promise.all(
		keys.map((key) => storage.deletePrivateObject(key).catch(() => undefined)),
	);
}

export async function createDailyLogUploadIntent(
	db: Database,
	storage: ObjectStorage | undefined,
	identity: ActiveIdentity,
	input: z.infer<typeof dailyLogUploadIntentSchema>,
) {
	const objectStorage = requireStorage(storage);
	precheckAccess(identity);
	return db.transaction(async (tx) => {
		const { live } = await requireWriter(tx, identity);
		const now = await dbNow(tx);
		const id = randomUUID();
		const temporaryObjectKey = `daily-log/tmp/${randomUUID()}`;
		const expiresAt = new Date(now.getTime() + 5 * 60 * 1000);
		const upload = await objectStorage.createPrivateUploadUrl(
			temporaryObjectKey,
			input.contentType,
		);
		await tx.insert(dailyLogUploadIntents).values({
			id,
			uploaderUserId: live.userId,
			temporaryObjectKey,
			contentType: input.contentType,
			expiresAt,
			createdAt: now,
		});
		return { uploadIntentId: id, upload, expiresAt };
	});
}

async function signedUrl(storage: ObjectStorage | undefined, key: string) {
	if (!storage) return null;
	return (
		(await storage.createPrivateDownloadUrl(key).catch(() => null))?.url ?? null
	);
}

export async function completeDailyLogUpload(
	db: Database,
	storage: ObjectStorage | undefined,
	identity: ActiveIdentity,
	input: z.infer<typeof dailyLogCompleteUploadSchema>,
) {
	const objectStorage = requireStorage(storage);
	precheckAccess(identity);
	const intent = await db.transaction(async (tx) => {
		const { live } = await requireWriter(tx, identity);
		const [row] = await tx
			.select()
			.from(dailyLogUploadIntents)
			.where(
				and(
					eq(dailyLogUploadIntents.id, input.uploadIntentId),
					eq(dailyLogUploadIntents.uploaderUserId, live.userId),
				),
			);
		if (!row) fail("DAILY_LOG_UPLOAD_INVALID", "BAD_REQUEST");
		if (!row.consumedAt && row.expiresAt <= (await dbNow(tx)))
			fail("DAILY_LOG_UPLOAD_INVALID", "BAD_REQUEST");
		return row;
	});
	if (intent.consumedAt && intent.resultMediaId) {
		const [media] = await db
			.select()
			.from(dailyLogMedia)
			.where(eq(dailyLogMedia.id, intent.resultMediaId));
		if (!media) fail("DAILY_LOG_UPLOAD_INVALID", "BAD_REQUEST");
		return {
			mediaId: media.id,
			width: media.width,
			height: media.height,
			url: await signedUrl(objectStorage, media.privateObjectKey),
		};
	}
	const source = await objectStorage.getPrivateObjectMetadata(
		intent.temporaryObjectKey,
	);
	if (
		!source?.size ||
		source.size > MAX_IMAGE_BYTES ||
		source.contentType !== intent.contentType
	)
		fail("DAILY_LOG_IMAGE_INVALID", "BAD_REQUEST");
	const original = await objectStorage.getPrivateObjectBytes(
		intent.temporaryObjectKey,
		MAX_IMAGE_BYTES,
	);
	const validated = await validateUploadedImage(
		original.bytes,
		intent.contentType,
	).catch(() => fail("DAILY_LOG_IMAGE_INVALID", "BAD_REQUEST"));
	// The canonical key was never signed for a browser write.
	const finalKey = `daily-log/media/${randomUUID()}`;
	await objectStorage.copyPrivateObject(
		intent.temporaryObjectKey,
		finalKey,
		validated.contentType,
	);
	try {
		const mediaId = await db.transaction(async (tx) => {
			const { live } = await requireWriter(tx, identity);
			const [locked] = await tx
				.select()
				.from(dailyLogUploadIntents)
				.where(
					and(
						eq(dailyLogUploadIntents.id, intent.id),
						eq(dailyLogUploadIntents.uploaderUserId, live.userId),
					),
				)
				.for("update");
			const now = await dbNow(tx);
			if (!locked || locked.consumedAt || locked.expiresAt <= now)
				fail("DAILY_LOG_UPLOAD_INVALID", "BAD_REQUEST");
			const [media] = await tx
				.insert(dailyLogMedia)
				.values({
					uploaderUserId: live.userId,
					privateObjectKey: finalKey,
					contentType: validated.contentType,
					sizeBytes: validated.sizeBytes,
					width: validated.width,
					height: validated.height,
					createdAt: now,
				})
				.returning({ id: dailyLogMedia.id });
			if (!media) throw Error("Daily log media insert failed");
			await tx
				.update(dailyLogUploadIntents)
				.set({ consumedAt: now, resultMediaId: media.id })
				.where(eq(dailyLogUploadIntents.id, locked.id));
			return media.id;
		});
		await objectStorage
			.deletePrivateObject(intent.temporaryObjectKey)
			.catch(() => undefined);
		return {
			mediaId,
			width: validated.width,
			height: validated.height,
			url: await signedUrl(objectStorage, finalKey),
		};
	} catch (error) {
		await objectStorage.deletePrivateObject(finalKey).catch(() => undefined);
		throw error;
	}
}

// ---------------------------------------------------------------------------
// Write: create, edit, correct, delete draft (FR-LOG-001..008, 013, 014)
// ---------------------------------------------------------------------------

const auditedFields = [
	"contextType",
	"contextBuildingId",
	"contextDepartmentCode",
	"contextEventId",
	"contextEventTitle",
	"activityDate",
	"activityType",
	"location",
	"summary",
	"body",
	"isRestricted",
] as const;

function changedFields(before: DailyLog, after: Partial<DailyLog>) {
	const previous: Record<string, unknown> = {};
	const next: Record<string, unknown> = {};
	for (const field of auditedFields) {
		if (field in after && before[field] !== after[field]) {
			previous[field] = before[field];
			next[field] = after[field];
		}
	}
	return { previous, next };
}

export async function createDailyLog(
	db: Database,
	identity: ActiveIdentity,
	input: z.infer<typeof dailyLogCreateSchema>,
) {
	precheckAccess(identity);
	return db.transaction(async (tx) => {
		const { viewer, live } = await requireWriter(tx, identity);
		if (live.actor !== "SR") fail("DAILY_LOG_WRITE_DENIED", "FORBIDDEN");
		const now = await dbNow(tx);
		assertActivityDate(input.activityDate, now);
		const context = await resolveContext(tx, viewer, live, input.context);
		const [log] = await tx
			.insert(dailyLogs)
			.values({
				authorUserId: live.userId,
				authorDepartmentCode: live.departmentCode,
				authorBuildingId: live.buildingId,
				...context,
				activityDate: input.activityDate,
				activityType: input.activityType,
				location: input.location,
				summary: input.summary,
				body: input.body,
				isRestricted: input.isRestricted,
				status: input.submit ? "SUBMITTED" : "DRAFT",
				reviewStatus: input.submit ? "MENUNGGU" : null,
				submittedAt: input.submit ? now : null,
				createdAt: now,
				updatedAt: now,
			})
			.returning({ id: dailyLogs.id, version: dailyLogs.version });
		if (!log) throw Error("Daily log insert failed");
		await replaceMedia(tx, live.userId, log.id, input.mediaIds);
		if (input.submit)
			await tx.insert(dailyLogAudits).values({
				logId: log.id,
				actorUserId: live.userId,
				action: "SUBMITTED",
				afterState: { summary: input.summary },
				createdAt: now,
			});
		return { logId: log.id, version: log.version };
	});
}

export async function updateDailyLog(
	db: Database,
	storage: ObjectStorage | undefined,
	identity: ActiveIdentity,
	input: z.infer<typeof dailyLogUpdateSchema>,
) {
	precheckAccess(identity);
	const result = await db.transaction(async (tx) => {
		const { viewer, live } = await requireWriter(tx, identity);
		if (live.actor !== "SR") fail("DAILY_LOG_WRITE_DENIED", "FORBIDDEN");
		const log = await requireVisibleLog(tx, viewer, input.logId, true);
		// D5: only the author edits; reviewers use follow-up notes instead.
		if (log.authorUserId !== live.userId)
			fail("DAILY_LOG_EDIT_DENIED", "FORBIDDEN");
		requireVersion(log, input.expectedVersion);
		if (log.reviewStatus === "SELESAI")
			fail("DAILY_LOG_LOCKED", "PRECONDITION_FAILED");
		const now = await dbNow(tx);
		assertActivityDate(input.activityDate, now);
		const context = await resolveContext(tx, viewer, live, input.context);
		const content = {
			...context,
			activityDate: input.activityDate,
			activityType: input.activityType,
			location: input.location,
			summary: input.summary,
			body: input.body,
			isRestricted: input.isRestricted,
		};
		const wasSubmitted = log.status === "SUBMITTED";
		const submitting = !wasSubmitted && input.submit;
		const [updated] = await tx
			.update(dailyLogs)
			.set({
				...content,
				...(submitting
					? { status: "SUBMITTED", reviewStatus: "MENUNGGU", submittedAt: now }
					: {}),
				...(wasSubmitted ? { correctedAt: now } : {}),
				// Restricting a report withdraws it as a publication candidate (FR-LOG-004).
				...(input.isRestricted ? { publicationCandidate: false } : {}),
				version: log.version + 1,
				updatedAt: now,
			})
			.where(and(eq(dailyLogs.id, log.id), eq(dailyLogs.version, log.version)))
			.returning({ version: dailyLogs.version });
		if (!updated) fail("DAILY_LOG_VERSION_CONFLICT", "CONFLICT");
		const removedKeys = await replaceMedia(
			tx,
			live.userId,
			log.id,
			input.mediaIds,
		);
		if (submitting)
			await tx.insert(dailyLogAudits).values({
				logId: log.id,
				actorUserId: live.userId,
				action: "SUBMITTED",
				afterState: { summary: input.summary },
				createdAt: now,
			});
		if (wasSubmitted) {
			const { previous, next } = changedFields(log, content);
			if (removedKeys.length || input.mediaIds.length) {
				next.mediaCount = input.mediaIds.length;
			}
			await tx.insert(dailyLogAudits).values({
				logId: log.id,
				actorUserId: live.userId,
				action: "CORRECTED",
				beforeState: previous,
				afterState: next,
				createdAt: now,
			});
		}
		return { logId: log.id, version: updated.version, removedKeys };
	});
	await deleteObjects(storage, result.removedKeys);
	return { logId: result.logId, version: result.version };
}

export async function deleteDailyLogDraft(
	db: Database,
	storage: ObjectStorage | undefined,
	identity: ActiveIdentity,
	input: z.infer<typeof dailyLogVersionedSchema>,
) {
	precheckAccess(identity);
	const keys = await db.transaction(async (tx) => {
		const { live } = await requireWriter(tx, identity);
		const log = await loadLog(tx, input.logId, true);
		if (!log || log.authorUserId !== live.userId)
			fail("DAILY_LOG_NOT_FOUND", "NOT_FOUND");
		requireVersion(log, input.expectedVersion);
		// Submitted reports are organisational records and are never deleted.
		if (log.status !== "DRAFT")
			fail("DAILY_LOG_NOT_DRAFT", "PRECONDITION_FAILED");
		const removed = await replaceMedia(tx, live.userId, log.id, []);
		await tx.delete(dailyLogs).where(eq(dailyLogs.id, log.id));
		return removed;
	});
	await deleteObjects(storage, keys);
	return { deleted: true };
}

// ---------------------------------------------------------------------------
// Review, follow-up notes and publication candidates (FR-LOG-015..018)
// ---------------------------------------------------------------------------

export async function reviewDailyLog(
	db: Database,
	identity: ActiveIdentity,
	input: z.infer<typeof dailyLogReviewSchema>,
) {
	precheckAccess(identity);
	return db.transaction(async (tx) => {
		const { viewer, live } = await requireViewer(tx, identity);
		const log = await requireVisibleLog(tx, viewer, input.logId, true);
		if (!canReviewLog(viewer, log))
			fail("DAILY_LOG_REVIEW_DENIED", "FORBIDDEN");
		requireVersion(log, input.expectedVersion);
		if (log.reviewStatus === input.reviewStatus)
			return { logId: log.id, version: log.version };
		const now = await dbNow(tx);
		const [updated] = await tx
			.update(dailyLogs)
			.set({
				reviewStatus: input.reviewStatus,
				reviewedByUserId: live.userId,
				reviewedAt: now,
				version: log.version + 1,
				updatedAt: now,
			})
			.where(and(eq(dailyLogs.id, log.id), eq(dailyLogs.version, log.version)))
			.returning({ version: dailyLogs.version });
		if (!updated) fail("DAILY_LOG_VERSION_CONFLICT", "CONFLICT");
		await tx.insert(dailyLogAudits).values({
			logId: log.id,
			actorUserId: live.userId,
			action: "REVIEW_CHANGED",
			beforeState: { reviewStatus: log.reviewStatus },
			afterState: { reviewStatus: input.reviewStatus },
			createdAt: now,
		});
		return { logId: log.id, version: updated.version };
	});
}

export async function addDailyLogNote(
	db: Database,
	identity: ActiveIdentity,
	input: z.infer<typeof dailyLogNoteSchema>,
) {
	precheckAccess(identity);
	return db.transaction(async (tx) => {
		const { viewer, live } = await requireViewer(tx, identity);
		const log = await requireVisibleLog(tx, viewer, input.logId, true);
		if (log.status !== "SUBMITTED" || !oversightCovers(viewer.oversight, log))
			fail("DAILY_LOG_NOTE_DENIED", "FORBIDDEN");
		const now = await dbNow(tx);
		const [note] = await tx
			.insert(dailyLogNotes)
			.values({
				logId: log.id,
				authorUserId: live.userId,
				body: input.body,
				createdAt: now,
			})
			.returning({ id: dailyLogNotes.id });
		if (!note) throw Error("Daily log note insert failed");
		await tx.insert(dailyLogAudits).values({
			logId: log.id,
			actorUserId: live.userId,
			action: "NOTE_ADDED",
			afterState: { noteId: note.id },
			createdAt: now,
		});
		return { noteId: note.id };
	});
}

export async function setDailyLogCandidate(
	db: Database,
	identity: ActiveIdentity,
	input: z.infer<typeof dailyLogCandidateSchema>,
) {
	precheckAccess(identity);
	return db.transaction(async (tx) => {
		const { viewer, live } = await requireViewer(tx, identity);
		const log = await requireVisibleLog(tx, viewer, input.logId, true);
		if (
			log.status !== "SUBMITTED" ||
			(log.authorUserId !== live.userId &&
				!oversightCovers(viewer.oversight, log))
		)
			fail("DAILY_LOG_CANDIDATE_DENIED", "FORBIDDEN");
		requireVersion(log, input.expectedVersion);
		if (input.candidate && log.isRestricted)
			fail("DAILY_LOG_RESTRICTED", "PRECONDITION_FAILED");
		if (log.publicationCandidate === input.candidate)
			return { logId: log.id, version: log.version };
		const now = await dbNow(tx);
		const [updated] = await tx
			.update(dailyLogs)
			.set({
				publicationCandidate: input.candidate,
				version: log.version + 1,
				updatedAt: now,
			})
			.where(and(eq(dailyLogs.id, log.id), eq(dailyLogs.version, log.version)))
			.returning({ version: dailyLogs.version });
		if (!updated) fail("DAILY_LOG_VERSION_CONFLICT", "CONFLICT");
		await tx.insert(dailyLogAudits).values({
			logId: log.id,
			actorUserId: live.userId,
			action: "CANDIDATE_CHANGED",
			beforeState: { publicationCandidate: log.publicationCandidate },
			afterState: { publicationCandidate: input.candidate },
			createdAt: now,
		});
		return { logId: log.id, version: updated.version };
	});
}

// ---------------------------------------------------------------------------
// Read: feed, detail, building profile, summary, export (FR-LOG-009..012, 023, 024)
// ---------------------------------------------------------------------------

async function periodRange(tx: Tx, periodId: string | undefined) {
	if (!periodId) return null;
	const period = await readSrPeriod(tx, periodId);
	if (!period) fail("DAILY_LOG_PERIOD_INVALID", "BAD_REQUEST");
	return period;
}

async function filterConditions(tx: Tx, input: FilterInput) {
	const period = await periodRange(tx, input.periodId);
	const query = input.query ? `%${escapeLike(input.query)}%` : null;
	return [
		query
			? or(
					ilike(dailyLogs.summary, query),
					ilike(dailyLogs.body, query),
					ilike(dailyLogs.location, query),
					ilike(dailyLogs.contextEventTitle, query),
				)
			: undefined,
		input.contextType
			? eq(dailyLogs.contextType, input.contextType)
			: undefined,
		input.buildingId
			? eq(dailyLogs.contextBuildingId, input.buildingId)
			: undefined,
		input.departmentCode
			? eq(dailyLogs.contextDepartmentCode, input.departmentCode)
			: undefined,
		input.eventId ? eq(dailyLogs.contextEventId, input.eventId) : undefined,
		input.authorUserId
			? eq(dailyLogs.authorUserId, input.authorUserId)
			: undefined,
		input.activityType
			? eq(dailyLogs.activityType, input.activityType)
			: undefined,
		input.reviewStatus
			? eq(dailyLogs.reviewStatus, input.reviewStatus)
			: undefined,
		period ? gte(dailyLogs.activityDate, period.startsOn) : undefined,
		period ? lte(dailyLogs.activityDate, period.endsOn) : undefined,
		input.from ? gte(dailyLogs.activityDate, input.from) : undefined,
		input.to ? lte(dailyLogs.activityDate, input.to) : undefined,
	].filter(Boolean) as SQL[];
}

async function departmentNames(tx: Tx) {
	return new Map(
		(await getActiveDepartments(tx)).map((row) => [row.code, row.name]),
	);
}

function contextLabel(
	log: DailyLog,
	buildings: Map<string, string>,
	departments: Map<string, string>,
) {
	if (log.contextType === "GEDUNG")
		return buildings.get(log.contextBuildingId ?? "") ?? "Gedung";
	if (log.contextType === "DEPARTEMEN")
		return `Departemen ${departments.get(log.contextDepartmentCode ?? "") ?? log.contextDepartmentCode}`;
	return log.contextEventTitle ?? "Kegiatan";
}

async function presentLogs(
	tx: Tx,
	storage: ObjectStorage | undefined,
	viewer: Viewer,
	logs: DailyLog[],
) {
	if (!logs.length) return [];
	const ids = logs.map((log) => log.id);
	// One pg client per transaction: run queries sequentially.
	const names = await getUserDisplayNames(
		tx,
		logs.map((log) => log.authorUserId),
	);
	const buildings = await getBuildingNames(
		tx,
		logs
			.flatMap((log) => [log.contextBuildingId, log.authorBuildingId])
			.filter((id): id is string => Boolean(id)),
	);
	const departments = await departmentNames(tx);
	const media = await tx
		.select()
		.from(dailyLogMedia)
		.where(inArray(dailyLogMedia.logId, ids))
		.orderBy(asc(dailyLogMedia.position));
	const notes = await tx
		.select({ logId: dailyLogNotes.logId, total: count() })
		.from(dailyLogNotes)
		.where(inArray(dailyLogNotes.logId, ids))
		.groupBy(dailyLogNotes.logId);
	const noteCounts = new Map(notes.map((row) => [row.logId, row.total]));
	const mediaByLog = new Map<string, typeof media>();
	for (const row of media) {
		if (!row.logId) continue;
		mediaByLog.set(row.logId, [...(mediaByLog.get(row.logId) ?? []), row]);
	}
	return Promise.all(
		logs.map(async (log) => {
			const own = log.authorUserId === viewer.userId;
			const covers = oversightCovers(viewer.oversight, log);
			return {
				id: log.id,
				version: log.version,
				author: {
					userId: log.authorUserId,
					name: names.get(log.authorUserId) ?? "SR",
					departmentCode: log.authorDepartmentCode,
					buildingName: buildings.get(log.authorBuildingId) ?? null,
				},
				context: {
					type: log.contextType as DailyLogContextType,
					label: contextLabel(log, buildings, departments),
					buildingId: log.contextBuildingId,
					departmentCode: log.contextDepartmentCode,
					eventId: log.contextEventId,
				},
				activityDate: log.activityDate,
				activityType: log.activityType as DailyLogActivityType,
				location: log.location,
				summary: log.summary,
				body: log.body,
				isRestricted: log.isRestricted,
				status: log.status as "DRAFT" | "SUBMITTED",
				reviewStatus: log.reviewStatus as DailyLogReviewStatus | null,
				publicationCandidate: log.publicationCandidate,
				submittedAt: log.submittedAt,
				correctedAt: log.correctedAt,
				createdAt: log.createdAt,
				media: await Promise.all(
					(mediaByLog.get(log.id) ?? []).map(async (row) => ({
						id: row.id,
						width: row.width,
						height: row.height,
						url: await signedUrl(storage, row.privateObjectKey),
					})),
				),
				// Notes are internal follow-up: only the author and supervisors see them.
				noteCount: own || covers ? (noteCounts.get(log.id) ?? 0) : null,
				canEdit: own && log.reviewStatus !== "SELESAI",
				canReview: canReviewLog(viewer, log),
				canNote: log.status === "SUBMITTED" && covers,
				canMarkCandidate: log.status === "SUBMITTED" && (own || covers),
			};
		}),
	);
}

export type DailyLogItem = Awaited<ReturnType<typeof presentLogs>>[number];

export async function dailyLogFeed(
	db: Database,
	storage: ObjectStorage | undefined,
	identity: ActiveIdentity,
	input: z.infer<typeof dailyLogFeedSchema>,
) {
	precheckAccess(identity);
	return db.transaction(async (tx) => {
		const { viewer } = await requireViewer(tx, identity);
		if (input.scope === "REVIEW" && !viewer.oversight)
			fail("DAILY_LOG_REVIEW_DENIED", "FORBIDDEN");
		const scope =
			input.scope === "MINE"
				? eq(dailyLogs.authorUserId, viewer.userId)
				: input.scope === "REVIEW"
					? reviewQueueCondition(viewer)
					: and(eq(dailyLogs.status, "SUBMITTED"), visibleCondition(viewer));
		const where = and(
			visibleCondition(viewer),
			scope,
			...(await filterConditions(tx, input)),
		);
		const rows = await tx
			.select()
			.from(dailyLogs)
			.where(where)
			// Drafts (no submittedAt) first in "Milik saya", then newest first.
			.orderBy(
				sql`${dailyLogs.submittedAt} DESC NULLS FIRST`,
				desc(dailyLogs.createdAt),
				desc(dailyLogs.id),
			)
			.limit(input.limit)
			.offset(input.offset);
		const [total] = await tx
			.select({ total: count() })
			.from(dailyLogs)
			.where(where);
		return {
			items: await presentLogs(tx, storage, viewer, rows),
			total: total?.total ?? 0,
		};
	});
}

export async function dailyLogDetail(
	db: Database,
	storage: ObjectStorage | undefined,
	identity: ActiveIdentity,
	logId: string,
) {
	precheckAccess(identity);
	return db.transaction(async (tx) => {
		const { viewer } = await requireViewer(tx, identity);
		const log = await requireVisibleLog(tx, viewer, logId);
		const [item] = await presentLogs(tx, storage, viewer, [log]);
		if (!item) fail("DAILY_LOG_NOT_FOUND", "NOT_FOUND");
		const internal =
			log.authorUserId === viewer.userId ||
			oversightCovers(viewer.oversight, log);
		const notes = internal
			? await tx
					.select()
					.from(dailyLogNotes)
					.where(eq(dailyLogNotes.logId, log.id))
					.orderBy(asc(dailyLogNotes.createdAt), asc(dailyLogNotes.id))
			: [];
		const audits = internal
			? await tx
					.select()
					.from(dailyLogAudits)
					.where(eq(dailyLogAudits.logId, log.id))
					.orderBy(desc(dailyLogAudits.createdAt), desc(dailyLogAudits.id))
			: [];
		const actors = await getUserDisplayNames(tx, [
			...notes.map((note) => note.authorUserId),
			...audits.map((audit) => audit.actorUserId),
			...(log.reviewedByUserId ? [log.reviewedByUserId] : []),
		]);
		return {
			...item,
			reviewedBy: log.reviewedByUserId
				? (actors.get(log.reviewedByUserId) ?? null)
				: null,
			reviewedAt: log.reviewedAt,
			notes: notes.map((note) => ({
				id: note.id,
				body: note.body,
				authorName: actors.get(note.authorUserId) ?? "Pengawas",
				createdAt: note.createdAt,
			})),
			history: audits.map((audit) => ({
				id: audit.id,
				action: audit.action,
				actorName: actors.get(audit.actorUserId) ?? "SR",
				before: audit.beforeState,
				after: audit.afterState,
				createdAt: audit.createdAt,
			})),
			showsInternal: internal,
		};
	});
}

/** Feed filters available to the viewer (periods, buildings, departments, events). */
export async function dailyLogFilterOptions(
	db: Database,
	identity: ActiveIdentity,
) {
	precheckAccess(identity);
	return db.transaction(async (tx) => {
		const { viewer } = await requireViewer(tx, identity);
		const visible = and(
			eq(dailyLogs.status, "SUBMITTED"),
			visibleCondition(viewer),
		);
		const events = await tx
			.selectDistinct({
				id: dailyLogs.contextEventId,
				title: dailyLogs.contextEventTitle,
			})
			.from(dailyLogs)
			.where(and(visible, eq(dailyLogs.contextType, "KEGIATAN")))
			.limit(100);
		return {
			periods: await readScoringPeriods(tx),
			buildings: await getActiveBuildings(tx),
			departments: await getActiveDepartments(tx),
			events: events
				.filter((row): row is { id: string; title: string } =>
					Boolean(row.id && row.title),
				)
				.sort((a, b) => a.title.localeCompare(b.title, "id")),
			canOversee: viewer.oversight !== null,
			canWrite: viewer.canWrite,
			oversightScope: viewer.oversight?.kind ?? null,
		};
	});
}

/** One building's activity history header (FR-LOG-011). */
export async function dailyLogBuildingProfile(
	db: Database,
	identity: ActiveIdentity,
	buildingId: string,
) {
	precheckAccess(identity);
	return db.transaction(async (tx) => {
		const { viewer } = await requireViewer(tx, identity);
		const names = await getBuildingNames(tx, [buildingId]);
		const name = names.get(buildingId);
		if (!name) fail("DAILY_LOG_NOT_FOUND", "NOT_FOUND");
		const where = and(
			eq(dailyLogs.status, "SUBMITTED"),
			visibleCondition(viewer),
			eq(dailyLogs.contextBuildingId, buildingId),
		);
		const byType = await tx
			.select({ activityType: dailyLogs.activityType, total: count() })
			.from(dailyLogs)
			.where(where)
			.groupBy(dailyLogs.activityType);
		const [latest] = await tx
			.select({ activityDate: sql<string>`max(${dailyLogs.activityDate})` })
			.from(dailyLogs)
			.where(where);
		const [followUp] = await tx
			.select({ total: count() })
			.from(dailyLogs)
			.where(and(where, eq(dailyLogs.reviewStatus, "PERLU_TINDAK_LANJUT")));
		return {
			id: buildingId,
			name,
			total: byType.reduce((sum, row) => sum + row.total, 0),
			incidents:
				byType.find((row) => row.activityType === "KEJADIAN")?.total ?? 0,
			needsFollowUp: followUp?.total ?? 0,
			latestActivityDate: latest?.activityDate ?? null,
		};
	});
}

function requireOversight(viewer: Viewer) {
	if (!viewer.oversight) fail("DAILY_LOG_OVERSIGHT_DENIED", "FORBIDDEN");
	return viewer.oversight;
}

/** Simple counts per building, department, type and review status (FR-LOG-012). */
export async function dailyLogSummary(
	db: Database,
	identity: ActiveIdentity,
	input: z.infer<typeof dailyLogSummarySchema>,
) {
	precheckAccess(identity);
	return db.transaction(async (tx) => {
		const { viewer } = await requireViewer(tx, identity);
		requireOversight(viewer);
		const where = and(
			eq(dailyLogs.status, "SUBMITTED"),
			visibleCondition(viewer),
			...(await filterConditions(tx, input)),
		);
		const cells = await tx
			.select({
				contextType: dailyLogs.contextType,
				buildingId: dailyLogs.contextBuildingId,
				departmentCode: dailyLogs.contextDepartmentCode,
				activityType: dailyLogs.activityType,
				reviewStatus: dailyLogs.reviewStatus,
				total: count(),
			})
			.from(dailyLogs)
			.where(where)
			.groupBy(
				dailyLogs.contextType,
				dailyLogs.contextBuildingId,
				dailyLogs.contextDepartmentCode,
				dailyLogs.activityType,
				dailyLogs.reviewStatus,
			);
		const [authors] = await tx
			.select({
				total: sql<number>`count(distinct ${dailyLogs.authorUserId})::int`,
			})
			.from(dailyLogs)
			.where(where);
		const buildingNames = await getBuildingNames(
			tx,
			cells.map((cell) => cell.buildingId).filter((id): id is string => !!id),
		);
		const departments = await departmentNames(tx);
		const group = <K extends string>(
			key: (cell: (typeof cells)[number]) => K | null,
		) => {
			const totals = new Map<K, number>();
			for (const cell of cells) {
				const k = key(cell);
				if (k) totals.set(k, (totals.get(k) ?? 0) + cell.total);
			}
			return totals;
		};
		const followUpByBuilding = group((cell) =>
			cell.reviewStatus === "PERLU_TINDAK_LANJUT" ? cell.buildingId : null,
		);
		return {
			total: cells.reduce((sum, cell) => sum + cell.total, 0),
			authors: authors?.total ?? 0,
			byReviewStatus: [
				...group((cell) => cell.reviewStatus as DailyLogReviewStatus),
			].map(([reviewStatus, total]) => ({ reviewStatus, total })),
			byActivityType: [
				...group((cell) => cell.activityType as DailyLogActivityType),
			].map(([activityType, total]) => ({ activityType, total })),
			byContextType: [
				...group((cell) => cell.contextType as DailyLogContextType),
			].map(([contextType, total]) => ({ contextType, total })),
			byBuilding: [...group((cell) => cell.buildingId)]
				.map(([buildingId, total]) => ({
					buildingId,
					name: buildingNames.get(buildingId) ?? "Gedung",
					total,
					needsFollowUp: followUpByBuilding.get(buildingId) ?? 0,
				}))
				.sort(
					(a, b) => b.total - a.total || a.name.localeCompare(b.name, "id"),
				),
			byDepartment: [...group((cell) => cell.departmentCode)]
				.map(([departmentCode, total]) => ({
					departmentCode,
					name: departments.get(departmentCode) ?? departmentCode,
					total,
				}))
				.sort((a, b) => b.total - a.total),
		};
	});
}

/**
 * Recap rows for evaluation (FR-LOG-024). Deliberately excludes the narrative,
 * attachments and notes so personal data about residents is not exported.
 */
export async function exportDailyLogs(
	db: Database,
	identity: ActiveIdentity,
	input: z.infer<typeof dailyLogExportSchema>,
) {
	precheckAccess(identity);
	return db.transaction(async (tx) => {
		const { viewer } = await requireViewer(tx, identity);
		requireOversight(viewer);
		const where = and(
			eq(dailyLogs.status, "SUBMITTED"),
			visibleCondition(viewer),
			...(await filterConditions(tx, input)),
		);
		const rows = await tx
			.select()
			.from(dailyLogs)
			.where(where)
			.orderBy(asc(dailyLogs.activityDate), asc(dailyLogs.submittedAt))
			.limit(DAILY_LOG_EXPORT_LIMIT + 1);
		const truncated = rows.length > DAILY_LOG_EXPORT_LIMIT;
		const logs = rows.slice(0, DAILY_LOG_EXPORT_LIMIT);
		const names = await getUserDisplayNames(
			tx,
			logs.map((log) => log.authorUserId),
		);
		const buildings = await getBuildingNames(
			tx,
			logs
				.map((log) => log.contextBuildingId)
				.filter((id): id is string => !!id),
		);
		const departments = await departmentNames(tx);
		return {
			truncated,
			rows: logs.map((log) => ({
				activityDate: log.activityDate,
				context: contextLabel(log, buildings, departments),
				contextType: log.contextType as DailyLogContextType,
				activityType: log.activityType as DailyLogActivityType,
				location: log.location,
				summary: log.summary,
				author: names.get(log.authorUserId) ?? "SR",
				authorDepartmentCode: log.authorDepartmentCode,
				reviewStatus: log.reviewStatus as DailyLogReviewStatus,
				isRestricted: log.isRestricted,
			})),
		};
	});
}
