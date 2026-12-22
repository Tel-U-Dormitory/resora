import { describe, expect, test } from "bun:test";
import {
	checkAnswers,
	formSettingsErrors,
	normalizeNim,
	publishErrors,
	responseScore,
	submitPublicFormSchema,
} from "./forms.contracts";
import { effectiveFormStatus, srTargetsInScope } from "./forms.service";

const window = {
	opensAt: "2026-12-01T00:00:00+07:00",
	closesAt: "2026-12-10T00:00:00+07:00",
};

const scale = (required = true) => ({
	kind: "SCALE_5" as const,
	required,
	options: null,
});

describe("form settings and publication rules", () => {
	test("SR_MABA component requires building scope and SR/Maba respondents", () => {
		expect(
			formSettingsErrors({
				audience: "SR",
				respondentRole: "SR",
				targetScope: "DEPARTMENT",
				linkedComponent: "SR_MABA",
				...window,
			}),
		).toContain("Komponen GForm SR/Maba wajib menilai SR segedung.");
		expect(
			formSettingsErrors({
				audience: "EXTERNAL",
				respondentRole: "ASUS",
				targetScope: "BUILDING",
				linkedComponent: "SR_MABA",
				...window,
			}),
		).toHaveLength(1);
	});

	test("audience and role must agree; department scope is SR-only", () => {
		expect(
			formSettingsErrors({
				audience: "EXTERNAL",
				respondentRole: "SR",
				targetScope: "DEPARTMENT",
				linkedComponent: "NONE",
				...window,
			}),
		).toHaveLength(2);
	});

	test("closing time must be after opening time", () => {
		expect(
			formSettingsErrors({
				audience: "SR",
				respondentRole: "SR",
				targetScope: "ALL",
				linkedComponent: "NONE",
				opensAt: window.closesAt,
				closesAt: window.opensAt,
			}),
		).toEqual(["Waktu tutup harus setelah waktu buka."]);
	});

	test("linked component accepts any number of required scale questions", () => {
		const settings = {
			audience: "SR" as const,
			respondentRole: "SR" as const,
			targetScope: "BUILDING" as const,
			linkedComponent: "SR_MABA" as const,
			...window,
		};
		const twenty = Array.from({ length: 20 }, () => scale());
		expect(publishErrors(settings, twenty)).toEqual([]);
		expect(
			publishErrors(settings, [
				...twenty,
				{ kind: "PARAGRAPH", required: false, options: null },
			]),
		).toEqual([]);
		for (const count of [1, 10, 15, 18, 40])
			expect(
				publishErrors(
					settings,
					Array.from({ length: count }, () => scale()),
				),
			).toEqual([]);
		expect(
			publishErrors(settings, [
				{ kind: "PARAGRAPH", required: true, options: null },
			]),
		).toEqual(["Komponen tertaut membutuhkan minimal satu pertanyaan skala."]);
		expect(
			publishErrors(settings, [...twenty.slice(1), scale(false)]),
		).toContain("Semua pertanyaan skala pada komponen tertaut wajib diisi.");
	});

	test("unlinked form needs at least one question and valid choices", () => {
		const settings = {
			audience: "EXTERNAL" as const,
			respondentRole: "MABA" as const,
			targetScope: "BUILDING" as const,
			linkedComponent: "NONE" as const,
			...window,
		};
		expect(publishErrors(settings, [])).toContain(
			"Tambahkan minimal satu pertanyaan.",
		);
		expect(
			publishErrors(settings, [
				{ kind: "CHOICE", required: true, options: ["Ya"] },
			])[0],
		).toContain("minimal 2 opsi");
	});
});

describe("response score (Pedoman §5.3)", () => {
	const score = (count: number, total: number) => {
		const questions = Array.from({ length: count }, (_, i) => ({
			id: `s${i}`,
			kind: "SCALE_5" as const,
		}));
		const answers = Object.fromEntries(
			questions.map((q, i) => [
				q.id,
				Math.floor(total / count) + (i < total % count ? 1 : 0),
			]),
		);
		return responseScore(questions, answers);
	};

	test("any question count lands on the same 0–100 scale", () => {
		expect(score(18, 72)).toBe(80);
		expect(score(20, 85)).toBe(85);
		expect(score(10, 42)).toBe(84);
		expect(score(15, 75)).toBe(100);
		expect(score(18, 18)).toBe(20);
	});

	test("text and choice answers never count; no scale answer means no score", () => {
		expect(
			responseScore(
				[
					{ id: "a", kind: "SCALE_5" },
					{ id: "b", kind: "CHOICE" },
				],
				{ a: 4, b: 1 },
			),
		).toBe(80);
		expect(responseScore([{ id: "b", kind: "CHOICE" }], { b: 1 })).toBeNull();
	});
});

