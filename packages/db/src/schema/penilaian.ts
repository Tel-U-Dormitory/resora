import { defineRelationsPart, sql } from "drizzle-orm";
import {
	boolean,
	check,
	date,
	doublePrecision,
	index,
	integer,
	jsonb,
	pgTable,
	primaryKey,
	text,
	timestamp,
	uniqueIndex,
	uuid,
} from "drizzle-orm/pg-core";
import { user } from "./auth";
import { events } from "./events";
import { srPeriods } from "./identity";

export const publicFormRateLimits = pgTable(
	"public_form_rate_limits",
	{
		kind: text("kind").notNull(),
		clientKey: text("client_key").notNull(),
		count: integer("count").notNull(),
		expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
	},
	(t) => [
		primaryKey({ columns: [t.kind, t.clientKey] }),
		index("public_form_rate_limits_expiry_idx").on(t.kind, t.expiresAt),
		check(
			"public_form_rate_limits_kind",
			sql`${t.kind} IN ('read', 'submit', 'register')`,
		),
		check("public_form_rate_limits_count", sql`${t.count} BETWEEN 1 AND 60`),
	],
).enableRLS();

export type EvaluationScheduleWindow = {
	startsOn: string | null;
	endsOn: string | null;
	cadenceNote: string | null;
};

export type EvaluationPeriodSchedules = {
	annualEvent: EvaluationScheduleWindow;
	monthlyEvent: EvaluationScheduleWindow;
	weeklyEvent: EvaluationScheduleWindow;
	department: EvaluationScheduleWindow;
	gform: EvaluationScheduleWindow;
	external: EvaluationScheduleWindow;
};

export type EvaluationPeriodStatus = "OPEN" | "FINAL" | "REVISING";
export type EvaluationPeriodKind = "QUARTERLY" | "CUSTOM";
export type EvaluationWeightsConfig = {
	annual: number;
	monthly: number;
	weekly: number;
	department: number;
	gform: number;
};
export type EvaluationRulesConfig = {
	allowPostDeadlinePartial: boolean;
	committeePeerSameDivision: boolean;
	kadivEvaluatesPeers: boolean;
	custom5kCategories: string[];
};
/** Pedoman §10.3: automatic lock and reminders, in days after the period ends. */
export type EvaluationLockSchedule = {
	enabled: boolean;
	daysAfterEnd: number;
	reminderDays: number[];
};
export type EvaluationCommentModerationStatus = "VISIBLE" | "HIDDEN";
export type EvaluationSheetSyncStatus = "NEVER" | "SUCCESS" | "FAILED";
export type EvaluationSheetColumnMapping = {
	respondentKeyColumn: string;
	respondentRoleColumn: string | null;
	defaultRespondentRole: EvaluationFormRespondentRole;
	targetNimColumn: string;
	buildingCodeColumn: string | null;
	questionColumns: string[];
	commentColumn: string | null;
};

export const DEFAULT_EVALUATION_WEIGHTS_CONFIG: EvaluationWeightsConfig = {
	annual: 0.25,
	monthly: 0.1,
	weekly: 0.1,
	department: 0.25,
	gform: 0.5,
};

export const DEFAULT_EVALUATION_RULES_CONFIG: EvaluationRulesConfig = {
	allowPostDeadlinePartial: true,
	committeePeerSameDivision: true,
	kadivEvaluatesPeers: false,
	custom5kCategories: [
		"Kesehatan / Sakit",
		"Keluarga / Kedukaan",
		"Kuliah / Akademik",
		"Kegiatan Kampus Resmi",
		"Kondisi Darurat",
	],
};

export const DEFAULT_EVALUATION_LOCK_SCHEDULE: EvaluationLockSchedule = {
	enabled: true,
	daysAfterEnd: 7,
	reminderDays: [3, 6],
};

export type EvaluationEventCategory = "ANNUAL" | "MONTHLY" | "WEEKLY";
export type EvaluationGformSourceType = "SR_MABA" | "EXTERNAL_ASUS_DITMAWA";
export type EvaluationAttendanceActivityType =
	| "RAPAT_ALL_PANITIA"
	| "EVENT_BESAR"
	| "EVENT_SEBAGIAN"
	| "SIDAK";
export type EvaluationAttendanceStatus =
	| "HADIR_TEPAT_WAKTU"
	| "TERLAMBAT_DENGAN_IZIN"
	| "TERLAMBAT_TANPA_IZIN_MAX_15"
	| "TERLAMBAT_DENGAN_IZIN_LEBIH_15"
	| "TERLAMBAT_TANPA_IZIN_LEBIH_15"
	| "IZIN_5K"
	| "IZIN_DI_LUAR_5K"
	| "ALFA";
export type EvaluationPointTransactionType = "ADDITION" | "DEDUCTION";
export type EvaluationFormAudience = "SR" | "EXTERNAL";
export type EvaluationFormRespondentRole =
	| "SR"
	| "MABA"
	| "ASUS"
	| "DITMAWA"
	| "KKA"
	| "HELP_DESK";
