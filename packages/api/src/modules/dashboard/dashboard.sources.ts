import type { Database } from "@resora/db";
import { readAttendanceAggregate } from "../attendance/attendance.public";
import { readCleanlinessAggregate } from "../clean-dorm/clean-dorm.public";
import { readPublishedDailyLogs } from "../daily-log/daily-log.public";
import { readEventOversight } from "../events/events.public";
import {
	readOrganizationSummary,
	readScoringPeriods,
} from "../identity/identity.public";
import {
	readFinalEvaluationAggregate,
	readSidakMaximum,
} from "../penilaian/penilaian.public";
import { readViolationAggregate } from "../violations/violations.public";

// Dashboard consumes other modules only through their `.public` operations. This
// object is the single seam: tests replace it, and no table is touched here.
export type DitmawaSources = {
	today(): string;
	periods(): ReturnType<typeof readScoringPeriods>;
	organization(): ReturnType<typeof readOrganizationSummary>;
	events: (
		input: Parameters<typeof readEventOversight>[1],
	) => ReturnType<typeof readEventOversight>;
	attendance(periodId: string): ReturnType<typeof readAttendanceAggregate>;
	performance(): ReturnType<typeof readFinalEvaluationAggregate>;
	violations(
		input: Parameters<typeof readViolationAggregate>[1],
	): ReturnType<typeof readViolationAggregate>;
	cleanliness(): ReturnType<typeof readCleanlinessAggregate>;
	dailyMinutes(
		input: Parameters<typeof readPublishedDailyLogs>[1],
	): ReturnType<typeof readPublishedDailyLogs>;
};

export function databaseSources(db: Database): DitmawaSources {
	return {
		today: () =>
			new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(
				new Date(),
			),
		periods: () => readScoringPeriods(db),
		organization: () => readOrganizationSummary(db),
		events: (input) => readEventOversight(db, input),
		attendance: (periodId) =>
			readAttendanceAggregate(db, periodId, readSidakMaximum),
		performance: () => readFinalEvaluationAggregate(db),
		violations: (input) => readViolationAggregate(db, input),
		cleanliness: () => readCleanlinessAggregate(db, { periodLimit: 6 }),
		dailyMinutes: (input) => readPublishedDailyLogs(db, input),
	};
}
