import { protectedProcedure, router } from "../../index";
import {
	createPeriodInput,
	finalizeInspectionInput,
	inspectionTargetInput,
	periodTargetsInput,
	saveInspectionDraftInput,
	updatePeriodInput,
} from "./clean-dorm.contracts";
import {
	createPeriod,
	management,
	periodTargets,
	updatePeriod,
	workspace,
} from "./clean-dorm.service";
import {
	finalizeInspection,
	readInspectionDraft,
	saveInspectionDraft,
} from "./inspection-draft";

export const cleanDormRouter = router({
	inspectionDraft: protectedProcedure
		.input(inspectionTargetInput)
		.query(({ ctx, input }) =>
			readInspectionDraft(ctx.db, ctx.identity.userId, input),
		),
	saveInspectionDraft: protectedProcedure
		.input(saveInspectionDraftInput)
		.mutation(({ ctx, input }) =>
			saveInspectionDraft(ctx.db, ctx.identity.userId, input),
		),
	finalizeInspection: protectedProcedure
		.input(finalizeInspectionInput)
		.mutation(({ ctx, input }) =>
			finalizeInspection(ctx.db, ctx.identity.userId, input),
		),
	workspace: protectedProcedure.query(({ ctx }) =>
		workspace(ctx.db, ctx.identity.userId),
	),
	periodTargets: protectedProcedure
		.input(periodTargetsInput)
		.query(({ ctx, input }) =>
			periodTargets(
				ctx.db,
				ctx.identity.userId,
				input.periodId,
				input.buildingId,
			),
		),
	management: protectedProcedure.query(({ ctx }) =>
		management(ctx.db, ctx.identity.userId),
	),
	createPeriod: protectedProcedure
		.input(createPeriodInput)
		.mutation(({ ctx, input }) =>
			createPeriod(ctx.db, ctx.identity.userId, input),
		),
	updatePeriod: protectedProcedure
		.input(updatePeriodInput)
		.mutation(({ ctx, input }) =>
			updatePeriod(ctx.db, ctx.identity.userId, input),
		),
});