export type EvaluationFormTargetScope = "BUILDING" | "DEPARTMENT" | "ALL";
export type EvaluationFormLinkedComponent =
	| "NONE"
	| "SR_MABA"
	| "EXTERNAL_ASUS_DITMAWA";
export type EvaluationFormStatus = "DRAFT" | "PUBLISHED" | "CLOSED";
export type EvaluationFormQuestionKind =
	| "SCALE_5"
	| "CHOICE"
	| "SHORT_TEXT"
	| "PARAGRAPH";
/** Answers keyed by question id: scale/choice index as number, text as string. */
export type EvaluationFormAnswers = Record<string, number | string>;
export type EvaluationPointTransactionStatus =
	| "PENDING"
	| "APPROVED"
	| "REJECTED";

export const evaluationPeriods = pgTable(
	"evaluation_periods",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		srPeriodId: uuid("sr_period_id")
			.notNull()
			.references(() => srPeriods.id),
		name: text("name").notNull(),
		periodKind: text("period_kind")
			.$type<EvaluationPeriodKind>()
			.notNull()
			.default("QUARTERLY"),
		quarterNumber: integer("quarter_number"),
		startsOn: date("starts_on", { mode: "string" }),
		endsOn: date("ends_on", { mode: "string" }),
		status: text("status")
			.$type<EvaluationPeriodStatus>()
			.notNull()
			.default("OPEN"),
		version: integer("version").notNull().default(1),
		configVersion: integer("config_version").notNull().default(1),
		isActive: boolean("is_active").notNull().default(false),
		schedules: jsonb("schedules").$type<EvaluationPeriodSchedules>().notNull(),
		weightsConfig: jsonb("weights_config")
			.$type<EvaluationWeightsConfig>()
			.notNull()
			.default(DEFAULT_EVALUATION_WEIGHTS_CONFIG),
		evaluatorRulesConfig: jsonb("evaluator_rules_config")
			.$type<EvaluationRulesConfig>()
			.notNull()
			.default(DEFAULT_EVALUATION_RULES_CONFIG),
		lockSchedule: jsonb("lock_schedule")
			.$type<EvaluationLockSchedule>()
			.notNull()
			.default(DEFAULT_EVALUATION_LOCK_SCHEDULE),
		sidakMaxPoints: doublePrecision("sidak_max_points").notNull().default(10),
		// Null until HCO configures an official performance threshold (FR-EVAL-028 / D08).
		performanceThreshold: doublePrecision("performance_threshold"),
		// Null when auto-generated by SYSTEM from active SR tenure period (A-9).
		createdByUserId: text("created_by_user_id").references(() => user.id),
		finalizedAt: timestamp("finalized_at", { withTimezone: true }),
		// Null on a FINAL period means SYSTEM locked it on schedule (Pedoman §10.3).
		finalizedByUserId: text("finalized_by_user_id").references(() => user.id),
		createdAt: timestamp("created_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
		updatedAt: timestamp("updated_at", { withTimezone: true })
			.defaultNow()
			.$onUpdate(() => new Date())
			.notNull(),
	},
	(t) => [
		check(
			"evaluation_periods_name_nonblank",
			sql`length(btrim(${t.name})) > 0`,
		),
		check(
			"evaluation_periods_status_valid",
			sql`${t.status} IN ('OPEN', 'FINAL', 'REVISING')`,
		),
		check(
			"evaluation_periods_kind_valid",
			sql`${t.periodKind} IN ('QUARTERLY', 'CUSTOM')`,
		),
		check(
			"evaluation_periods_quarter_valid",
			sql`${t.quarterNumber} IS NULL OR ${t.quarterNumber} BETWEEN 1 AND 12`,
		),
		check(
			"evaluation_periods_date_range_valid",
			sql`(${t.startsOn} IS NULL AND ${t.endsOn} IS NULL) OR (${t.startsOn} IS NOT NULL AND ${t.endsOn} IS NOT NULL AND ${t.startsOn} <= ${t.endsOn})`,
		),
		check(
			"evaluation_periods_lock_schedule_valid",
			sql`jsonb_typeof(${t.lockSchedule}->'enabled') = 'boolean' AND jsonb_typeof(${t.lockSchedule}->'daysAfterEnd') = 'number' AND jsonb_typeof(${t.lockSchedule}->'reminderDays') = 'array'`,
		),
		check("evaluation_periods_version_valid", sql`${t.version} > 0`),
		check(
			"evaluation_periods_config_version_valid",
			sql`${t.configVersion} > 0`,
		),
		check(
			"evaluation_periods_sidak_max_positive",
			sql`${t.sidakMaxPoints} > 0`,
		),
		check(
			"evaluation_periods_threshold_valid",
			sql`${t.performanceThreshold} IS NULL OR ${t.performanceThreshold} >= 0`,
		),
		check(
			"evaluation_periods_finalized_consistent",
			sql`(${t.status} = 'FINAL' AND ${t.finalizedAt} IS NOT NULL) OR (${t.status} IN ('OPEN', 'REVISING') AND ${t.finalizedAt} IS NULL AND ${t.finalizedByUserId} IS NULL)`,
		),
		uniqueIndex("evaluation_periods_name_idx").on(t.name),
		uniqueIndex("evaluation_periods_single_active_idx")
			.on(t.isActive)
			.where(sql`${t.isActive} = true`),
		index("evaluation_periods_sr_period_idx").on(t.srPeriodId),
	],
).enableRLS();

