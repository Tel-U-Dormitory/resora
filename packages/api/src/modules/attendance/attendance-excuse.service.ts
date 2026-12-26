import { randomUUID } from "node:crypto";
import type { ActiveIdentity } from "@resora/auth/sr-access";
import type { Database, DatabaseTransaction } from "@resora/db";
import {
	type AttendanceExcuseKind,
	type AttendanceExcuseMediaKind,
	type AttendanceExcuseStatus,
	attendanceExcuseMedia,
	attendanceExcuseRequests,
	attendanceExcuseUploadIntents,
} from "@resora/db/schema/attendance";
import type { ObjectStorage } from "@resora/storage";
import { TRPCError } from "@trpc/server";
import { and, asc, desc, eq, inArray, isNull, or } from "drizzle-orm";
import type { z } from "zod";
import { notifyAttendanceDataChanged } from "../../utils/cache-invalidation";
import { databaseNow } from "../../utils/database";
import {
	requireStorage,
	reserveUploadTarget,
	validateImageBytes,
} from "../../utils/uploaded-image";
import {
	type UploadVideoContentType,
	validateVideoBytes,
} from "../../utils/uploaded-video";
import {
	invitationForUser,
	readEvent,
	readEventSummaries,
	scoringInvitationSnapshots,
} from "../events/events.public";
import {
	canSubmitExcuse,
	getLiveOperationalIdentity,
	getUserDisplayNames,
	readOperationalIdentity,
} from "../identity/identity.public";
import {
	type ExcuseMediaContentType,
	excuseImageTypes,
	excuseMaxMediaBytes,
} from "./attendance.contracts";
import {
	excuseCompleteUploadSchema,
	excuseDetailSchema,
	excuseUploadIntentSchema,
	listEventExcusesSchema,
	reviewExcuseRequestSchema,
	submitExcuseRequestSchema,
} from "./attendance.inputs";
import {
	type AssertDateUnlocked,
	excuseState,
	readExcuseReviewAccess,
	recordExcuseAdjustment,
} from "./attendance-adjustments";

const storageUnavailableMessage = "EXCUSE_STORAGE_UNAVAILABLE";
/** Signed media URLs must outlive a whole video playback (ranged GETs reuse it). */
const mediaUrlExpirySeconds = 30 * 60;

type MediaSummary = {
	id: string;
	mediaKind: AttendanceExcuseMediaKind;
	contentType: string;
	sizeBytes: number;
};

async function readMediaSummaries(
	tx: DatabaseTransaction,
	excuseIds: string[],
) {
	const byExcuse = new Map<string, MediaSummary[]>();
	if (excuseIds.length === 0) return byExcuse;
	const rows = await tx
		.select({
			id: attendanceExcuseMedia.id,
			excuseRequestId: attendanceExcuseMedia.excuseRequestId,
			mediaKind: attendanceExcuseMedia.mediaKind,
			contentType: attendanceExcuseMedia.contentType,
			sizeBytes: attendanceExcuseMedia.sizeBytes,
		})
		.from(attendanceExcuseMedia)
		.where(inArray(attendanceExcuseMedia.excuseRequestId, excuseIds))
		.orderBy(asc(attendanceExcuseMedia.createdAt));
	for (const { excuseRequestId, ...media } of rows) {
		if (!excuseRequestId) continue;
		const list = byExcuse.get(excuseRequestId) ?? [];
		list.push(media);
		byExcuse.set(excuseRequestId, list);
	}
	return byExcuse;
}

async function validateExcuseMedia(
	bytes: Uint8Array,
	contentType: ExcuseMediaContentType,
) {
	if (bytes.byteLength < 1 || bytes.byteLength > excuseMaxMediaBytes)
		throw new Error("EXCUSE_MEDIA_INVALID");
	if ((excuseImageTypes as readonly string[]).includes(contentType)) {
		const image = await validateImageBytes(
			bytes,
			contentType,
			excuseMaxMediaBytes,
		);
		return {
			mediaKind: "IMAGE" as const,
			width: image.width,
			height: image.height,
		};
	}
	validateVideoBytes(bytes, contentType as UploadVideoContentType);
	return { mediaKind: "VIDEO" as const, width: null, height: null };
}

