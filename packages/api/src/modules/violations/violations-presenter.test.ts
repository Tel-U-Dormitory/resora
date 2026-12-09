import { expect, test } from "bun:test";
import { type PublicReportRow, publicReport } from "./violations-presenter";

const deletedReport: PublicReportRow = {
	id: "synthetic-report",
	publicCode: "PLG-0123456789",
	studentName: "Synthetic Resident",
	studentNim: "0000000001",
	violationType: "GADUH",
	incidentDate: "2026-11-20",
	description: "Synthetic report description",
	reporterUserId: "synthetic-reporter",
	recordedBuildingId: "synthetic-building",
	recordedBuildingName: "Synthetic Building",
	ktmObjectKey: "violations/ktm/synthetic-object",
	version: 4,
	recordedAt: new Date("2026-11-20T10:00:00Z"),
	updatedAt: new Date("2026-11-21T10:00:00Z"),
	deletedAt: new Date("2026-11-21T10:00:00Z"),
	deletedByUserId: "synthetic-deleter",
	deleteReason: "Synthetic reason",
};

test("active SR tombstone excludes deleted report details and identities", () => {
	const dto = publicReport(deletedReport, null);
	expect(dto).toMatchObject({
		publicCode: deletedReport.publicCode,
		studentName: null,
		studentNim: null,
		violationType: null,
		offenderCode: null,
		offenderReportCount: null,
		incidentDate: null,
		description: null,
		reporterUserId: null,
		reporterName: null,
		deletedByUserId: null,
		deleteReason: "Synthetic reason",
	});
});

test("a tombstone never leaks the offender identity even when it is supplied", () => {
	const dto = publicReport(deletedReport, null, false, {
		code: "PLR-0123456789",
		reportCount: 3,
	});
	expect(dto.offenderCode).toBeNull();
	expect(dto.offenderReportCount).toBeNull();
});

test("a visible report exposes the shared offender code and active report count", () => {
	const dto = publicReport(
		{
			...deletedReport,
			deletedAt: null,
			deletedByUserId: null,
			deleteReason: null,
		},
		"Synthetic Reporter",
		false,
		{ code: "PLR-0123456789", reportCount: 3 },
	);
	expect(dto).toMatchObject({
		violationType: "GADUH",
		offenderCode: "PLR-0123456789",
		offenderReportCount: 3,
	});
});

test("SUPERADMIN projection can include deleted report details for audit", () => {
	const dto = publicReport(deletedReport, "Synthetic Reporter", true);
	expect(dto).toMatchObject({
		studentName: deletedReport.studentName,
		studentNim: deletedReport.studentNim,
		violationType: "GADUH",
		incidentDate: deletedReport.incidentDate,
		description: deletedReport.description,
		reporterUserId: deletedReport.reporterUserId,
		deletedByUserId: deletedReport.deletedByUserId,
	});
});
