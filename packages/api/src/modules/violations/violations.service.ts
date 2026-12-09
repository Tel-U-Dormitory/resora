import { randomBytes, randomUUID } from "node:crypto";
import type { ActiveIdentity } from "@resora/auth/sr-access";
import type { Database, DatabaseTransaction } from "@resora/db";
import {
	violationsAudits,
	violationsOffenders,
	violationsReports,
	violationsUploadIntents,
} from "@resora/db/schema/violations";
import type { ObjectStorage } from "@resora/storage";
import { TRPCError } from "@trpc/server";
import {
	and,
	count,
	desc,
	eq,
	gte,
	ilike,
	inArray,
	isNotNull,
	isNull,
	lte,
	or,
	sql,
} from "drizzle-orm";
import type { z } from "zod";
import { databaseNow, escapeLike } from "../../utils/database";
import {
	promoteUploadedImage,
	requireStorage,
	reserveUploadTarget,
	UploadedImageInvalidError,
} from "../../utils/uploaded-image";
import {
	getActiveBuilding,
	getActiveBuildings,
	getLiveOperationalIdentity,
	getUserDisplayNames,
	hasSuperadminPrivilege,
	readOperationalIdentity,
} from "../identity/identity.public";
import type {
	createViolationSchema,
	updateViolationSchema,
	violationDeleteSchema,
	violationsHistorySchema,
	violationsListSchema,
	violationsStatisticsSchema,
	violationUploadIntentSchema,
} from "./violations.contracts";
import { normalizeStudentNim } from "./violations.contracts";
import {
	canCreateViolation,
	canMutateViolation,
	canReadViolations,
} from "./violations-policy";
import { type OffenderSummary, publicReport } from "./violations-presenter";

const reportFields = {
	id: violationsReports.id,
	publicCode: violationsReports.publicCode,
	studentName: violationsReports.studentName,
	studentNim: violationsReports.studentNim,
	offenderId: violationsReports.offenderId,
	violationType: violationsReports.violationType,
	incidentDate: violationsReports.incidentDate,
	description: violationsReports.description,
	reporterUserId: violationsReports.reporterUserId,
	recordedBuildingId: violationsReports.recordedBuildingId,
	recordedBuildingName: violationsReports.recordedBuildingName,
	ktmObjectKey: violationsReports.ktmObjectKey,
	version: violationsReports.version,
	recordedAt: violationsReports.recordedAt,
	updatedAt: violationsReports.updatedAt,
	deletedAt: violationsReports.deletedAt,
	deletedByUserId: violationsReports.deletedByUserId,
	deleteReason: violationsReports.deleteReason,
};

function fail(
	message: string,
	code: "FORBIDDEN" | "NOT_FOUND" | "BAD_REQUEST",
): never {
	throw new TRPCError({ code, message });
}

function authorize(identity: ActiveIdentity | null, write = false) {
	if (!canReadViolations(identity) || (write && !identity))
		fail("VIOLATIONS_ACCESS_DENIED", "FORBIDDEN");
}

const maxKtmBytes = 10 * 1024 * 1024;
const codeAlphabet = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
function newCode(prefix: "PLG" | "PLR") {
	return `${prefix}-${Array.from(randomBytes(10), (byte) => codeAlphabet[byte & 31]).join("")}`;
}
const newPublicCode = () => newCode("PLG");

type Tx = DatabaseTransaction;

/** One offender per normalized NIM: repeat reports about a student share an identity. */
async function resolveOffenderId(tx: Tx, studentNim: string) {
	const nimKey = normalizeStudentNim(studentNim);
	await tx
		.insert(violationsOffenders)
		.values({ code: newCode("PLR"), nimKey })
		.onConflictDoNothing({ target: violationsOffenders.nimKey });
	const [offender] = await tx
		.select({ id: violationsOffenders.id })
		.from(violationsOffenders)
		.where(eq(violationsOffenders.nimKey, nimKey));
	if (!offender) throw Error("Violation offender resolution failed");
	return offender.id;
}

