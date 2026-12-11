import { z } from "zod";
import { protectedProcedure, router } from "../../index";
import { penilaianFormsRouter } from "./forms/forms.router";
import {
	annualRecapSchema,
	configurePeriodEventSchema,
	confirmGformImportSchema,
	correctEvaluationScoreSchema,
	createEvaluationPeriodSchema,
	decidePointTransactionSchema,
	deleteSheetSourceSchema,
	evaluationAuditHistorySchema,
	evaluationDashboardSummarySchema,
	evaluationPeriodIdSchema,
	eventEvaluationTaskSchema,
	finalizeEvaluationPeriodSchema,
	generateQuarterlyPeriodsSchema,
	listAttendancePointsSchema,
	listDepartmentTasksSchema,
	listGformImportsSchema,
	listModerationCommentsSchema,
	listPointTransactionsSchema,
	manualEvaluatorOptionsSchema,
	memberDetailSchema,
	moderateCommentSchema,
	openEvaluationRevisionSchema,
	ownRecapSchema,
	previewGformImportSchema,
	previewSheetSourceSchema,
	proposePointTransactionSchema,
	recapFilterSchema,
	recordAttendanceFallbackSchema,
	setActiveEvaluationPeriodSchema,
	submitDepartmentEvaluationSchema,
	submitEventEvaluationSchema,
	syncSheetSourceSchema,
	updateEvaluationPeriodConfigSchema,
	upsertManualEvaluationScoreSchema,
	upsertSheetSourceSchema,
} from "./penilaian.contracts";
import {
	exportEvaluationRecapCsv,
	getAnnualEvaluationRecap,
	getEvaluationAnalytics,
	getEvaluationDashboardSummary,
	getEvaluationMemberDetail,
	getEvaluationRecapList,
	getOwnEvaluationRecap,
	listEvaluationAudits,
} from "./penilaian-analytics.service";
import {
	listCommentsForModeration,
	listOwnAnonymousComments,
	moderateComment,
} from "./penilaian-comments.service";
import {
	confirmGformImport,
	listGformImports,
	previewGformImport,
} from "./penilaian-import.service";
import {
	createEvaluationPeriod,
	generateQuarterlyPeriods,
	getPenilaianCapabilities,
	listEvaluationPeriods,
	listSrTenureOptions,
	setActiveEvaluationPeriod,
	updateEvaluationPeriodConfig,
} from "./penilaian-periods.service";
import {
	decidePointTransaction,
	listAttendancePointsSummary,
	listPointProposalTargets,
	listPointTransactions,
	proposePointTransaction,
	recordAttendanceFallback,
} from "./penilaian-points.service";
import {
	correctEvaluationScore,
	finalizeEvaluationPeriod,
	getEvaluationMonitoring,
	getPeriodCompletenessStatus,
	listCorrectableScores,
	openEvaluationRevision,
} from "./penilaian-recap.service";
import {
	configurePeriodEvent,
	getEventEvaluationTaskForEvent,
	listCandidateEventsForPeriod,
	listManualEvaluatorOptions,
	listMyDepartmentEvaluationTasks,
	listMyEventEvaluationTasks,
	submitDepartmentEvaluation,
	submitEventEvaluation,
	upsertManualEvaluationScore,
} from "./penilaian-scoring.service";
import {
	deleteSheetSource,
	listSheetSources,
	previewSheetSource,
	syncSheetSource,
	upsertSheetSource,
} from "./penilaian-sheets.service";

