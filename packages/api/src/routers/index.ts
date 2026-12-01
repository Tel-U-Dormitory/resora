import { protectedProcedure, publicProcedure, router } from "../index";
import { aspirationRouter } from "../modules/aspiration/aspiration.public";
import { broadcastRouter } from "../modules/broadcast/broadcast.public";
import { cleanDormRouter } from "../modules/clean-dorm/clean-dorm.public";
import { cmsRouter } from "../modules/cms/cms.public";
import { committeeRouter } from "../modules/committee/committee.public";
import { dailyLogRouter } from "../modules/daily-log/daily-log.public";
import { identityRouter } from "../modules/identity/identity-transport.public";
import {
	penilaianPublicFormRouter,
	penilaianRouter,
} from "../modules/penilaian/penilaian.public";
import { violationsRouter } from "../modules/violations/violations.public";
import { activityRouter } from "../transport/activity.router";
import { attendanceRouter } from "../transport/attendance.router";
import { dtRouter } from "../transport/dt.router";

export const appRouter = router({
	identity: identityRouter,
	activity: activityRouter,
	aspiration: aspirationRouter,
	attendance: attendanceRouter,
	broadcast: broadcastRouter,
	cleanDorm: cleanDormRouter,
	cms: cmsRouter,
	committee: committeeRouter,
	dailyLog: dailyLogRouter,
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
						: {
								actor: "SYSTEM_ADMIN" as const,
								username: ctx.identity.username,
							}),
			},
		};
	}),
});
export type AppRouter = typeof appRouter;
