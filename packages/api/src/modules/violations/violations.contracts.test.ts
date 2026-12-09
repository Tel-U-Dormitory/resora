import { expect, test } from "bun:test";
import {
	createViolationSchema,
	normalizeStudentNim,
	updateViolationSchema,
	VIOLATION_TYPES,
	violationsListSchema,
	violationsStatisticsSchema,
	violationUploadIntentSchema,
} from "./violations.contracts";

test("contracts apply safe paging defaults and reject deleted-view PII filters", () => {
	expect(violationsListSchema.parse({})).toMatchObject({
		view: "ACTIVE",
		limit: 20,
		offset: 0,
	});
	expect(
		violationsListSchema.safeParse({ view: "DELETED", query: "NIM" }).success,
	).toBe(false);
	expect(violationsListSchema.safeParse({ limit: 51 }).success).toBe(false);
});

test("create contract requires an explicit building confirmation and supported image type", () => {
	expect(
		violationUploadIntentSchema.safeParse({ contentType: "image/svg+xml" })
			.success,
	).toBe(false);
	expect(
		createViolationSchema.safeParse({
			studentName: "Resident",
			studentNim: "123456",
			incidentDate: "2026-11-25",
			description: "Synthetic report",
			uploadIntentId: "d9e9d9e9-1111-4111-8111-111111111111",
			idempotencyKey: "d9e9d9e9-2222-4222-8222-222222222222",
		}).success,
	).toBe(false);
});

test("create contract rejects incident dates in the future", () => {
	expect(
		createViolationSchema.safeParse({
			studentName: "Resident",
			studentNim: "123456",
			violationType: "MEROKOK",
			incidentDate: "9999-12-31",
			description: "Synthetic report",
			uploadIntentId: "d9e9d9e9-1111-4111-8111-111111111111",
			idempotencyKey: "d9e9d9e9-2222-4222-8222-222222222222",
			confirmedBuildingId: "d9e9d9e9-3333-4333-8333-333333333333",
		}).success,
	).toBe(false);
});

test("update contract requires a reason, a change, and rejects future dates", () => {
	const reportId = "d9e9d9e9-1111-4111-8111-111111111111";
	const base = { reportId, expectedVersion: 1, reason: "Correcting a typo" };
	expect(updateViolationSchema.safeParse(base).success).toBe(false);
	expect(
		updateViolationSchema.safeParse({ ...base, studentName: "Resident" })
			.success,
	).toBe(true);
	expect(
		updateViolationSchema.safeParse({
			...base,
			incidentDate: "9999-12-31",
		}).success,
	).toBe(false);
	expect(
		updateViolationSchema.safeParse({
			reportId,
			expectedVersion: 1,
			studentName: "Resident",
		}).success,
	).toBe(false);
});

test("text contracts reject control characters but preserve plain-text markup", () => {
	const base = {
		studentName: "<Resident>",
		studentNim: "123456",
		violationType: "LAINNYA",
		incidentDate: "2026-11-25",
		description: "line one\nline two",
		uploadIntentId: "d9e9d9e9-1111-4111-8111-111111111111",
		idempotencyKey: "d9e9d9e9-2222-4222-8222-222222222222",
		confirmedBuildingId: "d9e9d9e9-3333-4333-8333-333333333333",
	};
	expect(createViolationSchema.safeParse(base).success).toBe(true);
	expect(
		createViolationSchema.safeParse({
			...base,
			description: "bad\u0000input",
		}).success,
	).toBe(false);
});

const validCreate = {
	studentName: "Resident",
	studentNim: "123456",
	violationType: "PULANG_MALAM",
	incidentDate: "2026-11-25",
	description: "Synthetic report",
	uploadIntentId: "d9e9d9e9-1111-4111-8111-111111111111",
	idempotencyKey: "d9e9d9e9-2222-4222-8222-222222222222",
	confirmedBuildingId: "d9e9d9e9-3333-4333-8333-333333333333",
};

test("create requires one of the approved violation types", () => {
	expect(createViolationSchema.safeParse(validCreate).success).toBe(true);
	const { violationType: _omitted, ...withoutType } = validCreate;
	expect(createViolationSchema.safeParse(withoutType).success).toBe(false);
	expect(
		createViolationSchema.safeParse({
			...validCreate,
			violationType: "Merokok",
		}).success,
	).toBe(false);
	expect(VIOLATION_TYPES).toHaveLength(6);
});

test("update accepts a type-only change and list/statistics accept a type filter", () => {
	const base = {
		reportId: "d9e9d9e9-4444-4444-8444-444444444444",
		expectedVersion: 1,
		reason: "Koreksi jenis",
	};
	expect(
		updateViolationSchema.safeParse({ ...base, violationType: "GADUH" })
			.success,
	).toBe(true);
	expect(
		violationsListSchema.safeParse({ violationType: "MABUK" }).success,
	).toBe(true);
	expect(
		violationsStatisticsSchema.safeParse({
			dateFrom: "2026-12-01",
			dateTo: "2026-12-31",
			violationType: "MENCURI",
		}).success,
	).toBe(true);
	expect(violationsListSchema.safeParse({ violationType: "X" }).success).toBe(
		false,
	);
});

test("the same student maps to one offender key regardless of spacing or width", () => {
	expect(normalizeStudentNim(" 1030 1250 01234 ")).toBe("1030125001234");
	expect(normalizeStudentNim("１０３０１２５００１２３４")).toBe(
		"1030125001234",
	);
	expect(normalizeStudentNim("103012a001 ")).toBe("103012A001");
});