const EMERGENCY_5K_KEYWORDS = [
	"kecelakaan",
	"kemalangan",
	"kedukaan",
	"keluarga",
	"sakit",
	"kesehatan",
	"darurat",
];

function isEmergency5kCategory(category: string | null | undefined) {
	if (!category) return false;
	const lower = category.trim().toLowerCase();
	return EMERGENCY_5K_KEYWORDS.some((kw) => lower.includes(kw));
}

export async function submitExcuseRequest(
	db: Database,
	storage: ObjectStorage | undefined,
	identity: ActiveIdentity,
	input: z.input<typeof submitExcuseRequestSchema>,
) {
	if (!canSubmitExcuse(identity)) {
		throw new TRPCError({
			code: "FORBIDDEN",
			message: "EXCUSE_ACCESS_REQUIRED",
		});
	}
	const data = submitExcuseRequestSchema.parse(input);

	const { saved, removedKeys } = await db.transaction(async (tx) => {
		const live = await getLiveOperationalIdentity(tx, identity.userId);
		if (!canSubmitExcuse(live)) {
			throw new TRPCError({
				code: "FORBIDDEN",
				message: "EXCUSE_ACCESS_REQUIRED",
			});
		}

		const [event] = await readEvent(tx, data.eventId);
		if (!event || event.status === "DRAFT") {
			throw new TRPCError({ code: "NOT_FOUND", message: "EVENT_NOT_FOUND" });
		}

		const isPastEvent =
			event.status === "CLOSED" || event.endsAt.getTime() <= Date.now();
		if (isPastEvent) {
			if (
				data.excuseKind !== "ABSENT_5K" ||
				!isEmergency5kCategory(data.category5k)
			) {
				throw new TRPCError({
					code: "BAD_REQUEST",
					message: "PAST_EVENT_EMERGENCY_EXCUSE_ONLY",
				});
			}
		}

		const [invitation] = await invitationForUser(tx, data.eventId, live.userId);
		if (!invitation) {
			throw new TRPCError({ code: "FORBIDDEN", message: "NOT_INVITED" });
		}

		const [existing] = await tx
			.select()
			.from(attendanceExcuseRequests)
			.where(
				and(
					eq(attendanceExcuseRequests.eventId, data.eventId),
					eq(attendanceExcuseRequests.userId, live.userId),
				),
			)
			.for("update");

		if (existing && existing.status === "APPROVED") {
			throw new TRPCError({
				code: "CONFLICT",
				message: "EXCUSE_ALREADY_APPROVED",
			});
		}

		const category5k =
			data.excuseKind === "ABSENT_5K" ? (data.category5k ?? null) : null;

		const [saved] = existing
			? await tx
					.update(attendanceExcuseRequests)
					.set({
						excuseKind: data.excuseKind,
						category5k,
						reason: data.reason,
						evidenceUrl: data.evidenceUrl ?? null,
						status: "PENDING",
						reviewedByUserId: null,
						reviewedAt: null,
						reviewNote: null,
					})
					.where(eq(attendanceExcuseRequests.id, existing.id))
					.returning()
			: await tx
					.insert(attendanceExcuseRequests)
					.values({
						eventId: data.eventId,
						userId: live.userId,
						excuseKind: data.excuseKind,
						category5k,
						reason: data.reason,
						evidenceUrl: data.evidenceUrl ?? null,
						status: "PENDING",
					})
					.returning();

		if (!saved) throw new Error("Excuse request save failed");

		// Evidence must be the caller's own verified uploads, either still
		// unattached or already attached to this same request.
		const media = await tx
			.select({ id: attendanceExcuseMedia.id })
			.from(attendanceExcuseMedia)
			.where(
				and(
					inArray(attendanceExcuseMedia.id, data.mediaIds),
					eq(attendanceExcuseMedia.uploaderUserId, live.userId),
					or(
						isNull(attendanceExcuseMedia.excuseRequestId),
						eq(attendanceExcuseMedia.excuseRequestId, saved.id),
					),
				),
			)
			.for("update");
		if (media.length !== data.mediaIds.length) {
			throw new TRPCError({
				code: "BAD_REQUEST",
				message: "EXCUSE_MEDIA_INVALID",
			});
		}

		const previous = await tx
			.select({
				id: attendanceExcuseMedia.id,
				privateObjectKey: attendanceExcuseMedia.privateObjectKey,
			})
			.from(attendanceExcuseMedia)
			.where(eq(attendanceExcuseMedia.excuseRequestId, saved.id));
		const keep = new Set(data.mediaIds);
		const removed = previous.filter((row) => !keep.has(row.id));
		if (removed.length > 0) {
			const removedIds = removed.map((row) => row.id);
			await tx
				.update(attendanceExcuseUploadIntents)
				.set({ resultMediaId: null })
				.where(
					inArray(attendanceExcuseUploadIntents.resultMediaId, removedIds),
				);
			await tx
				.delete(attendanceExcuseMedia)
				.where(inArray(attendanceExcuseMedia.id, removedIds));
		}
		await tx
			.update(attendanceExcuseMedia)
			.set({ excuseRequestId: saved.id })
			.where(inArray(attendanceExcuseMedia.id, data.mediaIds));

		return {
			saved,
			removedKeys: removed.map((row) => row.privateObjectKey),
		};
	});

	if (storage) {
		await Promise.all(
			removedKeys.map((key) =>
				storage.deletePrivateObject(key).catch(() => undefined),
			),
		);
	}
	return saved;
}

