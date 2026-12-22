import { z } from "zod";

export const EVALUATION_WEIGHTS = {
	ANNUAL: 0.25,
	MONTHLY: 0.1,
	WEEKLY: 0.1,
	DEPARTMENT: 0.25,
	GFORM: 0.5,
} as const;

export const EVALUATION_INDICATORS = [
	"Komitmen",
	"Teamwork",
	"Komunikasi",
	"Kontribusi",
] as const;

export const EVALUATION_STATUS_LABELS = {
	BELUM_TERSEDIA: "Belum tersedia",
	BELUM_LENGKAP: "Belum lengkap",
	SIAP_DIFINALISASI: "Siap difinalisasi",
	FINAL: "Final",
} as const;

export type EvaluationReadinessStatus = keyof typeof EVALUATION_STATUS_LABELS;

function containsForbiddenControls(value: string) {
	return [...value].some((character) => {
		const codePoint = character.codePointAt(0) ?? 0;
		return (
			(codePoint < 32 && ![9, 10, 13].includes(codePoint)) || codePoint === 127
		);
	});
}

export function plainEvaluationText(
	minimum: number,
	maximum: number,
	multiline = false,
) {
	return z
		.string()
		.trim()
		.min(minimum)
		.max(maximum)
		.refine(
			(value) =>
				!containsForbiddenControls(value) &&
				(multiline || !/[\r\n\t]/.test(value)),
			{ message: "EVALUATION_TEXT_INVALID" },
		);
}

const isoDate = z.iso.date();

export const scheduleWindowSchema = z
	.object({
		startsOn: isoDate.nullable().default(null),
		endsOn: isoDate.nullable().default(null),
		cadenceNote: plainEvaluationText(1, 160).nullable().default(null),
	})
	.strict()
	.refine(
		(value) =>
			!value.startsOn || !value.endsOn || value.startsOn <= value.endsOn,
		{ message: "EVALUATION_SCHEDULE_RANGE_INVALID" },
	);

export const evaluationSchedulesSchema = z
	.object({
		annualEvent: scheduleWindowSchema.default({
			startsOn: null,
			endsOn: null,
			cadenceNote: "Evaluasi setiap 3 bulan",
		}),
		monthlyEvent: scheduleWindowSchema.default({
			startsOn: null,
			endsOn: null,
			cadenceNote: "Evaluasi setiap 3 bulan",
		}),
		weeklyEvent: scheduleWindowSchema.default({
			startsOn: null,
			endsOn: null,
			cadenceNote: "Evaluasi setiap 2 minggu",
		}),
		department: scheduleWindowSchema.default({
			startsOn: null,
			endsOn: null,
			cadenceNote: "Evaluasi setiap 3 bulan",
		}),
		gform: scheduleWindowSchema.default({
			startsOn: null,
			endsOn: null,
			cadenceNote: "Evaluasi setiap 3 bulan",
		}),
		external: scheduleWindowSchema.default({
			startsOn: null,
			endsOn: null,
			cadenceNote: "Jadwal evaluasi eksternal belum ditentukan",
		}),
	})
	.strict();

export const evaluationWeightsConfigSchema = z
	.object({
		annual: z.number().finite().min(0).max(2),
		monthly: z.number().finite().min(0).max(2),
		weekly: z.number().finite().min(0).max(2),
		department: z.number().finite().min(0).max(2),
		gform: z.number().finite().min(0).max(2),
	})
	.strict();

export const evaluationRulesConfigSchema = z
	.object({
		allowPostDeadlinePartial: z.boolean().default(true),
		committeePeerSameDivision: z.boolean().default(true),
		kadivEvaluatesPeers: z.boolean().default(false),
		custom5kCategories: z
			.array(plainEvaluationText(1, 80))
			.min(1)
			.max(15)
			.default([
				"Kesehatan / Sakit",
				"Keluarga / Kedukaan",
				"Kuliah / Akademik",
				"Kegiatan Kampus Resmi",
				"Kondisi Darurat",
			]),
	})
	.strict();