/** Offender code and the number of active reports, for rows the viewer may see. */
async function loadOffenderSummaries(tx: Tx, offenderIds: string[]) {
	const ids = [...new Set(offenderIds)];
	const summaries = new Map<string, OffenderSummary>();
	if (ids.length === 0) return summaries;
	const rows = await tx
		.select({
			id: violationsOffenders.id,
			code: violationsOffenders.code,
			reportCount: count(violationsReports.id),
		})
		.from(violationsOffenders)
		.leftJoin(
			violationsReports,
			and(
				eq(violationsReports.offenderId, violationsOffenders.id),
				isNull(violationsReports.deletedAt),
			),
		)
		.where(inArray(violationsOffenders.id, ids))
		.groupBy(violationsOffenders.id, violationsOffenders.code);
	for (const row of rows)
		summaries.set(row.id, { code: row.code, reportCount: row.reportCount });
	return summaries;
}

// KTM-specific wrapper: the shared pipeline verifies bytes read back from storage.
async function copyValidatedKtm(
	storage: ObjectStorage,
	temporaryObjectKey: string,
	finalObjectKey: string,
	contentType: string,
) {
	const validated = await promoteUploadedImage(storage, {
		sourceKey: temporaryObjectKey,
		targetKey: finalObjectKey,
		contentType,
		maxBytes: maxKtmBytes,
	}).catch((error) => {
		if (error instanceof UploadedImageInvalidError)
			fail("VIOLATION_KTM_INVALID", "BAD_REQUEST");
		throw error;
	});
	return { sizeBytes: validated.sizeBytes, contentType: validated.contentType };
}
export async function createViolationUploadIntent(
	db: Database,
	storage: ObjectStorage | undefined,
	identity: ActiveIdentity,
	input: z.infer<typeof violationUploadIntentSchema>,
) {
	const objectStorage = requireStorage(
		storage,
		"VIOLATIONS_STORAGE_UNAVAILABLE",
	);
	if (!canCreateViolation(identity))
		fail("VIOLATION_SR_REPORTER_REQUIRED", "FORBIDDEN");
	return db.transaction(async (tx) => {
		const live = await getLiveOperationalIdentity(tx, identity.userId);
		if (!live || !canCreateViolation(live))
			fail("VIOLATION_SR_REPORTER_REQUIRED", "FORBIDDEN");
		const now = await databaseNow(tx);
		const { id, temporaryObjectKey, expiresAt, upload } =
			await reserveUploadTarget(objectStorage, {
				keyPrefix: "violations",
				contentType: input.contentType,
				now,
			});
		await tx.insert(violationsUploadIntents).values({
			id,
			reporterUserId: live.userId,
			temporaryObjectKey,
			contentType: input.contentType,
			expiresAt,
		});
		return { uploadIntentId: id, upload, expiresAt };
	});
}

export async function violationBuildingOptions(
	db: Database,
	identity: ActiveIdentity,
) {
	return db.transaction(async (tx) => {
		const live = await getLiveOperationalIdentity(tx, identity.userId);
		if (!live || !canReadViolations(live))
			fail("VIOLATIONS_ACCESS_DENIED", "FORBIDDEN");
		return getActiveBuildings(tx);
	});
}

