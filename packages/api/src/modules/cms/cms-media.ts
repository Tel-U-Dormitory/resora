import { randomUUID } from "node:crypto";
import type { ActiveIdentity } from "@resora/auth/sr-access";
import type { Database, DatabaseTransaction } from "@resora/db";
import {
	cmsActivityVideos,
	cmsContentMedia,
	cmsContents,
	cmsMedia,
	cmsPhotoTourItems,
	cmsPublicRenditions,
	cmsUploadIntents,
} from "@resora/db/schema/cms";
import type { ObjectStorage } from "@resora/storage";
import { and, desc, eq, inArray, or, sql } from "drizzle-orm";
import type { z } from "zod";
import { databaseNow } from "../../utils/database";
import { fail } from "../../utils/errors";
import { photoUrl, storeInlinePhoto } from "../../utils/inline-photo";
import {
	promoteUploadedImage,
	reserveUploadTarget,
	UploadedImageInvalidError,
} from "../../utils/uploaded-image";
import { getUserDisplayNames } from "../identity/identity.public";
import {
	CMS_MAX_IMAGE_BYTES,
	type completeUploadSchema,
	type createUploadSchema,
	type deleteMediaSchema,
} from "./cms.contracts";
import { editCms, readCms, requirePublicStorage } from "./cms-editor";
import {
	CMS_VIDEO_HEADER_INSPECT_BYTES,
	inspectMp4HeaderBytes,
	UploadedVideoValidationError,
} from "./cms-video";

export type CmsMedia = typeof cmsMedia.$inferSelect;

/** Alamat gambar hanya berlaku sebentar; untuk video yang dikirim cuplikannya. */
export async function presentMedia(
	storage: ObjectStorage | undefined,
	media: CmsMedia,
) {
	const isVideo = media.mediaKind === "VIDEO";
	return {
		id: media.id,
		jenis: isVideo ? ("VIDEO" as const) : ("FOTO" as const),
		url: await photoUrl(
			storage,
			isVideo ? media.posterObjectKey : media.privateObjectKey,
		),
		rasio: media.height ? media.width / media.height : null,
		waktu: media.createdAt.toISOString(),
		...(isVideo && { nama: media.name ?? "Video" }),
	};
}

export async function assertMediaExists(
	tx: DatabaseTransaction,
	ids: readonly string[],
	kind: "IMAGE" | "VIDEO",
) {
	const unique = [...new Set(ids)];
	if (!unique.length) return;
	const found = await tx
		.select({ id: cmsMedia.id })
		.from(cmsMedia)
		.where(and(inArray(cmsMedia.id, unique), eq(cmsMedia.mediaKind, kind)));
	if (found.length < unique.length) fail("CONFLICT", "MEDIA_TIDAK_ADA");
}

/** Di mana saja setiap media dipakai. Yang masih dipakai tidak bisa dihapus. */
async function readUsage(tx: DatabaseTransaction) {
	const [photos, videos, tour] = await Promise.all([
		tx
			.selectDistinct({
				mediaId: cmsContentMedia.mediaId,
				title: cmsContents.title,
			})
			.from(cmsContentMedia)
			.innerJoin(cmsContents, eq(cmsContents.id, cmsContentMedia.contentId)),
		tx
			.selectDistinct({
				mediaId: cmsMedia.id,
				title: cmsContents.title,
			})
			.from(cmsActivityVideos)
			.innerJoin(cmsContents, eq(cmsContents.id, cmsActivityVideos.contentId))
			.innerJoin(
				cmsMedia,
				or(
					eq(cmsMedia.id, cmsActivityVideos.mediaId),
					eq(cmsMedia.id, cmsActivityVideos.posterMediaId),
				),
			),
		tx
			.selectDistinct({ mediaId: cmsPhotoTourItems.mediaId })
			.from(cmsPhotoTourItems),
	]);
	const usage = Map.groupBy(
		[
			...photos,
			...videos,
			...tour.map((row) => ({ ...row, title: "Tur foto" })),
		],
		(row) => row.mediaId,
	);
	return (id: string) => [
		...new Set((usage.get(id) ?? []).map((row) => row.title)),
	];
}