/** Pedoman §10.3: the lock day and its reminders, counted from the end date. */
export const evaluationLockScheduleSchema = z
	.object({
		enabled: z.boolean(),
		daysAfterEnd: z.number().int().min(1).max(60),
		reminderDays: z
			.array(z.number().int().min(1).max(60))
			.max(5)
			.transform((days) => [...new Set(days)].sort((a, b) => a - b)),
	})
	.strict()
	.refine((v) => v.reminderDays.every((day) => day <= v.daysAfterEnd), {
		message: "EVALUATION_REMINDER_AFTER_LOCK",
	});

export const createEvaluationPeriodSchema = z
	.object({
		srPeriodId: z.uuid(),
		name: plainEvaluationText(1, 120),
		periodKind: z.enum(["QUARTERLY", "CUSTOM"]).default("QUARTERLY"),
		quarterNumber: z.number().int().min(1).max(12).nullable().default(null),
		startsOn: isoDate.nullable().optional(),
		endsOn: isoDate.nullable().optional(),
		isActive: z.boolean().default(true),
		sidakMaxPoints: z.number().finite().positive().max(100).default(10),
		performanceThreshold: z
			.number()
			.finite()
			.min(0)
			.max(1000)
			.nullable()
			.default(null),
		schedules: evaluationSchedulesSchema.optional(),
		weightsConfig: evaluationWeightsConfigSchema.optional(),
		evaluatorRulesConfig: evaluationRulesConfigSchema.optional(),
	})
	.strict()
	.refine(
		(v) =>
			(!v.startsOn && !v.endsOn) ||
			(Boolean(v.startsOn) && Boolean(v.endsOn) && v.startsOn! <= v.endsOn!),
		{ message: "EVALUATION_DATE_RANGE_INVALID" },
	);

export const generateQuarterlyPeriodsSchema = z
	.object({
		srPeriodId: z.uuid(),
		setFirstActive: z.boolean().default(true),
		weightsConfig: evaluationWeightsConfigSchema.optional(),
		evaluatorRulesConfig: evaluationRulesConfigSchema.optional(),
		quarters: z
			.array(
				z
					.object({
						name: plainEvaluationText(1, 120),
						quarterNumber: z.number().int().min(1).max(12),
						startsOn: isoDate,
						endsOn: isoDate,
					})
					.strict()
					.refine((q) => q.startsOn <= q.endsOn, {
						message: "EVALUATION_DATE_RANGE_INVALID",
					}),
			)
			.min(1)
			.max(12)
			.optional(),
	})
	.strict();

export const updateEvaluationPeriodConfigSchema = z
	.object({
		evaluationPeriodId: z.uuid(),
		name: plainEvaluationText(1, 120).optional(),
		periodKind: z.enum(["QUARTERLY", "CUSTOM"]).optional(),
		quarterNumber: z.number().int().min(1).max(12).nullable().optional(),
		// Dates can move but never be cleared: the schedule depends on them.
		startsOn: isoDate.optional(),
		endsOn: isoDate.optional(),
		sidakMaxPoints: z.number().finite().positive().max(100).optional(),
		performanceThreshold: z
			.number()
			.finite()
			.min(0)
			.max(1000)
			.nullable()
			.optional(),
		schedules: evaluationSchedulesSchema.optional(),
		lockSchedule: evaluationLockScheduleSchema.optional(),
		weightsConfig: evaluationWeightsConfigSchema.optional(),
		evaluatorRulesConfig: evaluationRulesConfigSchema.optional(),
		reason: plainEvaluationText(1, 500).default(
			"Pembaruan konfigurasi periode",
		),
	})
	.strict()
	.refine(
		(value) =>
			value.name !== undefined ||
			value.periodKind !== undefined ||
			value.quarterNumber !== undefined ||
			value.startsOn !== undefined ||
			value.endsOn !== undefined ||
			value.sidakMaxPoints !== undefined ||
			value.performanceThreshold !== undefined ||
			value.schedules !== undefined ||
			value.lockSchedule !== undefined ||
			value.weightsConfig !== undefined ||
			value.evaluatorRulesConfig !== undefined,
		{ message: "EVALUATION_PERIOD_UPDATE_EMPTY" },
	);

export const setActiveEvaluationPeriodSchema = z
	.object({
		evaluationPeriodId: z.uuid(),
	})
	.strict();

