import { z } from "zod";

const capacitySchema = z
	.number()
	.int()
	.positive()
	.max(2_147_483_647)
	.nullable();

export const registrationConfigSchema = z
	.strictObject({
		enabled: z.boolean(),
		waitingListEnabled: z.boolean().optional(),
		confirmationRequired: z.boolean().optional(),
		window: z
			.strictObject({
				opensAt: z.iso.datetime({ offset: true }),
				closesAt: z.iso.datetime({ offset: true }),
			})
			.refine(
				(window) => new Date(window.opensAt) < new Date(window.closesAt),
				{
					message: "Registration closing time must follow opening time",
				},
			)
			.nullable(),
		capacity: capacitySchema,
	})
	.refine(
		(config) => !config.confirmationRequired || config.capacity !== null,
		{
			path: ["confirmationRequired"],
			message: "Confirmation requires limited capacity",
		},
	);

export const registrationSessionSchema = z.strictObject({
	sessionId: z.uuid().optional(),
	name: z.string().trim().min(1).max(150),
	capacity: capacitySchema,
});

export const registrationAttemptSchema = z.strictObject({
	registrationId: z.uuid(),
});

export const registrationReportStatusSchema = z.enum([
	"ALL",
	"REGISTERED",
	"CANCELLED",
]);
export type RegistrationReportStatus = z.infer<
	typeof registrationReportStatusSchema
>;

export type RegistrationConfig = z.infer<typeof registrationConfigSchema>;

export const managedRegistrationEventsSchema = z.strictObject({
	offset: z.number().int().min(0).max(2_147_483_647).default(0),
	limit: z.number().int().min(1).max(50).default(20),
});

export type ManagedRegistrationEventsInput = z.output<
	typeof managedRegistrationEventsSchema
>;

export type ManagedRegistrationEvent = Pick<
	RegistrationConfiguration,
	"eventId" | "enabled" | "opensAt" | "closesAt" | "capacity"
> & {
	title: string;
	startsAt: string;
	endsAt: string;
	status: RegistrationConfiguration["facts"]["eventStatus"];
};

export type RegistrationConfiguration = {
	eventId: string;
	departmentCode: string;
	enabled: boolean;
	waitingListEnabled: boolean;
	confirmationRequired: boolean;
	opensAt: string | null;
	closesAt: string | null;
	capacity: number | null;
	facts: {
		evaluatedAt: string;
		windowConfigured: boolean;
		openingReached: boolean | null;
		closingReached: boolean | null;
		eventStatus: "DRAFT" | "PUBLISHED" | "CLOSED";
		eventVisibility: "VISIBLE" | "HIDDEN" | "ARCHIVED";
	};
};

export type RegistrationCapacity = {
	registrationCount: number;
	remainingCapacity: number | null;
};

export type ManagedRegistrationConfiguration = RegistrationConfiguration &
	RegistrationCapacity;

export type ParticipantRegistration = {
	registrationId: string;
	eventId: string;
	status: "REGISTERED" | "CANCELLED";
	registeredAt: string;
	cancelledAt: string | null;
};
