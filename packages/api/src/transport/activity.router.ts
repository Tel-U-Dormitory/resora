import { z } from "zod";
import {
	getMyRegistration,
	getMyRegistrationDetail,
	getMyRegistrationHistory,
	getParticipantRegistrationState,
	selfCancelRegistration,
	selfRegisterForEvent,
} from "../application/activity-participants";
import {
	configureEventRegistration,
	configureRegistrationSession,
	createRegistrationEvent,
	getEventRegistration,
	getManagedRegistrationSessions,
	listManagedRegistrationEvents,
} from "../application/activity-registration";
import {
	exportManagedRegistrationReport,
	getManagedRegistrationReport,
} from "../application/activity-registration-report";
import { eventDraftSchema, eventIdSchema } from "../contracts/attendance";
import { protectedProcedure, router } from "../index";
import {
	managedRegistrationEventsSchema,
	registrationAttemptSchema,
	registrationConfigSchema,
	registrationReportStatusSchema,
	registrationSessionSchema,
} from "../modules/activity/activity.contracts";

const eventFields = eventDraftSchema.shape;
const reportEventSchema = eventIdSchema.extend({
	status: registrationReportStatusSchema.default("ALL"),
});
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
	getRegistrationReport: protectedProcedure
		.input(reportEventSchema.extend(managedRegistrationEventsSchema.shape))
		.query(({ ctx, input }) =>
			getManagedRegistrationReport(ctx.db, ctx.identity, input.eventId, input),
		),
	exportRegistrationReport: protectedProcedure
		.input(reportEventSchema)
		.query(({ ctx, input }) =>
			exportManagedRegistrationReport(
				ctx.db,
				ctx.identity,
				input.eventId,
				input.status,
			),
		),
	listRegistrationSessions: protectedProcedure
		.input(eventIdSchema.extend(managedRegistrationEventsSchema.shape))
		.query(({ ctx, input }) =>
			getManagedRegistrationSessions(
				ctx.db,
				ctx.identity,
				input.eventId,
				input,
			),
		),
	saveRegistrationSession: protectedProcedure
		.input(eventIdSchema.extend({ session: registrationSessionSchema }))
		.mutation(({ ctx, input }) =>
			configureRegistrationSession(
				ctx.db,
				ctx.identity,
				input.eventId,
				input.session,
			),
		),
	myRegistrationHistory: protectedProcedure
		.input(managedRegistrationEventsSchema)
		.query(({ ctx, input }) =>
			getMyRegistrationHistory(ctx.db, ctx.identity, input),
		),
	getMyRegistrationDetail: protectedProcedure
		.input(registrationAttemptSchema)
		.query(({ ctx, input }) =>
			getMyRegistrationDetail(ctx.db, ctx.identity, input.registrationId),
		),
	getMyRegistration: protectedProcedure
		.input(eventIdSchema)
		.query(({ ctx, input }) =>
			getMyRegistration(ctx.db, ctx.identity, input.eventId),
		),
	getParticipantRegistrationState: protectedProcedure
		.input(eventIdSchema)
		.query(({ ctx, input }) =>
			getParticipantRegistrationState(ctx.db, ctx.identity, input.eventId),
		),
	register: protectedProcedure
		.input(eventIdSchema)
		.mutation(({ ctx, input }) =>
			selfRegisterForEvent(ctx.db, ctx.identity, input.eventId),
		),
	cancelRegistration: protectedProcedure
		.input(eventIdSchema.extend(registrationAttemptSchema.shape))
		.mutation(({ ctx, input }) =>
			selfCancelRegistration(
				ctx.db,
				ctx.identity,
				input.eventId,
				input.registrationId,
			),
		),
	listManagedEvents: protectedProcedure
		.input(managedRegistrationEventsSchema)
		.query(({ ctx, input }) =>
			listManagedRegistrationEvents(ctx.db, ctx.identity, input),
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
	getConfiguration: protectedProcedure
		.input(eventIdSchema)
		.query(({ ctx, input }) =>
			getEventRegistration(ctx.db, ctx.identity, input.eventId),
		),
});