export async function listMyExcuseRequests(
	db: Database,
	identity: ActiveIdentity,
) {
	if (!canSubmitExcuse(identity)) {
		return [];
	}

	return db.transaction(
		async (tx) => {
			const live = await readOperationalIdentity(tx, identity.userId);
			if (!canSubmitExcuse(live)) return [];

			const rows = await tx
				.select({
					id: attendanceExcuseRequests.id,
					eventId: attendanceExcuseRequests.eventId,
					excuseKind: attendanceExcuseRequests.excuseKind,
					category5k: attendanceExcuseRequests.category5k,
					reason: attendanceExcuseRequests.reason,
					evidenceUrl: attendanceExcuseRequests.evidenceUrl,
					status: attendanceExcuseRequests.status,
					submittedAt: attendanceExcuseRequests.submittedAt,
					reviewedAt: attendanceExcuseRequests.reviewedAt,
					reviewNote: attendanceExcuseRequests.reviewNote,
				})
				.from(attendanceExcuseRequests)
				.where(eq(attendanceExcuseRequests.userId, live.userId))
				.orderBy(desc(attendanceExcuseRequests.submittedAt));

			if (rows.length === 0) return [];
			const [eventSummaries, mediaByExcuse] = await Promise.all([
				readEventSummaries(tx, [...new Set(rows.map((r) => r.eventId))]),
				readMediaSummaries(
					tx,
					rows.map((r) => r.id),
				),
			]);
			const eventById = new Map(eventSummaries.map((e) => [e.id, e]));
			return rows.map((row) => {
				const ev = eventById.get(row.eventId);
				return {
					...row,
					eventTitle: ev?.title ?? row.eventId,
					eventStartsAt: ev?.startsAt ?? row.submittedAt,
					media: mediaByExcuse.get(row.id) ?? [],
				};
			});
		},
		{ isolationLevel: "repeatable read", accessMode: "read only" },
	);
}

