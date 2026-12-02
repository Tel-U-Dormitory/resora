import { randomUUID } from "node:crypto";
import type { Database, DatabaseTransaction } from "@resora/db";
import {
	cleanDormInspections,
	cleanDormMedia,
	cleanDormPeriods,
	cleanDormRoomTargets,
	cleanDormUploadIntents,
} from "@resora/db/schema/clean-dorm";
import type { ObjectStorage } from "@resora/storage";
import { TRPCError } from "@trpc/server";
import { and, asc, eq, inArray, isNull, sql } from "drizzle-orm";
import type { z } from "zod";
import {
	getLiveOperationalIdentity,
	getUserDisplayNames,
	readOperationalIdentity,
} from "../identity/identity.public";
import {
	type CleanDormMediaSection,
	type cleanDormCompleteUploadInput,
	cleanDormMaxMediaBytes,
	type cleanDormUploadIntentInput,
	type finalizeInspectionInput,
	type inspectionTargetInput,
	type saveInspectionDraftInput,
} from "./clean-dorm.contracts";
import { requireInspector } from "./clean-dorm.policy";
import { periodFields } from "./clean-dorm.service";
import { inspectionScore } from "./inspection-scoring";
import { validateCleanDormMedia } from "./media-validation";

type Target = z.infer<typeof inspectionTargetInput>;
type MediaInput = z.infer<typeof saveInspectionDraftInput>["media"];

export type PresentedInspectionMedia = {
	id: string;
	section: CleanDormMediaSection;
	mediaKind: "IMAGE" | "VIDEO";
	contentType: string;
	sizeBytes: number;
	width: number | null;
	height: number | null;
	url: string | null;
};

function requireStorage(storage: ObjectStorage | undefined): ObjectStorage {
	if (!storage) {
		throw new TRPCError({
			code: "PRECONDITION_FAILED",
			message: "Penyimpanan media R2 belum dikonfigurasi.",
		});
	}
	return storage;
}

async function dbNow(tx: DatabaseTransaction) {
	const result = await tx.execute<{ now: Date }>(
		sql`SELECT clock_timestamp() AS now`,
	);
	const now = new Date(result.rows[0]?.now ?? Number.NaN);
	if (!Number.isFinite(now.getTime())) {
		throw new Error("Database time unavailable");
	}
	return now;
}

async function signedUrl(storage: ObjectStorage | undefined, key: string) {
	if (!storage) return null;
	return (
		(await storage.createPrivateDownloadUrl(key).catch(() => null))?.url ?? null
	);
}

function ownedDraft({ periodId, roomId }: Target, userId: string) {
	return and(
		eq(cleanDormInspections.periodId, periodId),
		eq(cleanDormInspections.roomId, roomId),
		eq(cleanDormInspections.inspectorUserId, userId),
	);
}

async function readTarget(
	tx: DatabaseTransaction,
	{ periodId, roomId }: Target,
	lock = false,
) {
	const query = tx
		.select({
			buildingId: cleanDormRoomTargets.buildingId,
			buildingName: cleanDormRoomTargets.buildingName,
			floorLabel: cleanDormRoomTargets.floorLabel,
			roomLabel: cleanDormRoomTargets.roomLabel,
			period: periodFields,
		})
		.from(cleanDormRoomTargets)
		.innerJoin(
			cleanDormPeriods,
			eq(cleanDormPeriods.id, cleanDormRoomTargets.periodId),
		)
		.where(
			and(
				eq(cleanDormRoomTargets.periodId, periodId),
				eq(cleanDormRoomTargets.roomId, roomId),
			),
		);
	const [target] = await (lock
		? query.for("share", { of: cleanDormPeriods })
		: query);
	if (!target)
		throw new TRPCError({
			code: "NOT_FOUND",
			message: "Kamar tidak terdaftar dalam periode ini.",
		});
	return target;
}

