import type { ActiveIdentity } from "@resora/auth/sr-access";
import type { Database, DatabaseTransaction } from "@resora/db";
import {
	cmsBuildingMetadata,
	cmsBuildingMetadataAudits,
} from "@resora/db/schema/cms";
import { TRPCError } from "@trpc/server";
import { eq } from "drizzle-orm";
import type { z } from "zod";
import { databaseNow } from "../../utils/database";
import {
	canManageCms,
	getActiveBuildings,
	getDormitoryClassification,
	getLiveOperationalIdentity,
	getPublicCurrentSrRoster,
	getUserDisplayNames,
	type PublicCurrentSrRosterItem,
	toPublicBuildingSlug,
} from "../identity/identity.public";
import type {
	cmsPublicSeniorResidentQuerySchema,
	cmsUpsertBuildingMetadataSchema,
} from "./cms.contracts";

export type PublicBuildingDto = {
	slug: string;
	name: string;
	campusCode: string | null;
	officialName: string | null;
	group: "Putra" | "Putri" | null;
	sortOrder: number;
};

export type PublicSeniorResidentDto = {
	slug: string;
	name: string;
	role: string;
	buildingSlug: string;
	buildingName: string;
	periodLabel: string;
};

export type BuildingMetadataRecord = {
	buildingId: string;
	campusCode: string | null;
	officialName: string | null;
	sortOrder: number;
	version: number;
	updatedByUserId: string;
	updatedAt: Date;
};

// Approved 18-building catalog metadata for idempotent bootstrap (P03).
// Never applied automatically to an active database; never overwrites editor edits.
export const DEFAULT_BUILDING_CATALOG_BOOTSTRAP: ReadonlyArray<{
	code: string;
	campusCode: string;
	officialName: string;
	sortOrder: number;
}> = [
	{ code: "A", campusCode: "B01", officialName: "Dana", sortOrder: 0 },
	{ code: "B", campusCode: "B02", officialName: "Dona", sortOrder: 1 },
	{ code: "C", campusCode: "B03", officialName: "Enggano", sortOrder: 2 },
	{ code: "D", campusCode: "B04", officialName: "Enu", sortOrder: 3 },
	{ code: "E", campusCode: "B05", officialName: "Fani", sortOrder: 4 },
	{ code: "F", campusCode: "B06", officialName: "Fanildo", sortOrder: 5 },
	{ code: "1", campusCode: "A01", officialName: "Laag", sortOrder: 6 },
	{ code: "2", campusCode: "A02", officialName: "Larat", sortOrder: 7 },
	{ code: "3", campusCode: "A03", officialName: "Leti", sortOrder: 8 },
	{ code: "4", campusCode: "A04", officialName: "Liki", sortOrder: 9 },
	{ code: "5", campusCode: "A05", officialName: "Lingian", sortOrder: 10 },
	{ code: "6", campusCode: "A06", officialName: "Liran", sortOrder: 11 },
	{ code: "7", campusCode: "A07", officialName: "Sambit", sortOrder: 12 },
	{ code: "8", campusCode: "A08", officialName: "Sebetul", sortOrder: 13 },
	{ code: "9", campusCode: "A09", officialName: "Sekatung", sortOrder: 14 },
	{ code: "10", campusCode: "A10", officialName: "Sekel", sortOrder: 15 },
	{ code: "11", campusCode: "A11", officialName: "Sebelas", sortOrder: 16 },
	{ code: "12", campusCode: "A12", officialName: "Duabelas", sortOrder: 17 },
];

export function mapBuildingGroup(code: string): "Putra" | "Putri" | null {
	const classification = getDormitoryClassification(code);
	if (classification === "male") return "Putra";
	if (classification === "female") return "Putri";
	return null;
}

export function projectPublicBuildings(
	activeBuildings: ReadonlyArray<{ id: string; code: string; name: string }>,
	metadataByBuildingId: ReadonlyMap<
		string,
		Pick<BuildingMetadataRecord, "campusCode" | "officialName" | "sortOrder">
	>,
): PublicBuildingDto[] {
	return activeBuildings
		.map((building, index) => {
			const meta = metadataByBuildingId.get(building.id);
			return {
				slug: toPublicBuildingSlug(building.code),
				name: building.name.trim(),
				campusCode: meta?.campusCode ?? null,
				officialName: meta?.officialName ?? null,
				group: mapBuildingGroup(building.code),
				sortOrder: meta ? meta.sortOrder : 1000 + index,
			};
		})
		.sort((a, b) => a.sortOrder - b.sortOrder || a.slug.localeCompare(b.slug));
}