export async function createViolation(
	db: Database,
	storage: ObjectStorage | undefined,
	identity: ActiveIdentity,
	input: z.infer<typeof createViolationSchema>,
) {
	const objectStorage = requireStorage(
		storage,
		"VIOLATIONS_STORAGE_UNAVAILABLE",
	);
	if (!canCreateViolation(identity))
		fail("VIOLATION_SR_REPORTER_REQUIRED", "FORBIDDEN");
	let copiedKey: string | undefined;
	try {
		const preflight = await db.transaction(async (tx) => {
			const live = await getLiveOperationalIdentity(tx, identity.userId);
			if (!live || !canCreateViolation(live))
				fail("VIOLATION_SR_REPORTER_REQUIRED", "FORBIDDEN");
			const [intent] = await tx
				.select()
				.from(violationsUploadIntents)
				.where(
					and(
						eq(violationsUploadIntents.id, input.uploadIntentId),
						eq(violationsUploadIntents.reporterUserId, live.userId),
					),
				);
			const [existing] = await tx
				.select()
				.from(violationsReports)
				.where(
					and(
						eq(violationsReports.reporterUserId, live.userId),
						eq(violationsReports.idempotencyKey, input.idempotencyKey),
					),
				);
			if (existing) {
				if (
					intent?.resultObjectKey === existing.ktmObjectKey &&
					existing.studentName === input.studentName &&
					existing.studentNim === input.studentNim &&
					existing.violationType === input.violationType &&
					existing.incidentDate === input.incidentDate &&
					existing.description === input.description
				)
					return {
						replay: {
							reportId: existing.id,
							publicCode: existing.publicCode,
							recordedAt: existing.recordedAt,
							replayed: true,
						},
					};
				fail("VIOLATION_IDEMPOTENCY_CONFLICT", "BAD_REQUEST");
			}
			const now = await databaseNow(tx);
			if (!intent || intent.consumedAt || intent.expiresAt <= now)
				fail("VIOLATION_UPLOAD_INTENT_INVALID", "BAD_REQUEST");
			return {
				temporaryObjectKey: intent.temporaryObjectKey,
				contentType: intent.contentType,
			};
		});
		if ("replay" in preflight) return preflight.replay;
		const finalKey = `violations/ktm/${randomUUID()}`;
		copiedKey = finalKey;
		const storedKtm = await copyValidatedKtm(
			objectStorage,
			preflight.temporaryObjectKey,
			finalKey,
			preflight.contentType,
		);
		const response = await db.transaction(async (tx) => {
			const live = await getLiveOperationalIdentity(tx, identity.userId);
			if (!live || !canCreateViolation(live))
				fail("VIOLATION_SR_REPORTER_REQUIRED", "FORBIDDEN");
			const buildingId =
				live.actor === "SR" ? live.buildingId : input.confirmedBuildingId;
			const building = await getActiveBuilding(tx, buildingId, true);
			if (!building) fail("VIOLATIONS_BUILDING_UNAVAILABLE", "BAD_REQUEST");
			if (live.actor === "SR" && building.id !== input.confirmedBuildingId)
				fail("VIOLATION_BUILDING_CONFIRMATION_STALE", "BAD_REQUEST");
			await tx.execute(
				sql`SELECT pg_advisory_xact_lock(hashtextextended(${`${live.userId}:${input.idempotencyKey}`}, 0))`,
			);
			const [intent] = await tx
				.select()
				.from(violationsUploadIntents)
				.where(
					and(
						eq(violationsUploadIntents.id, input.uploadIntentId),
						eq(violationsUploadIntents.reporterUserId, live.userId),
					),
				)
				.for("update");
			const [existing] = await tx
				.select()
				.from(violationsReports)
				.where(
					and(
						eq(violationsReports.reporterUserId, live.userId),
						eq(violationsReports.idempotencyKey, input.idempotencyKey),
					),
				);
			if (existing) {
				if (
					intent?.resultObjectKey === existing.ktmObjectKey &&
					existing.studentName === input.studentName &&
					existing.studentNim === input.studentNim &&
					existing.violationType === input.violationType &&
					existing.incidentDate === input.incidentDate &&
					existing.description === input.description
				)
					return {
						reportId: existing.id,
						publicCode: existing.publicCode,
						recordedAt: existing.recordedAt,
						replayed: true,
					};
				fail("VIOLATION_IDEMPOTENCY_CONFLICT", "BAD_REQUEST");
			}
			const intentNow = await databaseNow(tx);
			if (!intent || intent.consumedAt || intent.expiresAt <= intentNow)
				fail("VIOLATION_UPLOAD_INTENT_INVALID", "BAD_REQUEST");
			const recordedAt = await databaseNow(tx);
			const publicCode = newPublicCode();
			const offenderId = await resolveOffenderId(tx, input.studentNim);
			const [report] = await tx
				.insert(violationsReports)
				.values({
					publicCode,
					studentName: input.studentName,
					studentNim: input.studentNim,
					offenderId,
					violationType: input.violationType,
					incidentDate: input.incidentDate,
					description: input.description,
					reporterUserId: live.userId,
					recordedBuildingId: building.id,
					recordedBuildingName: building.name,
					ktmObjectKey: finalKey,
					ktmContentType: storedKtm.contentType,
					ktmSizeBytes: storedKtm.sizeBytes,
					idempotencyKey: input.idempotencyKey,
					recordedAt,
					updatedAt: recordedAt,
				})
				.returning({ id: violationsReports.id });
			if (!report) throw Error("Violation report insert failed");
			await tx.insert(violationsAudits).values({
				reportId: report.id,
				actorUserId: live.userId,
				action: "CREATED",
				afterState: {
					publicCode,
					studentName: input.studentName,
					studentNim: input.studentNim,
					violationType: input.violationType,
					offenderId,
					incidentDate: input.incidentDate,
					description: input.description,
					recordedBuildingId: building.id,
					recordedBuildingName: building.name,
					ktmAttached: true,
				},
			});
			await tx
				.update(violationsUploadIntents)
				.set({ consumedAt: recordedAt, resultObjectKey: finalKey })
				.where(eq(violationsUploadIntents.id, intent.id));
			return { reportId: report.id, publicCode, recordedAt, replayed: false };
		});
		if (response.replayed)
			await objectStorage.deletePrivateObject(finalKey).catch(() => undefined);
		else
			await objectStorage
				.deletePrivateObject(preflight.temporaryObjectKey)
				.catch(() => undefined);
		copiedKey = undefined;
		return response;
	} catch (error) {
		if (copiedKey)
			await objectStorage.deletePrivateObject(copiedKey).catch(() => undefined);
		if (error instanceof TRPCError) throw error;
		throw new TRPCError({
			code: "INTERNAL_SERVER_ERROR",
			message: "VIOLATION_CREATE_FAILED",
		});
	}
}

