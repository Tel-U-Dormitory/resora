// Server-only operations for application composition.
import type { Database } from "@resora/db";
import { broadcasts } from "@resora/db/schema/broadcast";
import { and, desc, eq, gt, gte, isNull, lte } from "drizzle-orm";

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
