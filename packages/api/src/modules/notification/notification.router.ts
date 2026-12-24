import { protectedProcedure, router } from "../../index";
import { fail } from "../../utils/errors";
import {
	endpointSchema,
	seenSchema,
	subscribeSchema,
} from "./notification.contracts";
import {
	claimDeliveries,
	highlightKey,
	sendTest,
	subscribe,
	unsubscribe,
} from "./notification.service";

export const notificationRouter = router({
	/** Null berarti server belum dipasangi kunci push. */
	publicKey: protectedProcedure.query(({ ctx }) => ctx.push?.publicKey ?? null),
	subscribe: protectedProcedure
		.input(subscribeSchema)
		.mutation(({ ctx, input }) =>
			subscribe(
				ctx.db,
				{ userId: ctx.identity.userId, sessionId: ctx.session.session.id },
				input,
			),
		),
	unsubscribe: protectedProcedure
		.input(endpointSchema)
		.mutation(({ ctx, input }) =>
			unsubscribe(ctx.db, ctx.identity.userId, input.endpoint),
		),
	test: protectedProcedure.input(endpointSchema).mutation(({ ctx, input }) => {
		if (!ctx.push) fail("PRECONDITION_FAILED", "NOTIFIKASI_BELUM_SIAP");
		return sendTest(ctx.db, ctx.push.send, ctx.identity.userId, input.endpoint);
	}),
	/** Sorotan yang sudah tampil di beranda tidak perlu dikabarkan lagi. */
	seen: protectedProcedure
		.input(seenSchema)
		.mutation(async ({ ctx, input }) => {
			await claimDeliveries(
				ctx.db,
				ctx.identity.userId,
				input.highlights.map(highlightKey),
			);
			return { ok: true };
		}),
});
