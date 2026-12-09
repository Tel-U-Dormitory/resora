import { describe, expect, test } from "bun:test";
import { canAccessDitmawaDashboard } from "../identity/identity-policy";
import { createDitmawaDashboard } from "./dashboard.service";
import type { DitmawaSources } from "./dashboard.sources";

const identity = (over: Record<string, unknown> = {}) =>
	({
		actor: "DITMAWA",
		userId: "u1",
		nim: "d1",
		isActive: true,
		mustChangePassword: false,
		isSuperadmin: false,
		...over,
	}) as never;

describe("canAccessDitmawaDashboard", () => {
	test("allows an active Ditmawa account only", () => {
		expect(canAccessDitmawaDashboard(identity())).toBe(true);
		expect(canAccessDitmawaDashboard(identity({ isActive: false }))).toBe(
			false,
		);
		expect(
			canAccessDitmawaDashboard(identity({ passwordResetRequired: true })),
		).toBe(false);
		expect(canAccessDitmawaDashboard(identity({ actor: "SR" }))).toBe(false);
		expect(canAccessDitmawaDashboard(identity({ actor: "DT" }))).toBe(false);
		expect(canAccessDitmawaDashboard(null)).toBe(false);
	});
});

const period = {
	periodId: "00000000-0000-4000-8000-000000000001",
	name: "2026/2027",
	startsOn: "2026-08-01",
	endsOn: "2027-07-31",
};
const fail = () => Promise.reject(new Error("boom: secret detail"));

function sources(over: Partial<DitmawaSources> = {}): DitmawaSources {
	return {
		today: () => "2026-12-02",
		periods: async () => [period],
		organization: async () => ({ totalActiveSr: 0, departments: [] }),
		events: async () => ({ published: 0, closed: 0, total: 0, items: [] }),
		attendance: async () => ({
			period: {
				id: period.periodId,
				name: period.name,
				startsOn: period.startsOn,
				endsOn: period.endsOn,
			},
			scoredEventCount: 2,
			participantCount: 10,
			attendedCount: 15,
			absentCount: 5,
			totalPoints: 30,
			maximumPossiblePoints: 40,
			byDepartment: [],
		}),
		performance: async () => ({ state: "missing_period", periodName: null }),
		violations: async () => ({
			totalActive: 0,
			byType: [],
			byBuilding: [],
			period: { dateFrom: "", dateTo: "" },
		}),
		cleanliness: async () => ({ periods: [] }),
		dailyMinutes: async () => ({ total: 0, items: [] }),
		...over,
	};
}

describe("Ditmawa dashboard aggregation", () => {
	test("derives the attendance count ratio without inventing data", async () => {
		const result = await createDitmawaDashboard(sources()).attendance({});
		expect(result.state).toBe("ready");
		if (result.state === "ready")
			expect(result.data.attendancePercentage).toBe(75);
	});

	test("empty sources are empty, not zero KPIs", async () => {
		const dash = createDitmawaDashboard(sources());
		expect((await dash.activities({ page: 1, pageSize: 5 })).state).toBe(
			"empty",
		);
		expect((await dash.violations({})).state).toBe("empty");
		expect((await dash.cleanliness()).state).toBe("empty");
		expect((await dash.dailyMinutes({ page: 1, pageSize: 5 })).state).toBe(
			"empty",
		);
	});

	test("non-final or missing evaluation is unavailable", async () => {
		const dash = createDitmawaDashboard(
			sources({
				performance: async () => ({
					state: "not_final",
					periodId: "p",
					periodName: "P1",
				}),
			}),
		);
		const result = await dash.performance();
		expect(result.state).toBe("unavailable");
	});

	test("a missing SR period makes period-bound sections unavailable", async () => {
		const dash = createDitmawaDashboard(sources({ periods: async () => [] }));
		expect((await dash.attendance({})).state).toBe("unavailable");
		expect((await dash.violations({})).state).toBe("unavailable");
	});

	test("an unknown explicit period is rejected rather than defaulted", async () => {
		const dash = createDitmawaDashboard(sources());
		const result = await dash.attendance({
			periodId: "00000000-0000-4000-8000-000000000999",
		});
		expect(result.state).toBe("unavailable");
	});

	test("one failing source degrades only its own section and hides details", async () => {
		const dash = createDitmawaDashboard(
			sources({ violations: fail, cleanliness: fail }),
		);
		const overview = await dash.overview({});
		expect(overview.sections.violations.state).toBe("error");
		expect(JSON.stringify(overview)).not.toContain("secret detail");
		expect(overview.sections.attendance.state).toBe("ready");
		expect(overview.period?.id).toBe(period.periodId);
	});

	test("unbuilt modules are coming_soon and never ready", async () => {
		const overview = await createDitmawaDashboard(sources()).overview({});
		for (const key of [
			"socialIssues",
			"timeline",
			"externalEvaluation",
		] as const)
			expect(overview.sections[key].state).toBe("coming_soon");
	});

	test("pagination offsets follow page and size", async () => {
		const seen: { limit?: number; offset?: number } = {};
		const dash = createDitmawaDashboard(
			sources({
				events: async (input) => {
					seen.limit = input.limit;
					seen.offset = input.offset;
					return { published: 1, closed: 0, total: 1, items: [] };
				},
			}),
		);
		await dash.activities({ page: 3, pageSize: 10 });
		expect(seen).toEqual({ limit: 10, offset: 20 });
	});
});
