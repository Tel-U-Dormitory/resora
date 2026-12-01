export type ViolationCategoryDummy = {
	name: string;
	count: number;
};

export const DUMMY_RESIDENTS_PER_BUILDING = 100;
export const DUMMY_DEFAULT_BUILDING_COUNT = 18;

export const DUMMY_DORMITORY_NAMES: readonly string[] = [
	"Gedung 1",
	"Gedung 2",
	"Gedung 3",
	"Gedung 4",
	"Gedung 5",
	"Gedung 6",
	"Gedung 7",
	"Gedung 8",
	"Gedung 9",
	"Gedung 10",
	"Gedung A",
	"Gedung B",
	"Gedung C",
	"Gedung D",
	"Gedung E",
	"Gedung F",
	"Gedung 11",
	"Gedung 12",
];

export type BuildingTabOption = {
	key: string;
	id: string | null;
	name: string;
};

export function buildBuildingTabOptions(
	activeBuildings: ReadonlyArray<{ id: string; name: string }> | undefined,
	statsBuildings:
		| ReadonlyArray<{ buildingId: string; buildingName: string }>
		| undefined,
): BuildingTabOption[] {
	if (activeBuildings?.length) {
		return activeBuildings.map((building) => ({
			key: building.id,
			id: building.id,
			name: building.name,
		}));
	}

	const realByName = new Map<string, { id: string; name: string }>();
	for (const item of statsBuildings ?? []) {
		realByName.set(item.buildingName.trim().toLowerCase(), {
			id: item.buildingId,
			name: item.buildingName,
		});
	}

	const tabs: BuildingTabOption[] = [];
	const seenNames = new Set<string>();

	for (const dummyName of DUMMY_DORMITORY_NAMES) {
		const normalized = dummyName.toLowerCase();
		seenNames.add(normalized);
		const real = realByName.get(normalized);
		tabs.push({
			key: real ? real.id : `dummy:${dummyName}`,
			id: real ? real.id : null,
			name: real ? real.name : dummyName,
		});
	}

	for (const [normalized, real] of realByName.entries()) {
		if (!seenNames.has(normalized)) {
			tabs.push({
				key: real.id,
				id: real.id,
				name: real.name,
			});
		}
	}

	return tabs;
}

export const DUMMY_VIOLATION_CATEGORIES: readonly ViolationCategoryDummy[] = [
	{ name: "Merokok", count: 8 },
	{ name: "Pulang malam", count: 5 },
	{ name: "Gaduh", count: 4 },
	{ name: "Mabuk", count: 2 },
	{ name: "Mencuri", count: 1 },
	{ name: "Lainnya", count: 1 },
];

export type PeriodOption = {
	value: string;
	label: string;
};

export function monthRangeFromYm(ym: string) {
	const [yearStr, monthStr] = ym.split("-");
	const year = Number(yearStr);
	const month = Number(monthStr);
	const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
	return {
		dateFrom: `${ym}-01`,
		dateTo: `${ym}-${String(lastDay).padStart(2, "0")}`,
	};
}

export function formatMonthLabel(ym: string) {
	const [yearStr, monthStr] = ym.split("-");
	const date = new Date(Date.UTC(Number(yearStr), Number(monthStr) - 1, 1));
	return new Intl.DateTimeFormat("id-ID", {
		month: "long",
		year: "numeric",
		timeZone: "UTC",
	}).format(date);
}

export function buildPeriodOptions(
	today: string,
	monthsBack = 5,
): PeriodOption[] {
	const [yearStr, monthStr] = today.slice(0, 7).split("-");
	const baseYear = Number(yearStr);
	const baseMonth = Number(monthStr) - 1;
	const options: PeriodOption[] = [];
	for (let offset = 0; offset <= monthsBack; offset += 1) {
		const d = new Date(Date.UTC(baseYear, baseMonth - offset, 1));
		const ym = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
		options.push({ value: ym, label: formatMonthLabel(ym) });
	}
	return options;
}

export function groupTrendByWeek(
	trend: ReadonlyArray<{ date: string; count: number }>,
) {
	const weeks = [
		{ label: "Pekan 1", count: 0 },
		{ label: "Pekan 2", count: 0 },
		{ label: "Pekan 3", count: 0 },
		{ label: "Pekan 4", count: 0 },
	];
	for (const item of trend) {
		const day = Number(item.date.slice(8, 10)) || 1;
		const idx = Math.min(3, Math.floor((day - 1) / 7));
		const target = weeks[idx];
		if (target) target.count += item.count;
	}
	return weeks;
}

export function formatViolationPercentage(count: number, residentBase: number) {
	if (residentBase <= 0) return "0.00%";
	return `${((count / residentBase) * 100).toFixed(2)}%`;
}
