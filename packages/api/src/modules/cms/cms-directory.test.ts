import { expect, test } from "bun:test";
import {
	deriveStablePublicSrSlug,
	selectAuthoritativeCurrentSrPeriod,
	toPublicBuildingSlug,
} from "../identity/identity.public";
import {
	cmsPublicSeniorResidentQuerySchema,
	cmsUpsertBuildingMetadataSchema,
} from "./cms.contracts";
import {
	DEFAULT_BUILDING_CATALOG_BOOTSTRAP,
	mapBuildingGroup,
	projectPublicBuildings,
	projectPublicSeniorResidents,
} from "./cms-directory";

test("building projection includes all active buildings, handles missing metadata, and sorts deterministically", () => {
	const activeBuildings = [
		{ id: "b-1", code: "1", name: "Gedung 1" },
		{ id: "b-a", code: "A", name: "Gedung A" },
		{ id: "b-13", code: "13", name: "Gedung 13" },
	];
	const metadata = new Map([
		["b-a", { campusCode: "B01", officialName: "Dana", sortOrder: 0 }],
		["b-1", { campusCode: "A01", officialName: "Laag", sortOrder: 6 }],
	]);

	const result = projectPublicBuildings(activeBuildings, metadata);
	expect(result).toEqual([
		{
			slug: "gedung-a",
			name: "Gedung A",
			campusCode: "B01",
			officialName: "Dana",
			group: "Putri",
			sortOrder: 0,
		},
		{
			slug: "gedung-1",
			name: "Gedung 1",
			campusCode: "A01",
			officialName: "Laag",
			group: "Putra",
			sortOrder: 6,
		},
		{
			slug: "gedung-13",
			name: "Gedung 13",
			campusCode: null,
			officialName: null,
			group: null,
			sortOrder: 1002,
		},
	]);
});

test("18-building bootstrap catalog matches all canonical dormitory codes and classifications", () => {
	expect(DEFAULT_BUILDING_CATALOG_BOOTSTRAP).toHaveLength(18);
	const slugs = DEFAULT_BUILDING_CATALOG_BOOTSTRAP.map((item) =>
		toPublicBuildingSlug(item.code),
	);
	expect(new Set(slugs).size).toBe(18);
	expect(mapBuildingGroup("A")).toBe("Putri");
	expect(mapBuildingGroup("1")).toBe("Putra");
	expect(mapBuildingGroup("11")).toBe("Putri");
	expect(mapBuildingGroup("12")).toBe("Putri");
	expect(mapBuildingGroup("UNKNOWN")).toBeNull();
});

test("authoritative SR period selector handles 0, 1, and overlapping active periods deterministically", () => {
	expect(selectAuthoritativeCurrentSrPeriod([])).toEqual({
		period: null,
		overlappingCount: 0,
	});
	const p1 = {
		id: "p-1",
		name: "2025/2026",
		startsOn: "2025-08-01",
		endsOn: "2026-07-31",
	};
	const p2 = {
		id: "p-2",
		name: "2026/2027",
		startsOn: "2026-07-01",
		endsOn: "2027-06-30",
	};
	expect(selectAuthoritativeCurrentSrPeriod([p1])).toEqual({
		period: p1,
		overlappingCount: 0,
	});
	expect(selectAuthoritativeCurrentSrPeriod([p1, p2])).toEqual({
		period: p2,
		overlappingCount: 2,
	});
});

test("SR public slug is stable across renames/transitions and never exposes userId or NIM", () => {
	const slugA = deriveStablePublicSrSlug("user-secret-12345");
	const slugB = deriveStablePublicSrSlug("user-secret-12345");
	const slugOther = deriveStablePublicSrSlug("user-secret-99999");
	expect(slugA).toBe(slugB);
	expect(slugA).not.toBe(slugOther);
	expect(slugA).toMatch(/^sr-[a-f0-9]{12}$/);
	expect(slugA).not.toContain("12345");
});

test("SR projection enforces exact 6-field allowlist, catalog building sort, and building filter", () => {
	const buildingOrder = new Map([
		["gedung-a", 0],
		["gedung-1", 1],
	]);
	const roster = [
		{
			slug: "sr-000000000002",
			name: "Zaki",
			role: "Senior Resident",
			buildingCode: "1",
			buildingSlug: "gedung-1",
			buildingName: "Gedung 1",
			periodLabel: "2026/2027",
		},
		{
			slug: "sr-000000000001",
			name: "Alya",
			role: "Koordinator Gedung",
			buildingCode: "A",
			buildingSlug: "gedung-a",
			buildingName: "Gedung A",
			periodLabel: "2026/2027",
		},
	];
	const all = projectPublicSeniorResidents(roster, buildingOrder);
	expect(all.map((item) => item.name)).toEqual(["Alya", "Zaki"]);
	for (const item of all) {
		expect(Object.keys(item).sort()).toEqual([
			"buildingName",
			"buildingSlug",
			"name",
			"periodLabel",
			"role",
			"slug",
		]);
	}
	expect(
		projectPublicSeniorResidents(roster, buildingOrder, "gedung-1").map(
			(item) => item.slug,
		),
	).toEqual(["sr-000000000002"]);
	expect(
		projectPublicSeniorResidents(roster, buildingOrder, "gedung-tidak-ada"),
	).toEqual([]);
});

test("directory contracts reject invalid query and invalid metadata inputs", () => {
	expect(
		cmsPublicSeniorResidentQuerySchema.safeParse({ building: "gedung-a" })
			.success,
	).toBe(true);
	expect(
		cmsPublicSeniorResidentQuerySchema.safeParse({ building: "Bad_Slug" })
			.success,
	).toBe(false);
	expect(
		cmsPublicSeniorResidentQuerySchema.safeParse({ unknown: "1" }).success,
	).toBe(false);
	expect(
		cmsUpsertBuildingMetadataSchema.safeParse({
			buildingId: "00000000-0000-4000-8000-000000000001",
			expectedVersion: 0,
			campusCode: "B01",
			officialName: "Dana",
			sortOrder: 0,
		}).success,
	).toBe(true);
	expect(
		cmsUpsertBuildingMetadataSchema.safeParse({
			buildingId: "00000000-0000-4000-8000-000000000001",
			expectedVersion: -1,
			campusCode: null,
			officialName: null,
			sortOrder: 0,
		}).success,
	).toBe(false);
});
