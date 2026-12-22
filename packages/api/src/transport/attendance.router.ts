import { TRPCError } from "@trpc/server";
import * as attendance from "../application/internal-events";
import {
	adjustmentHistorySchema,
	administrativeHistorySchema,
	advancedEventEditSchema,
	auditHistorySchema,
	checkInSchema,
	correctPointsSchema,
	deleteDraftSchema,
	eventAuditHistorySchema,
	eventDraftSchema,
	eventIdSchema,
	eventListSchema,
	eventMetadataSchema,
	eventVisibilitySchema,
	excuseCompleteUploadSchema,
	excuseDetailSchema,
	excuseUploadIntentSchema,
	exportCsvSchema,
	listEventExcusesSchema,
	manualCorrectSchema,
	manualInsertSchema,
	ownHistorySchema,
	pointsRecapSchema,
	reviewExcuseRequestSchema,
	setScoringModeSchema,
	submitExcuseRequestSchema,
} from "../contracts/attendance";
import { protectedProcedure, router } from "../index";
import {
	adjustmentHistory,
	auditHistory,
	checkIn,
	completeExcuseUpload,
	correctPoints,
	createExcuseUploadIntent,
	excuseDetail,
	exportCsv,
	exportPointsCsv,
	listEventExcuseRequests,
	listMyExcuseRequests,
	manualCorrect,
	manualExcuse,
	manualInsert,
	ownAttendanceDashboardSummary,
	ownHistory,
	pointsPeriods,
	pointsRecap,
	recap,
	resolveSessionCode,
	reviewExcuseRequest,
	submitExcuseRequest,
} from "../modules/attendance/attendance.public";
import {
	deletedDraftHistory,
	eventAuditHistory,
} from "../modules/events/events.public";
import {
	assertEvaluationDateUnlocked,
	readSidakMaximum,
} from "../modules/penilaian/penilaian.public";

