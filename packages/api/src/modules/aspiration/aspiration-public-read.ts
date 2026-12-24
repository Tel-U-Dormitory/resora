import type { Database } from "@resora/db";
import { aspirations } from "@resora/db/schema/aspiration";
import { and, count, desc, eq, gte, sql } from "drizzle-orm";
import type { z } from "zod";
import {
	ASPIRATION_CATEGORIES,
	ASPIRATION_CATEGORY_LABELS,
	type AspirationCategory,
	type aspirationPublicListSchema,
} from "./aspiration.contracts";

export function aspirationPublicTaxonomy() {
	return {
		categories: ASPIRATION_CATEGORIES.map((code) => ({
			code,
			label: ASPIRATION_CATEGORY_LABELS[code],
		})),
	};
}

// FR-ASP-016: only the moderated public text of PUBLISHED items. The original
// body, target, internal notes, status and moderator identities never leave.
export async function listPublishedAspirations(
	db: Database,
	input: z.infer<typeof aspirationPublicListSchema>,
) {
	const filter = and(
		eq(aspirations.publicationStatus, "PUBLISHED"),
		input.category ? eq(aspirations.category, input.category) : undefined,
	);
	const rows = await db
		.select({
			id: aspirations.id,
			category: aspirations.category,
			title: aspirations.publicTitle,
			body: aspirations.publicBody,
			publishedAt: aspirations.publishedAt,
		})
		.from(aspirations)
		.where(filter)
		.orderBy(desc(aspirations.publishedAt), desc(aspirations.id))
		.limit(input.limit)
		.offset(input.offset);
	const [total] = await db
		.select({ value: count() })
		.from(aspirations)
		.where(filter);
	return {
		items: rows.map((row) => {
			const category = row.category as AspirationCategory;
			return {
				id: row.id,
				category,
				categoryLabel: ASPIRATION_CATEGORY_LABELS[category],
				title: row.title,
				body: row.body ?? "",
				publishedAt: row.publishedAt?.toISOString() ?? null,
			};
		}),
		total: total?.value ?? 0,
	};
}

/** Tanggapan terbaru yang sudah diterbitkan. */
export async function readLatestPublishedAspiration(db: Database, since: Date) {
	const [row] = await db
		.select({
			id: aspirations.id,
			body: aspirations.publicBody,
			publishedAt: aspirations.publishedAt,
		})
		.from(aspirations)
		.where(
			and(
				eq(aspirations.publicationStatus, "PUBLISHED"),
				gte(aspirations.publishedAt, since),
			),
		)
		.orderBy(desc(aspirations.publishedAt), desc(aspirations.id))
		.limit(1);
	return row?.publishedAt
		? { id: row.id, body: row.body ?? "", publishedAt: row.publishedAt }
		: null;
}

/** Banyaknya aspirasi yang belum ditinjau; `fresh` yang masuk sejak `since`. */
export async function countUnreviewedAspirations(db: Database, since: Date) {
	const [row] = await db
		.select({
			total: count(),
			fresh: sql<number>`count(*) FILTER (WHERE ${gte(aspirations.submittedAt, since)})::int`,
		})
		.from(aspirations)
		.where(eq(aspirations.status, "MASUK"));
	return row ?? { total: 0, fresh: 0 };
}
