import { expect, test } from "bun:test";
import { sidakMaximumFromPeriods } from "./penilaian-sidak";

const quarters = [
	{ startsOn: "2026-10-01", endsOn: "2026-12-31", sidakMaxPoints: 8 },
	{ startsOn: "2027-01-01", endsOn: "2027-03-31", sidakMaxPoints: 12 },
];

test("each Sidak uses the evaluation period containing its Jakarta date", () => {
	const maximum = sidakMaximumFromPeriods(quarters);
	expect(maximum(new Date("2026-12-31T16:59:59Z"))).toBe(8);
	expect(maximum(new Date("2026-12-31T17:00:00Z"))).toBe(12);
});

test("falls back to 10 outside every period, and undated periods cover the tenure", () => {
	const outside = new Date("2028-01-01T00:00:00Z");
	expect(sidakMaximumFromPeriods(quarters)(outside)).toBe(10);
	expect(sidakMaximumFromPeriods([])(outside)).toBe(10);
	expect(
		sidakMaximumFromPeriods([
			{ startsOn: null, endsOn: null, sidakMaxPoints: 6 },
		])(outside),
	).toBe(6);
});
