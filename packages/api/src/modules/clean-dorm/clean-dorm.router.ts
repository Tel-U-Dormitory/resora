import { protectedProcedure, router } from "../../index";
import {
	cleanDormCompleteUploadInput,
	cleanDormUploadIntentInput,
	createPeriodInput,
	createRoomInput,
	finalizeInspectionInput,
	inspectionTargetInput,
	periodTargetsInput,
	saveInspectionDraftInput,
	updatePeriodInput,
	updateRoomInput,
} from "./clean-dorm.contracts";
import {
	createPeriod,
	createRoom,
	initDefaultRooms,
	management,
	periodTargets,
	updatePeriod,
	updateRoom,
	workspace,
} from "./clean-dorm.service";
import {
	completeCleanDormUpload,
	createCleanDormUploadIntent,
	finalizeInspection,
	readInspectionDraft,
	saveInspectionDraft,
} from "./inspection-draft";

export const cleanDormRouter = router({
	inspectionDraft: protectedProcedure
		.input(inspectionTargetInput)
		.query(({ ctx, input }) =>
			readInspectionDraft(ctx.db, ctx.storage, ctx.identity.userId, input),
		),
	uploadIntent: protectedProcedure
		.input(cleanDormUploadIntentInput)
		.mutation(({ ctx, input }) =>
			createCleanDormUploadIntent(
				ctx.db,
				ctx.storage,
				ctx.identity.userId,
				input,
			),
		),
	completeUpload: protectedProcedure
		.input(cleanDormCompleteUploadInput)
		.mutation(({ ctx, input }) =>
			completeCleanDormUpload(ctx.db, ctx.storage, ctx.identity.userId, input),
		),
	saveInspectionDraft: protectedProcedure
		.input(saveInspectionDraftInput)
		.mutation(({ ctx, input }) =>
			saveInspectionDraft(ctx.db, ctx.storage, ctx.identity.userId, input),
		),
	finalizeInspection: protectedProcedure
		.input(finalizeInspectionInput)
		.mutation(({ ctx, input }) =>
			finalizeInspection(ctx.db, ctx.storage, ctx.identity.userId, input),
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
	initDefaultRooms: protectedProcedure.mutation(({ ctx }) =>
		initDefaultRooms(ctx.db, ctx.identity.userId),
	),
	createRoom: protectedProcedure
		.input(createRoomInput)
		.mutation(({ ctx, input }) =>
			createRoom(ctx.db, ctx.identity.userId, input),
		),
	updateRoom: protectedProcedure
		.input(updateRoomInput)
		.mutation(({ ctx, input }) =>
			updateRoom(ctx.db, ctx.identity.userId, input),
		),
});
