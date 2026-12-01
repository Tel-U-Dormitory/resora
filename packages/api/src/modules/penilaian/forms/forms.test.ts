import { describe, expect, test } from "bun:test";
import {
	checkAnswers,
	formSettingsErrors,
	normalizeNim,
	publishErrors,
	submitPublicFormSchema,
} from "./forms.contracts";
import { effectiveFormStatus, srTargetsInScope } from "./forms.service";
import { createRateLimiter } from "./public-rate-limit";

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

	test("linked component needs exactly 20 required scale questions", () => {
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
		expect(publishErrors(settings, twenty.slice(1))[0]).toContain("tepat 20");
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

describe("status and rate limit", () => {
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

	test("limiter blocks after the limit and resets after the window", () => {
		const consume = createRateLimiter(2, 1000);
		expect(consume("ip", 0)).toBe(true);
		expect(consume("ip", 10)).toBe(true);
		expect(consume("ip", 20)).toBe(false);
		expect(consume("other", 20)).toBe(true);
		expect(consume("ip", 1001)).toBe(true);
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
