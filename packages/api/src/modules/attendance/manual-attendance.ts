import type { ActiveIdentity } from "@resora/auth/sr-access";
import type { Database, DatabaseTransaction } from "@resora/db";
import {
	attendanceAuditLogs,
	attendanceExcuseRequests,
	attendanceRecords,
	attendanceSessions,
} from "@resora/db/schema/attendance";
import { TRPCError } from "@trpc/server";
import { and, eq } from "drizzle-orm";
import type { z } from "zod";
import { notifyAttendanceDataChanged } from "../../utils/cache-invalidation";
import { getActiveDtCandidate } from "../dt/dt.public";
import {
	invitationForUser,
	lockEventForManagement,
} from "../events/events.public";
import {
	getActiveSrCandidate,
	getLiveOperationalIdentity,
} from "../identity/identity.public";
import { manualCorrectSchema, manualInsertSchema } from "./attendance.inputs";
import {
	type AssertDateUnlocked,
	assertNotSelf,
	excuseState,
	readManualAccess,
	recordExcuseAdjustment,
} from "./attendance-adjustments";
import {
	auditState,
	classifyTiming,
	manualEffectiveTime,
} from "./reporting-policy";

function denied(): never {
	throw new TRPCError({
		code: "FORBIDDEN",
		message: "MANUAL_ACCESS_REQUIRED",
	});
}

async function requireOperator(
	db: Database | DatabaseTransaction,
	identity: ActiveIdentity,
	lock = false,
) {
	const access = await readManualAccess(db, identity, lock);
	return access.any ? access : denied();
}

async function lockContext(
	tx: DatabaseTransaction,
	identity: ActiveIdentity,
	eventId: string,
	participantUserId: string,
	assertUnlocked?: AssertDateUnlocked,
) {
	const [event] = await lockEventForManagement(tx, eventId);
	if (!event) throw new TRPCError({ code: "NOT_FOUND" });
	const [session] = await tx
		.select()
		.from(attendanceSessions)
		.where(eq(attendanceSessions.internalEventId, eventId))
		.for("update");
	if (!session) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
	// Re-read and share-lock current operator identity after lifecycle lock waits.
	const live = await getLiveOperationalIdentity(tx, identity.userId);
	if (!live) denied();
	const access = await requireOperator(tx, live, true);
	const [invitation] = await invitationForUser(tx, eventId, participantUserId);
	if (!invitation)
		throw new TRPCError({ code: "FORBIDDEN", message: "NOT_INVITED" });
	if (!access.covers(invitation)) denied();
	await assertUnlocked?.(tx, event.startsAt);
	return { event, session, isDt: invitation.positionCode === "DT" };
}

/** Izin yang dicatat pengelola langsung berstatus disetujui (upsert per peserta). */
async function upsertApprovedExcuse(
	tx: DatabaseTransaction,
	values: {
		eventId: string;
		userId: string;
		kind: "LATE_EXCUSED" | "ABSENT_5K" | "ABSENT_NON_5K";
		category5k: string | null;
		reason: string;
		reviewerId: string;
		isDt: boolean;
		now: Date;
	},
) {
	const row = {
		excuseKind: values.kind,
		category5k: values.kind === "ABSENT_5K" ? values.category5k : null,
		reason: values.reason,
		status: "APPROVED" as const,
		reviewedByUserId: values.reviewerId,
		reviewedAt: values.now,
		reviewNote: values.isDt
			? "Dicatat manual oleh Adaptif"
			: "Dicatat manual oleh HCO",
		updatedAt: values.now,
	};
	const [before] = await tx
		.select()
		.from(attendanceExcuseRequests)
		.where(
			and(
				eq(attendanceExcuseRequests.eventId, values.eventId),
				eq(attendanceExcuseRequests.userId, values.userId),
			),
		)
		.for("update");
	await tx
		.insert(attendanceExcuseRequests)
		.values({
			eventId: values.eventId,
			userId: values.userId,
			submittedAt: values.now,
			...row,
		})
		.onConflictDoUpdate({
			target: [
				attendanceExcuseRequests.eventId,
				attendanceExcuseRequests.userId,
			],
			set: row,
		});
	await recordExcuseAdjustment(tx, {
		eventId: values.eventId,
		userId: values.userId,
		actorUserId: values.reviewerId,
		before: excuseState(before),
		after: excuseState(row),
		reason: values.reason,
		now: values.now,
	});
}

