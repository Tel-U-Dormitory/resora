import { publicProcedure, router, t } from "../index";
// Composition root: the only place that imports module routers (`*.router.ts`).
import { aspirationRouter } from "../modules/aspiration/aspiration.router";
import { broadcastRouter } from "../modules/broadcast/broadcast.router";
import { cleanDormRouter } from "../modules/clean-dorm/clean-dorm.router";
import { cmsRouter } from "../modules/cms/cms.router";
import { committeeRouter } from "../modules/committee/committee.router";
import { dailyLogRouter } from "../modules/daily-log/daily-log.router";
import { dashboardRouter } from "../modules/dashboard/dashboard.router";
import { guestEventRouter } from "../modules/guest-event/guest-event.router";
import { identityRouter } from "../modules/identity/identity.router";
import { notificationRouter } from "../modules/notification/notification.router";
import { penilaianPublicFormRouter } from "../modules/penilaian/forms/forms.router";
import { penilaianRouter } from "../modules/penilaian/penilaian.router";
import { violationsRouter } from "../modules/violations/violations.router";
import { accountRouter } from "../transport/account.router";
import { activityRouter } from "../transport/activity.router";
import { attendanceRouter } from "../transport/attendance.router";
import { committeeBonusRouter } from "../transport/committee-bonus.router";
import { dtRouter } from "../transport/dt.router";

export const appRouter = router({
	identity: t.mergeRouters(identityRouter, accountRouter),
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
	guestEvent: guestEventRouter,
	notification: notificationRouter,
	penilaian: penilaianRouter,
	penilaianPublicForm: penilaianPublicFormRouter,
	violations: violationsRouter,
	healthCheck: publicProcedure.query(() => {
		return "OK";
	}),
});
export type AppRouter = typeof appRouter;
