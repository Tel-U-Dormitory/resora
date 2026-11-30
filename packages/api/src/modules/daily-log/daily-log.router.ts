import { z } from "zod";
import { protectedProcedure, router } from "../../index";
import {
	dailyLogCandidateSchema,
	dailyLogCompleteUploadSchema,
	dailyLogCreateSchema,
	dailyLogExportSchema,
	dailyLogFeedSchema,
	dailyLogIdSchema,
	dailyLogNoteSchema,
	dailyLogReviewSchema,
	dailyLogSummarySchema,
	dailyLogUpdateSchema,
	dailyLogUploadIntentSchema,
	dailyLogVersionedSchema,
} from "./daily-log.contracts";
import {
	addDailyLogNote,
	completeDailyLogUpload,
	createDailyLog,
	createDailyLogUploadIntent,
	dailyLogBuildingProfile,
	dailyLogComposeOptions,
	dailyLogDetail,
	dailyLogFeed,
	dailyLogFilterOptions,
	dailyLogSummary,
	deleteDailyLogDraft,
	exportDailyLogs,
	reviewDailyLog,
	setDailyLogCandidate,
	updateDailyLog,
} from "./daily-log.service";

// Every procedure rechecks live identity and report visibility in its own
// transaction; nothing in this module is served publicly.
export const dailyLogRouter = router({
	composeOptions: protectedProcedure.query(({ ctx }) =>
		dailyLogComposeOptions(ctx.db, ctx.storage, ctx.identity),
	),
	filterOptions: protectedProcedure.query(({ ctx }) =>
		dailyLogFilterOptions(ctx.db, ctx.identity),
	),
	feed: protectedProcedure
		.input(dailyLogFeedSchema)
		.query(({ ctx, input }) =>
			dailyLogFeed(ctx.db, ctx.storage, ctx.identity, input),
		),
	detail: protectedProcedure
		.input(dailyLogIdSchema)
		.query(({ ctx, input }) =>
			dailyLogDetail(ctx.db, ctx.storage, ctx.identity, input.logId),
		),
	buildingProfile: protectedProcedure
		.input(z.object({ buildingId: z.uuid() }).strict())
		.query(({ ctx, input }) =>
			dailyLogBuildingProfile(ctx.db, ctx.identity, input.buildingId),
		),
	summary: protectedProcedure
		.input(dailyLogSummarySchema)
		.query(({ ctx, input }) => dailyLogSummary(ctx.db, ctx.identity, input)),
	export: protectedProcedure
		.input(dailyLogExportSchema)
		.query(({ ctx, input }) => exportDailyLogs(ctx.db, ctx.identity, input)),
	create: protectedProcedure
		.input(dailyLogCreateSchema)
		.mutation(({ ctx, input }) => createDailyLog(ctx.db, ctx.identity, input)),
	update: protectedProcedure
		.input(dailyLogUpdateSchema)
		.mutation(({ ctx, input }) =>
			updateDailyLog(ctx.db, ctx.storage, ctx.identity, input),
		),
	deleteDraft: protectedProcedure
		.input(dailyLogVersionedSchema)
		.mutation(({ ctx, input }) =>
			deleteDailyLogDraft(ctx.db, ctx.storage, ctx.identity, input),
		),
	review: protectedProcedure
		.input(dailyLogReviewSchema)
		.mutation(({ ctx, input }) => reviewDailyLog(ctx.db, ctx.identity, input)),
	addNote: protectedProcedure
		.input(dailyLogNoteSchema)
		.mutation(({ ctx, input }) => addDailyLogNote(ctx.db, ctx.identity, input)),
	setCandidate: protectedProcedure
		.input(dailyLogCandidateSchema)
		.mutation(({ ctx, input }) =>
			setDailyLogCandidate(ctx.db, ctx.identity, input),
		),
	uploadIntent: protectedProcedure
		.input(dailyLogUploadIntentSchema)
		.mutation(({ ctx, input }) =>
			createDailyLogUploadIntent(ctx.db, ctx.storage, ctx.identity, input),
		),
	completeUpload: protectedProcedure
		.input(dailyLogCompleteUploadSchema)
		.mutation(({ ctx, input }) =>
			completeDailyLogUpload(ctx.db, ctx.storage, ctx.identity, input),
		),
});
