import type { ActiveIdentity } from "@resora/auth/sr-access";
import type { Database } from "@resora/db";
import {
	type AttendanceExcuseKind,
	attendanceExcuseRequests,
} from "@resora/db/schema/attendance";
import { TRPCError } from "@trpc/server";
import { and, desc, eq } from "drizzle-orm";
import type { z } from "zod";
import {
	invitationForUser,
	readEvent,
	readEventSummaries,
} from "../events/events.public";
import {
	canAccessPersonalSr,
	canManageInternalEvent,
	canManageManualAttendance,
	getLiveOperationalIdentity,
	getUserDisplayNames,
	readOperationalIdentity,
} from "../identity/identity.public";
import {
	listEventExcusesSchema,
	reviewExcuseRequestSchema,
	submitExcuseRequestSchema,
} from "./attendance.inputs";

const EMERGENCY_5K_KEYWORDS = [
	"kecelakaan",
	"kemalangan",
	"kedukaan",
	"keluarga",
	"sakit",
	"kesehatan",
	"darurat",
];

function isEmergency5kCategory(category: string | null | undefined) {
	if (!category) return false;
	const lower = category.trim().toLowerCase();
	return EMERGENCY_5K_KEYWORDS.some((kw) => lower.includes(kw));
}

export async function submitExcuseRequest(
	db: Database,
	identity: ActiveIdentity,
	input: z.input<typeof submitExcuseRequestSchema>,
) {
	if (!canAccessPersonalSr(identity)) {
		throw new TRPCError({ code: "FORBIDDEN", message: "SR_ACCESS_REQUIRED" });
	}
	const data = submitExcuseRequestSchema.parse(input);

	return db.transaction(async (tx) => {
		const live = await getLiveOperationalIdentity(tx, identity.userId);
		if (!canAccessPersonalSr(live)) {
			throw new TRPCError({ code: "FORBIDDEN", message: "SR_ACCESS_REQUIRED" });
		}

		const [event] = await readEvent(tx, data.eventId);
		if (!event || event.status === "DRAFT") {
			throw new TRPCError({ code: "NOT_FOUND", message: "EVENT_NOT_FOUND" });
		}

		const isPastEvent =
			event.status === "CLOSED" || event.endsAt.getTime() <= Date.now();
		if (isPastEvent) {
			if (
				data.excuseKind !== "ABSENT_5K" ||
				!isEmergency5kCategory(data.category5k)
			) {
				throw new TRPCError({
					code: "BAD_REQUEST",
					message: "PAST_EVENT_EMERGENCY_EXCUSE_ONLY",
				});
			}
		}

		const [invitation] = await invitationForUser(tx, data.eventId, live.userId);
		if (!invitation) {
			throw new TRPCError({ code: "FORBIDDEN", message: "NOT_INVITED" });
		}

		const [existing] = await tx
			.select()
			.from(attendanceExcuseRequests)
			.where(
				and(
					eq(attendanceExcuseRequests.eventId, data.eventId),
					eq(attendanceExcuseRequests.userId, live.userId),
				),
			)
			.for("update");

		if (existing && existing.status === "APPROVED") {
			throw new TRPCError({
				code: "CONFLICT",
				message: "EXCUSE_ALREADY_APPROVED",
			});
		}

		const category5k =
			data.excuseKind === "ABSENT_5K" ? (data.category5k ?? null) : null;

		const [saved] = existing
			? await tx
					.update(attendanceExcuseRequests)
					.set({
						excuseKind: data.excuseKind,
						category5k,
						reason: data.reason,
						evidenceUrl: data.evidenceUrl ?? null,
						status: "PENDING",
						reviewedByUserId: null,
						reviewedAt: null,
						reviewNote: null,
					})
					.where(eq(attendanceExcuseRequests.id, existing.id))
					.returning()
			: await tx
					.insert(attendanceExcuseRequests)
					.values({
						eventId: data.eventId,
						userId: live.userId,
						excuseKind: data.excuseKind,
						category5k,
						reason: data.reason,
						evidenceUrl: data.evidenceUrl ?? null,
						status: "PENDING",
					})
					.returning();

		return saved!;
	});
}

export async function listMyExcuseRequests(
	db: Database,
	identity: ActiveIdentity,
) {
	if (!canAccessPersonalSr(identity)) {
		return [];
	}

	return db.transaction(
		async (tx) => {
			const live = await readOperationalIdentity(tx, identity.userId);
			if (!canAccessPersonalSr(live)) return [];

			const rows = await tx
				.select({
					id: attendanceExcuseRequests.id,
					eventId: attendanceExcuseRequests.eventId,
					excuseKind: attendanceExcuseRequests.excuseKind,
					category5k: attendanceExcuseRequests.category5k,
					reason: attendanceExcuseRequests.reason,
					evidenceUrl: attendanceExcuseRequests.evidenceUrl,
					status: attendanceExcuseRequests.status,
					submittedAt: attendanceExcuseRequests.submittedAt,
					reviewedAt: attendanceExcuseRequests.reviewedAt,
					reviewNote: attendanceExcuseRequests.reviewNote,
				})
				.from(attendanceExcuseRequests)
				.where(eq(attendanceExcuseRequests.userId, live.userId))
				.orderBy(desc(attendanceExcuseRequests.submittedAt));

			if (rows.length === 0) return [];
			const eventSummaries = await readEventSummaries(tx, [
				...new Set(rows.map((r) => r.eventId)),
			]);
			const eventById = new Map(eventSummaries.map((e) => [e.id, e]));
			return rows.map((row) => {
				const ev = eventById.get(row.eventId);
				return {
					...row,
					eventTitle: ev?.title ?? row.eventId,
					eventStartsAt: ev?.startsAt ?? row.submittedAt,
				};
			});
		},
		{ isolationLevel: "repeatable read", accessMode: "read only" },
	);
}

