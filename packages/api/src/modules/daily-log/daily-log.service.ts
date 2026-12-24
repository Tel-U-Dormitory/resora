import { randomUUID } from "node:crypto";
import type { ActiveIdentity } from "@resora/auth/sr-access";
import type { Database, DatabaseTransaction } from "@resora/db";
import {
	dailyLogPostComments,
	dailyLogPostLikes,
	dailyLogPostPhotos,
	dailyLogPosts,
} from "@resora/db/schema/daily-log";
import type { ObjectStorage } from "@resora/storage";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import type { z } from "zod";
import { databaseNow } from "../../utils/database";
import { fail } from "../../utils/errors";
import {
	deletePhotos,
	readPhotos,
	type StoredPhoto,
	storeInlinePhoto,
} from "../../utils/inline-photo";
import {
	authorizedTransaction,
	canAccessDailyLog,
	canReactDailyLog,
	canWriteDailyLog,
	findActiveBuildingByCode,
	getUserRoles,
	hasSuperadminPrivilege,
	readBuildingDirectory,
} from "../identity/identity.public";
import type {
	commentPostSchema,
	likePostSchema,
	PostTopic,
	removeCommentSchema,
	savePostSchema,
} from "./daily-log.contracts";

/** Linimasa menampilkan postingan terbaru saja. */
const MAX_POSTS = 300;

/** Milik sendiri; superadmin boleh merapikan semuanya. */
function canRemove(identity: ActiveIdentity, ...owners: string[]) {
	return owners.includes(identity.userId) || hasSuperadminPrivilege(identity);
}

export function listPosts(
	db: Database,
	storage: ObjectStorage | undefined,
	identity: ActiveIdentity,
) {
	return authorizedTransaction(
		db,
		identity.userId,
		canAccessDailyLog,
		async (tx, live) => {
			const posts = await tx
				.select()
				.from(dailyLogPosts)
				.orderBy(desc(dailyLogPosts.createdAt), desc(dailyLogPosts.id))
				.limit(MAX_POSTS);
			if (!posts.length) return [];
			const ids = posts.map((post) => post.id);
			const [photos, likes, comments, directory] = await Promise.all([
				tx
					.select()
					.from(dailyLogPostPhotos)
					.where(inArray(dailyLogPostPhotos.postId, ids))
					.orderBy(asc(dailyLogPostPhotos.position)),
				tx
					.select()
					.from(dailyLogPostLikes)
					.where(inArray(dailyLogPostLikes.postId, ids))
					.orderBy(desc(dailyLogPostLikes.createdAt)),
				tx
					.select()
					.from(dailyLogPostComments)
					.where(inArray(dailyLogPostComments.postId, ids))
					.orderBy(asc(dailyLogPostComments.createdAt)),
				readBuildingDirectory(tx),
			]);
			const people = await getUserRoles(tx, [
				...posts.map((post) => post.authorUserId),
				...likes.map((like) => like.userId),
				...comments.map((comment) => comment.authorUserId),
			]);
			const nameOf = (userId: string) => people.get(userId)?.name ?? "";
			const photosOf = Map.groupBy(photos, (photo) => photo.postId);
			const likesOf = Map.groupBy(likes, (like) => like.postId);
			const commentsOf = Map.groupBy(comments, (comment) => comment.postId);
			return Promise.all(
				posts.map(async (post) => {
					const building = directory.get(post.buildingId ?? "");
					const likers = (likesOf.get(post.id) ?? []).map(
						(like) => like.userId,
					);
					const liked = likers.includes(live.userId);
					return {
						id: post.id,
						teks: post.body,
						topik: post.topic as PostTopic,
						gedung: building?.code ?? null,
						gedungNama: building?.name ?? null,
						foto: await readPhotos(
							storage,
							(photosOf.get(post.id) ?? []).map((photo) => ({
								...photo,
								key: photo.privateObjectKey,
							})),
						),
						dibuatPada: post.createdAt.toISOString(),
						diubahPada: post.editedAt?.toISOString() ?? null,
						penulis: nameOf(post.authorUserId),
						penulisJenis:
							people.get(post.authorUserId)?.actor === "DT"
								? ("DT" as const)
								: ("SR" as const),
						// Namaku selalu di depan.
						suka: [
							...(liked ? [live.userId] : []),
							...likers.filter((userId) => userId !== live.userId),
						].map(nameOf),
						sukaku: liked,
						komentar: (commentsOf.get(post.id) ?? []).map((comment) => ({
							id: comment.id,
							nama: nameOf(comment.authorUserId),
							teks: comment.body,
							waktu: comment.createdAt.toISOString(),
							bolehHapus:
								canReactDailyLog(live) &&
								canRemove(live, comment.authorUserId, post.authorUserId),
						})),
						milikku: post.authorUserId === live.userId,
						bolehTanggapi: canReactDailyLog(live),
						bolehHapus:
							canReactDailyLog(live) && canRemove(live, post.authorUserId),
					};
				}),
			);
		},
	);
}