export const penilaianRouter = router({
	forms: penilaianFormsRouter,
	myCapabilities: protectedProcedure
		.input(z.void())
		.query(({ ctx }) => getPenilaianCapabilities(ctx.db, ctx.identity)),
	srTenureOptions: protectedProcedure
		.input(z.void())
		.query(({ ctx }) => listSrTenureOptions(ctx.db, ctx.identity)),
	listPeriods: protectedProcedure
		.input(z.void())
		.query(({ ctx }) => listEvaluationPeriods(ctx.db, ctx.identity)),
	createPeriod: protectedProcedure
		.input(createEvaluationPeriodSchema)
		.mutation(({ ctx, input }) =>
			createEvaluationPeriod(ctx.db, ctx.identity, input),
		),
	generateQuarterlyPeriods: protectedProcedure
		.input(generateQuarterlyPeriodsSchema)
		.mutation(({ ctx, input }) =>
			generateQuarterlyPeriods(ctx.db, ctx.identity, input),
		),
	updatePeriodConfig: protectedProcedure
		.input(updateEvaluationPeriodConfigSchema)
		.mutation(({ ctx, input }) =>
			updateEvaluationPeriodConfig(ctx.db, ctx.identity, input),
		),
	setActivePeriod: protectedProcedure
		.input(setActiveEvaluationPeriodSchema)
		.mutation(({ ctx, input }) =>
			setActiveEvaluationPeriod(ctx.db, ctx.identity, input),
		),
	candidateEvents: protectedProcedure
		.input(evaluationPeriodIdSchema)
		.query(({ ctx, input }) =>
			listCandidateEventsForPeriod(ctx.db, ctx.identity, input),
		),
	configurePeriodEvent: protectedProcedure
		.input(configurePeriodEventSchema)
		.mutation(({ ctx, input }) =>
			configurePeriodEvent(ctx.db, ctx.identity, input),
		),
	myEventTasks: protectedProcedure
		.input(evaluationPeriodIdSchema)
		.query(({ ctx, input }) =>
			listMyEventEvaluationTasks(ctx.db, ctx.identity, input),
		),
	eventEvaluationTask: protectedProcedure
		.input(eventEvaluationTaskSchema)
		.query(({ ctx, input }) =>
			getEventEvaluationTaskForEvent(ctx.db, ctx.identity, input),
		),
	submitEventScore: protectedProcedure
		.input(submitEventEvaluationSchema)
		.mutation(({ ctx, input }) =>
			submitEventEvaluation(ctx.db, ctx.identity, input),
		),
	myDepartmentTasks: protectedProcedure
		.input(listDepartmentTasksSchema)
		.query(({ ctx, input }) =>
			listMyDepartmentEvaluationTasks(ctx.db, ctx.identity, input),
		),
	submitDepartmentScore: protectedProcedure
		.input(submitDepartmentEvaluationSchema)
		.mutation(({ ctx, input }) =>
			submitDepartmentEvaluation(ctx.db, ctx.identity, input),
		),
	manualEvaluatorOptions: protectedProcedure
		.input(manualEvaluatorOptionsSchema)
		.query(({ ctx, input }) =>
			listManualEvaluatorOptions(ctx.db, ctx.identity, input),
		),
	upsertManualScore: protectedProcedure
		.input(upsertManualEvaluationScoreSchema)
		.mutation(({ ctx, input }) =>
			upsertManualEvaluationScore(ctx.db, ctx.identity, input),
		),
	listSheetSources: protectedProcedure
		.input(evaluationPeriodIdSchema)
		.query(({ ctx, input }) => listSheetSources(ctx.db, ctx.identity, input)),
	upsertSheetSource: protectedProcedure
		.input(upsertSheetSourceSchema)
		.mutation(({ ctx, input }) =>
			upsertSheetSource(ctx.db, ctx.identity, input),
		),
	deleteSheetSource: protectedProcedure
		.input(deleteSheetSourceSchema)
		.mutation(({ ctx, input }) =>
			deleteSheetSource(ctx.db, ctx.identity, input),
		),
	previewSheetSource: protectedProcedure
		.input(previewSheetSourceSchema)
		.mutation(({ ctx, input }) =>
			previewSheetSource(ctx.db, ctx.identity, input),
		),
	syncSheetSource: protectedProcedure
		.input(syncSheetSourceSchema)
		.mutation(({ ctx, input }) => syncSheetSource(ctx.db, ctx.identity, input)),
	listCommentsForModeration: protectedProcedure
		.input(listModerationCommentsSchema)
		.query(({ ctx, input }) =>
			listCommentsForModeration(ctx.db, ctx.identity, input),
		),
	moderateComment: protectedProcedure
		.input(moderateCommentSchema)
		.mutation(({ ctx, input }) => moderateComment(ctx.db, ctx.identity, input)),
	ownAnonymousComments: protectedProcedure
		.input(evaluationPeriodIdSchema)
		.query(({ ctx, input }) =>
			listOwnAnonymousComments(ctx.db, ctx.identity, input),
		),
	annualRecap: protectedProcedure
		.input(annualRecapSchema)
		.query(({ ctx, input }) =>
			getAnnualEvaluationRecap(ctx.db, ctx.identity, input),
		),
	previewGformImport: protectedProcedure
		.input(previewGformImportSchema)
		.mutation(({ ctx, input }) =>
			previewGformImport(ctx.db, ctx.identity, input),
		),
	confirmGformImport: protectedProcedure
		.input(confirmGformImportSchema)
		.mutation(({ ctx, input }) =>
			confirmGformImport(ctx.db, ctx.identity, input),
		),
	listGformImports: protectedProcedure
		.input(listGformImportsSchema)
		.query(({ ctx, input }) => listGformImports(ctx.db, ctx.identity, input)),
	recordAttendanceFallback: protectedProcedure
		.input(recordAttendanceFallbackSchema)
		.mutation(({ ctx, input }) =>
			recordAttendanceFallback(ctx.db, ctx.identity, input),
		),
	attendancePointsSummary: protectedProcedure
		.input(listAttendancePointsSchema)
		.query(({ ctx, input }) =>
			listAttendancePointsSummary(ctx.db, ctx.identity, input),
		),
	listPointProposalTargets: protectedProcedure
		.input(evaluationPeriodIdSchema)
		.query(({ ctx, input }) =>
			listPointProposalTargets(ctx.db, ctx.identity, input),
		),
	proposePointTransaction: protectedProcedure
		.input(proposePointTransactionSchema)
		.mutation(({ ctx, input }) =>
			proposePointTransaction(ctx.db, ctx.identity, input),
		),
	decidePointTransaction: protectedProcedure
		.input(decidePointTransactionSchema)
		.mutation(({ ctx, input }) =>
			decidePointTransaction(ctx.db, ctx.identity, input),
		),
	listPointTransactions: protectedProcedure
		.input(listPointTransactionsSchema)
		.query(({ ctx, input }) =>
			listPointTransactions(ctx.db, ctx.identity, input),
		),
	monitoring: protectedProcedure
		.input(evaluationPeriodIdSchema)
		.query(({ ctx, input }) =>
			getEvaluationMonitoring(ctx.db, ctx.identity, input),
		),
	completenessStatus: protectedProcedure
		.input(evaluationPeriodIdSchema)
		.query(({ ctx, input }) =>
			getPeriodCompletenessStatus(ctx.db, ctx.identity, input),
		),
	finalizePeriod: protectedProcedure
		.input(finalizeEvaluationPeriodSchema)
		.mutation(({ ctx, input }) =>
			finalizeEvaluationPeriod(ctx.db, ctx.identity, input),
		),
	openRevision: protectedProcedure
		.input(openEvaluationRevisionSchema)
		.mutation(({ ctx, input }) =>
			openEvaluationRevision(ctx.db, ctx.identity, input),
		),
	listCorrectableScores: protectedProcedure
		.input(evaluationPeriodIdSchema)
		.query(({ ctx, input }) =>
			listCorrectableScores(ctx.db, ctx.identity, input),
		),
	correctScore: protectedProcedure
		.input(correctEvaluationScoreSchema)
		.mutation(({ ctx, input }) =>
			correctEvaluationScore(ctx.db, ctx.identity, input),
		),
	recapList: protectedProcedure
		.input(recapFilterSchema)
		.query(({ ctx, input }) =>
			getEvaluationRecapList(ctx.db, ctx.identity, input),
		),
	memberDetail: protectedProcedure
		.input(memberDetailSchema)
		.query(({ ctx, input }) =>
			getEvaluationMemberDetail(ctx.db, ctx.identity, input),
		),
	ownRecap: protectedProcedure
		.input(ownRecapSchema)
		.query(({ ctx, input }) =>
			getOwnEvaluationRecap(ctx.db, ctx.identity, input),
		),
	analytics: protectedProcedure
		.input(recapFilterSchema)
		.query(({ ctx, input }) =>
			getEvaluationAnalytics(ctx.db, ctx.identity, input),
		),
	exportRecapCsv: protectedProcedure
		.input(recapFilterSchema)
		.query(({ ctx, input }) =>
			exportEvaluationRecapCsv(ctx.db, ctx.identity, input),
		),
	dashboardSummary: protectedProcedure
		.input(evaluationDashboardSummarySchema)
		.query(({ ctx, input }) =>
			getEvaluationDashboardSummary(ctx.db, ctx.identity, input),
		),
	auditHistory: protectedProcedure
		.input(evaluationAuditHistorySchema)
		.query(({ ctx, input }) =>
			listEvaluationAudits(ctx.db, ctx.identity, input),
		),
});
