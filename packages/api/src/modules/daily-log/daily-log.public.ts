// Bacaan untuk modul lain; pemanggil memeriksa haknya sendiri.
import type { Database } from "@resora/db";
import {
	dailyLogPostLikes,
	dailyLogPostPhotos,
	dailyLogPosts,
} from "@resora/db/schema/daily-log";
import type { ObjectStorage } from "@resora/storage";
import {
	and,
	asc,
	count,
	desc,
	eq,
	exists,
	gte,
	inArray,
	lt,
	ne,
	not,
} from "drizzle-orm";
import { photoUrl } from "../../utils/inline-photo";
import { getUserRoles } from "../identity/identity.public";

/** Jumlah postingan pada satu rentang dan beberapa yang terbaru, masing-masing dengan foto pertamanya. */
export async function readRecentPosts(
	db: Database,
	storage: ObjectStorage | undefined,
	{ from, until, limit }: { from: Date; until: Date; limit: number },
) {
	const within = and(
		gte(dailyLogPosts.createdAt, from),
		lt(dailyLogPosts.createdAt, until),
	);
	const [[total], posts] = await Promise.all([
		db.select({ total: count() }).from(dailyLogPosts).where(within),
		db
			.select()
			.from(dailyLogPosts)
			.where(within)
			.orderBy(desc(dailyLogPosts.createdAt), desc(dailyLogPosts.id))
			.limit(limit),
	]);
	const [people, photos] = await Promise.all([
		getUserRoles(
			db,
			posts.map((post) => post.authorUserId),
		),
		posts.length
			? db
					.selectDistinctOn([dailyLogPostPhotos.postId])
					.from(dailyLogPostPhotos)
					.where(
						inArray(
							dailyLogPostPhotos.postId,
							posts.map((post) => post.id),
						),
					)
					.orderBy(dailyLogPostPhotos.postId, asc(dailyLogPostPhotos.position))
			: [],
	]);
	const photoOf = new Map(
		photos.map((photo) => [photo.postId, photo.privateObjectKey]),
	);
	return {
		total: total?.total ?? 0,
		posts: await Promise.all(
			posts.map(async (post) => {
				const key = photoOf.get(post.id);
				return {
					id: post.id,
					body: post.body,
					author: people.get(post.authorUserId)?.name ?? "",
					createdAt: post.createdAt,
					photo: key ? await photoUrl(storage, key) : null,
				};
			}),
		),
	};
}

/** Postingan orang lain yang paling banyak disukai dan belum disukai pengguna. */
export async function readTrendingPost(
	db: Database,
	userId: string,
	since: Date,
	minimumLikes: number,
) {
	const likes = count(dailyLogPostLikes.userId);
	const ownLike = db
		.select({ postId: dailyLogPostLikes.postId })
		.from(dailyLogPostLikes)
		.where(
			and(
				eq(dailyLogPostLikes.postId, dailyLogPosts.id),
				eq(dailyLogPostLikes.userId, userId),
			),
		);
	const [post] = await db
		.select({
			id: dailyLogPosts.id,
			authorUserId: dailyLogPosts.authorUserId,
			likes,
		})
		.from(dailyLogPosts)
		.innerJoin(
			dailyLogPostLikes,
			eq(dailyLogPostLikes.postId, dailyLogPosts.id),
		)
		.where(
			and(
				gte(dailyLogPosts.createdAt, since),
				ne(dailyLogPosts.authorUserId, userId),
				not(exists(ownLike)),
			),
		)
		.groupBy(dailyLogPosts.id)
		.having(gte(likes, minimumLikes))
		.orderBy(desc(likes), desc(dailyLogPosts.createdAt))
		.limit(1);
	if (!post) return null;
	const author = (await getUserRoles(db, [post.authorUserId])).get(
		post.authorUserId,
	);
	return { id: post.id, likes: post.likes, author: author?.name ?? "" };
}
