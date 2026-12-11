import type { ActiveIdentity } from "@resora/auth/sr-access";
import type { Database, DatabaseTransaction } from "@resora/db";
import {
	cmsStructuredPageAudits,
	cmsStructuredPages,
} from "@resora/db/schema/cms";
import { TRPCError } from "@trpc/server";
import { and, eq, inArray } from "drizzle-orm";
import type { z } from "zod";
import { databaseNow } from "../../utils/database";
import {
	canManageCms,
	getLiveOperationalIdentity,
	getUserDisplayNames,
} from "../identity/identity.public";
import {
	CMS_STRUCTURED_SECTION_KEYS,
	type CmsStatus,
	type CmsStructuredPageSlug,
	type CmsStructuredSectionKey,
	type cmsSaveStructuredPageSchema,
	type cmsStructuredPageTransitionSchema,
} from "./cms.contracts";

export type StructuredInfoItemDto = {
	title: string;
	text: string | null;
};

export type PublicStructuredSectionDto<
	Key extends CmsStructuredSectionKey = CmsStructuredSectionKey,
> = {
	key: Key;
	intro: string;
	items: StructuredInfoItemDto[];
};

export type PublicStructuredPageDto =
	| {
			slug: "asrama";
			sections: PublicStructuredSectionDto<"dorm-life" | "sr-organization">[];
	  }
	| {
			slug: "senior-resident";
			sections: PublicStructuredSectionDto<"sr-roles">[];
	  };

export const STRUCTURED_PAGE_SECTION_MAP: Record<
	CmsStructuredPageSlug,
	readonly CmsStructuredSectionKey[]
> = {
	asrama: ["dorm-life", "sr-organization"],
	"senior-resident": ["sr-roles"],
};

export const STRUCTURED_SECTION_LABELS: Record<
	CmsStructuredSectionKey,
	{ title: string; pageSlug: CmsStructuredPageSlug }
> = {
	"dorm-life": { title: "Kehidupan Asrama", pageSlug: "asrama" },
	"sr-organization": {
		title: "Organisasi Senior Resident",
		pageSlug: "asrama",
	},
	"sr-roles": { title: "Peran Senior Resident", pageSlug: "senior-resident" },
};

// Exact approved initial content from landing-page-asrama/src/features/site-content/content.ts.
// Imported as DRAFT only with ON CONFLICT DO NOTHING so repeated bootstrap never overwrites edits.
export const DEFAULT_STRUCTURED_PAGES_BOOTSTRAP: ReadonlyArray<{
	sectionKey: CmsStructuredSectionKey;
	intro: string;
	items: ReadonlyArray<StructuredInfoItemDto>;
}> = [
	{
		sectionKey: "dorm-life",
		intro: "Gambaran kehidupan di Asrama Putra dan Putri Telkom University.",
		items: [
			{ title: "Hunian dan fasilitas", text: null },
			{ title: "Kegiatan penghuni", text: null },
			{ title: "Kehidupan bersama", text: null },
		],
	},
	{
		sectionKey: "sr-organization",
		intro: "Organisasi Senior Resident yang mendampingi kehidupan asrama.",
		items: [
			{ title: "Struktur organisasi", text: null },
			{ title: "Departemen", text: null },
			{ title: "Senior Resident per gedung", text: null },
		],
	},
	{
		sectionKey: "sr-roles",
		intro: "Peran dan tanggung jawab Senior Resident di asrama.",
		items: [
			{ title: "Peran Senior Resident", text: null },
			{ title: "Tanggung jawab", text: null },
			{ title: "Batasan dan kewenangan", text: null },
		],
	},
];

export function projectPublicStructuredPage(
	slug: CmsStructuredPageSlug,
	publishedRows: ReadonlyArray<{
		sectionKey: string;
		intro: string;
		items: ReadonlyArray<StructuredInfoItemDto>;
	}>,
): PublicStructuredPageDto | null {
	const allowedKeys = STRUCTURED_PAGE_SECTION_MAP[slug];
	const byKey = new Map(publishedRows.map((row) => [row.sectionKey, row]));
	const sections: PublicStructuredSectionDto[] = [];
	for (const key of allowedKeys) {
		const row = byKey.get(key);
		if (!row) continue;
		sections.push({
			key,
			intro: row.intro,
			items: row.items.map((item) => ({
				title: item.title,
				text: item.text,
			})),
		});
	}
	if (!sections.length) return null;
	if (slug === "asrama") {
		return {
			slug: "asrama",
			sections: sections as PublicStructuredSectionDto<
				"dorm-life" | "sr-organization"
			>[],
		};
	}
	return {
		slug: "senior-resident",
		sections: sections as PublicStructuredSectionDto<"sr-roles">[],
	};
}

function precheck(identity: ActiveIdentity) {
	if (!canManageCms(identity)) {
		throw new TRPCError({ code: "FORBIDDEN", message: "CMS_ACCESS_DENIED" });
	}
}

