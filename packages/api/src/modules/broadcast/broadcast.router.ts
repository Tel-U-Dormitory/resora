import { protectedProcedure, router } from "../../index";
import {
	broadcastIdSchema,
	createBroadcastSchema,
	listBroadcastsSchema,
	updateBroadcastSchema,
} from "./broadcast.contracts";
import {
	archiveBroadcast,
	createBroadcast,
	listBroadcasts,
	updateBroadcast,
} from "./broadcast.service";

export const broadcastRouter = router({
	list: protectedProcedure
		.input(listBroadcastsSchema)
		.query(({ ctx, input }) => listBroadcasts(ctx.db, ctx.identity, input)),
	create: protectedProcedure
		.input(createBroadcastSchema)
		.mutation(({ ctx, input }) => createBroadcast(ctx.db, ctx.identity, input)),
	update: protectedProcedure
		.input(updateBroadcastSchema)
		.mutation(({ ctx, input }) => updateBroadcast(ctx.db, ctx.identity, input)),
	archive: protectedProcedure
		.input(broadcastIdSchema)
		.mutation(({ ctx, input }) =>
			archiveBroadcast(ctx.db, ctx.identity, input.id),
		),
});