export const evaluationPeriodEvents = pgTable(
	"evaluation_period_events",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		evaluationPeriodId: uuid("evaluation_period_id")
			.notNull()
			.references(() => evaluationPeriods.id),
		eventId: uuid("event_id")
			.notNull()
			.references(() => events.id),
		category: text("category").$type<EvaluationEventCategory>().notNull(),
		isMandatory: boolean("is_mandatory").notNull().default(true),
		evaluationClosesAt: timestamp("evaluation_closes_at", {
			withTimezone: true,
		}),
		// Null when auto-categorized by SYSTEM from event metadata (A-9).
		configuredByUserId: text("configured_by_user_id").references(() => user.id),
		createdAt: timestamp("created_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
		updatedAt: timestamp("updated_at", { withTimezone: true })
			.defaultNow()
			.$onUpdate(() => new Date())
			.notNull(),
	},
	(t) => [
		check(
			"evaluation_period_events_category_valid",
			sql`${t.category} IN ('ANNUAL', 'MONTHLY', 'WEEKLY')`,
		),
		uniqueIndex("evaluation_period_events_period_event_idx").on(
			t.evaluationPeriodId,
			t.eventId,
		),
		index("evaluation_period_events_period_category_idx").on(
			t.evaluationPeriodId,
			t.category,
		),
	],
).enableRLS();

export const evaluationEventScores = pgTable(
	"evaluation_event_scores",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		evaluationPeriodId: uuid("evaluation_period_id")
			.notNull()
			.references(() => evaluationPeriods.id),
		periodEventId: uuid("period_event_id")
			.notNull()
			.references(() => evaluationPeriodEvents.id),
		evaluatorUserId: text("evaluator_user_id")
			.notNull()
			.references(() => user.id),
		targetUserId: text("target_user_id")
			.notNull()
			.references(() => user.id),
		commitment: doublePrecision("commitment").notNull(),
		teamwork: doublePrecision("teamwork").notNull(),
		communication: doublePrecision("attitude").notNull(),
		contribution: doublePrecision("contribution").notNull(),
		comment: text("comment"),
		isManualOverride: boolean("is_manual_override").notNull().default(false),
		overrideReason: text("override_reason"),
		enteredByUserId: text("entered_by_user_id").references(() => user.id),
		commentModerationStatus: text("comment_moderation_status")
			.$type<EvaluationCommentModerationStatus>()
			.notNull()
			.default("VISIBLE"),
		commentModeratedByUserId: text("comment_moderated_by_user_id").references(
			() => user.id,
		),
		commentModeratedAt: timestamp("comment_moderated_at", {
			withTimezone: true,
		}),
		commentModerationReason: text("comment_moderation_reason"),
		submittedAt: timestamp("submitted_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
		updatedAt: timestamp("updated_at", { withTimezone: true })
			.defaultNow()
			.$onUpdate(() => new Date())
			.notNull(),
	},
	(t) => [
		check(
			"evaluation_event_scores_no_self",
			sql`${t.evaluatorUserId} <> ${t.targetUserId}`,
		),
		check(
			"evaluation_event_scores_range",
			sql`${t.commitment} BETWEEN 0 AND 100 AND ${t.teamwork} BETWEEN 0 AND 100 AND ${t.communication} BETWEEN 0 AND 100 AND ${t.contribution} BETWEEN 0 AND 100`,
		),
		uniqueIndex("evaluation_event_scores_unique_idx").on(
			t.periodEventId,
			t.evaluatorUserId,
			t.targetUserId,
		),
		index("evaluation_event_scores_period_target_idx").on(
			t.evaluationPeriodId,
			t.targetUserId,
		),
	],
).enableRLS();

