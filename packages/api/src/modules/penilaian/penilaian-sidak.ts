import type { Database, DatabaseTransaction } from "@resora/db";
import { evaluationPeriods } from "@resora/db/schema/penilaian";
import { desc, eq } from "drizzle-orm";
import {
	DEFAULT_SIDAK_MAXIMUM,
	type SidakMaximum,
} from "../attendance/attendance.public";

const jakartaDate = new Intl.DateTimeFormat("en-CA", {
	timeZone: "Asia/Jakarta",
});

/**
 * Pedoman §7.2: the Sidak maximum is set per evaluation period. Attendance views
 * span a whole SR tenure, so each event uses the period that contains its date.
 */
export function sidakMaximumFromPeriods(
	periods: ReadonlyArray<{
		startsOn: string | null;
		endsOn: string | null;
		sidakMaxPoints: number;
	}>,
): SidakMaximum {
	return (startsAt) => {
		const day = jakartaDate.format(startsAt);
		return (
			periods.find(
				(period) =>
					(!period.startsOn || period.startsOn <= day) &&
					(!period.endsOn || day <= period.endsOn),
			)?.sidakMaxPoints ?? DEFAULT_SIDAK_MAXIMUM
		);
	};
}

/** Active period first, then the newest, when date ranges overlap. */
export async function readSidakMaximum(
	tx: Database | DatabaseTransaction,
	srPeriodId: string,
) {
	return sidakMaximumFromPeriods(
		await tx
			.select({
				startsOn: evaluationPeriods.startsOn,
				endsOn: evaluationPeriods.endsOn,
				sidakMaxPoints: evaluationPeriods.sidakMaxPoints,
			})
			.from(evaluationPeriods)
			.where(eq(evaluationPeriods.srPeriodId, srPeriodId))
			.orderBy(
				desc(evaluationPeriods.isActive),
				desc(evaluationPeriods.createdAt),
			),
	);
}
