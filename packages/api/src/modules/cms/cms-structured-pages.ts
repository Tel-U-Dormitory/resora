import type { ActiveIdentity } from "@resora/auth/sr-access";
import type { Database } from "@resora/db";
import {
	cmsStructuredPageAudits,
	cmsStructuredPages,
} from "@resora/db/schema/cms";
import { and, eq, inArray } from "drizzle-orm";
import { databaseNow } from "../../utils/database";
import { fail } from "../../utils/errors";
import type {
	CmsStructuredPageSlug,
	CmsStructuredSectionKey,
	SaveInformation,
} from "./cms.contracts";
import {
	editCms,
	editorStamp,
	publicationChange,
	readCms,
	STATUS_ON_SCREEN,
} from "./cms-editor";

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

const SECTIONS = {
	kehidupan: "dorm-life",
	organisasi: "sr-organization",
	peran: "sr-roles",
} as const satisfies Record<SaveInformation["nama"], CmsStructuredSectionKey>;

export function readInformation(db: Database, identity: ActiveIdentity) {
	return readCms(db, identity, async (tx) => {
		const rows = await tx.select().from(cmsStructuredPages);
		const stamp = await editorStamp(tx, rows);
		const read = (name: keyof typeof SECTIONS) => {
			const row = rows.find((item) => item.sectionKey === SECTIONS[name]);
			return {
				intro: row?.intro ?? "",
				kartu: (row?.items ?? []).map((item) => ({
					judul: item.title,
					teks: item.text ?? "",
				})),
				status: STATUS_ON_SCREEN[row?.status ?? "DRAFT"],
				diubah: row ? stamp(row) : null,
			};
		};
		return {
			kehidupan: read("kehidupan"),
			organisasi: read("organisasi"),
			peran: read("peran"),
		};
	});
}

export function saveInformation(
	db: Database,
	identity: ActiveIdentity,
	{ nama, isi, status }: SaveInformation,
) {
	return editCms(db, identity, async (tx, live) => {
		const sectionKey = SECTIONS[nama];
		const [page] = await tx
			.select()
			.from(cmsStructuredPages)
			.where(eq(cmsStructuredPages.sectionKey, sectionKey))
			.for("update");
		const now = await databaseNow(tx);
		const change = publicationChange(page, status, live.userId, now);
		const nextStatus = change.status ?? page?.status ?? "DRAFT";
		if (
			nextStatus === "PUBLISHED" &&
			(!isi.intro || isi.kartu.some((card) => !card.judul))
		)
			fail("BAD_REQUEST", "INFORMASI_BELUM_LENGKAP");
		const values = {
			...change,
			intro: isi.intro,
			items: isi.kartu.map((card) => ({
				title: card.judul,
				text: card.teks || null,
			})),
			version: (page?.version ?? 0) + 1,
			updatedByUserId: live.userId,
			updatedAt: now,
		};
		await tx
			.insert(cmsStructuredPages)
			.values({ sectionKey, createdAt: now, ...values })
			.onConflictDoUpdate({
				target: cmsStructuredPages.sectionKey,
				set: values,
			});
		await tx.insert(cmsStructuredPageAudits).values({
			sectionKey,
			actorUserId: live.userId,
			action: change.action ?? (page ? "UPDATED" : "CREATED"),
			beforeState: page
				? { status: page.status, itemCount: page.items.length }
				: null,
			afterState: { status: nextStatus, itemCount: isi.kartu.length },
			createdAt: now,
		});
		return {};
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
