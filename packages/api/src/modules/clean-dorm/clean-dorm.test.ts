import { expect, test } from "bun:test";
import type { ActiveSrIdentity } from "../identity/identity.public";
import { createPeriodInput, updatePeriodInput } from "./clean-dorm.contracts";
import { isKadepAdaptif, requireInspector } from "./clean-dorm.policy";

const inspector: ActiveSrIdentity = {
	actor: "SR",
	userId: "synthetic",
	nim: "synthetic",
	isActive: true,
	isSuperadmin: false,
	mustChangePassword: false,
	buildingId: "building-a",
	departmentCode: "ADAPTIF",
	positionCode: "KADEP",
};

test("room access always uses active SR placement, including for Kadep and SR admins", () => {
	expect(requireInspector(inspector, "building-a")).toBe(inspector);
	expect(() => requireInspector(inspector, "building-b")).toThrow();
	expect(() =>
		requireInspector({ ...inspector, isSuperadmin: true }, "building-b"),
	).toThrow();
	expect(() => requireInspector({ ...inspector, isActive: false })).toThrow();
	expect(() => requireInspector(null)).toThrow();
});

test("intrinsic period access requires both Adaptif and Kadep", () => {
	expect(isKadepAdaptif(inspector)).toBe(true);
	expect(isKadepAdaptif({ ...inspector, positionCode: "SEKDEP" })).toBe(false);
	expect(
		isKadepAdaptif({ ...inspector, departmentCode: "HCO", isSuperadmin: true }),
	).toBe(false);
	expect(isKadepAdaptif({ ...inspector, isActive: false })).toBe(false);
});

test("period input requires an ordered window with timezone and unique building IDs", () => {
	const buildingId = "d9c07cef-b5f5-4d00-84e0-a5bb970fb1a0";
	const input = {
		name: "  Desember  ",
		startsAt: "2026-12-01T08:00:00+07:00",
		endsAt: "2026-12-01T12:00:00+07:00",
		buildingIds: [buildingId],
	};
	expect(createPeriodInput.parse(input).name).toBe("Desember");
	expect(
		createPeriodInput.parse({
			...input,
			buildingIds: [buildingId.toUpperCase()],
		}).buildingIds,
	).toEqual([buildingId]);
	for (const fields of [
		{ endsAt: "2026-12-01T01:00:00Z" },
		{ endsAt: "2026-11-30T01:00:00Z" },
		{ startsAt: "2026-12-01T08:00" },
		{ buildingIds: [] },
		{ buildingIds: [buildingId, buildingId.toUpperCase()] },
		{ buildingIds: ["invalid"] },
		{ name: " " },
	]) {
		expect(createPeriodInput.safeParse({ ...input, ...fields }).success).toBe(
			false,
		);
	}
	expect(
		updatePeriodInput.safeParse({ ...input, periodId: buildingId, version: 1 })
			.success,
	).toBe(false);
});
