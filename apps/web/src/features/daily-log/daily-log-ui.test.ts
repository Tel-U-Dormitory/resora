import { expect, test } from "bun:test";
import {
	formatActivityDate,
	historyDetail,
	initials,
	relativeTime,
	toCsv,
} from "./daily-log-ui";

test("CSV quotes cells and neutralises formulas", () => {
	expect(toCsv(["a", "b"], [["=SUM(1)", 'say "hi"']])).toBe(
		'"a","b"\r\n"\'=SUM(1)","say ""hi"""',
	);
});

test("relative time is compact like a social feed", () => {
	const now = new Date("2026-11-30T10:00:00Z");
	expect(relativeTime(new Date("2026-11-30T09:59:30Z"), now)).toBe("baru saja");
	expect(relativeTime(new Date("2026-11-30T09:45:00Z"), now)).toBe("15 mnt");
	expect(relativeTime(new Date("2026-11-30T07:00:00Z"), now)).toBe("3 jam");
});

test("initials and calendar dates", () => {
	expect(initials("Nabil Fikry Khaidar")).toBe("NK");
	expect(initials("Sinta")).toBe("S");
	expect(formatActivityDate("2026-12-01")).toContain("2026");
});

test("history lines describe review changes and corrections", () => {
	expect(
		historyDetail({
			action: "REVIEW_CHANGED",
			before: { reviewStatus: "MENUNGGU" },
			after: { reviewStatus: "SELESAI" },
		}),
	).toEqual(["Menunggu review → Selesai"]);
	expect(
		historyDetail({
			action: "CORRECTED",
			before: { location: "Lobi", body: "a" },
			after: { location: "Aula", body: "b" },
		}),
	).toEqual(["Lokasi: Lobi → Aula", "Uraian diperbarui"]);
});
