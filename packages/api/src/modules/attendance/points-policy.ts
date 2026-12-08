import type { AttendanceExcuseKind } from "@resora/db/schema/attendance";
import { classifyTiming, type TimingClass } from "./check-in/check-in-policy";

export function eventMaximumPoints(event: {
	organizationContext: string;
	rosterCriteria: { allSr?: boolean; exclude?: string[] } | null;
}) {
	// Historical counts cannot prove coverage. Only the persisted SR all-SR rule can.
	return event.organizationContext === "SR" &&
		event.rosterCriteria?.allSr === true &&
		Array.isArray(event.rosterCriteria.exclude) &&
		event.rosterCriteria.exclude.length === 0
		? 10
		: 6;
}

export type PointsSession = { status: string; lateGraceMinutes: number };
export type PointsRecord = { attendanceAt: Date; timingClass: TimingClass };
type AttendanceStatus =
	| TimingClass
	| "ABSENT"
	| "EXCUSED_5K"
	| "EXCUSED_NON_5K"
	| "UNKNOWN";

function scaleFromTen(base10: number, maximum: 10 | 6): number {
	return maximum === 10 ? base10 : Math.round(base10 * 0.6 * 10) / 10;
}

/**
 * Pedoman §7.4 complete 8-status attendance point policy (max 10 or max 6 with ×0.6):
 * - On time / Early: 10 (6)
 * - Late ≤15m with approved excuse: 8 (4.8); without excuse: 7 (4.2)
 * - Late >15m with approved excuse: 6 (3.6); without excuse: 5 (3.0)
 * - Absent with approved 5K excuse: 4 (2.4)
 * - Absent with approved non-5K excuse: 3 (1.8)
 * - Absent without excuse (Alfa): 0
 */
export function attendancePoints(
	maximum: 10 | 6,
	event: { startsAt: Date; closedAt: Date | null },
	session: PointsSession | null,
	record: PointsRecord | null,
	approvedExcuse: AttendanceExcuseKind | null = null,
): { attendanceStatus: AttendanceStatus; points: number | null } {
	const unknown = { attendanceStatus: "UNKNOWN", points: null } as const;
	if (
		session?.status !== "CLOSED" ||
		!Number.isInteger(session.lateGraceMinutes) ||
		session.lateGraceMinutes < 0 ||
		!Number.isFinite(event.startsAt.getTime()) ||
		!event.closedAt ||
		!Number.isFinite(event.closedAt.getTime())
	)
		return unknown;
	if (!record) {
		if (approvedExcuse === "ABSENT_5K") {
			return {
				attendanceStatus: "EXCUSED_5K",
				points: scaleFromTen(4, maximum),
			};
		}
		if (approvedExcuse === "ABSENT_NON_5K") {
			return {
				attendanceStatus: "EXCUSED_NON_5K",
				points: scaleFromTen(3, maximum),
			};
		}
		return { attendanceStatus: "ABSENT", points: 0 };
	}
	if (
		!Number.isFinite(record.attendanceAt.getTime()) ||
		record.attendanceAt > event.closedAt ||
		record.timingClass !==
			classifyTiming(
				record.attendanceAt,
				event.startsAt,
				session.lateGraceMinutes,
			)
	)
		return unknown;
	if (record.timingClass !== "LATE")
		return { attendanceStatus: record.timingClass, points: maximum };
	const lateMilliseconds =
		record.attendanceAt.getTime() -
		event.startsAt.getTime() -
		session.lateGraceMinutes * 60_000;
	const hasLateExcuse = approvedExcuse === "LATE_EXCUSED";
	if (lateMilliseconds <= 15 * 60_000) {
		return {
			attendanceStatus: "LATE",
			points: scaleFromTen(hasLateExcuse ? 8 : 7, maximum),
		};
	}
	return {
		attendanceStatus: "LATE",
		points: scaleFromTen(hasLateExcuse ? 6 : 5, maximum),
	};
}