async function requireLiveEditor(
	tx: DatabaseTransaction,
	identity: ActiveIdentity,
) {
	const live = await getLiveOperationalIdentity(tx, identity.userId);
	if (!live || !canManageCms(live)) {
		throw new TRPCError({ code: "FORBIDDEN", message: "CMS_ACCESS_DENIED" });
	}
	return live;
}

export async function listCmsStructuredPages(
	db: Database,
	identity: ActiveIdentity,
) {
	precheck(identity);
	return db.transaction(async (tx) => {
		await requireLiveEditor(tx, identity);
		const rows = await tx.select().from(cmsStructuredPages);
		const byKey = new Map(rows.map((row) => [row.sectionKey, row]));
		const editorIds = rows.map((row) => row.updatedByUserId);
		const names = editorIds.length
			? await getUserDisplayNames(tx, editorIds)
			: new Map<string, string>();
		const items = CMS_STRUCTURED_SECTION_KEYS.map((sectionKey) => {
			const row = byKey.get(sectionKey);
			const meta = STRUCTURED_SECTION_LABELS[sectionKey];
			return {
				sectionKey,
				label: meta.title,
				pageSlug: meta.pageSlug,
				intro: row?.intro ?? "",
				items: row?.items ?? [],
				status: (row?.status ?? "DRAFT") as CmsStatus,
				version: row?.version ?? 0,
				updatedAt: row?.updatedAt ?? null,
				publishedAt: row?.publishedAt ?? null,
				unpublishedAt: row?.unpublishedAt ?? null,
				updatedByName: row ? (names.get(row.updatedByUserId) ?? null) : null,
			};
		});
		return { items };
	});
}

export async function saveCmsStructuredPage(
	db: Database,
	identity: ActiveIdentity,
	input: z.infer<typeof cmsSaveStructuredPageSchema>,
) {
	precheck(identity);
	return db.transaction(async (tx) => {
		const live = await requireLiveEditor(tx, identity);
		const [existing] = await tx
			.select()
			.from(cmsStructuredPages)
			.where(eq(cmsStructuredPages.sectionKey, input.sectionKey))
			.for("update");
		const now = await databaseNow(tx);

		if (!existing) {
			if (input.expectedVersion !== 0) {
				throw new TRPCError({
					code: "CONFLICT",
					message: "CMS_VERSION_CONFLICT",
				});
			}
			await tx.insert(cmsStructuredPages).values({
				sectionKey: input.sectionKey,
				intro: input.intro,
				items: input.items,
				status: "DRAFT",
				version: 1,
				updatedByUserId: live.userId,
				createdAt: now,
				updatedAt: now,
			});
			await tx.insert(cmsStructuredPageAudits).values({
				sectionKey: input.sectionKey,
				actorUserId: live.userId,
				action: "CREATED",
				beforeState: null,
				afterState: {
					introLength: input.intro.length,
					itemCount: input.items.length,
					status: "DRAFT",
				},
				createdAt: now,
			});
			return { sectionKey: input.sectionKey, version: 1 };
		}

		if (existing.version !== input.expectedVersion) {
			throw new TRPCError({
				code: "CONFLICT",
				message: "CMS_VERSION_CONFLICT",
			});
		}
		const nextVersion = existing.version + 1;
		await tx
			.update(cmsStructuredPages)
			.set({
				intro: input.intro,
				items: input.items,
				version: nextVersion,
				updatedByUserId: live.userId,
				updatedAt: now,
			})
			.where(eq(cmsStructuredPages.sectionKey, input.sectionKey));
		await tx.insert(cmsStructuredPageAudits).values({
			sectionKey: input.sectionKey,
			actorUserId: live.userId,
			action: "UPDATED",
			beforeState: {
				introLength: existing.intro.length,
				itemCount: existing.items.length,
				status: existing.status,
			},
			afterState: {
				introLength: input.intro.length,
				itemCount: input.items.length,
				status: existing.status,
			},
			createdAt: now,
		});
		return { sectionKey: input.sectionKey, version: nextVersion };
	});
}

