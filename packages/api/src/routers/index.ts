import { getPublicIdentityCard } from "../application/identity-card";
import { protectedProcedure, publicProcedure, router, t } from "../index";
// Composition root: the only place that imports module routers (`*.router.ts`).
import { aspirationRouter } from "../modules/aspiration/aspiration.router";
import { broadcastRouter } from "../modules/broadcast/broadcast.router";
import { cleanDormRouter } from "../modules/clean-dorm/clean-dorm.router";
import { cmsRouter } from "../modules/cms/cms.router";
import { committeeRouter } from "../modules/committee/committee.router";
import { dailyLogRouter } from "../modules/daily-log/daily-log.router";
import { dashboardRouter } from "../modules/dashboard/dashboard.router";
import { publicIdentityCardSchema } from "../modules/identity/identity.public";
import { identityRouter } from "../modules/identity/identity.router";
import { penilaianPublicFormRouter } from "../modules/penilaian/forms/forms.router";
import { penilaianRouter } from "../modules/penilaian/penilaian.router";
import { violationsRouter } from "../modules/violations/violations.router";
import { activityRouter } from "../transport/activity.router";
import { attendanceRouter } from "../transport/attendance.router";
import { committeeBonusRouter } from "../transport/committee-bonus.router";
import { dtRouter } from "../transport/dt.router";

export const appRouter = router({
	identity: t.mergeRouters(
		identityRouter,
		router({
			// Public, unauthenticated: scanned from a printed QR.
			publicIdentityCard: publicProcedure
				.input(publicIdentityCardSchema)
				.query(({ ctx, input }) =>
					getPublicIdentityCard(ctx.db, ctx.authConfig, input),
				),
		}),
	),
	activity: activityRouter,
	aspiration: aspirationRouter,
	attendance: attendanceRouter,
	broadcast: broadcastRouter,
	cleanDorm: cleanDormRouter,
	cms: cmsRouter,
	committee: t.mergeRouters(committeeRouter, committeeBonusRouter),
	dailyLog: dailyLogRouter,
	dashboard: dashboardRouter,
	dt: dtRouter,
	penilaian: penilaianRouter,
	penilaianPublicForm: penilaianPublicFormRouter,
	violations: violationsRouter,
	healthCheck: publicProcedure.query(() => {
		return "OK";
	}),
	privateData: protectedProcedure.query(({ ctx }) => {
		return {
			message: "This is private",
			user: {
				id: ctx.identity.userId,
				name: ctx.session.user.name,
				...(ctx.identity.actor === "SR"
					? { actor: "SR" as const, nim: ctx.identity.nim }
					: ctx.identity.actor === "DT"
						? { actor: "DT" as const, nim: ctx.identity.nim }
						: ctx.identity.actor === "DITMAWA"
							? { actor: "DITMAWA" as const, nim: ctx.identity.nim }
							: {
									actor: "SYSTEM_ADMIN" as const,
									username: ctx.identity.username,
								}),
			},
		};
	}),
});
export type AppRouter = typeof appRouter;