export async function listEventExcuseRequests(
	db: Database,
	identity: ActiveIdentity,
	input: z.input<typeof listEventExcusesSchema>,
) {
	const data = listEventExcusesSchema.parse(input);

	return db.transaction(
		async (tx) => {
			const live = await readOperationalIdentity(tx, identity.userId);
			const access = await readExcuseReviewAccess(tx, live);
			if (!access.any) {
				throw new TRPCError({
					code: "FORBIDDEN",
					message: "MANUAL_ACCESS_REQUIRED",
				});
			}

			const conditions = [];
			if (data.eventId) {
				conditions.push(eq(attendanceExcuseRequests.eventId, data.eventId));
			}
			if (data.status) {
				conditions.push(eq(attendanceExcuseRequests.status, data.status));
			}

			const requests = await tx
				.select({
					id: attendanceExcuseRequests.id,
					eventId: attendanceExcuseRequests.eventId,
					userId: attendanceExcuseRequests.userId,
					excuseKind: attendanceExcuseRequests.excuseKind,
					category5k: attendanceExcuseRequests.category5k,
					reason: attendanceExcuseRequests.reason,
					evidenceUrl: attendanceExcuseRequests.evidenceUrl,
					status: attendanceExcuseRequests.status,
					submittedAt: attendanceExcuseRequests.submittedAt,
					reviewedByUserId: attendanceExcuseRequests.reviewedByUserId,
					reviewedAt: attendanceExcuseRequests.reviewedAt,
					reviewNote: attendanceExcuseRequests.reviewNote,
				})
				.from(attendanceExcuseRequests)
				.where(conditions.length ? and(...conditions) : undefined)
				.orderBy(desc(attendanceExcuseRequests.submittedAt));
			const invitations = new Map(
				(
					await scoringInvitationSnapshots(
						tx,
						[...new Set(requests.map((row) => row.eventId))],
						[...new Set(requests.map((row) => row.userId))],
					)
				).map((row) => [`${row.eventId}:${row.userId}`, row]),
			);
			const rows = requests.filter((row) =>
				access.covers(invitations.get(`${row.eventId}:${row.userId}`)),
			);

			if (rows.length === 0) return [];
			const [names, eventSummaries, mediaByExcuse] = await Promise.all([
				getUserDisplayNames(
					tx,
					rows.flatMap((row) =>
						row.reviewedByUserId
							? [row.userId, row.reviewedByUserId]
							: [row.userId],
					),
				),
				readEventSummaries(tx, [...new Set(rows.map((r) => r.eventId))]),
				readMediaSummaries(
					tx,
					rows.map((r) => r.id),
				),
			]);
			const eventById = new Map(eventSummaries.map((e) => [e.id, e]));

			return rows.map((row) => {
				const ev = eventById.get(row.eventId);
				return {
					...row,
					eventTitle: ev?.title ?? row.eventId,
					eventStartsAt: ev?.startsAt ?? row.submittedAt,
					userName: names.get(row.userId) ?? row.userId,
					reviewedByName: row.reviewedByUserId
						? (names.get(row.reviewedByUserId) ?? row.reviewedByUserId)
						: null,
					media: mediaByExcuse.get(row.id) ?? [],
				};
			});
		},
		{ isolationLevel: "repeatable read", accessMode: "read only" },
	);
}

export async function reviewExcuseRequest(
	db: Database,
	identity: ActiveIdentity,
	input: z.input<typeof reviewExcuseRequestSchema>,
	assertUnlocked?: AssertDateUnlocked,
) {
	const data = reviewExcuseRequestSchema.parse(input);

	const result = await db.transaction(async (tx) => {
		const live = await getLiveOperationalIdentity(tx, identity.userId);
		const access = await readExcuseReviewAccess(tx, live, true);
		if (!live || !access.any) {
			throw new TRPCError({
				code: "FORBIDDEN",
				message: "MANUAL_ACCESS_REQUIRED",
			});
		}

		const [existing] = await tx
			.select()
			.from(attendanceExcuseRequests)
			.where(eq(attendanceExcuseRequests.id, data.excuseId))
			.for("update");
		if (!existing) {
			throw new TRPCError({
				code: "NOT_FOUND",
				message: "EXCUSE_REQUEST_NOT_FOUND",
			});
		}
		if (existing.userId === live.userId) {
			throw new TRPCError({
				code: "FORBIDDEN",
				message: "SELF_EXCUSE_REVIEW_NOT_ALLOWED",
			});
		}
		const [invitation] = await invitationForUser(
			tx,
			existing.eventId,
			existing.userId,
		);
		if (!access.covers(invitation)) {
			throw new TRPCError({
				code: "FORBIDDEN",
				message: "MANUAL_ACCESS_REQUIRED",
			});
		}
		if (assertUnlocked) {
			const [event] = await readEvent(tx, existing.eventId);
			if (event) await assertUnlocked(tx, event.startsAt);
		}
		const now = new Date();

		const [updated] = await tx
			.update(attendanceExcuseRequests)
			.set({
				status: data.decision,
				reviewedByUserId: live.userId,
				reviewedAt: now,
				reviewNote: data.reviewNote ?? null,
			})
			.where(eq(attendanceExcuseRequests.id, existing.id))
			.returning();
		await recordExcuseAdjustment(tx, {
			eventId: existing.eventId,
			userId: existing.userId,
			actorUserId: live.userId,
			before: excuseState(existing),
			after: excuseState(updated),
			reason:
				data.reviewNote?.trim() ||
				(data.decision === "APPROVED" ? "Izin disetujui" : "Izin ditolak"),
			now,
		});

		return updated!;
	});
	notifyAttendanceDataChanged();
	return result;
}