export function projectPublicSeniorResidents(
	rosterItems: readonly PublicCurrentSrRosterItem[],
	buildingOrderBySlug: ReadonlyMap<string, number>,
	buildingFilter?: string,
): PublicSeniorResidentDto[] {
	const filtered = buildingFilter
		? rosterItems.filter((item) => item.buildingSlug === buildingFilter)
		: rosterItems;
	return [...filtered]
		.sort((a, b) => {
			const orderA =
				buildingOrderBySlug.get(a.buildingSlug) ?? Number.MAX_SAFE_INTEGER;
			const orderB =
				buildingOrderBySlug.get(b.buildingSlug) ?? Number.MAX_SAFE_INTEGER;
			return (
				orderA - orderB ||
				a.name.localeCompare(b.name, "id") ||
				a.slug.localeCompare(b.slug)
			);
		})
		.map((item) => ({
			slug: item.slug,
			name: item.name,
			role: item.role,
			buildingSlug: item.buildingSlug,
			buildingName: item.buildingName,
			periodLabel: item.periodLabel,
		}));
}

function precheckEditor(identity: ActiveIdentity) {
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

async function readBuildingMetadataMap(db: Database | DatabaseTransaction) {
	const rows = await db.select().from(cmsBuildingMetadata);
	return new Map<string, BuildingMetadataRecord>(
		rows.map((row) => [row.buildingId, row]),
	);
}

export async function listPublicBuildings(db: Database) {
	const [activeBuildings, metadataMap] = await Promise.all([
		getActiveBuildings(db),
		readBuildingMetadataMap(db),
	]);
	return {
		items: projectPublicBuildings(activeBuildings, metadataMap),
	};
}

export async function listPublicSeniorResidents(
	db: Database,
	input: z.infer<typeof cmsPublicSeniorResidentQuerySchema>,
) {
	const [activeBuildings, metadataMap, roster] = await Promise.all([
		getActiveBuildings(db),
		readBuildingMetadataMap(db),
		getPublicCurrentSrRoster(db),
	]);
	const buildings = projectPublicBuildings(activeBuildings, metadataMap);
	const buildingOrderBySlug = new Map(
		buildings.map((building, index) => [building.slug, index]),
	);
	return {
		items: projectPublicSeniorResidents(
			roster.items,
			buildingOrderBySlug,
			input.building,
		),
	};
}

export async function listCmsBuildingMetadata(
	db: Database,
	identity: ActiveIdentity,
) {
	precheckEditor(identity);
	return db.transaction(async (tx) => {
		await requireLiveEditor(tx, identity);
		const [activeBuildings, metadataMap] = await Promise.all([
			getActiveBuildings(tx),
			readBuildingMetadataMap(tx),
		]);
		const editorIds = [...metadataMap.values()].map(
			(item) => item.updatedByUserId,
		);
		const names = editorIds.length
			? await getUserDisplayNames(tx, editorIds)
			: new Map<string, string>();
		const items = activeBuildings
			.map((building, index) => {
				const meta = metadataMap.get(building.id);
				return {
					buildingId: building.id,
					code: building.code,
					slug: toPublicBuildingSlug(building.code),
					name: building.name,
					group: mapBuildingGroup(building.code),
					campusCode: meta?.campusCode ?? null,
					officialName: meta?.officialName ?? null,
					sortOrder: meta ? meta.sortOrder : 1000 + index,
					hasMetadata: Boolean(meta),
					version: meta?.version ?? 0,
					updatedAt: meta?.updatedAt ?? null,
					updatedByName: meta
						? (names.get(meta.updatedByUserId) ?? null)
						: null,
				};
			})
			.sort(
				(a, b) => a.sortOrder - b.sortOrder || a.slug.localeCompare(b.slug),
			);
		return { items };
	});
}

export async function upsertCmsBuildingMetadata(
	db: Database,
	identity: ActiveIdentity,
	input: z.infer<typeof cmsUpsertBuildingMetadataSchema>,
) {
	precheckEditor(identity);
	return db.transaction(async (tx) => {
		const live = await requireLiveEditor(tx, identity);
		const activeBuildings = await getActiveBuildings(tx);
		const active = activeBuildings.find((item) => item.id === input.buildingId);
		if (!active) {
			throw new TRPCError({
				code: "NOT_FOUND",
				message: "CMS_CONTENT_NOT_FOUND",
			});
		}
		const [existing] = await tx
			.select()
			.from(cmsBuildingMetadata)
			.where(eq(cmsBuildingMetadata.buildingId, input.buildingId))
			.for("update");
		const now = await databaseNow(tx);
		if (!existing) {
			if (input.expectedVersion !== 0) {
				throw new TRPCError({
					code: "CONFLICT",
					message: "CMS_VERSION_CONFLICT",
				});
			}
			await tx.insert(cmsBuildingMetadata).values({
				buildingId: input.buildingId,
				campusCode: input.campusCode,
				officialName: input.officialName,
				sortOrder: input.sortOrder,
				version: 1,
				updatedByUserId: live.userId,
				updatedAt: now,
			});
			await tx.insert(cmsBuildingMetadataAudits).values({
				buildingId: input.buildingId,
				actorUserId: live.userId,
				action: "CREATED",
				beforeState: null,
				afterState: {
					campusCode: input.campusCode,
					officialName: input.officialName,
					sortOrder: input.sortOrder,
				},
				createdAt: now,
			});
			return { buildingId: input.buildingId, version: 1 };
		}
		if (existing.version !== input.expectedVersion) {
			throw new TRPCError({
				code: "CONFLICT",
				message: "CMS_VERSION_CONFLICT",
			});
		}
		const nextVersion = existing.version + 1;
		await tx
			.update(cmsBuildingMetadata)
			.set({
				campusCode: input.campusCode,
				officialName: input.officialName,
				sortOrder: input.sortOrder,
				version: nextVersion,
				updatedByUserId: live.userId,
				updatedAt: now,
			})
			.where(eq(cmsBuildingMetadata.buildingId, input.buildingId));
		await tx.insert(cmsBuildingMetadataAudits).values({
			buildingId: input.buildingId,
			actorUserId: live.userId,
			action: "UPDATED",
			beforeState: {
				campusCode: existing.campusCode,
				officialName: existing.officialName,
				sortOrder: existing.sortOrder,
			},
			afterState: {
				campusCode: input.campusCode,
				officialName: input.officialName,
				sortOrder: input.sortOrder,
			},
			createdAt: now,
		});
		return { buildingId: input.buildingId, version: nextVersion };
	});
}

export async function previewCmsSeniorResidents(
	db: Database,
	identity: ActiveIdentity,
) {
	precheckEditor(identity);
	return db.transaction(async (tx) => {
		await requireLiveEditor(tx, identity);
		const [activeBuildings, metadataMap, roster] = await Promise.all([
			getActiveBuildings(tx),
			readBuildingMetadataMap(tx),
			getPublicCurrentSrRoster(tx),
		]);
		const buildings = projectPublicBuildings(activeBuildings, metadataMap);
		const buildingOrderBySlug = new Map(
			buildings.map((building, index) => [building.slug, index]),
		);
		return {
			periodLabel: roster.periodLabel,
			overlappingPeriodCount: roster.overlappingPeriodCount,
			buildings: buildings.map(({ slug, name }) => ({ slug, name })),
			items: projectPublicSeniorResidents(roster.items, buildingOrderBySlug),
		};
	});
}

// Idempotent bootstrap for the approved 18-building catalog metadata.
// Matches active Identity buildings by code and inserts missing rows only
// (ON CONFLICT DO NOTHING), preserving any existing editor edits.
export async function bootstrapCmsBuildingMetadata(
	db: Database,
	actorUserId: string,
) {
	return db.transaction(async (tx) => {
		const activeBuildings = await getActiveBuildings(tx);
		const byCode = new Map(
			activeBuildings.map((building) => [building.code, building]),
		);
		const now = await databaseNow(tx);
		let inserted = 0;
		let skipped = 0;
		let unmatched = 0;
		for (const seed of DEFAULT_BUILDING_CATALOG_BOOTSTRAP) {
			const building = byCode.get(seed.code);
			if (!building) {
				unmatched++;
				continue;
			}
			const rows = await tx
				.insert(cmsBuildingMetadata)
				.values({
					buildingId: building.id,
					campusCode: seed.campusCode,
					officialName: seed.officialName,
					sortOrder: seed.sortOrder,
					version: 1,
					updatedByUserId: actorUserId,
					updatedAt: now,
				})
				.onConflictDoNothing({ target: cmsBuildingMetadata.buildingId })
				.returning({ buildingId: cmsBuildingMetadata.buildingId });
			if (rows.length) {
				inserted++;
				await tx.insert(cmsBuildingMetadataAudits).values({
					buildingId: building.id,
					actorUserId,
					action: "BOOTSTRAPPED",
					beforeState: null,
					afterState: {
						campusCode: seed.campusCode,
						officialName: seed.officialName,
						sortOrder: seed.sortOrder,
					},
					createdAt: now,
				});
			} else {
				skipped++;
			}
		}
		return { inserted, skipped, unmatched };
	});
}