async function presentDraft(
	tx: DatabaseTransaction,
	storage: ObjectStorage | undefined,
	draft: typeof cleanDormInspections.$inferSelect,
) {
	const {
		id,
		version,
		bathroom,
		bathroomDescription,
		room,
		roomDescription,
		odor,
		odorDescription,
		hasResidentConflict,
		conflictDescription,
		createdAt,
		updatedAt,
		finalizedAt,
	} = draft;
	const mediaRows = await tx
		.select()
		.from(cleanDormMedia)
		.where(eq(cleanDormMedia.inspectionId, id))
		.orderBy(asc(cleanDormMedia.section), asc(cleanDormMedia.position));

	const grouped: {
		bathroom: PresentedInspectionMedia[];
		bedroom: PresentedInspectionMedia[];
		odor: PresentedInspectionMedia[];
	} = {
		bathroom: [],
		bedroom: [],
		odor: [],
	};

	for (const row of mediaRows) {
		if (!row.section) continue;
		const item: PresentedInspectionMedia = {
			id: row.id,
			section: row.section as CleanDormMediaSection,
			mediaKind: row.mediaKind as "IMAGE" | "VIDEO",
			contentType: row.contentType,
			sizeBytes: row.sizeBytes,
			width: row.width,
			height: row.height,
			url: await signedUrl(storage, row.privateObjectKey),
		};
		if (row.section === "BATHROOM") grouped.bathroom.push(item);
		else if (row.section === "BEDROOM") grouped.bedroom.push(item);
		else if (row.section === "ODOR") grouped.odor.push(item);
	}

	const ratings = { bathroom, room, odor };
	return {
		id,
		version,
		ratings,
		score: inspectionScore(ratings),
		descriptions: {
			bathroom: bathroomDescription,
			room: roomDescription,
			odor: odorDescription,
		},
		hasResidentConflict,
		conflictDescription,
		media: grouped,
		createdAt,
		updatedAt,
		finalizedAt,
	};
}

async function replaceInspectionMedia(
	tx: DatabaseTransaction,
	userId: string,
	inspectionId: string,
	media: MediaInput,
) {
	const requestedEntries: {
		id: string;
		section: CleanDormMediaSection;
		position: number;
	}[] = [
		...media.bathroom.map((id, position) => ({
			id,
			section: "BATHROOM" as const,
			position,
		})),
		...media.bedroom.map((id, position) => ({
			id,
			section: "BEDROOM" as const,
			position,
		})),
		...media.odor.map((id, position) => ({
			id,
			section: "ODOR" as const,
			position,
		})),
	];

	const current = await tx
		.select({
			id: cleanDormMedia.id,
			key: cleanDormMedia.privateObjectKey,
		})
		.from(cleanDormMedia)
		.where(eq(cleanDormMedia.inspectionId, inspectionId))
		.for("update");
	const currentIds = new Set(current.map((row) => row.id));
	const requestedIds = requestedEntries.map((entry) => entry.id);
	const incoming = requestedIds.filter((id) => !currentIds.has(id));

	if (incoming.length) {
		const owned = await tx
			.select({ id: cleanDormMedia.id })
			.from(cleanDormMedia)
			.where(
				and(
					inArray(cleanDormMedia.id, incoming),
					eq(cleanDormMedia.uploaderUserId, userId),
					isNull(cleanDormMedia.inspectionId),
				),
			)
			.for("update");
		if (owned.length !== incoming.length) {
			throw new TRPCError({
				code: "BAD_REQUEST",
				message: "Lampiran media tidak valid atau bukan milik Anda.",
			});
		}
	}

	const keep = new Set(requestedIds);
	const removed = current.filter((row) => !keep.has(row.id));
	if (removed.length) {
		await tx.delete(cleanDormMedia).where(
			inArray(
				cleanDormMedia.id,
				removed.map((row) => row.id),
			),
		);
	}

	if (requestedIds.length) {
		await tx
			.update(cleanDormMedia)
			.set({ inspectionId: null, section: null, position: null })
			.where(inArray(cleanDormMedia.id, requestedIds));
	}

	for (const entry of requestedEntries) {
		await tx
			.update(cleanDormMedia)
			.set({
				inspectionId,
				section: entry.section,
				position: entry.position,
			})
			.where(eq(cleanDormMedia.id, entry.id));
	}

	return removed.map((row) => row.key);
}

export function readInspectionDraft(
	db: Database,
	storage: ObjectStorage | undefined,
	userId: string,
	input: Target,
) {
	return db.transaction(
		async (tx) => {
			const identity = requireInspector(
				await readOperationalIdentity(tx, userId),
			);
			const { buildingId, ...target } = await readTarget(tx, input);
			requireInspector(identity, buildingId);
			const names = await getUserDisplayNames(tx, [userId]);
			const [draft] = await tx
				.select()
				.from(cleanDormInspections)
				.where(ownedDraft(input, userId));
			return {
				...target,
				inspectorName: names.get(userId) ?? "Senior Resident",
				attachmentsAvailable: Boolean(storage),
				draft: draft ? await presentDraft(tx, storage, draft) : null,
			};
		},
		{ isolationLevel: "repeatable read", accessMode: "read only" },
	);
}