export const evaluationPeriodIdSchema = z
	.object({
		evaluationPeriodId: z.uuid(),
	})
	.strict();

export const eventEvaluationTaskSchema = z
	.object({
		eventId: z.uuid(),
	})
	.strict();

export const evaluationEventCategorySchema = z.enum([
	"ANNUAL",
	"MONTHLY",
	"WEEKLY",
]);

export const indicatorScoreSchema = z.number().finite().min(0).max(100);

export const configurePeriodEventSchema = z
	.object({
		evaluationPeriodId: z.uuid(),
		eventId: z.uuid(),
		category: evaluationEventCategorySchema,
		isMandatory: z.boolean().default(true),
		evaluationClosesAt: z.iso.datetime().nullable().optional(),
		reason: plainEvaluationText(1, 500).default(
			"Penetapan event penilaian periode",
		),
	})
	.strict();

export const upsertManualEvaluationScoreSchema = z
	.object({
		evaluationPeriodId: z.uuid(),
		targetKind: z.enum(["EVENT", "DEPARTMENT"]),
		periodEventId: z.uuid().optional(),
		quarterNumber: z.number().int().min(1).max(12).optional(),
		targetUserId: z.string().trim().min(1).max(128),
		/**
		 * Backfill from HCO backup data: the score is recorded on behalf of the
		 * real evaluator (must be a valid evaluator for the target). Required for
		 * EVENT; optional for DEPARTMENT (defaults to the primary evaluator).
		 */
		evaluatorUserId: z.string().trim().min(1).max(128).optional(),
		commitment: indicatorScoreSchema,
		teamwork: indicatorScoreSchema,
		communication: indicatorScoreSchema,
		contribution: indicatorScoreSchema,
		comment: plainEvaluationText(1, 2000, true).nullable().optional(),
		reason: plainEvaluationText(3, 500),
	})
	.strict()
	.refine(
		(v) =>
			(v.targetKind === "EVENT" &&
				Boolean(v.periodEventId) &&
				Boolean(v.evaluatorUserId)) ||
			v.targetKind === "DEPARTMENT",
		{ message: "MANUAL_EVALUATION_TARGET_INCOMPLETE" },
	);

export const manualEvaluatorOptionsSchema = z
	.object({
		evaluationPeriodId: z.uuid(),
		targetKind: z.enum(["EVENT", "DEPARTMENT"]),
		periodEventId: z.uuid().optional(),
		targetUserId: z.string().trim().min(1).max(128),
	})
	.strict();

export const submitEventEvaluationSchema = z
	.object({
		evaluationPeriodId: z.uuid(),
		periodEventId: z.uuid(),
		targetUserId: z.string().trim().min(1).max(128),
		commitment: indicatorScoreSchema,
		teamwork: indicatorScoreSchema,
		communication: indicatorScoreSchema,
		contribution: indicatorScoreSchema,
		comment: plainEvaluationText(1, 2000, true).nullable().optional(),
	})
	.strict();

export const listDepartmentTasksSchema = z
	.object({
		evaluationPeriodId: z.uuid(),
		quarterNumber: z.number().int().min(1).max(4).default(1),
	})
	.strict();

export const submitDepartmentEvaluationSchema = z
	.object({
		evaluationPeriodId: z.uuid(),
		quarterNumber: z.number().int().min(1).max(4).default(1),
		targetUserId: z.string().trim().min(1).max(128),
		commitment: indicatorScoreSchema,
		teamwork: indicatorScoreSchema,
		communication: indicatorScoreSchema,
		contribution: indicatorScoreSchema,
		comment: plainEvaluationText(1, 2000, true).nullable().optional(),
	})
	.strict();

/** Pedoman §6: KKA and Help Desk follow the same external evaluation rules. */
export const externalRespondentRoles = [
	"ASUS",
	"DITMAWA",
	"KKA",
	"HELP_DESK",
] as const;
export const respondentRoleSchema = z.enum([
	"SR",
	"MABA",
	...externalRespondentRoles,
]);

