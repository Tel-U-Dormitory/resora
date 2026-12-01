import { protectedProcedure, router } from "../../index";
import {
	createPeriodInput,
	periodTargetsInput,
	updatePeriodInput,
} from "./clean-dorm.contracts";
import {
	createPeriod,
	management,
	periodTargets,
	updatePeriod,
	workspace,
} from "./clean-dorm.service";

export const cleanDormRouter = router({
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