export const evaluationDepartmentScores = pgTable(
	"evaluation_department_scores",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		evaluationPeriodId: uuid("evaluation_period_id")
			.notNull()
			.references(() => evaluationPeriods.id),
		quarterNumber: integer("quarter_number").notNull().default(1),
		evaluatorUserId: text("evaluator_user_id")
			.notNull()
			.references(() => user.id),
		targetUserId: text("target_user_id")
			.notNull()
			.references(() => user.id),
		targetDepartmentCode: text("target_department_code").notNull(),
		targetPositionCode: text("target_position_code").notNull(),
		commitment: doublePrecision("commitment").notNull(),
		teamwork: doublePrecision("teamwork").notNull(),
		communication: doublePrecision("attitude").notNull(),
		contribution: doublePrecision("contribution").notNull(),
		comment: text("comment"),
		isManualOverride: boolean("is_manual_override").notNull().default(false),
		overrideReason: text("override_reason"),
		enteredByUserId: text("entered_by_user_id").references(() => user.id),
		commentModerationStatus: text("comment_moderation_status")
			.$type<EvaluationCommentModerationStatus>()
			.notNull()
			.default("VISIBLE"),
		commentModeratedByUserId: text("comment_moderated_by_user_id").references(
			() => user.id,
		),
		commentModeratedAt: timestamp("comment_moderated_at", {
			withTimezone: true,
		}),
		commentModerationReason: text("comment_moderation_reason"),
		submittedAt: timestamp("submitted_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
		updatedAt: timestamp("updated_at", { withTimezone: true })
			.defaultNow()
			.$onUpdate(() => new Date())
			.notNull(),
	},
	(t) => [
		check(
			"evaluation_department_scores_no_self",
			sql`${t.evaluatorUserId} <> ${t.targetUserId}`,
		),
		check(
			"evaluation_department_scores_quarter_valid",
			sql`${t.quarterNumber} >= 1`,
		),
		check(
			"evaluation_department_scores_snapshot_nonblank",
			sql`length(btrim(${t.targetDepartmentCode})) > 0 AND length(btrim(${t.targetPositionCode})) > 0`,
		),
		check(
			"evaluation_department_scores_range",
			sql`${t.commitment} BETWEEN 0 AND 100 AND ${t.teamwork} BETWEEN 0 AND 100 AND ${t.communication} BETWEEN 0 AND 100 AND ${t.contribution} BETWEEN 0 AND 100`,
		),
		uniqueIndex("evaluation_department_scores_unique_idx").on(
			t.evaluationPeriodId,
			t.quarterNumber,
			t.evaluatorUserId,
			t.targetUserId,
		),
		index("evaluation_department_scores_period_target_idx").on(
			t.evaluationPeriodId,
			t.targetUserId,
		),
	],
).enableRLS();

export const evaluationGformResponses = pgTable(
	"evaluation_gform_responses",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		evaluationPeriodId: uuid("evaluation_period_id")
			.notNull()
			.references(() => evaluationPeriods.id),
		sourceType: text("source_type")
			.$type<EvaluationGformSourceType>()
			.notNull(),
		cycleNumber: integer("cycle_number").notNull().default(1),
		sourceReference: text("source_reference").notNull(),
		respondentKey: text("respondent_key").notNull(),
		respondentRole: text("respondent_role").notNull(),
		targetUserId: text("target_user_id")
			.notNull()
			.references(() => user.id),
		buildingCode: text("building_code"),
		answers: jsonb("answers").$type<number[]>().notNull(),
		/** Raw sum of the 1–5 answers. */
		totalScore: integer("total_score").notNull(),
		/** Pedoman §5.3: raw sum / (questions × 5) × 100, derived by the database. */
		normalizedScore: doublePrecision("normalized_score")
			.generatedAlwaysAs(
				sql`total_score * 100.0 / (NULLIF(jsonb_array_length(answers), 0) * 5)`,
			)
			.notNull(),
		comment: text("comment"),
		commentModerationStatus: text("comment_moderation_status")
			.$type<EvaluationCommentModerationStatus>()
			.notNull()
			.default("VISIBLE"),
		commentModeratedByUserId: text("comment_moderated_by_user_id").references(
			() => user.id,
		),
		commentModeratedAt: timestamp("comment_moderated_at", {
			withTimezone: true,
		}),
		commentModerationReason: text("comment_moderation_reason"),
		importedByUserId: text("imported_by_user_id")
			.notNull()
			.references(() => user.id),
		importedAt: timestamp("imported_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
	},
	(t) => [
		check(
			"evaluation_gform_responses_source_valid",
			sql`${t.sourceType} IN ('SR_MABA', 'EXTERNAL_ASUS_DITMAWA')`,
		),
		check("evaluation_gform_responses_cycle_valid", sql`${t.cycleNumber} >= 1`),
		check(
			"evaluation_gform_responses_text_nonblank",
			sql`length(btrim(${t.sourceReference})) > 0 AND length(btrim(${t.respondentKey})) > 0 AND length(btrim(${t.respondentRole})) > 0`,
		),
		check(
			"evaluation_gform_responses_score_valid",
			sql`jsonb_array_length(${t.answers}) BETWEEN 1 AND 40 AND ${t.totalScore} BETWEEN jsonb_array_length(${t.answers}) AND jsonb_array_length(${t.answers}) * 5`,
		),
		uniqueIndex("evaluation_gform_responses_dedup_idx").on(
			t.evaluationPeriodId,
			t.sourceType,
			t.cycleNumber,
			t.respondentKey,
			t.targetUserId,
		),
		index("evaluation_gform_responses_period_target_idx").on(
			t.evaluationPeriodId,
			t.targetUserId,
		),
	],
).enableRLS();