export async function listViolations(
	db: Database,
	identity: ActiveIdentity,
	input: z.infer<typeof violationsListSchema>,
) {
	authorize(identity);
	return db.transaction(
		async (tx) => {
			const live = await getLiveOperationalIdentity(tx, identity.userId);
			authorize(live);
			if (!live) fail("VIOLATIONS_ACCESS_DENIED", "FORBIDDEN");
			const filter = and(
				input.view === "DELETED"
					? isNotNull(violationsReports.deletedAt)
					: isNull(violationsReports.deletedAt),
				input.buildingId
					? eq(violationsReports.recordedBuildingId, input.buildingId)
					: undefined,
				input.violationType
					? eq(violationsReports.violationType, input.violationType)
					: undefined,
				input.dateFrom
					? gte(violationsReports.incidentDate, input.dateFrom)
					: undefined,
				input.dateTo
					? lte(violationsReports.incidentDate, input.dateTo)
					: undefined,
				input.query && input.view === "ACTIVE"
					? or(
							ilike(
								violationsReports.studentName,
								`%${escapeLike(input.query)}%`,
							),
							ilike(
								violationsReports.studentNim,
								`%${escapeLike(input.query)}%`,
							),
						)
					: undefined,
			);
			const rows = await tx
				.select(reportFields)
				.from(violationsReports)
				.where(filter)
				.orderBy(
					desc(
						input.view === "DELETED"
							? violationsReports.deletedAt
							: violationsReports.incidentDate,
					),
					desc(violationsReports.recordedAt),
					desc(violationsReports.id),
				)
				.limit(input.limit)
				.offset(input.offset);
			const [total] = await tx
				.select({ total: count() })
				.from(violationsReports)
				.where(filter);
			const includeDeletedDetails = hasSuperadminPrivilege(live);
			const userIds = rows.flatMap((row) => [
				...(input.view === "ACTIVE" || includeDeletedDetails
					? [row.reporterUserId]
					: []),
				...(row.deletedByUserId ? [row.deletedByUserId] : []),
			]);
			const names = await getUserDisplayNames(tx, userIds);
			const offenders = await loadOffenderSummaries(
				tx,
				rows
					.filter((row) => row.deletedAt === null || includeDeletedDetails)
					.map((row) => row.offenderId),
			);
			return {
				items: rows.map((row) => {
					const report = publicReport(
						row,
						names.get(row.reporterUserId) ?? null,
						includeDeletedDetails,
						offenders.get(row.offenderId) ?? null,
					);
					return {
						...report,
						deletedByName: row.deletedByUserId
							? (names.get(row.deletedByUserId) ?? null)
							: null,
					};
				}),
				total: total?.total ?? 0,
				limit: input.limit,
				offset: input.offset,
			};
		},
		{ isolationLevel: "repeatable read" },
	);
}

