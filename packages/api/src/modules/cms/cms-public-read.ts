import type { Database } from "@resora/db";
import {
	cmsContentMedia,
	cmsContents,
	cmsMedia,
	cmsPublicRenditions,
} from "@resora/db/schema/cms";
import type { ObjectStorage } from "@resora/storage";
import { and, asc, count, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import type { z } from "zod";
import {
	CMS_CATEGORIES,
	CMS_CATEGORY_LABELS,
	CMS_SECTION_LABELS,
	CMS_SECTIONS,
	type CmsCategory,
	type CmsSection,
	type cmsPublicListSchema,
} from "./cms.contracts";
import { publicCmsSummary } from "./cms-public-summary";

// Public delivery for the separately hosted landing page (FR-WEB-007/009/010/011/
// 016/017/018). Only PUBLISHED content and active public renditions are exposed;
// no editor identity, internal IDs of users, drafts or private object keys.

export type PublicCmsImage = {
	url: string;
	alt: string;
	width: number;
	height: number;
};

async function publicImages(
	db: Database,
	storage: ObjectStorage | undefined,
	contentIds: string[],
) {
	const result = new Map<string, PublicCmsImage[]>();
	if (!storage || !contentIds.length) return result;
	const rows = await db
		.select({
			contentId: cmsContentMedia.contentId,
			altText: cmsContentMedia.altText,
			publicObjectKey: cmsPublicRenditions.publicObjectKey,
			width: cmsMedia.width,
			height: cmsMedia.height,
		})
		.from(cmsContentMedia)
		.innerJoin(cmsMedia, eq(cmsMedia.id, cmsContentMedia.mediaId))
		.innerJoin(
			cmsPublicRenditions,
			and(
				eq(cmsPublicRenditions.mediaId, cmsContentMedia.mediaId),
				isNull(cmsPublicRenditions.retiredAt),
			),
		)
		.where(inArray(cmsContentMedia.contentId, contentIds))
		.orderBy(asc(cmsContentMedia.contentId), asc(cmsContentMedia.position));
	for (const row of rows) {
		const list = result.get(row.contentId) ?? [];
		list.push({
			url: storage.getPublicObjectUrl(row.publicObjectKey),
			alt: row.altText,
			width: row.width,
			height: row.height,
		});
		result.set(row.contentId, list);
	}
	return result;
}

const summaryFields = {
	id: cmsContents.id,
	slug: cmsContents.slug,
	section: cmsContents.section,
	category: cmsContents.category,
	title: cmsContents.title,
	summary: cmsContents.summary,
	// Only fetch fallback text for notices that actually need it. Article lists
	// still omit body from the DTO and avoid reading every full article.
	announcementBody: sql<
		string | null
	>`CASE WHEN ${cmsContents.section} = 'ARTIKEL' AND ${cmsContents.category} = 'PENGUMUMAN' AND ${cmsContents.summary} IS NULL THEN ${cmsContents.body} ELSE NULL END`,
	publishedAt: cmsContents.publishedAt,
	firstPublishedAt: cmsContents.firstPublishedAt,
	updatedAt: cmsContents.updatedAt,
};

type SummaryRow = {
	id: string;
	slug: string;
	section: string;
	category: string | null;
	title: string;
	summary: string | null;
	announcementBody: string | null;
	publishedAt: Date | null;
	firstPublishedAt: Date | null;
	updatedAt: Date;
};

function present(row: SummaryRow, images: PublicCmsImage[]) {
	return {
		slug: row.slug,
		section: row.section as CmsSection,
		category: row.category as CmsCategory | null,
		title: row.title,
		summary: publicCmsSummary(row),
		coverImage: images[0] ?? null,
		publishedAt:
			(row.firstPublishedAt ?? row.publishedAt)?.toISOString() ?? null,
		updatedAt: row.updatedAt.toISOString(),
	};
}

export async function listPublishedCmsContents(
	db: Database,
	storage: ObjectStorage | undefined,
	input: z.infer<typeof cmsPublicListSchema>,
) {
	const filter = and(
		eq(cmsContents.status, "PUBLISHED"),
		input.section
			? eq(cmsContents.section, input.section)
			: inArray(cmsContents.section, [...CMS_SECTIONS]),
		input.category ? eq(cmsContents.category, input.category) : undefined,
		input.categories
			? inArray(cmsContents.category, input.categories)
			: undefined,
	);
	const rows = await db
		.select(summaryFields)
		.from(cmsContents)
		.where(filter)
		.orderBy(desc(cmsContents.firstPublishedAt), desc(cmsContents.id))
		.limit(input.pageSize)
		.offset((input.page - 1) * input.pageSize);
	const [total] = await db
		.select({ value: count() })
		.from(cmsContents)
		.where(filter);
	const images = await publicImages(
		db,
		storage,
		rows.map((row) => row.id),
	);
	return {
		items: rows.map((row) => present(row, images.get(row.id) ?? [])),
		page: input.page,
		pageSize: input.pageSize,
		total: total?.value ?? 0,
	};
}

export async function getPublishedCmsContent(
	db: Database,
	storage: ObjectStorage | undefined,
	slug: string,
) {
	const [row] = await db
		.select({ ...summaryFields, body: cmsContents.body })
		.from(cmsContents)
		.where(
			and(
				eq(cmsContents.slug, slug),
				eq(cmsContents.status, "PUBLISHED"),
				inArray(cmsContents.section, [...CMS_SECTIONS]),
			),
		);
	if (!row) return null;
	const images = (await publicImages(db, storage, [row.id])).get(row.id) ?? [];
	return { ...present(row, images), body: row.body, images };
}

export function cmsPublicTaxonomy() {
	return {
		sections: CMS_SECTIONS.map((code) => ({
			code,
			label: CMS_SECTION_LABELS[code],
		})),
		categories: CMS_CATEGORIES.map((code) => ({
			code,
			label: CMS_CATEGORY_LABELS[code],
		})),
	};
}