export async function publishCmsStructuredPage(
	db: Database,
	identity: ActiveIdentity,
	input: z.infer<typeof cmsStructuredPageTransitionSchema>,
) {
	precheck(identity);
	return db.transaction(async (tx) => {
		const live = await requireLiveEditor(tx, identity);
		const [existing] = await tx
			.select()
			.from(cmsStructuredPages)
			.where(eq(cmsStructuredPages.sectionKey, input.sectionKey))
			.for("update");
		if (!existing) {
			throw new TRPCError({
				code: "NOT_FOUND",
				message: "CMS_CONTENT_NOT_FOUND",
			});
		}
		if (existing.version !== input.expectedVersion) {
			throw new TRPCError({
				code: "CONFLICT",
				message: "CMS_VERSION_CONFLICT",
			});
		}
		if (existing.status === "PUBLISHED") {
			throw new TRPCError({
				code: "BAD_REQUEST",
				message: "CMS_TRANSITION_INVALID",
			});
		}
		const now = await databaseNow(tx);
		const nextVersion = existing.version + 1;
		await tx
			.update(cmsStructuredPages)
			.set({
				status: "PUBLISHED",
				publishedAt: now,
				publishedByUserId: live.userId,
				firstPublishedAt: existing.firstPublishedAt ?? now,
				updatedByUserId: live.userId,
				updatedAt: now,
				version: nextVersion,
			})
			.where(eq(cmsStructuredPages.sectionKey, input.sectionKey));
		await tx.insert(cmsStructuredPageAudits).values({
			sectionKey: input.sectionKey,
			actorUserId: live.userId,
			action: "PUBLISHED",
			beforeState: { status: existing.status },
			afterState: { status: "PUBLISHED" },
			createdAt: now,
		});
		return { sectionKey: input.sectionKey, version: nextVersion };
	});
}

export async function unpublishCmsStructuredPage(
	db: Database,
	identity: ActiveIdentity,
	input: z.infer<typeof cmsStructuredPageTransitionSchema>,
) {
	precheck(identity);
	return db.transaction(async (tx) => {
		const live = await requireLiveEditor(tx, identity);
		const [existing] = await tx
			.select()
			.from(cmsStructuredPages)
			.where(eq(cmsStructuredPages.sectionKey, input.sectionKey))
			.for("update");
		if (!existing) {
			throw new TRPCError({
				code: "NOT_FOUND",
				message: "CMS_CONTENT_NOT_FOUND",
			});
		}
		if (existing.version !== input.expectedVersion) {
			throw new TRPCError({
				code: "CONFLICT",
				message: "CMS_VERSION_CONFLICT",
			});
		}
		if (existing.status !== "PUBLISHED") {
			throw new TRPCError({
				code: "BAD_REQUEST",
				message: "CMS_TRANSITION_INVALID",
			});
		}
		const now = await databaseNow(tx);
		const nextVersion = existing.version + 1;
		await tx
			.update(cmsStructuredPages)
			.set({
				status: "UNPUBLISHED",
				unpublishedAt: now,
				updatedByUserId: live.userId,
				updatedAt: now,
				version: nextVersion,
			})
			.where(eq(cmsStructuredPages.sectionKey, input.sectionKey));
		await tx.insert(cmsStructuredPageAudits).values({
			sectionKey: input.sectionKey,
			actorUserId: live.userId,
			action: "UNPUBLISHED",
			beforeState: { status: "PUBLISHED" },
			afterState: { status: "UNPUBLISHED" },
			createdAt: now,
		});
		return { sectionKey: input.sectionKey, version: nextVersion };
	});
}

export async function getPublishedStructuredPage(
	db: Database,
	slug: CmsStructuredPageSlug,
): Promise<PublicStructuredPageDto | null> {
	const allowedKeys = [...STRUCTURED_PAGE_SECTION_MAP[slug]];
	const rows = await db
		.select({
			sectionKey: cmsStructuredPages.sectionKey,
			intro: cmsStructuredPages.intro,
			items: cmsStructuredPages.items,
		})
		.from(cmsStructuredPages)
		.where(
			and(
				inArray(cmsStructuredPages.sectionKey, allowedKeys),
				eq(cmsStructuredPages.status, "PUBLISHED"),
			),
		);
	return projectPublicStructuredPage(slug, rows);
}

// Idempotent bootstrap preserving approved landing text/order as DRAFT only.
// Never overwrites existing editor edits; never executed automatically on active DBs.
export async function bootstrapCmsStructuredPages(
	db: Database,
	actorUserId: string,
) {
	return db.transaction(async (tx) => {
		const now = await databaseNow(tx);
		let inserted = 0;
		let skipped = 0;
		for (const seed of DEFAULT_STRUCTURED_PAGES_BOOTSTRAP) {
			const rows = await tx
				.insert(cmsStructuredPages)
				.values({
					sectionKey: seed.sectionKey,
					intro: seed.intro,
					items: [...seed.items],
					status: "DRAFT",
					version: 1,
					updatedByUserId: actorUserId,
					createdAt: now,
					updatedAt: now,
				})
				.onConflictDoNothing({ target: cmsStructuredPages.sectionKey })
				.returning({ sectionKey: cmsStructuredPages.sectionKey });
			if (rows.length) {
				inserted++;
				await tx.insert(cmsStructuredPageAudits).values({
					sectionKey: seed.sectionKey,
					actorUserId,
					action: "BOOTSTRAPPED",
					beforeState: null,
					afterState: {
						introLength: seed.intro.length,
						itemCount: seed.items.length,
						status: "DRAFT",
					},
					createdAt: now,
				});
			} else {
				skipped++;
			}
		}
		return { inserted, skipped };
	});
}