export async function violationDetail(
	db: Database,
	storage: ObjectStorage | undefined,
	identity: ActiveIdentity,
	reportId: string,
) {
	authorize(identity);
	return db.transaction(
		async (tx) => {
			const live = await getLiveOperationalIdentity(tx, identity.userId);
			authorize(live);
			if (!live) fail("VIOLATIONS_ACCESS_DENIED", "FORBIDDEN");
			const [row] = await tx
				.select(reportFields)
				.from(violationsReports)
				.where(eq(violationsReports.id, reportId));
			if (!row) fail("VIOLATION_NOT_FOUND", "NOT_FOUND");
			const includeDeletedDetails =
				row.deletedAt !== null && hasSuperadminPrivilege(live);
			const reporterName =
				row.deletedAt && !includeDeletedDetails
					? null
					: ((await getUserDisplayNames(tx, [row.reporterUserId])).get(
							row.reporterUserId,
						) ?? null);
			const offender =
				row.deletedAt === null || includeDeletedDetails
					? ((await loadOffenderSummaries(tx, [row.offenderId])).get(
							row.offenderId,
						) ?? null)
					: null;
			const base = publicReport(
				row,
				reporterName,
				includeDeletedDetails,
				offender,
			);
			if (row.deletedAt) {
				const deletedByName = row.deletedByUserId
					? ((await getUserDisplayNames(tx, [row.deletedByUserId])).get(
							row.deletedByUserId,
						) ?? null)
					: null;
				const ktm = includeDeletedDetails
					? await storage?.createPrivateDownloadUrl(row.ktmObjectKey)
					: null;
				return { ...base, deletedByName, ktm: ktm ?? null };
			}
			const objectStorage = requireStorage(
				storage,
				"VIOLATIONS_STORAGE_UNAVAILABLE",
			);
			const ktm = await objectStorage.createPrivateDownloadUrl(
				row.ktmObjectKey,
			);
			return { ...base, deletedByName: null, ktm };
		},
		{ isolationLevel: "repeatable read" },
	);
}

export async function violationHistory(
	db: Database,
	identity: ActiveIdentity,
	input: z.infer<typeof violationsHistorySchema>,
) {
	authorize(identity);
	return db.transaction(
		async (tx) => {
			const live = await getLiveOperationalIdentity(tx, identity.userId);
			authorize(live);
			if (!live) fail("VIOLATIONS_ACCESS_DENIED", "FORBIDDEN");
			const [report] = await tx
				.select({
					id: violationsReports.id,
					reporterUserId: violationsReports.reporterUserId,
					deletedAt: violationsReports.deletedAt,
				})
				.from(violationsReports)
				.where(eq(violationsReports.id, input.reportId));
			if (!report) fail("VIOLATION_NOT_FOUND", "NOT_FOUND");
			if (
				!canMutateViolation(live, report.reporterUserId) ||
				(report.deletedAt !== null && !hasSuperadminPrivilege(live))
			)
				fail("VIOLATION_HISTORY_ACCESS_DENIED", "FORBIDDEN");
			const entries = await tx
				.select({
					id: violationsAudits.id,
					action: violationsAudits.action,
					reason: violationsAudits.reason,
					beforeState: violationsAudits.beforeState,
					afterState: violationsAudits.afterState,
					actorUserId: violationsAudits.actorUserId,
					createdAt: violationsAudits.createdAt,
				})
				.from(violationsAudits)
				.where(eq(violationsAudits.reportId, report.id))
				.orderBy(desc(violationsAudits.createdAt), desc(violationsAudits.id));
			const names = await getUserDisplayNames(
				tx,
				entries.map((entry) => entry.actorUserId),
			);
			return entries.map((entry) => ({
				...entry,
				actorName: names.get(entry.actorUserId) ?? "",
			}));
		},
		{ isolationLevel: "repeatable read" },
	);
}