export const evaluationAttendanceFallbacks = pgTable(
	"evaluation_attendance_fallbacks",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		evaluationPeriodId: uuid("evaluation_period_id")
			.notNull()
			.references(() => evaluationPeriods.id),
		targetUserId: text("target_user_id")
			.notNull()
			.references(() => user.id),
		activityType: text("activity_type")
			.$type<EvaluationAttendanceActivityType>()
			.notNull(),
		activityTitle: text("activity_title").notNull(),
		activityDate: date("activity_date", { mode: "string" }).notNull(),
		attendanceStatus: text("attendance_status")
			.$type<EvaluationAttendanceStatus>()
			.notNull(),
		maxPoints: doublePrecision("max_points").notNull(),
		earnedPoints: doublePrecision("earned_points").notNull(),
		sourceKind: text("source_kind")
			.$type<"MANUAL_FALLBACK" | "IMPORT_FALLBACK">()
			.notNull(),
		sourceReference: text("source_reference"),
		notes: text("notes").notNull(),
		recordedByUserId: text("recorded_by_user_id")
			.notNull()
			.references(() => user.id),
		createdAt: timestamp("created_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
		updatedAt: timestamp("updated_at", { withTimezone: true })
			.defaultNow()
			.$onUpdate(() => new Date())
			.notNull(),
	},
	(t) => [
		check(
			"evaluation_attendance_fallbacks_type_valid",
			sql`${t.activityType} IN ('RAPAT_ALL_PANITIA', 'EVENT_BESAR', 'EVENT_SEBAGIAN', 'SIDAK')`,
		),
		check(
			"evaluation_attendance_fallbacks_status_valid",
			sql`${t.attendanceStatus} IN ('HADIR_TEPAT_WAKTU', 'TERLAMBAT_DENGAN_IZIN', 'TERLAMBAT_TANPA_IZIN_MAX_15', 'TERLAMBAT_DENGAN_IZIN_LEBIH_15', 'TERLAMBAT_TANPA_IZIN_LEBIH_15', 'IZIN_5K', 'IZIN_DI_LUAR_5K', 'ALFA')`,
		),
		check(
			"evaluation_attendance_fallbacks_points_valid",
			sql`${t.maxPoints} > 0 AND ${t.earnedPoints} >= 0 AND ${t.earnedPoints} <= ${t.maxPoints}`,
		),
		check(
			"evaluation_attendance_fallbacks_text_nonblank",
			sql`length(btrim(${t.activityTitle})) > 0 AND length(btrim(${t.notes})) > 0`,
		),
		uniqueIndex("evaluation_attendance_fallbacks_dedup_idx").on(
			t.evaluationPeriodId,
			t.targetUserId,
			t.activityType,
			t.activityDate,
			t.activityTitle,
		),
		index("evaluation_attendance_fallbacks_period_target_idx").on(
			t.evaluationPeriodId,
			t.targetUserId,
		),
	],
).enableRLS();

export const evaluationPointTransactions = pgTable(
	"evaluation_point_transactions",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		evaluationPeriodId: uuid("evaluation_period_id")
			.notNull()
			.references(() => evaluationPeriods.id),
		targetUserId: text("target_user_id")
			.notNull()
			.references(() => user.id),
		transactionType: text("transaction_type")
			.$type<EvaluationPointTransactionType>()
			.notNull(),
		points: doublePrecision("points").notNull(),
		category: text("category").notNull(),
		reason: text("reason").notNull(),
		occurredOn: date("occurred_on", { mode: "string" }).notNull(),
		status: text("status")
			.$type<EvaluationPointTransactionStatus>()
			.notNull()
			.default("PENDING"),
		proposedByUserId: text("proposed_by_user_id")
			.notNull()
			.references(() => user.id),
		decidedByUserId: text("decided_by_user_id").references(() => user.id),
		decisionNote: text("decision_note"),
		decidedAt: timestamp("decided_at", { withTimezone: true }),
		createdAt: timestamp("created_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
		updatedAt: timestamp("updated_at", { withTimezone: true })
			.defaultNow()
			.$onUpdate(() => new Date())
			.notNull(),
	},
	(t) => [
		check(
			"evaluation_point_transactions_type_valid",
			sql`${t.transactionType} IN ('ADDITION', 'DEDUCTION')`,
		),
		check(
			"evaluation_point_transactions_points_positive",
			sql`${t.points} > 0`,
		),
		check(
			"evaluation_point_transactions_text_nonblank",
			sql`length(btrim(${t.category})) > 0 AND length(btrim(${t.reason})) > 0`,
		),
		check(
			"evaluation_point_transactions_status_consistent",
			sql`(${t.status} = 'PENDING' AND ${t.decidedByUserId} IS NULL AND ${t.decidedAt} IS NULL) OR (${t.status} IN ('APPROVED', 'REJECTED') AND ${t.decidedByUserId} IS NOT NULL AND ${t.decidedAt} IS NOT NULL)`,
		),
		index("evaluation_point_transactions_period_target_idx").on(
			t.evaluationPeriodId,
			t.targetUserId,
			t.status,
		),
		index("evaluation_point_transactions_proposer_idx").on(
			t.proposedByUserId,
			t.createdAt,
		),
	],
).enableRLS();

