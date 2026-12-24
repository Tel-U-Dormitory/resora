import { z } from "zod";
import { selfRegisterForEvent } from "../application/activity-participants";
import {
	configureEventRegistration,
	createRegistrationEvent,
} from "../application/activity-registration";
import { eventDraftSchema, eventIdSchema } from "../contracts/attendance";
import { protectedProcedure, router } from "../index";
import { registrationConfigSchema } from "../modules/activity/activity.contracts";

const eventFields = eventDraftSchema.shape;
const registrationEventDraftSchema = z
	.strictObject({
		title: eventFields.title,
		description: eventFields.description,
		startsAt: eventFields.startsAt,
		endsAt: eventFields.endsAt,
		session: eventFields.session,
	})
	.transform(
		(event): z.input<typeof eventDraftSchema> => ({
			...event,
			rosterCriteria: {},
		}),
	)
	.pipe(eventDraftSchema);

export const activityRouter = router({
	register: protectedProcedure
		.input(eventIdSchema)
		.mutation(({ ctx, input }) =>
			selfRegisterForEvent(ctx.db, ctx.identity, input.eventId),
		),
	create: protectedProcedure
		.input(
			z.strictObject({
				event: registrationEventDraftSchema,
				registration: registrationConfigSchema,
			}),
		)
		.mutation(({ ctx, input }) =>
			createRegistrationEvent(
				ctx.db,
				ctx.identity,
				input.event,
				input.registration,
			),
		),
	configure: protectedProcedure
		.input(eventIdSchema.extend({ registration: registrationConfigSchema }))
		.mutation(({ ctx, input }) =>
			configureEventRegistration(
				ctx.db,
				ctx.identity,
				input.eventId,
				input.registration,
			),
		),
});