export type ApprovedExcuseRow = {
	eventId: string;
	userId: string;
	excuseKind: AttendanceExcuseKind;
};

/** Reserve a private staging key and a signed PUT for one evidence file. */
export function createExcuseUploadIntent(
	db: Database,
	storage: ObjectStorage | undefined,
	identity: ActiveIdentity,
	input: z.input<typeof excuseUploadIntentSchema>,
) {
	if (!canSubmitExcuse(identity)) {
		throw new TRPCError({
			code: "FORBIDDEN",
			message: "EXCUSE_ACCESS_REQUIRED",
		});
	}
	const data = excuseUploadIntentSchema.parse(input);
	const objectStorage = requireStorage(storage, storageUnavailableMessage);
	return db.transaction(async (tx) => {
		const live = await getLiveOperationalIdentity(tx, identity.userId);
		if (!canSubmitExcuse(live)) {
			throw new TRPCError({
				code: "FORBIDDEN",
				message: "EXCUSE_ACCESS_REQUIRED",
			});
		}
		const now = await databaseNow(tx);
		const { id, temporaryObjectKey, expiresAt, upload } =
			await reserveUploadTarget(objectStorage, {
				keyPrefix: "attendance-excuse",
				contentType: data.contentType,
				now,
			});
		await tx.insert(attendanceExcuseUploadIntents).values({
			id,
			uploaderUserId: live.userId,
			temporaryObjectKey,
			contentType: data.contentType,
			expiresAt,
			createdAt: now,
		});
		return { uploadIntentId: id, upload, expiresAt };
	});
}

/**
 * Verify the uploaded bytes (signature/container, size) and promote them to a
 * canonical private key. Idempotent per intent: a retry returns the same media.
 */