export const evaluationResultSnapshots = pgTable(
	"evaluation_result_snapshots",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		evaluationPeriodId: uuid("evaluation_period_id")
			.notNull()
			.references(() => evaluationPeriods.id),
		version: integer("version").notNull(),
		targetUserId: text("target_user_id")
			.notNull()
			.references(() => user.id),
		snapshotNim: text("snapshot_nim").notNull(),
		snapshotName: text("snapshot_name").notNull(),
		snapshotDepartmentCode: text("snapshot_department_code").notNull(),
		snapshotPositionCode: text("snapshot_position_code").notNull(),
		snapshotBuildingCode: text("snapshot_building_code").notNull(),
		snapshotBuildingName: text("snapshot_building_name").notNull(),
		// Pedoman §10.3: null means "Belum lengkap", never 0.
		annualWeighted: doublePrecision("annual_weighted"),
		monthlyWeighted: doublePrecision("monthly_weighted"),
		weeklyWeighted: doublePrecision("weekly_weighted"),
		departmentWeighted: doublePrecision("department_weighted"),
		gformWeighted: doublePrecision("gform_weighted"),
		/** Pedoman §10.1: unweighted, already included in the total. */
		positionBonus: doublePrecision("position_bonus").notNull().default(0),
		totalWeightedScore: doublePrecision("total_weighted_score"),
		attendancePointsTotal: doublePrecision("attendance_points_total").notNull(),
		netAdjustmentPoints: doublePrecision("net_adjustment_points").notNull(),
		externalScoreAverage: doublePrecision("external_score_average"),
		componentBreakdown: jsonb("component_breakdown")
			.$type<Record<string, unknown>>()
			.notNull(),
		// Null when SYSTEM locked the period.
		finalizedByUserId: text("finalized_by_user_id").references(() => user.id),
		finalizedAt: timestamp("finalized_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
	},
	(t) => [
		check("evaluation_result_snapshots_version_valid", sql`${t.version} > 0`),
		uniqueIndex("evaluation_result_snapshots_unique_idx").on(
			t.evaluationPeriodId,
			t.version,
			t.targetUserId,
		),
		index("evaluation_result_snapshots_target_idx").on(
			t.targetUserId,
			t.evaluationPeriodId,
		),
	],
).enableRLS();

export const evaluationAudits = pgTable(
	"evaluation_audits",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		evaluationPeriodId: uuid("evaluation_period_id")
			.notNull()
			.references(() => evaluationPeriods.id),
		targetUserId: text("target_user_id").references(() => user.id),
		entityType: text("entity_type").notNull(),
		entityId: uuid("entity_id"),
		// Null represents SYSTEM automated actions (e.g. auto-period generation).
		actorUserId: text("actor_user_id").references(() => user.id),
		action: text("action").notNull(),
		reason: text("reason").notNull(),
		beforeState: jsonb("before_state").$type<Record<string, unknown> | null>(),
		afterState: jsonb("after_state").$type<Record<string, unknown> | null>(),
		createdAt: timestamp("created_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
	},
	(t) => [
		check(
			"evaluation_audits_entity_valid",
			sql`${t.entityType} IN ('PERIOD', 'PERIOD_EVENT', 'EVENT_SCORE', 'DEPARTMENT_SCORE', 'GFORM_IMPORT', 'ATTENDANCE_FALLBACK', 'POINT_TRANSACTION', 'FINALIZATION', 'FORM', 'FORM_RESPONSE', 'SHEET_SOURCE', 'POSITION_CATALOG', 'COMMENT_MODERATION', 'MANUAL_SCORE')`,
		),
		check(
			"evaluation_audits_nonblank",
			sql`length(btrim(${t.action})) > 0 AND length(btrim(${t.reason})) > 0`,
		),
		check(
			"evaluation_audits_state_object_valid",
			sql`(${t.beforeState} IS NULL OR jsonb_typeof(${t.beforeState}) = 'object') AND (${t.afterState} IS NULL OR jsonb_typeof(${t.afterState}) = 'object')`,
		),
		index("evaluation_audits_period_time_idx").on(
			t.evaluationPeriodId,
			t.createdAt,
		),
		index("evaluation_audits_actor_time_idx").on(t.actorUserId, t.createdAt),
	],
).enableRLS();

