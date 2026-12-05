import { expect, test } from "bun:test";
import { summarizeViolationGroups } from "./violations.service";

const group = (
	date: string,
	id: string,
	violationType: string,
	count: number,
) => ({
	date,
	buildingId: id,
	buildingName: `Gedung ${id}`,
	violationType,
	count,
});

test("derives totals, per-building, per-type and daily trend from one grouping", () => {
	const result = summarizeViolationGroups([
		group("2026-12-01", "A", "SMOKING", 1),
		group("2026-12-01", "A", "NOISE", 2),
		group("2026-12-01", "B", "SMOKING", 4),
		group("2026-12-02", "A", "NOISE", 1),
	]);
	expect(result.total).toBe(8);
	expect(result.byBuilding.map((row) => [row.buildingId, row.count])).toEqual([
		["A", 4],
		["B", 4],
	]);
	expect(result.byType).toEqual([
		{ violationType: "SMOKING", count: 5 },
		{ violationType: "NOISE", count: 3 },
	]);
	expect(
		result.trend.map((row) => [row.date, row.buildingId, row.count]),
	).toEqual([
		["2026-12-01", "A", 3],
		["2026-12-01", "B", 4],
		["2026-12-02", "A", 1],
	]);
	expect(summarizeViolationGroups([])).toEqual({
		total: 0,
		byBuilding: [],
		byType: [],
		trend: [],
	});
});