export async function listMedia(
	db: Database,
	storage: ObjectStorage | undefined,
	identity: ActiveIdentity,
) {
	const { rows, usage, names } = await readCms(db, identity, async (tx) => {
		const rows = await tx
			.select()
			.from(cmsMedia)
			.orderBy(desc(cmsMedia.createdAt), desc(cmsMedia.id));
		return {
			rows,
			usage: await readUsage(tx),
			names: await getUserDisplayNames(
				tx,
				rows.map((row) => row.uploaderUserId),
			),
		};
	});
	return Promise.all(
		rows.map(async (row) => ({
			...(await presentMedia(storage, row)),
			oleh: names.get(row.uploaderUserId) ?? null,
			dipakai: usage(row.id),
		})),
	);
}

/** Berkas aslinya dikirim browser langsung ke penyimpanan lewat alamat sementara. */
export function createUpload(
	db: Database,
	storage: ObjectStorage | undefined,
	identity: ActiveIdentity,
	{ tipe }: z.infer<typeof createUploadSchema>,
) {
	const objects = requirePublicStorage(storage);
	return editCms(db, identity, async (tx, live) => {
		const { id, temporaryObjectKey, expiresAt, upload } =
			await reserveUploadTarget(objects, {
				keyPrefix: "cms",
				contentType: tipe,
				now: await databaseNow(tx),
			});
		await tx.insert(cmsUploadIntents).values({
			id,
			uploaderUserId: live.userId,
			temporaryObjectKey,
			contentType: tipe,
			expiresAt,
		});
		return { id, upload };
	});
}

async function promoteImage(
	objects: ObjectStorage,
	sourceKey: string,
	contentType: string,
) {
	const privateObjectKey = `cms/media/${randomUUID()}`;
	const image = await promoteUploadedImage(objects, {
		sourceKey,
		targetKey: privateObjectKey,
		contentType,
		maxBytes: CMS_MAX_IMAGE_BYTES,
	}).catch((error) => {
		if (error instanceof UploadedImageInvalidError)
			fail("BAD_REQUEST", "FOTO_TIDAK_VALID");
		throw error;
	});
	return { privateObjectKey, mediaKind: "IMAGE", ...image };
}

/** Hanya kepala berkas yang dibaca, jadi video 100 MB tidak memenuhi memori server. */
async function promoteVideo(
	objects: ObjectStorage,
	sourceKey: string,
	{ nama, cuplikan }: z.infer<typeof completeUploadSchema>,
) {
	const metadata = await objects.getPrivateObjectMetadata(sourceKey);
	if (!metadata) fail("BAD_REQUEST", "VIDEO_TIDAK_VALID");
	const head = await (
		objects.getPrivateObjectHeadBytes ?? objects.getPrivateObjectBytes
	)(sourceKey, Math.min(metadata.size, CMS_VIDEO_HEADER_INSPECT_BYTES));
	let video: ReturnType<typeof inspectMp4HeaderBytes>;
	try {
		video = inspectMp4HeaderBytes(head.bytes, metadata.size);
	} catch (error) {
		await objects.deletePrivateObject(sourceKey).catch(() => undefined);
		if (error instanceof UploadedVideoValidationError)
			fail("BAD_REQUEST", error.code);
		throw error;
	}
	const name = randomUUID();
	const poster = cuplikan
		? await storeInlinePhoto(objects, `cms/posters/${name}`, cuplikan)
		: null;
	const privateObjectKey = `cms/videos/${name}.mp4`;
	await objects.copyPrivateObject(
		sourceKey,
		privateObjectKey,
		video.contentType,
	);
	return {
		privateObjectKey,
		mediaKind: "VIDEO",
		contentType: video.contentType,
		sizeBytes: video.sizeBytes,
		durationSeconds: video.durationSeconds,
		name: nama ?? null,
		posterObjectKey: poster?.key ?? null,
		width: poster?.width ?? 0,
		height: poster?.height ?? 0,
	};
}