// P3-01/P3-02 custom evaluation forms (docs/modules/penilaian/forms-prd.md).
export const evaluationForms = pgTable(
	"evaluation_forms",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		evaluationPeriodId: uuid("evaluation_period_id")
			.notNull()
			.references(() => evaluationPeriods.id),
		title: text("title").notNull(),
		description: text("description"),
		audience: text("audience").$type<EvaluationFormAudience>().notNull(),
		respondentRole: text("respondent_role")
			.$type<EvaluationFormRespondentRole>()
			.notNull(),
		targetScope: text("target_scope")
			.$type<EvaluationFormTargetScope>()
			.notNull(),
		linkedComponent: text("linked_component")
			.$type<EvaluationFormLinkedComponent>()
			.notNull()
			.default("NONE"),
		cycleNumber: integer("cycle_number").notNull().default(1),
		status: text("status")
			.$type<EvaluationFormStatus>()
			.notNull()
			.default("DRAFT"),
		opensAt: timestamp("opens_at", { withTimezone: true }).notNull(),
		closesAt: timestamp("closes_at", { withTimezone: true }).notNull(),
		publicToken: text("public_token").notNull(),
		createdByUserId: text("created_by_user_id")
			.notNull()
			.references(() => user.id),
		publishedAt: timestamp("published_at", { withTimezone: true }),
		closedAt: timestamp("closed_at", { withTimezone: true }),
		createdAt: timestamp("created_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
		updatedAt: timestamp("updated_at", { withTimezone: true })
			.defaultNow()
			.$onUpdate(() => new Date())
			.notNull(),
	},
	(t) => [
		check(
			"evaluation_forms_title_nonblank",
			sql`length(btrim(${t.title})) > 0`,
		),
		check(
			"evaluation_forms_audience_valid",
			sql`${t.audience} IN ('SR', 'EXTERNAL')`,
		),
		check(
			"evaluation_forms_role_valid",
			sql`(${t.audience} = 'SR' AND ${t.respondentRole} = 'SR') OR (${t.audience} = 'EXTERNAL' AND ${t.respondentRole} IN ('MABA', 'ASUS', 'DITMAWA', 'KKA', 'HELP_DESK'))`,
		),
		check(
			"evaluation_forms_scope_valid",
			sql`${t.targetScope} IN ('BUILDING', 'DEPARTMENT', 'ALL') AND NOT (${t.audience} = 'EXTERNAL' AND ${t.targetScope} = 'DEPARTMENT')`,
		),
		check(
			"evaluation_forms_component_valid",
			sql`${t.linkedComponent} = 'NONE' OR (${t.linkedComponent} = 'SR_MABA' AND ${t.respondentRole} IN ('SR', 'MABA') AND ${t.targetScope} = 'BUILDING') OR (${t.linkedComponent} = 'EXTERNAL_ASUS_DITMAWA' AND ${t.respondentRole} IN ('ASUS', 'DITMAWA', 'KKA', 'HELP_DESK'))`,
		),
		check("evaluation_forms_cycle_valid", sql`${t.cycleNumber} >= 1`),
		check(
			"evaluation_forms_status_valid",
			sql`${t.status} IN ('DRAFT', 'PUBLISHED', 'CLOSED')`,
		),
		check("evaluation_forms_window_valid", sql`${t.closesAt} > ${t.opensAt}`),
		uniqueIndex("evaluation_forms_public_token_idx").on(t.publicToken),
		index("evaluation_forms_period_idx").on(t.evaluationPeriodId),
	],
).enableRLS();

export const evaluationFormQuestions = pgTable(
	"evaluation_form_questions",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		formId: uuid("form_id")
			.notNull()
			.references(() => evaluationForms.id, { onDelete: "cascade" }),
		position: integer("position").notNull(),
		kind: text("kind").$type<EvaluationFormQuestionKind>().notNull(),
		title: text("title").notNull(),
		description: text("description"),
		required: boolean("required").notNull().default(true),
		options: jsonb("options").$type<string[]>(),
	},
	(t) => [
		check(
			"evaluation_form_questions_kind_valid",
			sql`${t.kind} IN ('SCALE_5', 'CHOICE', 'SHORT_TEXT', 'PARAGRAPH')`,
		),
		check(
			"evaluation_form_questions_title_nonblank",
			sql`length(btrim(${t.title})) > 0`,
		),
		check(
			"evaluation_form_questions_options_valid",
			sql`(${t.kind} = 'CHOICE' AND jsonb_typeof(${t.options}) = 'array' AND jsonb_array_length(${t.options}) BETWEEN 2 AND 10) OR (${t.kind} <> 'CHOICE' AND ${t.options} IS NULL)`,
		),
		uniqueIndex("evaluation_form_questions_position_idx").on(
			t.formId,
			t.position,
		),
	],
).enableRLS();

