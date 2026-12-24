import { protectedProcedure, publicProcedure, router } from "../../index";
import { enforcePublicFormLimit } from "../penilaian/penilaian.public";
import {
	addGuestSchema,
	correctAttendanceSchema,
	guestIdSchema,
	guestReasonSchema,
	publicEventSchema,
	registerGuestSchema,
	saveGuestEventSchema,
	scanGuestSchema,
	setRegistrationSchema,
} from "./guest-event.contracts";
import {
	addGuest,
	cancelGuestEvent,
	cancelTicket,
	correctAttendance,
	listGuestEvents,
	readGuestEventAccess,
	readPublicEvent,
	readTicket,
	registerGuest,
	removeGuest,
	saveGuestEvent,
	scanGuest,
	setRegistration,
} from "./guest-event.service";

export const guestEventRouter = router({
	list: protectedProcedure.query(({ ctx }) =>
		listGuestEvents(ctx.db, ctx.storage, ctx.identity),
	),
	access: protectedProcedure.query(({ ctx }) =>
		readGuestEventAccess(ctx.db, ctx.identity),
	),
	save: protectedProcedure
		.input(saveGuestEventSchema)
		.mutation(({ ctx, input }) =>
			saveGuestEvent(ctx.db, ctx.storage, ctx.identity, input),
		),
	setRegistration: protectedProcedure
		.input(setRegistrationSchema)
		.mutation(({ ctx, input }) => setRegistration(ctx.db, ctx.identity, input)),
	cancelEvent: protectedProcedure
		.input(guestReasonSchema)
		.mutation(({ ctx, input }) =>
			cancelGuestEvent(ctx.db, ctx.identity, input),
		),
	addGuest: protectedProcedure
		.input(addGuestSchema)
		.mutation(({ ctx, input }) => addGuest(ctx.db, ctx.identity, input)),
	scan: protectedProcedure
		.input(scanGuestSchema)
		.mutation(({ ctx, input }) => scanGuest(ctx.db, ctx.identity, input)),
	correctAttendance: protectedProcedure
		.input(correctAttendanceSchema)
		.mutation(({ ctx, input }) =>
			correctAttendance(ctx.db, ctx.identity, input),
		),
	removeGuest: protectedProcedure
		.input(guestReasonSchema)
		.mutation(({ ctx, input }) => removeGuest(ctx.db, ctx.identity, input)),

	// Tanpa login; tautannya acak dan pendaftarannya dibatasi per alamat IP.
	publicEvent: publicProcedure
		.input(publicEventSchema)
		.query(({ ctx, input }) => readPublicEvent(ctx.db, ctx.storage, input)),
	ticket: publicProcedure
		.input(guestIdSchema)
		.query(({ ctx, input }) => readTicket(ctx.db, ctx.storage, input.id)),
	register: publicProcedure
		.input(registerGuestSchema)
		.mutation(async ({ ctx, input }) => {
			await enforcePublicFormLimit(ctx.db, "register", ctx.clientIp);
			return registerGuest(ctx.db, input);
		}),
	cancelTicket: publicProcedure
		.input(guestIdSchema)
		.mutation(async ({ ctx, input }) => {
			await enforcePublicFormLimit(ctx.db, "register", ctx.clientIp);
			return cancelTicket(ctx.db, input.id);
		}),
});