export async function completeExcuseUpload(
	db: Database,
	storage: ObjectStorage | undefined,
	identity: ActiveIdentity,
	input: z.input<typeof excuseCompleteUploadSchema>,
) {
	if (!canSubmitExcuse(identity)) {
		throw new TRPCError({
			code: "FORBIDDEN",
			message: "EXCUSE_ACCESS_REQUIRED",
		});
	}
	const data = excuseCompleteUploadSchema.parse(input);
	const objectStorage = requireStorage(storage, storageUnavailableMessage);

	const intent = await db.transaction(async (tx) => {
		const [row] = await tx
			.select()
			.from(attendanceExcuseUploadIntents)
			.where(
				and(
					eq(attendanceExcuseUploadIntents.id, data.uploadIntentId),
					eq(attendanceExcuseUploadIntents.uploaderUserId, identity.userId),
				),
			);
		if (!row) {
			throw new TRPCError({
				code: "BAD_REQUEST",
				message: "EXCUSE_UPLOAD_NOT_FOUND",
			});
		}
		if (!row.consumedAt && row.expiresAt <= (await databaseNow(tx))) {
			throw new TRPCError({
				code: "BAD_REQUEST",
				message: "EXCUSE_UPLOAD_EXPIRED",
			});
		}
		return row;
	});

	if (intent.consumedAt) {
		const [media] = intent.resultMediaId
			? await db
					.select()
					.from(attendanceExcuseMedia)
					.where(eq(attendanceExcuseMedia.id, intent.resultMediaId))
			: [];
		if (!media) {
			throw new TRPCError({
				code: "BAD_REQUEST",
				message: "EXCUSE_UPLOAD_NOT_FOUND",
			});
		}
		return {
			mediaId: media.id,
			mediaKind: media.mediaKind,
			contentType: media.contentType,
			sizeBytes: media.sizeBytes,
		};
	}

	const contentType = intent.contentType as ExcuseMediaContentType;
	const source = await objectStorage.getPrivateObjectMetadata(
		intent.temporaryObjectKey,
	);
	if (
		!source?.size ||
		source.size > excuseMaxMediaBytes ||
		source.contentType !== contentType
	) {
		throw new TRPCError({
			code: "BAD_REQUEST",
			message: "EXCUSE_MEDIA_INVALID",
		});
	}
	const original = await objectStorage.getPrivateObjectBytes(
		intent.temporaryObjectKey,
		excuseMaxMediaBytes,
	);
	let validated: Awaited<ReturnType<typeof validateExcuseMedia>>;
	try {
		validated = await validateExcuseMedia(original.bytes, contentType);
	} catch {
		throw new TRPCError({
			code: "BAD_REQUEST",
			message: "EXCUSE_MEDIA_INVALID",
		});
	}

	const finalKey = `attendance-excuse/media/${randomUUID()}`;
	await objectStorage.copyPrivateObject(
		intent.temporaryObjectKey,
		finalKey,
		contentType,
	);
	try {
		const mediaId = await db.transaction(async (tx) => {
			const live = await getLiveOperationalIdentity(tx, identity.userId);
			if (!canSubmitExcuse(live)) {
				throw new TRPCError({
					code: "FORBIDDEN",
					message: "EXCUSE_ACCESS_REQUIRED",
				});
			}
			const [locked] = await tx
				.select()
				.from(attendanceExcuseUploadIntents)
				.where(eq(attendanceExcuseUploadIntents.id, intent.id))
				.for("update");
			const now = await databaseNow(tx);
			if (!locked || locked.consumedAt || locked.expiresAt <= now) {
				throw new TRPCError({
					code: "BAD_REQUEST",
					message: "EXCUSE_UPLOAD_EXPIRED",
				});
			}
			const [media] = await tx
				.insert(attendanceExcuseMedia)
				.values({
					uploaderUserId: live.userId,
					mediaKind: validated.mediaKind,
					privateObjectKey: finalKey,
					contentType,
					sizeBytes: original.bytes.byteLength,
					width: validated.width,
					height: validated.height,
					createdAt: now,
				})
				.returning({ id: attendanceExcuseMedia.id });
			if (!media) throw new Error("Excuse media insert failed");
			await tx
				.update(attendanceExcuseUploadIntents)
				.set({ consumedAt: now, resultMediaId: media.id })
				.where(eq(attendanceExcuseUploadIntents.id, locked.id));
			return media.id;
		});
		await objectStorage
			.deletePrivateObject(intent.temporaryObjectKey)
			.catch(() => undefined);
		return {
			mediaId,
			mediaKind: validated.mediaKind,
			contentType,
			sizeBytes: original.bytes.byteLength,
		};
	} catch (error) {
		await objectStorage.deletePrivateObject(finalKey).catch(() => undefined);
		throw error;
	}
}

/**
 * Full excuse detail for its owner or its reviewer. Media URLs are signed
 * only here (on demand), so lists never pay for signing or preload media.
 */
