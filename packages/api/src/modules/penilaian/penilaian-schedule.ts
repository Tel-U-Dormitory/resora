import type { EvaluationLockSchedule } from "@resora/db/schema/penilaian";

const dayMs = 24 * 60 * 60_000;

type ScheduledPeriod = {
	status: "OPEN" | "FINAL" | "REVISING";
	endsOn: string | null;
	lockSchedule: EvaluationLockSchedule;
};

function addDays(day: string, days: number) {
	return new Date(Date.parse(`${day}T00:00:00Z`) + days * dayMs)
		.toISOString()
		.slice(0, 10);
}

/**
 * Pedoman §10.3: evaluators keep the full number of days after the end date, so
 * the period locks at 00.00 WIB following this day. A revision never auto-locks.
 */
export function autoLockLastDay(period: ScheduledPeriod): string | null {
	if (
		period.status !== "OPEN" ||
		!period.lockSchedule.enabled ||
		!period.endsOn
	)
		return null;
	return addDays(period.endsOn, period.lockSchedule.daysAfterEnd);
}

export type ScheduleAction = { type: "LOCK" } | { type: "REMIND"; day: number };

/**
 * What the server owes this period today (WIB). After downtime only the newest
 * missed reminder is sent, never several at once.
 */
export function nextScheduleAction(
	period: ScheduledPeriod,
	today: string,
	lastReminderDay: number,
): ScheduleAction | null {
	const lastDay = autoLockLastDay(period);
	if (!lastDay || !period.endsOn) return null;
	if (today > lastDay) return { type: "LOCK" };
	const elapsed = (Date.parse(today) - Date.parse(period.endsOn)) / dayMs;
	const day = Math.max(
		0,
		...period.lockSchedule.reminderDays.filter((value) => value <= elapsed),
	);
	return day > lastReminderDay ? { type: "REMIND", day } : null;
}