export async function deleteViolation(
	db: Database,
	identity: ActiveIdentity,
	input: z.infer<typeof violationDeleteSchema>,
) {
	authorize(identity, true);
	try {
		return await db.transaction(async (tx) => {
			const [row] = await tx
				.select()
				.from(violationsReports)
				.where(eq(violationsReports.id, input.reportId))
				.for("update");
			const live = await getLiveOperationalIdentity(tx, identity.userId);
			authorize(live, true);
			if (!live) fail("VIOLATIONS_ACCESS_DENIED", "FORBIDDEN");
			if (!row) fail("VIOLATION_NOT_FOUND", "NOT_FOUND");
			if (!canMutateViolation(live, row.reporterUserId))
				fail("VIOLATION_NOT_OWNER", "FORBIDDEN");
			if (row.deletedAt) fail("VIOLATION_ALREADY_DELETED", "BAD_REQUEST");
			const deletedAt = await databaseNow(tx);
			await tx
				.update(violationsReports)
				.set({
					deletedAt,
					deletedByUserId: live.userId,
					deleteReason: input.reason,
					updatedAt: deletedAt,
					version: row.version + 1,
				})
				.where(eq(violationsReports.id, row.id));
			await tx.insert(violationsAudits).values({
				reportId: row.id,
				actorUserId: live.userId,
				action: "DELETED",
				reason: input.reason,
				beforeState: {
					studentName: row.studentName,
					studentNim: row.studentNim,
					incidentDate: row.incidentDate,
					description: row.description,
					recordedBuildingId: row.recordedBuildingId,
					recordedBuildingName: row.recordedBuildingName,
				},
				afterState: {
					deletedAt: deletedAt.toISOString(),
					deleteReason: input.reason,
				},
			});
			const names = await getUserDisplayNames(tx, [live.userId]);
			return {
				id: row.id,
				publicCode: row.publicCode,
				deletedAt,
				deletedByName: names.get(live.userId) ?? "",
				reason: input.reason,
			};
		});
	} catch (error) {
		if (error instanceof TRPCError) throw error;
		throw new TRPCError({
			code: "INTERNAL_SERVER_ERROR",
			message: "VIOLATION_DELETE_FAILED",
		});
	}
}

