import { describe, expect, test } from "bun:test";
import { manualInsertSchema } from "../attendance.inputs";

const base = {
	eventId: "d0000000-0000-4000-8000-000000000204",
	userId: "user-1",
	reason: "Kamera bermasalah",
};

describe("kategori input manual (Pedoman §7.4)", () => {
	test("tanpa kategori tetap diterima (perilaku lama)", () => {
		expect(manualInsertSchema.safeParse(base).success).toBe(true);
	});
	test("izin 5K wajib menyertakan kategori 5K", () => {
		expect(
			manualInsertSchema.safeParse({ ...base, category: "ABSENT_5K" }).success,
		).toBe(false);
		expect(
			manualInsertSchema.safeParse({
				...base,
				category: "ABSENT_5K",
				category5k: "Kesehatan / Sakit",
			}).success,
		).toBe(true);
	});
	test("telat (dengan/tanpa izin) wajib menyertakan jam hadir", () => {
		for (const category of ["LATE", "LATE_EXCUSED"] as const) {
			expect(manualInsertSchema.safeParse({ ...base, category }).success).toBe(
				false,
			);
			expect(
				manualInsertSchema.safeParse({
					...base,
					category,
					attendanceAt: "2026-12-18T12:30:00+07:00",
				}).success,
			).toBe(true);
		}
	});
});