export async function completeUpload(
	db: Database,
	storage: ObjectStorage | undefined,
	identity: ActiveIdentity,
	input: z.infer<typeof completeUploadSchema>,
) {
	const objects = requirePublicStorage(storage);
	const readIntent = async (tx: DatabaseTransaction, userId: string) => {
		const [intent] = await tx
			.select()
			.from(cmsUploadIntents)
			.where(
				and(
					eq(cmsUploadIntents.id, input.id),
					eq(cmsUploadIntents.uploaderUserId, userId),
				),
			)
			.for("update");
		const now = await databaseNow(tx);
		if (!intent || intent.consumedAt || intent.expiresAt <= now)
			fail("CONFLICT", "UNGGAHAN_KEDALUWARSA");
		return { intent, now };
	};
	// Pemeriksaan berkas berjalan di luar transaksi supaya koneksi database tidak tertahan.
	const { intent } = await editCms(db, identity, (tx, live) =>
		readIntent(tx, live.userId),
	);
	const file = await (intent.contentType === "video/mp4"
		? promoteVideo(objects, intent.temporaryObjectKey, input)
		: promoteImage(objects, intent.temporaryObjectKey, intent.contentType));
	try {
		const media = await editCms(db, identity, async (tx, live) => {
			const { now } = await readIntent(tx, live.userId);
			const [media] = await tx
				.insert(cmsMedia)
				.values({ ...file, uploaderUserId: live.userId, createdAt: now })
				.returning();
			if (!media) throw Error("CMS media insert failed");
			await tx
				.update(cmsUploadIntents)
				.set({ consumedAt: now, resultMediaId: media.id })
				.where(eq(cmsUploadIntents.id, intent.id));
			return media;
		});
		await objects
			.deletePrivateObject(intent.temporaryObjectKey)
			.catch(() => undefined);
		return await presentMedia(storage, media);
	} catch (error) {
		await deleteObjects(objects, mediaKeys(file));
		throw error;
	}
}

type ObjectKey = { bucket: "public" | "private"; key: string };

const mediaKeys = (media: {
	privateObjectKey: string;
	posterObjectKey?: string | null;
}): ObjectKey[] =>
	[media.privateObjectKey, media.posterObjectKey].flatMap((key) =>
		key ? [{ bucket: "private" as const, key }] : [],
	);

async function deleteObjects(objects: ObjectStorage, keys: ObjectKey[]) {
	const outcomes = await Promise.allSettled(
		keys.map(({ bucket, key }) =>
			bucket === "public"
				? objects.deletePublicObject(key)
				: objects.deletePrivateObject(key),
		),
	);
	const failed = outcomes.filter(
		(outcome) => outcome.status === "rejected",
	).length;
	if (failed) console.error("CMS_MEDIA_OBJECTS_LEFT", { failed });
}

/**
 * Barisnya dihapus dalam satu transaksi, berkasnya baru setelah tersimpan. Kemungkinan
 * terburuknya berkas tanpa baris, bukan gambar rusak di galeri.
 */
export async function deleteMedia(
	db: Database,
	storage: ObjectStorage | undefined,
	identity: ActiveIdentity,
	{ ids }: z.infer<typeof deleteMediaSchema>,
) {
	const objects = requirePublicStorage(storage);
	const keys = await editCms(db, identity, async (tx) => {
		// Kunci yang sama dengan penyelarasan salinan publik.
		await tx.execute(
			sql`SELECT pg_advisory_xact_lock(hashtextextended('cms_public_renditions', 0))`,
		);
		const found = await tx
			.select()
			.from(cmsMedia)
			.where(inArray(cmsMedia.id, ids))
			.for("update");
		const usage = await readUsage(tx);
		if (found.some((media) => usage(media.id).length))
			fail("CONFLICT", "MEDIA_DIPAKAI");
		const renditions = await tx
			.delete(cmsPublicRenditions)
			.where(inArray(cmsPublicRenditions.mediaId, ids))
			.returning();
		await tx
			.delete(cmsUploadIntents)
			.where(inArray(cmsUploadIntents.resultMediaId, ids));
		await tx.delete(cmsMedia).where(inArray(cmsMedia.id, ids));
		return [
			...renditions
				.filter((rendition) => !rendition.deletedAt)
				.map((rendition) => ({
					bucket: "public" as const,
					key: rendition.publicObjectKey,
				})),
			...found.flatMap(mediaKeys),
		];
	});
	await deleteObjects(objects, keys);
	return {};
}