export function createCleanDormUploadIntent(
	db: Database,
	storage: ObjectStorage | undefined,
	userId: string,
	input: z.infer<typeof cleanDormUploadIntentInput>,
) {
	const objectStorage = requireStorage(storage);
	return db.transaction(async (tx) => {
		requireInspector(await getLiveOperationalIdentity(tx, userId));
		const now = await dbNow(tx);
		const id = randomUUID();
		const temporaryObjectKey = `clean-dorm/tmp/${randomUUID()}`;
		const expiresAt = new Date(now.getTime() + 5 * 60 * 1000);
		const upload = await objectStorage.createPrivateUploadUrl(
			temporaryObjectKey,
			input.contentType,
		);
		await tx.insert(cleanDormUploadIntents).values({
			id,
			uploaderUserId: userId,
			temporaryObjectKey,
			contentType: input.contentType,
			expiresAt,
			createdAt: now,
		});
		return { uploadIntentId: id, upload, expiresAt };
	});
}

export async function completeCleanDormUpload(
	db: Database,
	storage: ObjectStorage | undefined,
	userId: string,
	input: z.infer<typeof cleanDormCompleteUploadInput>,
) {
	const objectStorage = requireStorage(storage);
	const intent = await db.transaction(async (tx) => {
		requireInspector(await getLiveOperationalIdentity(tx, userId));
		const [row] = await tx
			.select()
			.from(cleanDormUploadIntents)
			.where(
				and(
					eq(cleanDormUploadIntents.id, input.uploadIntentId),
					eq(cleanDormUploadIntents.uploaderUserId, userId),
				),
			);
		if (!row) {
			throw new TRPCError({
				code: "BAD_REQUEST",
				message: "Sesi unggah tidak ditemukan.",
			});
		}
		if (!row.consumedAt && row.expiresAt <= (await dbNow(tx))) {
			throw new TRPCError({
				code: "BAD_REQUEST",
				message: "Sesi unggah telah kedaluwarsa. Unggah ulang file Anda.",
			});
		}
		return row;
	});

	if (intent.consumedAt && intent.resultMediaId) {
		const [media] = await db
			.select()
			.from(cleanDormMedia)
			.where(eq(cleanDormMedia.id, intent.resultMediaId));
		if (!media) {
			throw new TRPCError({
				code: "BAD_REQUEST",
				message: "Media unggahan tidak ditemukan.",
			});
		}
		return {
			mediaId: media.id,
			mediaKind: media.mediaKind as "IMAGE" | "VIDEO",
			contentType: media.contentType,
			sizeBytes: media.sizeBytes,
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
		source.size > cleanDormMaxMediaBytes ||
		source.contentType !== intent.contentType
	) {
		throw new TRPCError({
			code: "BAD_REQUEST",
			message: "File foto atau video tidak valid atau melebihi batas 10 MB.",
		});
	}

	const original = await objectStorage.getPrivateObjectBytes(
		intent.temporaryObjectKey,
		cleanDormMaxMediaBytes,
	);

	let validated: Awaited<ReturnType<typeof validateCleanDormMedia>>;
	try {
		validated = await validateCleanDormMedia(
			original.bytes,
			intent.contentType as Parameters<typeof validateCleanDormMedia>[1],
		);
	} catch {
		throw new TRPCError({
			code: "BAD_REQUEST",
			message:
				"Format file tidak valid. Unggah foto (JPG/PNG/WebP) atau video (MP4/WebM/MOV) yang utuh.",
		});
	}

	const finalKey = `clean-dorm/media/${randomUUID()}`;
	await objectStorage.copyPrivateObject(
		intent.temporaryObjectKey,
		finalKey,
		validated.contentType,
	);

	try {
		const mediaId = await db.transaction(async (tx) => {
			requireInspector(await getLiveOperationalIdentity(tx, userId));
			const [locked] = await tx
				.select()
				.from(cleanDormUploadIntents)
				.where(
					and(
						eq(cleanDormUploadIntents.id, intent.id),
						eq(cleanDormUploadIntents.uploaderUserId, userId),
					),
				)
				.for("update");
			const now = await dbNow(tx);
			if (!locked || locked.consumedAt || locked.expiresAt <= now) {
				throw new TRPCError({
					code: "BAD_REQUEST",
					message: "Sesi unggah sudah tidak berlaku.",
				});
			}
			const [media] = await tx
				.insert(cleanDormMedia)
				.values({
					uploaderUserId: userId,
					mediaKind: validated.mediaKind,
					privateObjectKey: finalKey,
					contentType: validated.contentType,
					sizeBytes: validated.sizeBytes,
					width: validated.width,
					height: validated.height,
					createdAt: now,
				})
				.returning({ id: cleanDormMedia.id });
			if (!media) throw new Error("Clean dorm media insert failed");
			await tx
				.update(cleanDormUploadIntents)
				.set({ consumedAt: now, resultMediaId: media.id })
				.where(eq(cleanDormUploadIntents.id, locked.id));
			return media.id;
		});

		await objectStorage
			.deletePrivateObject(intent.temporaryObjectKey)
			.catch(() => undefined);

		return {
			mediaId,
			mediaKind: validated.mediaKind,
			contentType: validated.contentType,
			sizeBytes: validated.sizeBytes,
			width: validated.width,
			height: validated.height,
			url: await signedUrl(objectStorage, finalKey),
		};
	} catch (error) {
		await objectStorage.deletePrivateObject(finalKey).catch(() => undefined);
		throw error;
	}
}

export async function saveInspectionDraft(
	db: Database,
	storage: ObjectStorage | undefined,
	userId: string,
	input: z.infer<typeof saveInspectionDraftInput>,
) {
	const result = await db.transaction(async (tx) => {
		const identity = requireInspector(
			await getLiveOperationalIdentity(tx, userId),
		);
		const { buildingId } = await readTarget(tx, input, true);
		requireInspector(identity, buildingId);
		// Serialize the absent-row case for this inspector and target only.
		const lockKey = JSON.stringify([
			"clean-dorm-inspection",
			input.periodId,
			input.roomId,
			userId,
		]);
		await tx.execute(
			sql`SELECT pg_advisory_xact_lock(hashtextextended(${lockKey}, 0))`,
		);
		const owner = ownedDraft(input, userId);
		const [existing] = await tx
			.select()
			.from(cleanDormInspections)
			.where(owner)
			.for("update");
		// Tenure and the period window must still be current after all lock waits.
		requireInspector(await readOperationalIdentity(tx, userId), buildingId);
		const [period] = await tx
			.select({ status: periodFields.status })
			.from(cleanDormPeriods)
			.where(eq(cleanDormPeriods.id, input.periodId));
		if (period?.status !== "OPEN" || existing?.finalizedAt) {
			throw new TRPCError({
				code: "PRECONDITION_FAILED",
				message: "Draf hanya dapat disimpan selama periode berlangsung.",
			});
		}
		if (input.version !== (existing?.version ?? null)) {
			throw new TRPCError({
				code: "CONFLICT",
				message: "Draf sudah berubah. Muat ulang draf sebelum menyimpan.",
			});
		}
		const values = {
			bathroom: input.ratings.bathroom,
			room: input.ratings.room,
			odor: input.ratings.odor,
			bathroomDescription: input.descriptions.bathroom?.trim() || null,
			roomDescription: input.descriptions.room?.trim() || null,
			odorDescription: input.descriptions.odor?.trim() || null,
			hasResidentConflict: input.hasResidentConflict,
			conflictDescription:
				input.hasResidentConflict === false
					? null
					: input.conflictDescription?.trim() || null,
		};
		const [saved] = existing
			? await tx
					.update(cleanDormInspections)
					.set({
						...values,
						version: existing.version + 1,
						updatedAt: sql`statement_timestamp()`,
					})
					.where(and(owner, isNull(cleanDormInspections.finalizedAt)))
					.returning()
			: await tx
					.insert(cleanDormInspections)
					.values({
						...values,
						periodId: input.periodId,
						roomId: input.roomId,
						inspectorUserId: userId,
						createdAt: sql`statement_timestamp()`,
						updatedAt: sql`statement_timestamp()`,
					})
					.onConflictDoNothing({
						target: [
							cleanDormInspections.periodId,
							cleanDormInspections.roomId,
							cleanDormInspections.inspectorUserId,
						],
					})
					.returning();
		if (!saved)
			throw new TRPCError({
				code: "CONFLICT",
				message: "Muat ulang draf sebelum menyimpan.",
			});
		const removedKeys = await replaceInspectionMedia(
			tx,
			userId,
			saved.id,
			input.media,
		);
		return {
			draft: await presentDraft(tx, storage, saved),
			removedKeys,
		};
	});

	if (storage && result.removedKeys.length) {
		await Promise.all(
			result.removedKeys.map((key) =>
				storage.deletePrivateObject(key).catch(() => undefined),
			),
		);
	}
	return result.draft;
}

export function finalizeInspection(
	db: Database,
	storage: ObjectStorage | undefined,
	userId: string,
	input: z.infer<typeof finalizeInspectionInput>,
) {
	return db.transaction(async (tx) => {
		const identity = requireInspector(
			await getLiveOperationalIdentity(tx, userId),
		);
		const { buildingId } = await readTarget(tx, input, true);
		requireInspector(identity, buildingId);
		const lockKey = JSON.stringify([
			"clean-dorm-inspection",
			input.periodId,
			input.roomId,
			userId,
		]);
		await tx.execute(
			sql`SELECT pg_advisory_xact_lock(hashtextextended(${lockKey}, 0))`,
		);
		const owner = ownedDraft(input, userId);
		const [existing] = await tx
			.select()
			.from(cleanDormInspections)
			.where(owner)
			.for("update");
		requireInspector(await readOperationalIdentity(tx, userId), buildingId);
		const [period] = await tx
			.select({ status: periodFields.status })
			.from(cleanDormPeriods)
			.where(eq(cleanDormPeriods.id, input.periodId));
		if (period?.status !== "OPEN") {
			throw new TRPCError({
				code: "PRECONDITION_FAILED",
				message: "Finalisasi hanya dapat dilakukan selama periode berlangsung.",
			});
		}
		if (!existing) {
			throw new TRPCError({
				code: "NOT_FOUND",
				message: "Simpan draf terlebih dahulu sebelum mengirim laporan.",
			});
		}
		if (existing.finalizedAt) {
			throw new TRPCError({
				code: "PRECONDITION_FAILED",
				message: "Laporan ini sudah dikirim dan dikunci.",
			});
		}
		if (existing.version !== input.version) {
			throw new TRPCError({
				code: "CONFLICT",
				message: "Draf sudah berubah. Muat ulang draf sebelum mengirim.",
			});
		}
		const score = inspectionScore({
			bathroom: existing.bathroom,
			room: existing.room,
			odor: existing.odor,
		});
		if (score === null) {
			throw new TRPCError({
				code: "BAD_REQUEST",
				message:
					"Lengkapi ketiga penilaian (toilet, kamar tidur, aroma ruangan) sebelum mengirim laporan.",
			});
		}
		if (existing.hasResidentConflict === null) {
			throw new TRPCError({
				code: "BAD_REQUEST",
				message:
					"Pilih status konflik antar penghuni sebelum mengirim laporan.",
			});
		}
		if (
			existing.hasResidentConflict === true &&
			!existing.conflictDescription?.trim()
		) {
			throw new TRPCError({
				code: "BAD_REQUEST",
				message:
					"Isi deskripsi kendala yang terjadi jika terdapat konflik antar penghuni.",
			});
		}
		const attachedMedia = await tx
			.select({ section: cleanDormMedia.section })
			.from(cleanDormMedia)
			.where(eq(cleanDormMedia.inspectionId, existing.id));
		const hasBathroomMedia = attachedMedia.some(
			(item) => item.section === "BATHROOM",
		);
		const hasBedroomMedia = attachedMedia.some(
			(item) => item.section === "BEDROOM",
		);
		if (!hasBathroomMedia || !hasBedroomMedia) {
			throw new TRPCError({
				code: "BAD_REQUEST",
				message:
					"Unggah minimal 1 foto atau video kebersihan toilet dan 1 foto atau video kamar tidur sebelum mengirim laporan.",
			});
		}

		const [finalized] = await tx
			.update(cleanDormInspections)
			.set({
				finalizedAt: sql`statement_timestamp()`,
				updatedAt: sql`statement_timestamp()`,
				version: existing.version + 1,
			})
			.where(and(owner, isNull(cleanDormInspections.finalizedAt)))
			.returning();
		if (!finalized) {
			throw new TRPCError({
				code: "CONFLICT",
				message: "Muat ulang draf sebelum mengirim laporan.",
			});
		}
		return presentDraft(tx, storage, finalized);
	});
}
