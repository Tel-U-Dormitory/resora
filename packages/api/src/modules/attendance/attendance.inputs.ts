import { z } from "zod";
import { eventIdSchema, reasonSchema } from "../events/events.public";
import { excuseMaxMediaCount, excuseMediaTypes } from "./attendance.contracts";

// Validated inputs owned by Attendance; transport mounts them under `attendance.*`.

export const sessionConfigSchema = z
	.object({
		centerLat: z.number().finite().min(-90).max(90),
		centerLng: z.number().finite().min(-180).max(180),
		geofenceRadiusM: z.number().int().positive().max(2147483647).default(20),
		lateGraceMinutes: z
			.number()
			.int()
			.nonnegative()
			.max(2147483647)
			.default(15),
		qrTtlMinutes: z.number().int().positive().max(2147483647).default(360),
	})
	.strict();
export type SessionConfig = z.output<typeof sessionConfigSchema>;

export const checkInSchema = z
	.object({
		qrToken: z.string().min(1).max(256),
		location: z
			.object({
				latitude: z.number().finite().min(-90).max(90),
				longitude: z.number().finite().min(-180).max(180),
				accuracyMeters: z.number().finite().positive(),
			})
			.strict(),
	})
	.strict();
export type CheckInInput = z.infer<typeof checkInSchema>;

export const pointsRecapSchema = z
	.object({
		periodId: z.uuid(),
		selectedEventIds: z
			.array(z.uuid().transform((id) => id.toLowerCase()))
			.max(1000)
			.refine((ids) => new Set(ids).size === ids.length, {
				message: "POINTS_EVENT_SELECTION_INVALID",
			})
			.optional(),
	})
	.strict();

export const exportCsvSchema = eventIdSchema.extend({
	// Snapshot keys must match exactly, including historical spacing.
	division: z.string().max(150).optional(),
	position: z.string().max(50).optional(),
	participantType: z.enum(["ALL", "COMMITTEE", "GUEST"]).optional(),
	search: z.string().trim().max(150).optional(),
});

const attendanceTimeSchema = z.iso.datetime({ offset: true });
export const manualInsertSchema = eventIdSchema.extend({
	userId: z.string().min(1).max(128),
	attendanceAt: attendanceTimeSchema.optional(),
	reason: reasonSchema,
});
export const manualCorrectSchema = z
	.object({
		attendanceId: z.uuid(),
		attendanceAt: attendanceTimeSchema,
		reason: reasonSchema,
	})
	.strict();
export const auditHistorySchema = eventIdSchema.extend({
	userId: z.string().min(1).max(128),
	limit: z.number().int().min(1).max(100).default(50),
	offset: z.number().int().min(0).max(1_000_000).default(0),
});
export const ownHistorySchema = z
	.object({
		limit: z.number().int().min(1).max(100).default(25),
		offset: z.number().int().min(0).max(1_000_000).default(0),
	})
	.strict()
	.default({ limit: 25, offset: 0 });

export const attendanceExcuseKindSchema = z.enum([
	"LATE_EXCUSED",
	"ABSENT_5K",
	"ABSENT_NON_5K",
]);

export const submitExcuseRequestSchema = z
	.object({
		eventId: z.uuid(),
		excuseKind: attendanceExcuseKindSchema,
		category5k: z.string().trim().min(1).max(80).nullable().optional(),
		reason: z.string().trim().min(3).max(1000),
		evidenceUrl: z.url().max(500).nullable().optional(),
		/** Verified evidence uploads (photo/video); at least one is required. */
		mediaIds: z
			.array(z.uuid())
			.min(1, "EXCUSE_EVIDENCE_REQUIRED")
			.max(excuseMaxMediaCount)
			.refine((ids) => new Set(ids).size === ids.length, {
				message: "EXCUSE_MEDIA_DUPLICATE",
			}),
	})
	.strict()
	.refine(
		(v) =>
			(v.excuseKind === "ABSENT_5K" && Boolean(v.category5k?.trim())) ||
			v.excuseKind !== "ABSENT_5K",
		{ message: "EXCUSE_5K_CATEGORY_REQUIRED" },
	);

export const listEventExcusesSchema = z
	.object({
		eventId: z.uuid().optional(),
		status: z.enum(["PENDING", "APPROVED", "REJECTED"]).optional(),
	})
	.strict()
	.default({});

export const reviewExcuseRequestSchema = z
	.object({
		excuseId: z.uuid(),
		decision: z.enum(["APPROVED", "REJECTED"]),
		reviewNote: z.string().trim().min(1).max(500).nullable().optional(),
	})
	.strict();

export const excuseUploadIntentSchema = z
	.object({ contentType: z.enum(excuseMediaTypes) })
	.strict();

export const excuseCompleteUploadSchema = z
	.object({ uploadIntentId: z.uuid() })
	.strict();

export const excuseDetailSchema = z.object({ excuseId: z.uuid() }).strict();