/** Accepts sheet spellings such as "help desk"; null when it is not a role. */
export function parseRespondentRole(raw: string) {
	const parsed = respondentRoleSchema.safeParse(
		raw
			.trim()
			.toUpperCase()
			.replace(/[\s-]+/g, "_")
			.replace("HELPDESK", "HELP_DESK"),
	);
	return parsed.success ? parsed.data : null;
}

export const gformSourceTypeSchema = z.enum([
	"SR_MABA",
	"EXTERNAL_ASUS_DITMAWA",
]);

/** Most scale questions one respondent form may hold (Pedoman §5.1: flexible). */
export const GFORM_MAX_QUESTIONS = 40;

/** Pedoman §5.3: sum of 1–5 answers on a 0–100 scale, for any question count. */
export function normalizedGformScore(total: number, questionCount: number) {
	return (total * 100) / (questionCount * 5);
}

/** Highest N among q1..qN / p1..pN headers; a gap then shows as a missing answer. */
export function countQuestionHeaders(headers: string[]) {
	return headers.reduce((highest, header) => {
		const match = /^[qp](\d{1,3})$/i.exec(header.trim());
		return Math.max(highest, match ? Number(match[1]) : 0);
	}, 0);
}

export const gformImportRowSchema = z
	.object({
		rowNumber: z.number().int().min(1).max(10_000),
		respondentKey: plainEvaluationText(1, 160),
		respondentRole: respondentRoleSchema,
		targetNim: plainEvaluationText(1, 64),
		buildingCode: plainEvaluationText(1, 32).nullable().optional(),
		answers: z.array(z.number().finite()).max(GFORM_MAX_QUESTIONS),
		comment: plainEvaluationText(1, 2000, true).nullable().optional(),
	})
	.strict();

export const previewGformImportSchema = z
	.object({
		evaluationPeriodId: z.uuid(),
		sourceType: gformSourceTypeSchema,
		cycleNumber: z.number().int().min(1).max(12).default(1),
		sourceReference: plainEvaluationText(1, 160),
		/** Questions on the source form; rows with fewer answers are incomplete. */
		questionCount: z.number().int().min(1).max(GFORM_MAX_QUESTIONS),
		rows: z.array(gformImportRowSchema).min(1).max(2000),
	})
	.strict();

export const confirmGformImportSchema = previewGformImportSchema
	.extend({
		skipDuplicates: z.boolean().default(false),
	})
	.strict();

export const listGformImportsSchema = z
	.object({
		evaluationPeriodId: z.uuid(),
		sourceType: gformSourceTypeSchema.optional(),
	})
	.strict();

export const attendanceActivityTypeSchema = z.enum([
	"RAPAT_ALL_PANITIA",
	"EVENT_BESAR",
	"EVENT_SEBAGIAN",
	"SIDAK",
]);

// Pedoman §7.4 complete 8-status attendance point table (includes IZIN_5K = 4).
export const attendanceFallbackStatusSchema = z.enum([
	"HADIR_TEPAT_WAKTU",
	"TERLAMBAT_DENGAN_IZIN",
	"TERLAMBAT_TANPA_IZIN_MAX_15",
	"TERLAMBAT_DENGAN_IZIN_LEBIH_15",
	"TERLAMBAT_TANPA_IZIN_LEBIH_15",
	"IZIN_5K",
	"IZIN_DI_LUAR_5K",
	"ALFA",
]);

export const ATTENDANCE_STATUS_BASE_10: Record<
	z.infer<typeof attendanceFallbackStatusSchema>,
	number
> = {
	HADIR_TEPAT_WAKTU: 10,
	TERLAMBAT_DENGAN_IZIN: 8,
	TERLAMBAT_TANPA_IZIN_MAX_15: 7,
	TERLAMBAT_DENGAN_IZIN_LEBIH_15: 6,
	TERLAMBAT_TANPA_IZIN_LEBIH_15: 5,
	IZIN_5K: 4,
	IZIN_DI_LUAR_5K: 3,
	ALFA: 0,
};

