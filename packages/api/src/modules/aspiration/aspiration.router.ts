import { protectedProcedure, router } from "../../index";
import {
	aspirationDraftSchema,
	aspirationIdSchema,
	aspirationNoteSchema,
	aspirationStatusSchema,
	aspirationWithdrawSchema,
	submitAspirationSchema,
} from "./aspiration.contracts";
import {
	aspirationQuota,
	changeAspirationStatus,
	draftAspirationText,
	listManagedAspirations,
	listPublishedForMembers,
	noteAspiration,
	publishAspiration,
	submitAspiration,
	toggleAspirationSensitivity,
	withdrawAspiration,
} from "./aspiration.service";

// Situs publik membaca lewat REST di apps/server (aspiration.public.ts).
export const aspirationRouter = router({
	quota: protectedProcedure.query(({ ctx }) =>
		aspirationQuota(ctx.db, ctx.anonymousKeySecret, ctx.identity),
	),
	submit: protectedProcedure
		.input(submitAspirationSchema)
		.mutation(({ ctx, input }) =>
			submitAspiration(ctx.db, ctx.anonymousKeySecret, ctx.identity, input),
		),
	published: protectedProcedure.query(({ ctx }) =>
		listPublishedForMembers(ctx.db, ctx.identity),
	),
	managed: protectedProcedure.query(({ ctx }) =>
		listManagedAspirations(ctx.db, ctx.identity),
	),
	changeStatus: protectedProcedure
		.input(aspirationStatusSchema)
		.mutation(({ ctx, input }) =>
			changeAspirationStatus(ctx.db, ctx.identity, input),
		),
	note: protectedProcedure
		.input(aspirationNoteSchema)
		.mutation(({ ctx, input }) => noteAspiration(ctx.db, ctx.identity, input)),
	toggleSensitivity: protectedProcedure
		.input(aspirationIdSchema)
		.mutation(({ ctx, input }) =>
			toggleAspirationSensitivity(ctx.db, ctx.identity, input.id),
		),
	draft: protectedProcedure
		.input(aspirationDraftSchema)
		.mutation(({ ctx, input }) =>
			draftAspirationText(ctx.db, ctx.identity, input),
		),
	publish: protectedProcedure
		.input(aspirationIdSchema)
		.mutation(({ ctx, input }) =>
			publishAspiration(ctx.db, ctx.identity, input.id),
		),
	withdraw: protectedProcedure
		.input(aspirationWithdrawSchema)
		.mutation(({ ctx, input }) =>
			withdrawAspiration(ctx.db, ctx.identity, input),
		),
});
