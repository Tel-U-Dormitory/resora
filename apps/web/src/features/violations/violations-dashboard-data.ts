export type BuildingTabOption = {
	key: string;
	id: string;
	name: string;
};

export function buildBuildingTabOptions(
	activeBuildings: ReadonlyArray<{ id: string; name: string }> | undefined,
	statsBuildings:
		| ReadonlyArray<{ buildingId: string; buildingName: string }>
		| undefined,
): BuildingTabOption[] {
	const seenIds = new Set<string>();
	const tabs: BuildingTabOption[] = [];

	for (const building of activeBuildings ?? []) {
		if (seenIds.has(building.id)) continue;
		seenIds.add(building.id);
		tabs.push({
			key: building.id,
			id: building.id,
			name: building.name,
		});
	}

	for (const item of statsBuildings ?? []) {
		if (seenIds.has(item.buildingId)) continue;
		seenIds.add(item.buildingId);
		tabs.push({
			key: item.buildingId,
			id: item.buildingId,
			name: item.buildingName,
		});
	}

	return tabs;
}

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

export function formatDateRangeLabel(dateFrom: string, dateTo: string) {
	if (!dateFrom || !dateTo) return "";
	const formatter = new Intl.DateTimeFormat("id-ID", {
		day: "numeric",
		month: "short",
		year: "numeric",
		timeZone: "Asia/Jakarta",
	});
	const start = formatter.format(new Date(`${dateFrom}T00:00:00+07:00`));
	const end = formatter.format(new Date(`${dateTo}T00:00:00+07:00`));
	return start === end ? start : `${start} – ${end}`;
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

const dayLabelFormatter = new Intl.DateTimeFormat("id-ID", {
	day: "numeric",
	month: "short",
	timeZone: "UTC",
});

/**
 * Daily totals across buildings for every day of the range. The source only
 * returns days that have reports, so a missing day is a real zero.
 */
export function dailyTrend(
	trend: ReadonlyArray<{ date: string; count: number }>,
	dateFrom: string,
	dateTo: string,
) {
	const totals = new Map<string, number>();
	for (const item of trend)
		totals.set(item.date, (totals.get(item.date) ?? 0) + item.count);
	const days: { date: string; label: string; count: number }[] = [];
	const start = Date.parse(`${dateFrom}T00:00:00Z`);
	const end = Date.parse(`${dateTo}T00:00:00Z`);
	if (!Number.isFinite(start) || !Number.isFinite(end) || start > end)
		return days;
	for (let time = start; time <= end; time += 86_400_000) {
		const date = new Date(time).toISOString().slice(0, 10);
		days.push({
			date,
			label: dayLabelFormatter.format(new Date(time)),
			count: totals.get(date) ?? 0,
		});
	}
	return days;
}