export function calculateFallbackAttendancePoints(
	activityType: z.infer<typeof attendanceActivityTypeSchema>,
	status: z.infer<typeof attendanceFallbackStatusSchema>,
	sidakMaxPoints: number,
) {
	const maxPoints =
		activityType === "EVENT_SEBAGIAN"
			? 6
			: activityType === "SIDAK"
				? sidakMaxPoints
				: 10;
	const base = ATTENDANCE_STATUS_BASE_10[status];
	// Pedoman §13.14: full precision; rounding happens only when displayed.
	return { maxPoints, earnedPoints: (base * maxPoints) / 10 };
}

export const recordAttendanceFallbackSchema = z
	.object({
		evaluationPeriodId: z.uuid(),
		targetUserId: z.string().trim().min(1).max(128),
		activityType: attendanceActivityTypeSchema,
		activityTitle: plainEvaluationText(1, 160),
		activityDate: isoDate,
		attendanceStatus: attendanceFallbackStatusSchema,
		sourceKind: z
			.enum(["MANUAL_FALLBACK", "IMPORT_FALLBACK"])
			.default("MANUAL_FALLBACK"),
		sourceReference: plainEvaluationText(1, 160).nullable().optional(),
		notes: plainEvaluationText(1, 500, true),
	})
	.strict();

export const listAttendancePointsSchema = z
	.object({
		evaluationPeriodId: z.uuid(),
		targetUserId: z.string().trim().min(1).max(128).optional(),
	})
	.strict();

export const finalizeEvaluationPeriodSchema = z
	.object({
		evaluationPeriodId: z.uuid(),
		reason: plainEvaluationText(1, 500).default(
			"Finalisasi hasil penilaian KPI periode",
		),
		/** Lock with "Belum lengkap" members once the period is over (§10.3). */
		allowIncomplete: z.boolean().default(false),
	})
	.strict();

export const openEvaluationRevisionSchema = z
	.object({
		evaluationPeriodId: z.uuid(),
		reason: plainEvaluationText(1, 1000, true),
	})
	.strict();

export const correctEvaluationScoreSchema = z
	.object({
		evaluationPeriodId: z.uuid(),
		scoreType: z.enum(["EVENT_SCORE", "DEPARTMENT_SCORE"]),
		scoreId: z.uuid(),
		commitment: indicatorScoreSchema,
		teamwork: indicatorScoreSchema,
		communication: indicatorScoreSchema,
		contribution: indicatorScoreSchema,
		reason: plainEvaluationText(1, 1000, true),
	})
	.strict();

export const recapFilterSchema = z
	.object({
		evaluationPeriodId: z.uuid(),
		query: plainEvaluationText(1, 120).optional(),
		departmentCode: plainEvaluationText(1, 32).optional(),
		buildingCode: plainEvaluationText(1, 32).optional(),
		aggregateOnly: z.boolean().default(false),
	})
	.strict();

export const memberDetailSchema = z
	.object({
		evaluationPeriodId: z.uuid(),
		targetUserId: z.string().trim().min(1).max(128),
	})
	.strict();

export const ownRecapSchema = z
	.object({
		evaluationPeriodId: z.uuid().optional(),
	})
	.strict();

export const evaluationDashboardSummarySchema = z
	.object({
		mode: z.enum(["personal", "management"]).default("personal"),
	})
	.strict();

export const evaluationAuditHistorySchema = z
	.object({
		evaluationPeriodId: z.uuid(),
		targetUserId: z.string().trim().min(1).max(128).optional(),
	})
	.strict();

export function parseCsvLine(line: string): string[] {
	const cells: string[] = [];
	let current = "";
	let inQuotes = false;
	for (let i = 0; i < line.length; i++) {
		const ch = line[i];
		if (ch === '"') {
			if (inQuotes && line[i + 1] === '"') {
				current += '"';
				i++;
			} else {
				inQuotes = !inQuotes;
			}
		} else if (ch === "," && !inQuotes) {
			cells.push(current.trim());
			current = "";
		} else {
			current += ch;
		}
	}
	cells.push(current.trim());
	return cells;
}

