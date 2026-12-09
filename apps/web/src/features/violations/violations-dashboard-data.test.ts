import { expect, test } from "bun:test";
import { dailyTrend } from "./violations-dashboard-data";

test("dailyTrend sums buildings per day and fills days without reports with zero", () => {
	const days = dailyTrend(
		[
			{ date: "2026-12-01", count: 2 },
			{ date: "2026-12-01", count: 1 },
			{ date: "2026-12-03", count: 4 },
		],
		"2026-12-01",
		"2026-12-04",
	);
	expect(days.map((day) => [day.date, day.count])).toEqual([
		["2026-12-01", 3],
		["2026-12-02", 0],
		["2026-12-03", 4],
		["2026-12-04", 0],
	]);
	expect(days[0]?.label).toBe("1 Des");
});

test("dailyTrend returns no days for an empty or inverted range", () => {
	expect(dailyTrend([], "", "")).toEqual([]);
	expect(dailyTrend([], "2026-12-05", "2026-12-01")).toEqual([]);
});