export async function updateViolation(
	db: Database,
	storage: ObjectStorage | undefined,
	identity: ActiveIdentity,
	input: z.infer<typeof updateViolationSchema>,
) {
	authorize(identity, true);
	let copiedKey: string | undefined;
	let temporaryObjectKey: string | undefined;
	try {
		let nextKtm:
			| { objectKey: string; contentType: string; sizeBytes: number }
			| undefined;
		if (input.uploadIntentId) {
			const objectStorage = requireStorage(
				storage,
				"VIOLATIONS_STORAGE_UNAVAILABLE",
			);
			const preflight = await db.transaction(async (tx) => {
				const [row] = await tx
					.select()
					.from(violationsReports)
					.where(eq(violationsReports.id, input.reportId));
				const live = await getLiveOperationalIdentity(tx, identity.userId);
				authorize(live, true);
				if (!live) fail("VIOLATIONS_ACCESS_DENIED", "FORBIDDEN");
				if (!row) fail("VIOLATION_NOT_FOUND", "NOT_FOUND");
				if (!canMutateViolation(live, row.reporterUserId))
					fail("VIOLATION_NOT_OWNER", "FORBIDDEN");
				if (row.deletedAt) fail("VIOLATION_ALREADY_DELETED", "BAD_REQUEST");
				if (row.version !== input.expectedVersion)
					fail("VIOLATION_VERSION_CONFLICT", "BAD_REQUEST");
				const [intent] = await tx
					.select()
					.from(violationsUploadIntents)
					.where(
						and(
							eq(violationsUploadIntents.id, input.uploadIntentId as string),
							eq(violationsUploadIntents.reporterUserId, live.userId),
						),
					);
				const now = await databaseNow(tx);
				if (!intent || intent.consumedAt || intent.expiresAt <= now)
					fail("VIOLATION_UPLOAD_INTENT_INVALID", "BAD_REQUEST");
				return intent;
			});
			temporaryObjectKey = preflight.temporaryObjectKey;
			const objectKey = `violations/ktm/${randomUUID()}`;
			copiedKey = objectKey;
			const stored = await copyValidatedKtm(
				objectStorage,
				preflight.temporaryObjectKey,
				objectKey,
				preflight.contentType,
			);
			nextKtm = { objectKey, ...stored };
		}
		const result = await db.transaction(async (tx) => {
			const [row] = await tx
				.select()
				.from(violationsReports)
				.where(eq(violationsReports.id, input.reportId))
				.for("update");
			const live = await getLiveOperationalIdentity(tx, identity.userId);
			authorize(live, true);
			if (!live) fail("VIOLATIONS_ACCESS_DENIED", "FORBIDDEN");
			if (!row) fail("VIOLATION_NOT_FOUND", "NOT_FOUND");
			if (!canMutateViolation(live, row.reporterUserId))
				fail("VIOLATION_NOT_OWNER", "FORBIDDEN");
			if (row.deletedAt) fail("VIOLATION_ALREADY_DELETED", "BAD_REQUEST");
			if (row.version !== input.expectedVersion)
				fail("VIOLATION_VERSION_CONFLICT", "BAD_REQUEST");

			if (input.uploadIntentId) {
				const [intent] = await tx
					.select()
					.from(violationsUploadIntents)
					.where(
						and(
							eq(violationsUploadIntents.id, input.uploadIntentId),
							eq(violationsUploadIntents.reporterUserId, live.userId),
						),
					)
					.for("update");
				const now = await databaseNow(tx);
				if (!intent || intent.consumedAt || intent.expiresAt <= now)
					fail("VIOLATION_UPLOAD_INTENT_INVALID", "BAD_REQUEST");
				if (!nextKtm) throw Error("Prepared KTM object is missing");
				await tx
					.update(violationsUploadIntents)
					.set({ consumedAt: now, resultObjectKey: nextKtm.objectKey })
					.where(eq(violationsUploadIntents.id, intent.id));
			}

			const updatedAt = await databaseNow(tx);
			const next = {
				studentName: input.studentName ?? row.studentName,
				studentNim: input.studentNim ?? row.studentNim,
				violationType: input.violationType ?? row.violationType,
				offenderId:
					input.studentNim !== undefined
						? await resolveOffenderId(tx, input.studentNim)
						: row.offenderId,
				incidentDate: input.incidentDate ?? row.incidentDate,
				description: input.description ?? row.description,
				ktmObjectKey: nextKtm?.objectKey ?? row.ktmObjectKey,
				ktmContentType: nextKtm?.contentType ?? row.ktmContentType,
				ktmSizeBytes: nextKtm?.sizeBytes ?? row.ktmSizeBytes,
			};
			await tx
				.update(violationsReports)
				.set({ ...next, version: row.version + 1, updatedAt })
				.where(eq(violationsReports.id, row.id));
			await tx.insert(violationsAudits).values({
				reportId: row.id,
				actorUserId: live.userId,
				action: "UPDATED",
				reason: input.reason,
				beforeState: {
					studentName: row.studentName,
					studentNim: row.studentNim,
					violationType: row.violationType,
					offenderId: row.offenderId,
					incidentDate: row.incidentDate,
					description: row.description,
					ktmChanged: nextKtm !== undefined,
				},
				afterState: {
					studentName: next.studentName,
					studentNim: next.studentNim,
					violationType: next.violationType,
					offenderId: next.offenderId,
					incidentDate: next.incidentDate,
					description: next.description,
					ktmChanged: nextKtm !== undefined,
					version: row.version + 1,
				},
			});
			return { reportId: row.id, version: row.version + 1, updatedAt };
		});
		copiedKey = undefined;
		if (temporaryObjectKey && storage)
			await storage
				.deletePrivateObject(temporaryObjectKey)
				.catch(() => undefined);
		return result;
	} catch (error) {
		if (copiedKey && storage)
			await storage.deletePrivateObject(copiedKey).catch(() => undefined);
		if (error instanceof TRPCError) throw error;
		throw new TRPCError({
			code: "INTERNAL_SERVER_ERROR",
			message: "VIOLATION_UPDATE_FAILED",
		});
	}
}

