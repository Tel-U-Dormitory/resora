import type { Database, DatabaseTransaction } from "@resora/db";
import {
	attendanceExcuseRequests,
	attendanceRecords,
	attendanceSessions,
} from "@resora/db/schema/attendance";
import { and, count, desc, eq, gte, inArray, ne } from "drizzle-orm";
import { readEventSummaries } from "../events/events.public";
import {
	type LoadSidakMaximum,
	readPeriodAttendancePoints,
} from "./points-recap";

/** Kehadiran dan poin per departemen pada satu masa jabatan. Baris per orang dijumlahkan di sini. */
export function readAttendanceAggregate(
	db: Database,
	periodId: string,
	loadSidakMaximum?: LoadSidakMaximum,
) {
	return db.transaction(
		async (tx) => {
			const { participants } = await readPeriodAttendancePoints(
				tx,
				periodId,
				undefined,
				undefined,
				undefined,
				undefined,
				false,
				loadSidakMaximum,
			);
			const total = (rows: typeof participants) => ({
				attended: rows.reduce((sum, row) => sum + row.attendedCount, 0),
				invited: rows.reduce((sum, row) => sum + row.eventCount, 0),
				points: rows.reduce((sum, row) => sum + row.totalPoints, 0),
				maximum: rows.reduce((sum, row) => sum + row.maximumPossiblePoints, 0),
			});
			return {
				...total(participants),
				byDepartment: new Map(
					[
						...Map.groupBy(participants, (row) => row.currentDepartmentCode),
					].map(([code, rows]) => [code, total(rows)]),
				),
			};
		},
		{ isolationLevel: "repeatable read", accessMode: "read only" },
	);
}

export async function countAttendanceByEvent(
	db: Database | DatabaseTransaction,
	eventIds: readonly string[],
) {
	const rows = eventIds.length
		? await db
				.select({
					eventId: attendanceSessions.internalEventId,
					attended: count(),
				})
				.from(attendanceRecords)
				.innerJoin(
					attendanceSessions,
					eq(attendanceSessions.id, attendanceRecords.sessionId),
				)
				.where(inArray(attendanceSessions.internalEventId, [...eventIds]))
				.groupBy(attendanceSessions.internalEventId)
		: [];
	return new Map(rows.map((row) => [row.eventId, row.attended]));
}

/** Keputusan terbaru atas izin milik pengguna. */
export async function readLatestExcuseDecision(
	db: Database,
	userId: string,
	since: Date,
) {
	const [row] = await db
		.select({
			id: attendanceExcuseRequests.id,
			eventId: attendanceExcuseRequests.eventId,
			status: attendanceExcuseRequests.status,
			reviewedAt: attendanceExcuseRequests.reviewedAt,
		})
		.from(attendanceExcuseRequests)
		.where(
			and(
				eq(attendanceExcuseRequests.userId, userId),
				inArray(attendanceExcuseRequests.status, ["APPROVED", "REJECTED"]),
				gte(attendanceExcuseRequests.reviewedAt, since),
			),
		)
		.orderBy(desc(attendanceExcuseRequests.reviewedAt))
		.limit(1);
	if (!row?.reviewedAt) return null;
	const [event] = await readEventSummaries(db, [row.eventId]);
	return {
		id: row.id,
		rejected: row.status === "REJECTED",
		reviewedAt: row.reviewedAt,
		eventTitle: event?.title,
	};
}

/** "kegiatan:pengguna" yang tidak perlu diingatkan scan: sudah tercatat, atau mengajukan izin tidak hadir. */
export async function readSettledAttendance(
	db: Database,
	userIds: readonly string[],
	eventIds: readonly string[],
) {
	if (!userIds.length || !eventIds.length) return new Set<string>();
	const [records, excuses] = await Promise.all([
		db
			.select({
				eventId: attendanceSessions.internalEventId,
				userId: attendanceRecords.userId,
			})
			.from(attendanceRecords)
			.innerJoin(
				attendanceSessions,
				eq(attendanceSessions.id, attendanceRecords.sessionId),
			)
			.where(
				and(
					inArray(attendanceRecords.userId, [...userIds]),
					inArray(attendanceSessions.internalEventId, [...eventIds]),
				),
			),
		db
			.select({
				eventId: attendanceExcuseRequests.eventId,
				userId: attendanceExcuseRequests.userId,
			})
			.from(attendanceExcuseRequests)
			.where(
				and(
					inArray(attendanceExcuseRequests.userId, [...userIds]),
					inArray(attendanceExcuseRequests.eventId, [...eventIds]),
					inArray(attendanceExcuseRequests.status, ["PENDING", "APPROVED"]),
					ne(attendanceExcuseRequests.excuseKind, "LATE_EXCUSED"),
				),
			),
	]);
	return new Set(
		[...records, ...excuses].map((row) => `${row.eventId}:${row.userId}`),
	);
}
