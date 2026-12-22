import type { AttendanceExcuseKind } from "@resora/db/schema/attendance";
import { classifyTiming, type TimingClass } from "./check-in/check-in-policy";

/**
 * Pedoman §7.1: rapat divisi/departemen is not an attendance activity; only
 * Rapat All Panitia counts as a meeting.
 */
export function isAttendanceScoredActivity(event: {
	activityClassification?: string | null;
}) {
	return event.activityClassification !== "RAPAT_DEPARTEMEN";
}

/**
 * Pedoman §7.2 maximum points per activity:
 * - Rapat All Panitia: 10
 * - Sidak: per evaluation period, default 10 (A-11)
 * - Event besar seluruh SR: 10; event dengan sebagian SR sebagai panitia: 6
 */
export const DEFAULT_SIDAK_MAXIMUM = 10;

export function eventMaximumPoints(
	event: {
		organizationContext: string;
		rosterCriteria: { allSr?: boolean; exclude?: string[] } | null;
		activityClassification?: string | null;
	},
	sidakMaximum: number = DEFAULT_SIDAK_MAXIMUM,
): number {
	if (event.activityClassification === "SIDAK") return sidakMaximum;
	if (event.activityClassification === "RAPAT_ALL_PANITIA") return 10;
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

/** Three decimals keep a fractional Sidak maximum exact without float noise. */
function scaleFromTen(base10: number, maximum: number): number {
	return Math.round(base10 * maximum * 100) / 1000;
}

/**
 * Pedoman §7.3 complete 8-status attendance point policy, scaled by maximum / 10
 * (max 10; values in parentheses for max 6):
 * - On time / Early: 10 (6)
 * - Late ≤15m with approved excuse: 8 (4.8); without excuse: 7 (4.2)
 * - Late >15m with approved excuse: 6 (3.6); without excuse: 5 (3.0)
 * - Absent with approved 5K excuse: 4 (2.4)
 * - Absent with approved non-5K excuse: 3 (1.8)
 * - Absent without excuse (Alfa): 0
 */
export function attendancePoints(
	maximum: number,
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