export const attendanceRouter = router({
	ownDashboardSummary: protectedProcedure.query(({ ctx }) =>
		ownAttendanceDashboardSummary(ctx.db, ctx.identity, readSidakMaximum),
	),
	pointsPeriods: protectedProcedure.query(({ ctx }) =>
		pointsPeriods(ctx.db, ctx.identity),
	),
	exportPointsCsv: protectedProcedure
		.input(pointsRecapSchema)
		.query(({ ctx, input }) =>
			exportPointsCsv(ctx.db, ctx.identity, input, readSidakMaximum),
		),
	pointsRecap: protectedProcedure
		.input(pointsRecapSchema)
		.query(({ ctx, input }) =>
			pointsRecap(ctx.db, ctx.identity, input, readSidakMaximum),
		),
	/** Pedoman §7.5: poin per kegiatan, alasan wajib, ditolak saat terkunci. */
	correctPoints: protectedProcedure
		.input(correctPointsSchema)
		.mutation(({ ctx, input }) =>
			correctPoints(ctx.db, ctx.identity, input, {
				assertUnlocked: assertEvaluationDateUnlocked,
				loadSidakMaximum: readSidakMaximum,
			}),
		),
	adjustmentHistory: protectedProcedure
		.input(adjustmentHistorySchema)
		.query(({ ctx, input }) => adjustmentHistory(ctx.db, ctx.identity, input)),
	setScoringMode: protectedProcedure
		.input(setScoringModeSchema)
		.mutation(({ ctx, input }) =>
			attendance.setScoringMode(ctx.db, ctx.identity, input),
		),
	eventAuditHistory: protectedProcedure
		.input(eventAuditHistorySchema)
		.query(({ ctx, input }) => eventAuditHistory(ctx.db, ctx.identity, input)),
	deletedDraftHistory: protectedProcedure
		.input(administrativeHistorySchema)
		.query(({ ctx, input }) =>
			deletedDraftHistory(ctx.db, ctx.identity, input),
		),
	setVisibility: protectedProcedure
		.input(eventVisibilitySchema)
		.mutation(({ ctx, input }) =>
			attendance.setEventVisibility(ctx.db, ctx.identity, input),
		),
	deleteDraft: protectedProcedure
		.input(deleteDraftSchema)
		.mutation(({ ctx, input }) =>
			attendance.deleteEventDraft(ctx.db, ctx.identity, input),
		),
	advancedEdit: protectedProcedure
		.input(advancedEventEditSchema)
		.mutation(({ ctx, input }) =>
			attendance.advancedEditEvent(ctx.db, ctx.identity, input),
		),
	manualInsert: protectedProcedure
		.input(manualInsertSchema)
		.mutation(({ ctx, input }) =>
			manualInsert(ctx.db, ctx.identity, input, assertEvaluationDateUnlocked),
		),
	/** Izin tidak hadir (5K / non-5K) dicatat HCO: izin langsung disetujui. */
	manualExcuse: protectedProcedure
		.input(manualInsertSchema)
		.mutation(({ ctx, input }) =>
			manualExcuse(ctx.db, ctx.identity, input, assertEvaluationDateUnlocked),
		),
	manualCorrect: protectedProcedure
		.input(manualCorrectSchema)
		.mutation(({ ctx, input }) =>
			manualCorrect(ctx.db, ctx.identity, input, assertEvaluationDateUnlocked),
		),
	auditHistory: protectedProcedure
		.input(auditHistorySchema)
		.query(({ ctx, input }) => auditHistory(ctx.db, ctx.identity, input)),
	recap: protectedProcedure
		.input(eventIdSchema)
		.query(({ ctx, input }) => recap(ctx.db, ctx.identity, input.eventId)),
	exportCsv: protectedProcedure
		.input(exportCsvSchema)
		.query(({ ctx, input: { eventId, ...filters } }) =>
			exportCsv(ctx.db, ctx.identity, eventId, filters),
		),
	ownHistory: protectedProcedure
		.input(ownHistorySchema)
		.query(({ ctx, input }) => ownHistory(ctx.db, ctx.identity, input)),
	submitExcuseRequest: protectedProcedure
		.input(submitExcuseRequestSchema)
		.mutation(({ ctx, input }) =>
			submitExcuseRequest(ctx.db, ctx.storage, ctx.identity, input),
		),
	excuseUploadIntent: protectedProcedure
		.input(excuseUploadIntentSchema)
		.mutation(({ ctx, input }) =>
			createExcuseUploadIntent(ctx.db, ctx.storage, ctx.identity, input),
		),
	completeExcuseUpload: protectedProcedure
		.input(excuseCompleteUploadSchema)
		.mutation(({ ctx, input }) =>
			completeExcuseUpload(ctx.db, ctx.storage, ctx.identity, input),
		),
	excuseDetail: protectedProcedure
		.input(excuseDetailSchema)
		.query(({ ctx, input }) =>
			excuseDetail(ctx.db, ctx.storage, ctx.identity, input),
		),
	listMyExcuseRequests: protectedProcedure.query(({ ctx }) =>
		listMyExcuseRequests(ctx.db, ctx.identity),
	),
	listEventExcuseRequests: protectedProcedure
		.input(listEventExcusesSchema)
		.query(({ ctx, input }) =>
			listEventExcuseRequests(ctx.db, ctx.identity, input),
		),
	reviewExcuseRequest: protectedProcedure
		.input(reviewExcuseRequestSchema)
		.mutation(({ ctx, input }) =>
			reviewExcuseRequest(
				ctx.db,
				ctx.identity,
				input,
				assertEvaluationDateUnlocked,
			),
		),
	checkIn: protectedProcedure
		.input(checkInSchema)
		.mutation(async ({ ctx, input }) => {
			if (!ctx.qrSigningSecret)
				throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
			const qrToken =
				input.qrToken ??
				(input.code
					? await resolveSessionCode(ctx.db, ctx.qrSigningSecret, input.code)
					: null);
			if (!qrToken)
				throw new TRPCError({ code: "FORBIDDEN", message: "INVALID_CODE" });
			return checkIn(ctx.db, ctx.identity, ctx.qrSigningSecret, {
				qrToken,
				location: input.location,
			});
		}),
	list: protectedProcedure
		.input(eventListSchema)
		.query(({ ctx, input }) =>
			attendance.listEvents(ctx.db, ctx.identity, input),
		),
	detail: protectedProcedure
		.input(eventIdSchema)
		.query(({ ctx, input }) =>
			attendance.getEvent(ctx.db, ctx.identity, input.eventId),
		),
	directory: protectedProcedure.query(({ ctx }) =>
		attendance.getRosterDirectory(ctx.db, ctx.identity),
	),
	create: protectedProcedure
		.input(eventDraftSchema)
		.mutation(({ ctx, input }) =>
			attendance.createEvent(ctx.db, ctx.identity, input),
		),
	editDraft: protectedProcedure
		.input(eventIdSchema.extend({ draft: eventDraftSchema }))
		.mutation(({ ctx, input }) =>
			attendance.editDraft(ctx.db, ctx.identity, input.eventId, input.draft),
		),
	editMetadata: protectedProcedure
		.input(eventMetadataSchema)
		.mutation(({ ctx, input }) =>
			attendance.editMetadata(ctx.db, ctx.identity, input.eventId, {
				title: input.title,
				description: input.description,
			}),
		),
	preview: protectedProcedure
		.input(eventIdSchema)
		.query(({ ctx, input }) =>
			attendance.previewRoster(ctx.db, ctx.identity, input.eventId),
		),
	publish: protectedProcedure
		.input(eventIdSchema)
		.mutation(({ ctx, input }) =>
			attendance.publishEvent(ctx.db, ctx.identity, input.eventId),
		),
	activate: protectedProcedure
		.input(eventIdSchema)
		.mutation(({ ctx, input }) =>
			attendance.activateSession(ctx.db, ctx.identity, input.eventId),
		),
	revokeQr: protectedProcedure
		.input(eventIdSchema)
		.mutation(({ ctx, input }) =>
			attendance.changeQr(ctx.db, ctx.identity, input.eventId, "revoke"),
		),
	reissueQr: protectedProcedure
		.input(eventIdSchema)
		.mutation(({ ctx, input }) =>
			attendance.changeQr(ctx.db, ctx.identity, input.eventId, "reissue"),
		),
	close: protectedProcedure
		.input(eventIdSchema)
		.mutation(({ ctx, input }) =>
			attendance.closeEvent(ctx.db, ctx.identity, input.eventId),
		),
	qr: protectedProcedure.input(eventIdSchema).query(({ ctx, input }) => {
		if (!ctx.qrSigningSecret)
			throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
		return attendance.getQr(
			ctx.db,
			ctx.identity,
			input.eventId,
			ctx.qrSigningSecret,
		);
	}),
});