export async function manualInsert(
	db: Database,
	identity: ActiveIdentity,
	input: z.input<typeof manualInsertSchema>,
	assertUnlocked?: AssertDateUnlocked,
) {
	await requireOperator(db, identity);
	const data = manualInsertSchema.parse(input);
	assertNotSelf(identity, data.userId);
	const result = await db.transaction(async (tx) => {
		const { event, session, isDt } = await lockContext(
			tx,
			identity,
			data.eventId,
			data.userId,
			assertUnlocked,
		);
		const now = new Date();
		if (data.category === "ABSENT_5K" || data.category === "ABSENT_NON_5K")
			throw new TRPCError({
				code: "BAD_REQUEST",
				message: "USE_MANUAL_EXCUSE",
			});
		const match = and(
			eq(attendanceRecords.sessionId, session.id),
			eq(attendanceRecords.userId, data.userId),
		);
		const [existing] = await tx
			.select({ id: attendanceRecords.id })
			.from(attendanceRecords)
			.where(match);
		if (existing)
			throw new TRPCError({
				code: "CONFLICT",
				message: "ATTENDANCE_ALREADY_RECORDED",
			});
		const activeTarget =
			(await getActiveSrCandidate(tx, data.userId)) ??
			(await getActiveDtCandidate(tx, data.userId));
		if (!activeTarget)
			throw new TRPCError({
				code: "FORBIDDEN",
				message: "MANUAL_TARGET_INACTIVE_OR_INELIGIBLE",
			});
		// Hadir tanpa jam: pakai jam mulai kegiatan bila sudah lewat (tepat waktu).
		const requestedTime =
			data.attendanceAt ??
			(data.category === "PRESENT" && event.startsAt <= now
				? event.startsAt.toISOString()
				: undefined);
		const attendanceAt = manualEffectiveTime(
			event,
			session.status,
			requestedTime,
			now,
		);
		const timingClass = classifyTiming(
			attendanceAt,
			event.startsAt,
			session.lateGraceMinutes,
		);
		// Kategori (bila dikirim) harus cocok dengan jam hadir: telat = LATE.
		if (data.category) {
			const wantsLate =
				data.category === "LATE" || data.category === "LATE_EXCUSED";
			if (wantsLate !== (timingClass === "LATE"))
				throw new TRPCError({
					code: "BAD_REQUEST",
					message: "CATEGORY_TIME_MISMATCH",
				});
		}
		const [record] = await tx
			.insert(attendanceRecords)
			.values({
				sessionId: session.id,
				userId: data.userId,
				attendanceAt,
				recordedAt: now,
				source: "MANUAL",
				timingClass,
				recordedByUserId: identity.userId,
				manualReason: data.reason,
				updatedAt: now,
			})
			.onConflictDoNothing({
				target: [attendanceRecords.sessionId, attendanceRecords.userId],
			})
			.returning();
		if (!record)
			throw new TRPCError({
				code: "CONFLICT",
				message: "ATTENDANCE_ALREADY_RECORDED",
			});
		await tx.insert(attendanceAuditLogs).values({
			attendanceId: record.id,
			sessionId: session.id,
			userId: data.userId,
			actorUserId: identity.userId,
			action: "MANUAL_CREATED",
			beforeState: null,
			afterState: auditState(record),
			reason: data.reason,
			createdAt: now,
		});
		if (data.category === "LATE_EXCUSED")
			await upsertApprovedExcuse(tx, {
				eventId: event.id,
				userId: data.userId,
				kind: "LATE_EXCUSED",
				category5k: null,
				reason: data.reason,
				reviewerId: identity.userId,
				isDt,
				now,
			});
		return {
			attendanceId: record.id,
			attendanceAt,
			timingClass,
			category: data.category ?? null,
		};
	});
	notifyAttendanceDataChanged();
	return result;
}

