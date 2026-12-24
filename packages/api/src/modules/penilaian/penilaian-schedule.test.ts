import { describe, expect, test } from "bun:test";
import { evaluationLockScheduleSchema } from "./penilaian.contracts";
import { autoLockLastDay, nextScheduleAction } from "./penilaian-schedule";

const period = {
	status: "OPEN" as "OPEN" | "FINAL" | "REVISING",
	endsOn: "2026-12-31" as string | null,
	lockSchedule: { enabled: true, daysAfterEnd: 7, reminderDays: [3, 6] },
};

describe("jadwal kunci otomatis (Pedoman §10.3)", () => {
	test("penilai mendapat tujuh hari penuh, juga saat melewati akhir tahun", () => {
		expect(autoLockLastDay(period)).toBe("2027-01-07");
		expect(nextScheduleAction(period, "2027-01-07", 6)).toBeNull();
		expect(nextScheduleAction(period, "2027-01-08", 6)).toEqual({
			type: "LOCK",
		});
	});

	test("pengingat H+3 dan H+6 masing-masing sekali; yang terlewat tidak menumpuk", () => {
		expect(nextScheduleAction(period, "2026-12-31", 0)).toBeNull();
		expect(nextScheduleAction(period, "2027-01-02", 0)).toBeNull();
		expect(nextScheduleAction(period, "2027-01-03", 0)).toEqual({
			type: "REMIND",
			day: 3,
		});
		expect(nextScheduleAction(period, "2027-01-05", 3)).toBeNull();
		expect(nextScheduleAction(period, "2027-01-07", 0)).toEqual({
			type: "REMIND",
			day: 6,
		});
	});

	test("revisi, periode terkunci, tanpa tanggal, dan jadwal mati tidak disentuh", () => {
		for (const other of [
			{ ...period, status: "REVISING" as const },
			{ ...period, status: "FINAL" as const },
			{ ...period, endsOn: null },
			{
				...period,
				lockSchedule: { ...period.lockSchedule, enabled: false },
			},
		])
			expect(nextScheduleAction(other, "2027-02-01", 0)).toBeNull();
	});

	test("pengingat tidak boleh setelah hari kunci dan dirapikan", () => {
		const parse = (daysAfterEnd: number, reminderDays: number[]) =>
			evaluationLockScheduleSchema.safeParse({
				enabled: true,
				daysAfterEnd,
				reminderDays,
			});
		expect(parse(5, [6]).success).toBe(false);
		expect(parse(0, []).success).toBe(false);
		expect(parse(10, [8, 2, 8]).data?.reminderDays).toEqual([2, 8]);
	});
});
