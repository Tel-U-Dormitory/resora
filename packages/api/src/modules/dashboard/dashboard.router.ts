import { TRPCError } from "@trpc/server";
import { protectedProcedure, router } from "../../index";
import { canAccessDitmawaDashboard } from "../identity/identity.public";
import { ditmawaPagedInput, ditmawaPeriodInput } from "./dashboard.contracts";
import { createDitmawaDashboard } from "./dashboard.service";
import { databaseSources } from "./dashboard.sources";

// Authorization is server-side and re-derived per request from live identity.
// Every procedure is read-only; there is deliberately no mutation here.
const ditmawaProcedure = protectedProcedure.use(({ ctx, next }) => {
	if (!canAccessDitmawaDashboard(ctx.identity))
		throw new TRPCError({
			code: "FORBIDDEN",
			message: "DITMAWA_DASHBOARD_ACCESS_DENIED",
		});
	return next({
		ctx: { ...ctx, dashboard: createDitmawaDashboard(databaseSources(ctx.db)) },
	});
});

export const dashboardRouter = router({
	ditmawa: router({
		overview: ditmawaProcedure
			.input(ditmawaPeriodInput)
			.query(({ ctx, input }) => ctx.dashboard.overview(input)),
		periods: ditmawaProcedure.query(({ ctx }) => ctx.dashboard.periods()),
		organization: ditmawaProcedure.query(({ ctx }) =>
			ctx.dashboard.organization(),
		),
		activities: ditmawaProcedure
			.input(ditmawaPagedInput)
			.query(({ ctx, input }) => ctx.dashboard.activities(input)),
		attendance: ditmawaProcedure
			.input(ditmawaPeriodInput)
			.query(({ ctx, input }) => ctx.dashboard.attendance(input)),
		points: ditmawaProcedure
			.input(ditmawaPeriodInput)
			.query(({ ctx, input }) => ctx.dashboard.points(input)),
		performance: ditmawaProcedure.query(({ ctx }) =>
			ctx.dashboard.performance(),
		),
		violations: ditmawaProcedure
			.input(ditmawaPeriodInput)
			.query(({ ctx, input }) => ctx.dashboard.violations(input)),
		cleanliness: ditmawaProcedure.query(({ ctx }) =>
			ctx.dashboard.cleanliness(),
		),
		dailyMinutes: ditmawaProcedure
			.input(ditmawaPagedInput)
			.query(({ ctx, input }) => ctx.dashboard.dailyMinutes(input)),
		socialIssues: ditmawaProcedure.query(({ ctx }) =>
			ctx.dashboard.socialIssues(),
		),
		timeline: ditmawaProcedure.query(({ ctx }) => ctx.dashboard.timeline()),
		externalEvaluation: ditmawaProcedure.query(({ ctx }) =>
			ctx.dashboard.externalEvaluation(),
		),
	}),
});
