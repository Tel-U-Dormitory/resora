import { protectedProcedure, router } from "../../index";
import {
	draftReportSchema,
	finalReportSchema,
	savePeriodSchema,
	saveRoomSchema,
	setRoomActiveSchema,
	viewRoomsSchema,
} from "./clean-dorm.contracts";
import {
	listPeriods,
	savePeriod,
	saveRoom,
	setRoomActive,
	viewRooms,
} from "./clean-dorm.service";
import { readCleanDormTask } from "./clean-dorm-progress";
import { saveReport } from "./room-report";

export const cleanDormRouter = router({
	view: protectedProcedure
		.input(viewRoomsSchema)
		.query(({ ctx, input }) =>
			viewRooms(ctx.db, ctx.storage, ctx.identity, input),
		),
	periods: protectedProcedure.query(({ ctx }) =>
		listPeriods(ctx.db, ctx.identity),
	),
	/** Untuk "Tugas belum selesai" di Beranda. */
	task: protectedProcedure.query(({ ctx }) =>
		readCleanDormTask(ctx.db, ctx.identity),
	),
	saveDraft: protectedProcedure
		.input(draftReportSchema)
		.mutation(({ ctx, input }) =>
			saveReport(ctx.db, ctx.storage, ctx.identity, input, false),
		),
	submit: protectedProcedure
		.input(finalReportSchema)
		.mutation(({ ctx, input }) =>
			saveReport(ctx.db, ctx.storage, ctx.identity, input, true),
		),
	saveRoom: protectedProcedure
		.input(saveRoomSchema)
		.mutation(({ ctx, input }) => saveRoom(ctx.db, ctx.identity, input)),
	setRoomActive: protectedProcedure
		.input(setRoomActiveSchema)
		.mutation(({ ctx, input }) => setRoomActive(ctx.db, ctx.identity, input)),
	savePeriod: protectedProcedure
		.input(savePeriodSchema)
		.mutation(({ ctx, input }) => savePeriod(ctx.db, ctx.identity, input)),
});
