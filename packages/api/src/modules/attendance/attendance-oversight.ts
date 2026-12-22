import type { Database } from "@resora/db";
import {
	type LoadSidakMaximum,
	readPeriodAttendancePoints,
} from "./points-recap";

// Organization-level attendance/point aggregate for one SR period. Per-person rows
// computed by Attendance are folded into totals here and never returned.
export async function readAttendanceAggregate(
	db: Database,
	periodId: string,
	loadSidakMaximum?: LoadSidakMaximum,
) {
	return db.transaction(
		async (tx) => {
			const recap = await readPeriodAttendancePoints(
				tx,
				periodId,
				undefined,
				undefined,
				undefined,
				undefined,
				false,
				loadSidakMaximum,
			);
			const participants = recap.participants;
			const attended = participants.reduce((s, p) => s + p.attendedCount, 0);
			const absent = participants.reduce((s, p) => s + p.absentCount, 0);
			const points = participants.reduce((s, p) => s + p.totalPoints, 0);
			const maximum = participants.reduce(
				(s, p) => s + p.maximumPossiblePoints,
				0,
			);
			const byDepartment = new Map<
				string,
				{
					name: string;
					members: number;
					attended: number;
					absent: number;
					points: number;
				}
			>();
			for (const p of participants) {
				const key = p.currentDepartmentCode ?? "-";
				const row = byDepartment.get(key) ?? {
					name: p.currentDepartmentName ?? key,
					members: 0,
					attended: 0,
					absent: 0,
					points: 0,
				};
				row.members += 1;
				row.attended += p.attendedCount;
				row.absent += p.absentCount;
				row.points += p.totalPoints;
				byDepartment.set(key, row);
			}
			return {
				period: {
					id: recap.period.id,
					name: recap.period.name,
					startsOn: recap.period.startsOn,
					endsOn: recap.period.endsOn,
				},
				scoredEventCount: recap.events.length,
				participantCount: participants.length,
				attendedCount: attended,
				absentCount: absent,
				totalPoints: Math.round(points * 10) / 10,
				maximumPossiblePoints: Math.round(maximum * 10) / 10,
				byDepartment: [...byDepartment.entries()]
					.map(([code, row]) => ({
						code,
						...row,
						points: Math.round(row.points * 10) / 10,
					}))
					.sort((a, b) => a.code.localeCompare(b.code)),
			};
		},
		{ isolationLevel: "repeatable read", accessMode: "read only" },
	);
}