export const evaluationFormResponses = pgTable(
	"evaluation_form_responses",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		formId: uuid("form_id")
			.notNull()
			.references(() => evaluationForms.id),
		// Normalized NIM (SR username or self-declared external NIM).
		respondentKey: text("respondent_key").notNull(),
		respondentUserId: text("respondent_user_id").references(() => user.id),
		respondentName: text("respondent_name").notNull(),
		targetUserId: text("target_user_id")
			.notNull()
			.references(() => user.id),
		buildingCode: text("building_code"),
		answers: jsonb("answers").$type<EvaluationFormAnswers>().notNull(),
		scaleTotal: integer("scale_total"),
		gformResponseId: uuid("gform_response_id").references(
			() => evaluationGformResponses.id,
			{ onDelete: "set null" },
		),
		excludedAt: timestamp("excluded_at", { withTimezone: true }),
		excludedByUserId: text("excluded_by_user_id").references(() => user.id),
		exclusionReason: text("exclusion_reason"),
		commentModerationStatus: text("comment_moderation_status")
			.$type<EvaluationCommentModerationStatus>()
			.notNull()
			.default("VISIBLE"),
		commentModeratedByUserId: text("comment_moderated_by_user_id").references(
			() => user.id,
		),
		commentModeratedAt: timestamp("comment_moderated_at", {
			withTimezone: true,
		}),
		commentModerationReason: text("comment_moderation_reason"),
		submittedAt: timestamp("submitted_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
	},
	(t) => [
		check(
			"evaluation_form_responses_text_nonblank",
			sql`length(btrim(${t.respondentKey})) > 0 AND length(btrim(${t.respondentName})) > 0`,
		),
		check(
			"evaluation_form_responses_answers_object",
			sql`jsonb_typeof(${t.answers}) = 'object'`,
		),
		check(
			"evaluation_form_responses_exclusion_consistent",
			sql`(${t.excludedAt} IS NULL AND ${t.excludedByUserId} IS NULL AND ${t.exclusionReason} IS NULL) OR (${t.excludedAt} IS NOT NULL AND ${t.excludedByUserId} IS NOT NULL AND length(btrim(${t.exclusionReason})) > 0)`,
		),
		uniqueIndex("evaluation_form_responses_dedup_idx").on(
			t.formId,
			t.respondentKey,
			t.targetUserId,
		),
		index("evaluation_form_responses_form_target_idx").on(
			t.formId,
			t.targetUserId,
		),
	],
).enableRLS();

export const evaluationSheetSources = pgTable(
	"evaluation_sheet_sources",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		evaluationPeriodId: uuid("evaluation_period_id")
			.notNull()
			.references(() => evaluationPeriods.id),
		sourceType: text("source_type")
			.$type<EvaluationGformSourceType>()
			.notNull(),
		cycleNumber: integer("cycle_number").notNull().default(1),
		label: text("label").notNull(),
		spreadsheetUrl: text("spreadsheet_url").notNull(),
		spreadsheetId: text("spreadsheet_id").notNull(),
		sheetGid: text("sheet_gid"),
		columnMapping: jsonb("column_mapping")
			.$type<EvaluationSheetColumnMapping>()
			.notNull(),
		isActive: boolean("is_active").notNull().default(true),
		lastSyncedAt: timestamp("last_synced_at", { withTimezone: true }),
		lastSyncStatus: text("last_sync_status")
			.$type<EvaluationSheetSyncStatus>()
			.notNull()
			.default("NEVER"),
		lastSyncSummary: jsonb("last_sync_summary").$type<Record<
			string,
			unknown
		> | null>(),
		configuredByUserId: text("configured_by_user_id")
			.notNull()
			.references(() => user.id),
		createdAt: timestamp("created_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
		updatedAt: timestamp("updated_at", { withTimezone: true })
			.defaultNow()
			.$onUpdate(() => new Date())
			.notNull(),
	},
	(t) => [
		check(
			"evaluation_sheet_sources_type_valid",
			sql`${t.sourceType} IN ('SR_MABA', 'EXTERNAL_ASUS_DITMAWA')`,
		),
		check("evaluation_sheet_sources_cycle_valid", sql`${t.cycleNumber} >= 1`),
		check(
			"evaluation_sheet_sources_text_nonblank",
			sql`length(btrim(${t.label})) > 0 AND length(btrim(${t.spreadsheetUrl})) > 0 AND length(btrim(${t.spreadsheetId})) > 0`,
		),
		check(
			"evaluation_sheet_sources_sync_status_valid",
			sql`${t.lastSyncStatus} IN ('NEVER', 'SUCCESS', 'FAILED')`,
		),
		index("evaluation_sheet_sources_period_idx").on(
			t.evaluationPeriodId,
			t.sourceType,
		),
	],
).enableRLS();

export const penilaianRelations = defineRelationsPart(
	{
		evaluationPeriods,
		evaluationPeriodEvents,
		evaluationEventScores,
		evaluationDepartmentScores,
		evaluationGformResponses,
		evaluationAttendanceFallbacks,
		evaluationPointTransactions,
		evaluationResultSnapshots,
		evaluationAudits,
		evaluationSheetSources,
		srPeriods,
		events,
		user,
	},
	(r) => ({
		evaluationPeriods: {
			srPeriod: r.one.srPeriods({
				from: r.evaluationPeriods.srPeriodId,
				to: r.srPeriods.id,
				optional: false,
			}),
			periodEvents: r.many.evaluationPeriodEvents({
				from: r.evaluationPeriods.id,
				to: r.evaluationPeriodEvents.evaluationPeriodId,
			}),
			audits: r.many.evaluationAudits({
				from: r.evaluationPeriods.id,
				to: r.evaluationAudits.evaluationPeriodId,
			}),
		},
		evaluationPeriodEvents: {
			period: r.one.evaluationPeriods({
				from: r.evaluationPeriodEvents.evaluationPeriodId,
				to: r.evaluationPeriods.id,
				optional: false,
			}),
			event: r.one.events({
				from: r.evaluationPeriodEvents.eventId,
				to: r.events.id,
				optional: false,
			}),
		},
	}),
);
