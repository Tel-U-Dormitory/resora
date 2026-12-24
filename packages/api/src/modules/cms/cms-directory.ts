import type { ActiveIdentity } from "@resora/auth/sr-access";
import type { Database, DatabaseTransaction } from "@resora/db";
import {
	cmsBuildingMetadata,
	cmsBuildingMetadataAudits,
} from "@resora/db/schema/cms";
import type { z } from "zod";
import { databaseNow } from "../../utils/database";
import { fail } from "../../utils/errors";
import {
	getActiveBuildings,
	getDormitoryClassification,
	getPublicCurrentSrRoster,
	type PublicCurrentSrRosterItem,
	toPublicBuildingSlug,
} from "../identity/identity.public";
import type {
	cmsPublicSeniorResidentQuerySchema,
	saveBuildingsSchema,
} from "./cms.contracts";
import { editCms, readCms } from "./cms-editor";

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

export function readBuildings(db: Database, identity: ActiveIdentity) {
	return readCms(db, identity, async (tx) => {
		const [buildings, metadata] = await Promise.all([
			getActiveBuildings(tx),
			readBuildingMetadataMap(tx),
		]);
		return buildings
			.map((building, index) => {
				const meta = metadata.get(building.id);
				return {
					order: meta?.sortOrder ?? 1000 + index,
					kode: building.code,
					kampus: meta?.campusCode ?? "",
					resmi: meta?.officialName ?? "",
					kelompok: mapBuildingGroup(building.code),
				};
			})
			.sort((a, b) => a.order - b.order)
			.map(({ order: _order, ...building }) => building);
	});
}

/** Urutan daftar yang dikirim menjadi urutan gedung di website. */
export function saveBuildings(
	db: Database,
	identity: ActiveIdentity,
	{ gedung }: z.infer<typeof saveBuildingsSchema>,
) {
	return editCms(db, identity, async (tx, live) => {
		const [buildings, metadata] = await Promise.all([
			getActiveBuildings(tx),
			readBuildingMetadataMap(tx),
		]);
		const idOf = new Map(buildings.map((item) => [item.code, item.id]));
		const now = await databaseNow(tx);
		for (const [sortOrder, item] of gedung.entries()) {
			const buildingId =
				idOf.get(item.kode) ?? fail("NOT_FOUND", "GEDUNG_TIDAK_ADA");
			const before = metadata.get(buildingId);
			const after = {
				campusCode: item.kampus || null,
				officialName: item.resmi || null,
				sortOrder,
			};
			if (
				before &&
				before.campusCode === after.campusCode &&
				before.officialName === after.officialName &&
				before.sortOrder === sortOrder
			)
				continue;
			const values = {
				...after,
				version: (before?.version ?? 0) + 1,
				updatedByUserId: live.userId,
				updatedAt: now,
			};
			await tx
				.insert(cmsBuildingMetadata)
				.values({ buildingId, ...values })
				.onConflictDoUpdate({
					target: cmsBuildingMetadata.buildingId,
					set: values,
				});
			await tx.insert(cmsBuildingMetadataAudits).values({
				buildingId,
				actorUserId: live.userId,
				action: before ? "UPDATED" : "CREATED",
				beforeState: before
					? {
							campusCode: before.campusCode,
							officialName: before.officialName,
							sortOrder: before.sortOrder,
						}
					: null,
				afterState: after,
				createdAt: now,
			});
		}
		return {};
	});
}

/** Persis yang tampil di website: nama, peran, dan gedung. */
export function readSeniorResidents(db: Database, identity: ActiveIdentity) {
	return readCms(db, identity, async (tx) => {
		const { periodLabel, items } = await getPublicCurrentSrRoster(tx);
		return {
			periode: periodLabel,
			daftar: items
				.map((item) => ({
					id: item.slug,
					nama: item.name,
					jabatan: item.positionCode,
					departemen: item.departmentCode,
					gedung: item.buildingCode,
				}))
				.sort((a, b) => a.nama.localeCompare(b.nama, "id")),
		};
	});
}