export async function excuseDetail(
	db: Database,
	storage: ObjectStorage | undefined,
	identity: ActiveIdentity,
	input: z.input<typeof excuseDetailSchema>,
) {
	const data = excuseDetailSchema.parse(input);
	const detail = await db.transaction(
		async (tx) => {
			const [row] = await tx
				.select()
				.from(attendanceExcuseRequests)
				.where(eq(attendanceExcuseRequests.id, data.excuseId));
			if (!row) {
				throw new TRPCError({
					code: "NOT_FOUND",
					message: "EXCUSE_REQUEST_NOT_FOUND",
				});
			}
			const live = await readOperationalIdentity(tx, identity.userId);
			const isOwner = live?.userId === row.userId;
			const [invitation] = await invitationForUser(tx, row.eventId, row.userId);
			const isReviewer = (await readExcuseReviewAccess(tx, live)).covers(
				invitation,
			);
			if (!isOwner && !isReviewer) {
				throw new TRPCError({
					code: "FORBIDDEN",
					message: "MANUAL_ACCESS_REQUIRED",
				});
			}
			const [names, [event], media] = await Promise.all([
				getUserDisplayNames(
					tx,
					row.reviewedByUserId
						? [row.userId, row.reviewedByUserId]
						: [row.userId],
				),
				readEventSummaries(tx, [row.eventId]),
				tx
					.select({
						id: attendanceExcuseMedia.id,
						mediaKind: attendanceExcuseMedia.mediaKind,
						contentType: attendanceExcuseMedia.contentType,
						sizeBytes: attendanceExcuseMedia.sizeBytes,
						width: attendanceExcuseMedia.width,
						height: attendanceExcuseMedia.height,
						privateObjectKey: attendanceExcuseMedia.privateObjectKey,
					})
					.from(attendanceExcuseMedia)
					.where(eq(attendanceExcuseMedia.excuseRequestId, row.id))
					.orderBy(asc(attendanceExcuseMedia.createdAt)),
			]);
			return {
				id: row.id,
				eventId: row.eventId,
				eventTitle: event?.title ?? row.eventId,
				userId: row.userId,
				userName: names.get(row.userId) ?? row.userId,
				excuseKind: row.excuseKind,
				category5k: row.category5k,
				reason: row.reason,
				evidenceUrl: row.evidenceUrl,
				status: row.status,
				submittedAt: row.submittedAt,
				reviewedAt: row.reviewedAt,
				reviewNote: row.reviewNote,
				reviewedByName: row.reviewedByUserId
					? (names.get(row.reviewedByUserId) ?? row.reviewedByUserId)
					: null,
				canReview: isReviewer && !isOwner,
				media,
			};
		},
		{ isolationLevel: "repeatable read", accessMode: "read only" },
	);

	const media = await Promise.all(
		detail.media.map(async ({ privateObjectKey, ...item }) => ({
			...item,
			url: storage
				? ((
						await storage
							.createPrivateDownloadUrl(privateObjectKey, mediaUrlExpirySeconds)
							.catch(() => null)
					)?.url ?? null)
				: null,
		})),
	);
	return { ...detail, media };
}

export type EventExcuseSummary = {
	id: string;
	status: AttendanceExcuseStatus;
	excuseKind: AttendanceExcuseKind;
	category5k: string | null;
	mediaCount: number;
};

/** Excuse per invited user of one event, for the HCO attendance recap. */
export async function readEventExcuseSummaries(
	tx: DatabaseTransaction,
	eventId: string,
) {
	const rows = await tx
		.select({
			id: attendanceExcuseRequests.id,
			userId: attendanceExcuseRequests.userId,
			status: attendanceExcuseRequests.status,
			excuseKind: attendanceExcuseRequests.excuseKind,
			category5k: attendanceExcuseRequests.category5k,
		})
		.from(attendanceExcuseRequests)
		.where(eq(attendanceExcuseRequests.eventId, eventId));
	const mediaByExcuse = await readMediaSummaries(
		tx,
		rows.map((row) => row.id),
	);
	return new Map<string, EventExcuseSummary>(
		rows.map(({ userId, ...row }) => [
			userId,
			{ ...row, mediaCount: mediaByExcuse.get(row.id)?.length ?? 0 },
		]),
	);
}

/** One user's excuse per event, for their own attendance history. */
export async function readOwnExcuseSummaries(
	tx: DatabaseTransaction,
	userId: string,
	eventIds: string[],
) {
	if (!eventIds.length) return new Map<string, EventExcuseSummary>();
	const rows = await tx
		.select({
			id: attendanceExcuseRequests.id,
			eventId: attendanceExcuseRequests.eventId,
			status: attendanceExcuseRequests.status,
			excuseKind: attendanceExcuseRequests.excuseKind,
			category5k: attendanceExcuseRequests.category5k,
		})
		.from(attendanceExcuseRequests)
		.where(
			and(
				eq(attendanceExcuseRequests.userId, userId),
				inArray(attendanceExcuseRequests.eventId, eventIds),
			),
		);
	const mediaByExcuse = await readMediaSummaries(
		tx,
		rows.map((row) => row.id),
	);
	return new Map<string, EventExcuseSummary>(
		rows.map(({ eventId, ...row }) => [
			eventId,
			{ ...row, mediaCount: mediaByExcuse.get(row.id)?.length ?? 0 },
		]),
	);
}
