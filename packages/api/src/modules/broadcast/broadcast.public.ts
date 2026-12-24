// Server-only operations for application composition.
import type { Database } from "@resora/db";
import { broadcasts } from "@resora/db/schema/broadcast";
import { and, asc, desc, eq, gt, gte, isNull, lte } from "drizzle-orm";

import type { BroadcastChannel } from "./broadcast.contracts";

export { createSystemBroadcast } from "./broadcast.service";

/** Pengumuman sistem terbaru yang masih tayang. */
export async function readLatestSystemNotice(db: Database, since: Date) {
	const now = new Date();
	const [row] = await db
		.select({ id: broadcasts.id, title: broadcasts.title })
		.from(broadcasts)
		.where(
			and(
				eq(broadcasts.channel, "SISTEM"),
				isNull(broadcasts.archivedAt),
				gte(broadcasts.publishedAt, since),
				lte(broadcasts.publishedAt, now),
				gt(broadcasts.expiresAt, now),
			),
		)
		.orderBy(desc(broadcasts.publishedAt), desc(broadcasts.id))
		.limit(1);
	return row ?? null;
}

/** Kabar kedua kanal yang terbit sejak `since` dan masih tayang, terlama dulu. */
export async function listFreshBroadcasts(
	db: Database,
	since: Date,
	now: Date,
) {
	const rows = await db
		.select({
			id: broadcasts.id,
			channel: broadcasts.channel,
			title: broadcasts.title,
			content: broadcasts.content,
			linkUrl: broadcasts.linkUrl,
			createdByUserId: broadcasts.createdByUserId,
			publishedAt: broadcasts.publishedAt,
		})
		.from(broadcasts)
		.where(
			and(
				isNull(broadcasts.archivedAt),
				gte(broadcasts.publishedAt, since),
				lte(broadcasts.publishedAt, now),
				gt(broadcasts.expiresAt, now),
			),
		)
		.orderBy(asc(broadcasts.publishedAt), asc(broadcasts.id));
	return rows.map((row) => ({
		...row,
		channel: row.channel as BroadcastChannel,
	}));
}
