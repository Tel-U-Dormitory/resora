const WIB = new Intl.DateTimeFormat("en-CA", {
	timeZone: "Asia/Jakarta",
	year: "numeric",
	month: "2-digit",
	day: "2-digit",
});

/** Tanggal kalender Asia/Jakarta, `YYYY-MM-DD`. */
export function jakartaDate(time: Date = new Date()) {
	return WIB.format(time);
}

export function startOfJakartaDay(date: string) {
	return new Date(`${date}T00:00:00+07:00`);
}

export function addDays(date: string, days: number) {
	const next = new Date(`${date}T00:00:00Z`);
	next.setUTCDate(next.getUTCDate() + days);
	return next.toISOString().slice(0, 10);
}

/** Selisih hari kalender `to - from`. */
export function daysBetween(from: string, to: string) {
	return Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
}
