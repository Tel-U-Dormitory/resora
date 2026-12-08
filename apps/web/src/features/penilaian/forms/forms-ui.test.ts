import { describe, expect, test } from "bun:test";
import {
	buildPublicFormPath,
	buildScaleTemplateQuestions,
	countAnsweredQuestions,
	formatBuildingLabel,
	formatRemainingTime,
	moveItem,
} from "./forms-ui";

describe("forms-ui helpers", () => {
	test("buildScaleTemplateQuestions generates exact required scale counts", () => {
		const srMaba = buildScaleTemplateQuestions("SR_MABA");
		expect(srMaba).toHaveLength(20);
		expect(srMaba.every((q) => q.kind === "SCALE_5" && q.required)).toBe(true);

		const ext = buildScaleTemplateQuestions("EXTERNAL_ASUS_DITMAWA");
		expect(ext).toHaveLength(10);
		expect(ext.every((q) => q.kind === "SCALE_5" && q.required)).toBe(true);
	});

	test("moveItem reorders safely and respects boundaries", () => {
		expect(moveItem(["a", "b", "c"], 0, -1)).toEqual(["a", "b", "c"]);
		expect(moveItem(["a", "b", "c"], 2, 1)).toEqual(["a", "b", "c"]);
		expect(moveItem(["a", "b", "c"], 1, -1)).toEqual(["b", "a", "c"]);
		expect(moveItem(["a", "b", "c"], 1, 1)).toEqual(["a", "c", "b"]);
	});

	test("countAnsweredQuestions ignores blank strings", () => {
		const questions = [{ id: "q1" }, { id: "q2" }, { id: "q3" }];
		expect(
			countAnsweredQuestions(questions, {
				q1: 4,
				q2: "   ",
				q3: "Bagus",
			}),
		).toBe(2);
	});

	test("formatRemainingTime formats minutes, hours, days and expired", () => {
		const now = new Date("2026-11-29T10:00:00Z");
		expect(formatRemainingTime("2026-11-29T09:59:00Z", now)).toBe(
			"Segera ditutup",
		);
		expect(formatRemainingTime("2026-11-29T10:45:00Z", now)).toBe(
			"45 menit lagi",
		);
		expect(formatRemainingTime("2026-11-29T15:00:00Z", now)).toBe("5 jam lagi");
		expect(formatRemainingTime("2026-12-02T10:00:00Z", now)).toBe(
			"3 hari lagi",
		);
	});

	test("buildPublicFormPath encodes token cleanly", () => {
		expect(buildPublicFormPath("abc_123-XYZ")).toBe("/f/abc_123-XYZ");
	});

	test("formatBuildingLabel avoids double Gedung prefix", () => {
		expect(formatBuildingLabel("Gedung A", "A")).toBe("Gedung A");
		expect(formatBuildingLabel("Tower 1", "T1")).toBe("Gedung Tower 1");
		expect(formatBuildingLabel(null, "B")).toBe("Gedung B");
		expect(formatBuildingLabel(null, null)).toBeNull();
	});
});