describe("answer validation", () => {
	const questions = [
		{ id: "q1", kind: "SCALE_5" as const, required: true, options: null },
		{ id: "q2", kind: "CHOICE" as const, required: true, options: ["A", "B"] },
		{ id: "q3", kind: "PARAGRAPH" as const, required: false, options: null },
		{ id: "q4", kind: "SHORT_TEXT" as const, required: true, options: null },
	];

	test("valid answers are normalized and scale values collected in order", () => {
		const result = checkAnswers(questions, {
			q1: 4,
			q2: 1,
			q3: "  bagus  ",
			q4: "ok",
		});
		expect(result.missing).toEqual([]);
		expect(result.invalid).toEqual([]);
		expect(result.scaleValues).toEqual([4]);
		expect(result.normalized.q3).toBe("bagus");
	});

	test("missing required answers and blank text are reported", () => {
		const result = checkAnswers(questions, { q1: 3, q4: "   " });
		expect(result.missing).toEqual(["q2", "q4"]);
	});

	test("out-of-range, wrong-type and unknown answers are invalid", () => {
		const result = checkAnswers(questions, {
			q1: 6,
			q2: 2,
			q4: 5,
			extra: 1,
		});
		expect(result.invalid.sort()).toEqual(["extra", "q1", "q2", "q4"]);
	});
});

describe("public submission contract", () => {
	test("rejects malformed tokens", () => {
		expect(
			submitPublicFormSchema.safeParse({
				token: "../../etc",
				respondentNim: "1301",
				respondentName: "Ana",
				buildingCode: "A1",
				targetUserId: "u1",
				answers: {},
			}).success,
		).toBe(false);
	});

	test("NIM normalization removes case and spaces", () => {
		expect(normalizeNim(" 1301 2345 AB ")).toBe("13012345ab");
	});
});

describe("target scope", () => {
	const member = (
		userId: string,
		building: string | null,
		department: string,
		isActive = true,
	) => ({
		userId,
		nim: userId,
		name: userId,
		isActive,
		currentDepartmentCode: department,
		currentDepartmentName: department,
		currentPositionCode: "ANGGOTA",
		currentBuildingCode: building,
		currentBuildingName: building,
	});
	const roster = [
		member("me", "A1", "HCO"),
		member("same-building", "A1", "RND"),
		member("same-dept", "B2", "HCO"),
		member("other", "B2", "RND"),
		member("inactive", "A1", "HCO", false),
	];

	test("building scope uses the respondent's roster building, never self", () => {
		expect(
			srTargetsInScope(
				{ targetScope: "BUILDING" },
				{ userId: "me", departmentCode: "HCO" },
				roster,
			).map((m) => m.userId),
		).toEqual(["same-building"]);
	});

	test("department scope uses the live department", () => {
		expect(
			srTargetsInScope(
				{ targetScope: "DEPARTMENT" },
				{ userId: "me", departmentCode: "HCO" },
				roster,
			).map((m) => m.userId),
		).toEqual(["same-dept"]);
	});

	test("respondent without a roster building gets no building targets", () => {
		expect(
			srTargetsInScope(
				{ targetScope: "BUILDING" },
				{ userId: "outsider", departmentCode: "HCO" },
				roster,
			),
		).toEqual([]);
	});

	test("all scope excludes self and inactive members", () => {
		expect(
			srTargetsInScope(
				{ targetScope: "ALL" },
				{ userId: "me", departmentCode: "HCO" },
				roster,
			).map((m) => m.userId),
		).toEqual(["same-building", "same-dept", "other"]);
	});
});

describe("form status", () => {
	test("published form past closing time is effectively closed", () => {
		const form = {
			status: "PUBLISHED" as const,
			opensAt: new Date("2026-12-01T00:00:00Z"),
			closesAt: new Date("2026-12-02T00:00:00Z"),
		};
		expect(effectiveFormStatus(form, new Date("2026-12-01T12:00:00Z"))).toBe(
			"PUBLISHED",
		);
		expect(effectiveFormStatus(form, new Date("2026-12-02T00:00:00Z"))).toBe(
			"CLOSED",
		);
	});
});

describe("CSV output rounding", () => {
	test("rounds only at output, hiding float noise", async () => {
		const { csvNumber } = await import("../penilaian-analytics.service");
		expect(csvNumber(7 * 0.6)).toBe("4.2");
		expect(csvNumber(158.5)).toBe("158.5");
		expect(csvNumber(1 / 3)).toBe("0.3333");
	});
});