export async function listEventExcuseRequests(
	db: Database,
	identity: ActiveIdentity,
	input: z.input<typeof listEventExcusesSchema>,
) {
	const data = listEventExcusesSchema.parse(input);

	return db.transaction(
		async (tx) => {
			const live = await readOperationalIdentity(tx, identity.userId);
			const allowed =
				canManageInternalEvent(live) ||
				(await canManageManualAttendance(tx, live, false));
			if (!live || !allowed) {
				throw new TRPCError({ code: "FORBIDDEN", message: "HCO_REQUIRED" });
			}

			const conditions = [];
			if (data.eventId) {
				conditions.push(eq(attendanceExcuseRequests.eventId, data.eventId));
			}
			if (data.status) {
				conditions.push(eq(attendanceExcuseRequests.status, data.status));
			}

			const rows = await tx
				.select({
					id: attendanceExcuseRequests.id,
					eventId: attendanceExcuseRequests.eventId,
					userId: attendanceExcuseRequests.userId,
					excuseKind: attendanceExcuseRequests.excuseKind,
					category5k: attendanceExcuseRequests.category5k,
					reason: attendanceExcuseRequests.reason,
					evidenceUrl: attendanceExcuseRequests.evidenceUrl,
					status: attendanceExcuseRequests.status,
					submittedAt: attendanceExcuseRequests.submittedAt,
					reviewedByUserId: attendanceExcuseRequests.reviewedByUserId,
					reviewedAt: attendanceExcuseRequests.reviewedAt,
					reviewNote: attendanceExcuseRequests.reviewNote,
				})
				.from(attendanceExcuseRequests)
				.where(conditions.length ? and(...conditions) : undefined)
				.orderBy(desc(attendanceExcuseRequests.submittedAt));

			if (rows.length === 0) return [];
			const [names, eventSummaries] = await Promise.all([
				getUserDisplayNames(
					tx,
					rows.flatMap((row) =>
						row.reviewedByUserId
							? [row.userId, row.reviewedByUserId]
							: [row.userId],
					),
				),
				readEventSummaries(tx, [...new Set(rows.map((r) => r.eventId))]),
			]);
			const eventById = new Map(eventSummaries.map((e) => [e.id, e]));

			return rows.map((row) => {
				const ev = eventById.get(row.eventId);
				return {
					...row,
					eventTitle: ev?.title ?? row.eventId,
					eventStartsAt: ev?.startsAt ?? row.submittedAt,
					userName: names.get(row.userId) ?? row.userId,
					reviewedByName: row.reviewedByUserId
						? (names.get(row.reviewedByUserId) ?? row.reviewedByUserId)
						: null,
				};
			});
		},
		{ isolationLevel: "repeatable read", accessMode: "read only" },
	);
}

export async function reviewExcuseRequest(
	db: Database,
	identity: ActiveIdentity,
	input: z.input<typeof reviewExcuseRequestSchema>,
) {
	const data = reviewExcuseRequestSchema.parse(input);

	return db.transaction(async (tx) => {
		const live = await getLiveOperationalIdentity(tx, identity.userId);
		const allowed =
			canManageInternalEvent(live) ||
			(await canManageManualAttendance(tx, live, true));
		if (!live || !allowed) {
			throw new TRPCError({ code: "FORBIDDEN", message: "HCO_REQUIRED" });
		}

		const [existing] = await tx
			.select()
			.from(attendanceExcuseRequests)
			.where(eq(attendanceExcuseRequests.id, data.excuseId))
			.for("update");
		if (!existing) {
			throw new TRPCError({
				code: "NOT_FOUND",
				message: "EXCUSE_REQUEST_NOT_FOUND",
			});
		}
		if (existing.userId === live.userId) {
			throw new TRPCError({
				code: "FORBIDDEN",
				message: "SELF_EXCUSE_REVIEW_NOT_ALLOWED",
			});
		}

		const [updated] = await tx
			.update(attendanceExcuseRequests)
			.set({
				status: data.decision,
				reviewedByUserId: live.userId,
				reviewedAt: new Date(),
				reviewNote: data.reviewNote ?? null,
			})
			.where(eq(attendanceExcuseRequests.id, existing.id))
			.returning();

		return updated!;
	});
}

export type ApprovedExcuseRow = {
	eventId: string;
	userId: string;
	excuseKind: AttendanceExcuseKind;
};
