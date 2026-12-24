import { protectedProcedure, router } from "../../index";
import {
	createViolationSchema,
	removeViolationSchema,
	updateViolationSchema,
	violationIdSchema,
} from "./violations.contracts";
import {
	createViolation,
	listViolations,
	removeViolation,
	updateViolation,
	violationDetail,
} from "./violations.service";

export const violationsRouter = router({
	list: protectedProcedure.query(({ ctx }) =>
		listViolations(ctx.db, ctx.identity),
	),
	detail: protectedProcedure
		.input(violationIdSchema)
		.query(({ ctx, input }) =>
			violationDetail(ctx.db, ctx.storage, ctx.identity, input.id),
		),
	create: protectedProcedure
		.input(createViolationSchema)
		.mutation(({ ctx, input }) =>
			createViolation(ctx.db, ctx.storage, ctx.identity, input),
		),
	update: protectedProcedure
		.input(updateViolationSchema)
		.mutation(({ ctx, input }) =>
			updateViolation(ctx.db, ctx.storage, ctx.identity, input),
		),
	remove: protectedProcedure
		.input(removeViolationSchema)
		.mutation(({ ctx, input }) => removeViolation(ctx.db, ctx.identity, input)),
});