export function parseGformCsv(
	csvText: string,
	sourceType: z.infer<typeof gformSourceTypeSchema>,
): {
	questionCount: number;
	rows: Array<z.input<typeof gformImportRowSchema>>;
} {
	const lines = csvText
		.replace(/\r\n/g, "\n")
		.replace(/\r/g, "\n")
		.split("\n")
		.filter((line) => line.trim().length > 0);
	if (lines.length < 2) return { questionCount: 0, rows: [] };
	const header = parseCsvLine(lines[0] ?? "").map((h) => h.toLowerCase());
	const col = (names: string[]) =>
		names.map((n) => header.indexOf(n)).find((idx) => idx >= 0) ?? -1;
	const respondentIdx = col([
		"respondent_id",
		"respondent_key",
		"responden",
		"email",
	]);
	const roleIdx = col(["respondent_role", "role", "peran"]);
	const targetIdx = col(["target_nim", "nim_target", "nim"]);
	const buildingIdx = col(["building_code", "gedung"]);
	const commentIdx = col(["comment", "komentar", "feedback"]);
	const questionCount = countQuestionHeaders(header);
	const qIndices = Array.from({ length: questionCount }, (_, idx) =>
		col([`q${idx + 1}`, `p${idx + 1}`]),
	);

	const rows = lines.slice(1).map((line, index) => {
		const cells = parseCsvLine(line);
		const role =
			parseRespondentRole(cells[roleIdx] ?? "") ??
			(sourceType === "SR_MABA" ? "MABA" : "ASUS");
		const answers = qIndices
			.map((idx) => (idx >= 0 ? Number(cells[idx]) : Number.NaN))
			.filter((n) => Number.isFinite(n));
		const comment = commentIdx >= 0 ? (cells[commentIdx] ?? "").trim() : "";
		const buildingCode =
			buildingIdx >= 0 ? (cells[buildingIdx] ?? "").trim() : "";
		return {
			rowNumber: index + 2,
			respondentKey: cells[respondentIdx] ?? "",
			respondentRole: role,
			targetNim: cells[targetIdx] ?? "",
			buildingCode: buildingCode || null,
			answers,
			comment: comment || null,
		};
	});
	return { questionCount, rows };
}

export const sheetColumnMappingSchema = z
	.object({
		respondentKeyColumn: plainEvaluationText(1, 120),
		respondentRoleColumn: plainEvaluationText(1, 120).nullable().default(null),
		defaultRespondentRole: respondentRoleSchema,
		targetNimColumn: plainEvaluationText(1, 120),
		buildingCodeColumn: plainEvaluationText(1, 120).nullable().default(null),
		questionColumns: z
			.array(plainEvaluationText(1, 120))
			.max(GFORM_MAX_QUESTIONS)
			.default([]),
		commentColumn: plainEvaluationText(1, 120).nullable().default(null),
	})
	.strict();

export const upsertSheetSourceSchema = z
	.object({
		id: z.uuid().optional(),
		evaluationPeriodId: z.uuid(),
		sourceType: gformSourceTypeSchema,
		cycleNumber: z.number().int().min(1).max(12).default(1),
		label: plainEvaluationText(1, 120),
		spreadsheetUrl: z.url().max(600),
		columnMapping: sheetColumnMappingSchema,
		isActive: z.boolean().default(true),
	})
	.strict();

export const deleteSheetSourceSchema = z
	.object({
		sheetSourceId: z.uuid(),
	})
	.strict();

export const previewSheetSourceSchema = z
	.object({
		sheetSourceId: z.uuid(),
		maxPreviewRows: z.number().int().min(1).max(200).default(50),
	})
	.strict();

export const syncSheetSourceSchema = z
	.object({
		sheetSourceId: z.uuid(),
		skipDuplicates: z.boolean().default(true),
	})
	.strict();

export const listModerationCommentsSchema = z
	.object({
		evaluationPeriodId: z.uuid(),
		status: z.enum(["VISIBLE", "HIDDEN"]).optional(),
	})
	.strict();

export const moderateCommentSchema = z
	.object({
		evaluationPeriodId: z.uuid(),
		sourceKind: z.enum(["EVENT_SCORE", "DEPARTMENT_SCORE", "GFORM_RESPONSE"]),
		recordId: z.uuid(),
		status: z.enum(["VISIBLE", "HIDDEN"]),
		reason: plainEvaluationText(3, 500),
	})
	.strict();

export const annualRecapSchema = z
	.object({
		srPeriodId: z.uuid(),
	})
	.strict();
