import { protectedProcedure, router } from "../../index";
import {
	aspirationIdSchema,
	aspirationListSchema,
	aspirationNoteSchema,
	aspirationPublicDraftSchema,
	aspirationSensitivitySchema,
	aspirationStatusSchema,
	aspirationSubmitSchema,
	aspirationTransitionSchema,
	aspirationWithdrawSchema,
} from "./aspiration.contracts";
import {
	addAspirationNote,
	aspirationDetail,
	aspirationSubmissionContext,
	aspirationSummary,
	discardAspirationPublicDraft,
	listAspirations,
	publishAspiration,
	saveAspirationPublicDraft,
	setAspirationSensitivity,
	submitAspiration,
	updateAspirationStatus,
	withdrawAspiration,
} from "./aspiration.service";

// Every procedure rechecks live access in its transaction. Public website
// delivery is the REST API in apps/server (aspiration.public.ts).
export const aspirationRouter = router({
	submissionContext: protectedProcedure.query(({ ctx }) =>
		aspirationSubmissionContext(ctx.db, ctx.anonymousKeySecret, ctx.identity),
	),
	submit: protectedProcedure
		.input(aspirationSubmitSchema)
		.mutation(({ ctx, input }) =>
			submitAspiration(ctx.db, ctx.anonymousKeySecret, ctx.identity, input),
		),
	list: protectedProcedure
		.input(aspirationListSchema)
		.query(({ ctx, input }) => listAspirations(ctx.db, ctx.identity, input)),
	summary: protectedProcedure.query(({ ctx }) =>
		aspirationSummary(ctx.db, ctx.identity),
	),
	detail: protectedProcedure
		.input(aspirationIdSchema)
		.query(({ ctx, input }) =>
			aspirationDetail(ctx.db, ctx.identity, input.aspirationId),
		),
	updateStatus: protectedProcedure
		.input(aspirationStatusSchema)
		.mutation(({ ctx, input }) =>
			updateAspirationStatus(ctx.db, ctx.identity, input),
		),
	setSensitivity: protectedProcedure
		.input(aspirationSensitivitySchema)
		.mutation(({ ctx, input }) =>
			setAspirationSensitivity(ctx.db, ctx.identity, input),
		),
	addNote: protectedProcedure
		.input(aspirationNoteSchema)
		.mutation(({ ctx, input }) =>
			addAspirationNote(ctx.db, ctx.identity, input),
		),
	savePublicDraft: protectedProcedure
		.input(aspirationPublicDraftSchema)
		.mutation(({ ctx, input }) =>
			saveAspirationPublicDraft(ctx.db, ctx.identity, input),
		),
	discardPublicDraft: protectedProcedure
		.input(aspirationTransitionSchema)
		.mutation(({ ctx, input }) =>
			discardAspirationPublicDraft(ctx.db, ctx.identity, input),
		),
	publish: protectedProcedure
		.input(aspirationTransitionSchema)
		.mutation(({ ctx, input }) =>
			publishAspiration(ctx.db, ctx.identity, input),
		),
	withdraw: protectedProcedure
		.input(aspirationWithdrawSchema)
		.mutation(({ ctx, input }) =>
			withdrawAspiration(ctx.db, ctx.identity, input),
		),
});