export async function manualCorrect(
	db: Database,
	identity: ActiveIdentity,
	input: z.infer<typeof manualCorrectSchema>,
	assertUnlocked?: AssertDateUnlocked,
) {
	await requireOperator(db, identity);
	const data = manualCorrectSchema.parse(input);
	const result = await db.transaction(async (tx) => {
		const [binding] = await tx
			.select({
				eventId: attendanceSessions.internalEventId,
				userId: attendanceRecords.userId,
			})
			.from(attendanceRecords)
			.innerJoin(
				attendanceSessions,
				eq(attendanceSessions.id, attendanceRecords.sessionId),
			)
			.where(eq(attendanceRecords.id, data.attendanceId));
		if (!binding) throw new TRPCError({ code: "NOT_FOUND" });
		const { event, session } = await lockContext(
			tx,
			identity,
			binding.eventId,
			binding.userId,
			assertUnlocked,
		);
		const [record] = await tx
			.select()
			.from(attendanceRecords)
			.where(
				and(
					eq(attendanceRecords.id, data.attendanceId),
					eq(attendanceRecords.sessionId, session.id),
				),
			)
			.for("update");
		if (!record) throw new TRPCError({ code: "NOT_FOUND" });
		assertNotSelf(identity, record.userId);
		// Historical correction uses the invitation, even if its participant is now inactive.
		const now = new Date();
		const attendanceAt = manualEffectiveTime(
			event,
			session.status,
			data.attendanceAt,
			now,
		);
		const timingClass = classifyTiming(
			attendanceAt,
			event.startsAt,
			session.lateGraceMinutes,
		);
		await tx
			.update(attendanceRecords)
			.set({ attendanceAt, timingClass, updatedAt: now })
			.where(eq(attendanceRecords.id, record.id));
		await tx.insert(attendanceAuditLogs).values({
			attendanceId: record.id,
			sessionId: session.id,
			userId: record.userId,
			actorUserId: identity.userId,
			action: "ATTENDANCE_CORRECTED",
			beforeState: auditState(record),
			afterState: auditState({ attendanceAt, timingClass }),
			reason: data.reason,
			createdAt: now,
		});
		return { attendanceId: record.id, attendanceAt, timingClass };
	});
	notifyAttendanceDataChanged();
	return result;
}

/**
 * Izin tidak hadir (5K / non-5K) yang dicatat pengelola dari input manual:
 * tanpa catatan hadir, izin langsung disetujui (Pedoman §7.4).
 */
export async function manualExcuse(
	db: Database,
	identity: ActiveIdentity,
	input: z.input<typeof manualInsertSchema>,
	assertUnlocked?: AssertDateUnlocked,
) {
	await requireOperator(db, identity);
	const data = manualInsertSchema.parse(input);
	assertNotSelf(identity, data.userId);
	if (data.category !== "ABSENT_5K" && data.category !== "ABSENT_NON_5K")
		throw new TRPCError({ code: "BAD_REQUEST", message: "CATEGORY_INVALID" });
	const kind = data.category;
	const result = await db.transaction(async (tx) => {
		const { event, session, isDt } = await lockContext(
			tx,
			identity,
			data.eventId,
			data.userId,
			assertUnlocked,
		);
		const now = new Date();
		const permitted =
			(event.status === "PUBLISHED" &&
				["INACTIVE", "ACTIVE"].includes(session.status)) ||
			(event.status === "CLOSED" && session.status === "CLOSED");
		if (!permitted)
			throw new TRPCError({
				code: "CONFLICT",
				message: "MANUAL_LIFECYCLE_INVALID",
			});
		const [recorded] = await tx
			.select({ id: attendanceRecords.id })
			.from(attendanceRecords)
			.where(
				and(
					eq(attendanceRecords.sessionId, session.id),
					eq(attendanceRecords.userId, data.userId),
				),
			);
		if (recorded)
			throw new TRPCError({
				code: "CONFLICT",
				message: "ATTENDANCE_ALREADY_RECORDED",
			});
		await upsertApprovedExcuse(tx, {
			eventId: event.id,
			userId: data.userId,
			kind,
			category5k: data.category5k ?? null,
			reason: data.reason,
			reviewerId: identity.userId,
			isDt,
			now,
		});
		return {
			attendanceId: null,
			attendanceAt: null,
			timingClass: null,
			category: kind,
		};
	});
	notifyAttendanceDataChanged();
	return result;
}