async function lockPost(tx: DatabaseTransaction, id: string) {
	const [post] = await tx
		.select()
		.from(dailyLogPosts)
		.where(eq(dailyLogPosts.id, id))
		.for("update");
	return post ?? fail("NOT_FOUND", "LAPORAN_TIDAK_ADA");
}

/** Foto lama yang masih dipakai tetap di tempatnya; sisanya diganti foto baru sesuai urutan. */
async function replacePhotos(
	tx: DatabaseTransaction,
	postId: string,
	photos: z.infer<typeof savePostSchema>["foto"],
	uploaded: ReadonlyMap<number, StoredPhoto>,
) {
	const current = await tx
		.select()
		.from(dailyLogPostPhotos)
		.where(eq(dailyLogPostPhotos.postId, postId));
	const kept = new Set(photos.flatMap((photo) => photo.id ?? []));
	if ([...kept].some((id) => !current.some((photo) => photo.id === id)))
		fail("CONFLICT", "LAPORAN_BERUBAH");
	const removed = current.filter((photo) => !kept.has(photo.id));
	if (removed.length)
		await tx.delete(dailyLogPostPhotos).where(
			inArray(
				dailyLogPostPhotos.id,
				removed.map((photo) => photo.id),
			),
		);
	for (const [position, photo] of photos.entries()) {
		const stored = uploaded.get(position);
		if (stored)
			await tx.insert(dailyLogPostPhotos).values({
				postId,
				position,
				privateObjectKey: stored.key,
				width: stored.width,
				height: stored.height,
			});
		else if (photo.id)
			await tx
				.update(dailyLogPostPhotos)
				.set({ position })
				.where(eq(dailyLogPostPhotos.id, photo.id));
	}
	return removed.map((photo) => photo.privateObjectKey);
}

export async function savePost(
	db: Database,
	storage: ObjectStorage | undefined,
	identity: ActiveIdentity,
	input: z.infer<typeof savePostSchema>,
) {
	// Ditolak sebelum fotonya disimpan.
	if (!canWriteDailyLog(identity)) fail("FORBIDDEN", "LAPORAN_BUKAN_HAK");
	const uploaded = new Map<number, StoredPhoto>();
	try {
		for (const [position, photo] of input.foto.entries())
			if (!photo.id)
				uploaded.set(
					position,
					await storeInlinePhoto(
						storage,
						`daily-log/posts/${randomUUID()}`,
						photo.url,
					),
				);
		const { id, removed } = await authorizedTransaction(
			db,
			identity.userId,
			canWriteDailyLog,
			async (tx, live) => {
				const building = input.gedung
					? ((await findActiveBuildingByCode(tx, input.gedung)) ??
						fail("BAD_REQUEST", "GEDUNG_TIDAK_ADA"))
					: null;
				const values = {
					body: input.teks,
					topic: input.topik,
					buildingId: building?.id ?? null,
				};
				const now = await databaseNow(tx);
				let id = input.id;
				if (id) {
					const post = await lockPost(tx, id);
					if (post.authorUserId !== live.userId)
						fail("FORBIDDEN", "LAPORAN_BUKAN_HAK");
					await tx
						.update(dailyLogPosts)
						.set({ ...values, editedAt: now })
						.where(eq(dailyLogPosts.id, id));
				} else {
					id = randomUUID();
					await tx.insert(dailyLogPosts).values({
						...values,
						id,
						authorUserId: live.userId,
						createdAt: now,
					});
				}
				return {
					id,
					removed: await replacePhotos(tx, id, input.foto, uploaded),
				};
			},
			{ write: true },
		);
		await deletePhotos(storage, removed);
		return { id };
	} catch (error) {
		await deletePhotos(
			storage,
			[...uploaded.values()].map((photo) => photo.key),
		);
		throw error;
	}
}

