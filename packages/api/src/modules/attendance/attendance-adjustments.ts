import type { ActiveIdentity } from "@resora/auth/sr-access";
import type { Database, DatabaseTransaction } from "@resora/db";
import { attendanceAdjustments } from "@resora/db/schema/attendance";
import { TRPCError } from "@trpc/server";
import { and, desc, eq, inArray } from "drizzle-orm";
import {
	canManageInternalEvent,
	canManageManualAttendance,
	canOperateDtAttendance,
} from "../identity/identity.public";

/**
 * Throws when the date falls in a locked evaluation period. Evaluation owns the
 * period and already depends on Attendance, so transport injects the check.
 */
export type AssertDateUnlocked = (
	tx: DatabaseTransaction,
	date: Date,
) => Promise<void>;

/** Pedoman §7.5: nobody edits their own attendance or points. */
export function assertNotSelf(
	identity: Pick<ActiveIdentity, "userId">,
	targetUserId: string,
) {
	if (identity.userId === targetUserId)
		throw new TRPCError({
			code: "FORBIDDEN",
			message: "SELF_ATTENDANCE_EDIT_NOT_ALLOWED",
		});
}

/** Siapa yang diurus: SR oleh HCO, DT oleh Kadep Adaptif dan PIC Dorm Team. */
function accessByParticipant(sr: boolean, dt: boolean) {
	return {
		any: sr || dt,
		covers: (participant: { positionCode: string | null } | undefined) =>
			participant?.positionCode === "DT" ? dt : sr,
	};
}

export async function readManualAccess(
	db: Database | DatabaseTransaction,
	identity: ActiveIdentity,
	lock = false,
) {
	return accessByParticipant(
		await canManageManualAttendance(db, identity, lock),
		await canOperateDtAttendance(db, identity, lock),
	);
}

/** Peninjau izin SR lebih luas daripada pencatat manual: semua anggota HCO. */
export async function readExcuseReviewAccess(
	db: Database | DatabaseTransaction,
	identity: ActiveIdentity | null,
	lock = false,
) {
	return accessByParticipant(
		canManageInternalEvent(identity) ||
			(await canManageManualAttendance(db, identity, lock)),
		await canOperateDtAttendance(db, identity, lock),
	);
}

type ExcuseFacts = {
	excuseKind: string;
	category5k: string | null;
	status: string;
	reason: string;
};
export function excuseState(row: ExcuseFacts | undefined) {
	return row
		? {
				excuseKind: row.excuseKind,
				category5k: row.category5k,
				status: row.status,
				reason: row.reason,
			}
		: { status: "NONE" };
}

export async function recordExcuseAdjustment(
	tx: DatabaseTransaction,
	values: {
		eventId: string;
		userId: string;
		actorUserId: string;
		before: Record<string, unknown>;
		after: Record<string, unknown>;
		reason: string;
		now: Date;
	},
) {
	await tx.insert(attendanceAdjustments).values({
		eventId: values.eventId,
		userId: values.userId,
		kind: "EXCUSE",
		beforeState: values.before,
		afterState: values.after,
		reason: values.reason,
		actorUserId: values.actorUserId,
		createdAt: values.now,
	});
}

/** Effective corrections keyed by `eventId:userId`; restored members are absent. */
export async function readPointCorrections(
	tx: Database | DatabaseTransaction,
	eventIds: string[],
	userIds: string[],
) {
	if (!eventIds.length || !userIds.length) return new Map<string, number>();
	const rows = await tx
		.selectDistinctOn(
			[attendanceAdjustments.eventId, attendanceAdjustments.userId],
			{
				eventId: attendanceAdjustments.eventId,
				userId: attendanceAdjustments.userId,
				points: attendanceAdjustments.points,
			},
		)
		.from(attendanceAdjustments)
		.where(
			and(
				eq(attendanceAdjustments.kind, "POINTS"),
				inArray(attendanceAdjustments.eventId, eventIds),
				inArray(attendanceAdjustments.userId, userIds),
			),
		)
		.orderBy(
			attendanceAdjustments.eventId,
			attendanceAdjustments.userId,
			desc(attendanceAdjustments.sequence),
		);
	return new Map(
		rows.flatMap((row) =>
			row.points === null
				? []
				: [[`${row.eventId}:${row.userId}`, row.points] as const],
		),
	);
}