export function summarizeViolationGroups<
	Group extends {
		date: string;
		buildingId: string | null;
		buildingName: string | null;
		violationType: string;
		count: number;
	},
>(groups: Group[]) {
	let total = 0;
	const buildings = new Map<
		string,
		Pick<Group, "buildingId" | "buildingName" | "count">
	>();
	const types = new Map<string, Pick<Group, "violationType" | "count">>();
	const days = new Map<
		string,
		Pick<Group, "date" | "buildingId" | "buildingName" | "count">
	>();
	for (const group of groups) {
		const { date, buildingId, buildingName, violationType, count } = group;
		total += count;
		const buildingKey = JSON.stringify([buildingId, buildingName]);
		buildings.set(buildingKey, {
			buildingId,
			buildingName,
			count: (buildings.get(buildingKey)?.count ?? 0) + count,
		});
		types.set(violationType, {
			violationType,
			count: (types.get(violationType)?.count ?? 0) + count,
		});
		const dayKey = JSON.stringify([date, buildingId, buildingName]);
		days.set(dayKey, {
			date,
			buildingId,
			buildingName,
			count: (days.get(dayKey)?.count ?? 0) + count,
		});
	}
	const byCountThen = (a: number, b: number, x: string, y: string) =>
		b - a || x.localeCompare(y);
	return {
		total,
		byBuilding: [...buildings.values()].sort((a, b) =>
			byCountThen(a.count, b.count, a.buildingName ?? "", b.buildingName ?? ""),
		),
		byType: [...types.values()].sort((a, b) =>
			byCountThen(a.count, b.count, a.violationType, b.violationType),
		),
		// Map keeps first-seen order, which is the query's (date, building) order.
		trend: [...days.values()],
	};
}

export async function violationsStatistics(
	db: Database,
	identity: ActiveIdentity,
	input: z.infer<typeof violationsStatisticsSchema>,
) {
	authorize(identity);
	return db.transaction(
		async (tx) => {
			const live = await readOperationalIdentity(tx, identity.userId);
			authorize(live);
			if (!live) fail("VIOLATIONS_ACCESS_DENIED", "FORBIDDEN");
			const filter = and(
				sql`${violationsReports.deletedAt} IS NULL`,
				gte(violationsReports.incidentDate, input.dateFrom),
				lte(violationsReports.incidentDate, input.dateTo),
				input.buildingId
					? eq(violationsReports.recordedBuildingId, input.buildingId)
					: undefined,
				input.violationType
					? eq(violationsReports.violationType, input.violationType)
					: undefined,
			);
			// One grouped read; the totals are summed from it to save round trips.
			const groups = await tx
				.select({
					date: violationsReports.incidentDate,
					buildingId: violationsReports.recordedBuildingId,
					buildingName: violationsReports.recordedBuildingName,
					violationType: violationsReports.violationType,
					count: count(),
				})
				.from(violationsReports)
				.where(filter)
				.groupBy(
					violationsReports.incidentDate,
					violationsReports.recordedBuildingId,
					violationsReports.recordedBuildingName,
					violationsReports.violationType,
				)
				.orderBy(
					violationsReports.incidentDate,
					violationsReports.recordedBuildingName,
				);
			const { total, byBuilding, byType, trend } =
				summarizeViolationGroups(groups);
			return {
				totalActive: total,
				byBuilding,
				byType,
				trend,
				appliedFilters: {
					dateFrom: input.dateFrom,
					dateTo: input.dateTo,
					buildingId: input.buildingId ?? null,
					violationType: input.violationType ?? null,
					dateField: "incidentDate" as const,
					bucket: "day" as const,
					dateSemantics: "calendar-date-inclusive" as const,
				},
			};
		},
		{ isolationLevel: "repeatable read", accessMode: "read only" },
	);
}
