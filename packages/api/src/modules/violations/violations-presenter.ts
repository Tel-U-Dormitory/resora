export type PublicReportRow = {
	id: string;
	publicCode: string;
	studentName: string;
	studentNim: string;
	violationType: string;
	incidentDate: string;
	description: string;
	reporterUserId: string;
	recordedBuildingId: string;
	recordedBuildingName: string;
	ktmObjectKey: string;
	version: number;
	recordedAt: Date;
	updatedAt: Date;
	deletedAt: Date | null;
	deletedByUserId: string | null;
	deleteReason: string | null;
};

export type OffenderSummary = { code: string; reportCount: number };

export function publicReport(
	row: PublicReportRow,
	reporterName: string | null,
	includeDeletedDetails = false,
	offender: OffenderSummary | null = null,
) {
	const redact = row.deletedAt !== null && !includeDeletedDetails;
	return {
		id: row.id,
		publicCode: row.publicCode,
		version: row.version,
		studentName: redact ? null : row.studentName,
		studentNim: redact ? null : row.studentNim,
		violationType: redact ? null : row.violationType,
		offenderCode: redact ? null : (offender?.code ?? null),
		// Active (non-deleted) reports of the same student, this one included.
		offenderReportCount: redact ? null : (offender?.reportCount ?? null),
		incidentDate: redact ? null : row.incidentDate,
		description: redact ? null : row.description,
		reporterUserId: redact ? null : row.reporterUserId,
		reporterName: redact ? null : reporterName,
		recordedBuildingId: row.recordedBuildingId,
		recordedBuildingName: row.recordedBuildingName,
		recordedAt: row.recordedAt,
		updatedAt: row.updatedAt,
		deletedAt: row.deletedAt,
		deletedByUserId: redact ? null : row.deletedByUserId,
		deleteReason: row.deleteReason,
	};
}
