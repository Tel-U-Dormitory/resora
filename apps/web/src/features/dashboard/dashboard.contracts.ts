export type DashboardMode = "personal" | "management";
export type DashboardScope = "individual" | "department" | "organization";
export type DashboardPeriod = {
	label: string;
	startsAt: string | null;
	endsAt: string | null;
};

export type DashboardMetricState =
	| { kind: "loading"; message: string }
	| { kind: "ready"; value: number; unit: string | null; note: string | null }
	| {
			kind: "ready_summary";
			values: Array<{ label: string; value: number; unit: string | null }>;
			note: string | null;
	  }
	| { kind: "empty"; message: string }
	| { kind: "not_assessed"; message: string }
	| { kind: "missing_period"; message: string }
	| { kind: "coming_soon"; message: string }
	| { kind: "unavailable"; message: string }
	| { kind: "error"; message: string }
	| { kind: "forbidden"; message: string }
	| { kind: "stale"; message: string };

export type DashboardExportCapability = {
	report: "assessment" | "attendance" | "violations";
	formats: Array<"xlsx" | "pdf" | "csv">;
	filters: Array<"period" | "department">;
};

export type DashboardMetric = {
	id: "assessment" | "attendance" | "violations" | "cleanliness";
	title: string;
	period: DashboardPeriod;
	scope: DashboardScope;
	state: DashboardMetricState;
	export: DashboardExportCapability | null;
};

export type DashboardActivity = {
	id: string;
	title: string;
	startsAt: string;
	endsAt: string;
};

export type DashboardAttendanceActivity = DashboardActivity & {
	presence: "PRESENT" | "PENDING" | "ABSENT" | "EXCUSED";
};

export type DashboardFixture = {
	mode: DashboardMode;
	scope: DashboardScope;
	metrics: DashboardMetric[];
	activities: Array<
		DashboardActivity & {
			status: "PUBLISHED" | "CANCELLED" | "ARCHIVED" | "CLOSED";
			visible: boolean;
		}
	>;
	broadcasts: Array<{
		id: string;
		title: string;
		content: string;
		creatorName: string;
		publishedAt: string;
		expiresAt: string;
	}>;
	attendanceHistory: DashboardAttendanceActivity[];
};

export type DashboardScenario =
	| "ready"
	| "zero"
	| "empty"
	| "not_assessed"
	| "missing_period"
	| "unavailable"
	| "stale"
	| "slow"
	| "401"
	| "403"
	| "429"
	| "500"
	| "503"
	| "timeout";
export type DashboardScenarios = Partial<
	Record<
		DashboardMetric["id"] | "activities" | "broadcasts" | "export",
		DashboardScenario
	>
>;