export async function removePost(
	db: Database,
	storage: ObjectStorage | undefined,
	identity: ActiveIdentity,
	id: string,
) {
	const keys = await authorizedTransaction(
		db,
		identity.userId,
		canReactDailyLog,
		async (tx, live) => {
			const post = await lockPost(tx, id);
			if (!canRemove(live, post.authorUserId))
				fail("FORBIDDEN", "LAPORAN_BUKAN_HAK");
			const photos = await tx
				.select({ key: dailyLogPostPhotos.privateObjectKey })
				.from(dailyLogPostPhotos)
				.where(eq(dailyLogPostPhotos.postId, id));
			// Foto, suka, dan komentarnya ikut terhapus.
			await tx.delete(dailyLogPosts).where(eq(dailyLogPosts.id, id));
			return photos.map((photo) => photo.key);
		},
		{ write: true },
	);
	await deletePhotos(storage, keys);
	return {};
}

/** `suka` dikirim eksplisit supaya ketukan ganda tidak saling membatalkan. */
export function likePost(
	db: Database,
	identity: ActiveIdentity,
	{ id, suka }: z.infer<typeof likePostSchema>,
) {
	return authorizedTransaction(
		db,
		identity.userId,
		canReactDailyLog,
		async (tx, live) => {
			await lockPost(tx, id);
			if (suka)
				await tx
					.insert(dailyLogPostLikes)
					.values({ postId: id, userId: live.userId })
					.onConflictDoNothing();
			else
				await tx
					.delete(dailyLogPostLikes)
					.where(
						and(
							eq(dailyLogPostLikes.postId, id),
							eq(dailyLogPostLikes.userId, live.userId),
						),
					);
			return {};
		},
		{ write: true },
	);
}

export function commentPost(
	db: Database,
	identity: ActiveIdentity,
	{ id, teks }: z.infer<typeof commentPostSchema>,
) {
	return authorizedTransaction(
		db,
		identity.userId,
		canReactDailyLog,
		async (tx, live) => {
			await lockPost(tx, id);
			await tx
				.insert(dailyLogPostComments)
				.values({ postId: id, authorUserId: live.userId, body: teks });
			return {};
		},
		{ write: true },
	);
}

/** Penulis postingan juga boleh menghapus komentar di postingannya. */
export function removeComment(
	db: Database,
	identity: ActiveIdentity,
	{ id, komentarId }: z.infer<typeof removeCommentSchema>,
) {
	return authorizedTransaction(
		db,
		identity.userId,
		canReactDailyLog,
		async (tx, live) => {
			const post = await lockPost(tx, id);
			const [comment] = await tx
				.select()
				.from(dailyLogPostComments)
				.where(
					and(
						eq(dailyLogPostComments.id, komentarId),
						eq(dailyLogPostComments.postId, id),
					),
				);
			if (!comment) fail("NOT_FOUND", "LAPORAN_TIDAK_ADA");
			if (!canRemove(live, comment.authorUserId, post.authorUserId))
				fail("FORBIDDEN", "LAPORAN_BUKAN_HAK");
			await tx
				.delete(dailyLogPostComments)
				.where(eq(dailyLogPostComments.id, komentarId));
			return {};
		},
		{ write: true },
	);
}
