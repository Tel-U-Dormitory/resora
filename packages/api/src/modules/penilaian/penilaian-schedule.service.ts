import type { Database, DatabaseTransaction } from "@resora/db";
import {
	evaluationAudits,
	evaluationPeriods,
} from "@resora/db/schema/penilaian";
import { TRPCError } from "@trpc/server";
import { and, eq, inArray, isNull, lt, or, sql } from "drizzle-orm";
import { readActiveSrPeriod } from "../identity/identity.public";
import { periodRange } from "./penilaian-bonus";
import {
	invalidateAllPeriodRecapCache,
	invalidatePeriodRecapCache,
} from "./penilaian-cache";
import { ensureActiveEvaluationPeriod } from "./penilaian-periods.service";
import { jakartaTodayIso } from "./penilaian-policy";
import {
	lockEvaluationPeriod,
	readPeriodProgress,
} from "./penilaian-recap.service";
import { autoLockLastDay, nextScheduleAction } from "./penilaian-schedule";
import { syncAutoDerivedPeriodEvents } from "./penilaian-scoring.service";

type Period = typeof evaluationPeriods.$inferSelect;
const REMINDER_ACTIONS = ["LOCK_REMINDER_SENT", "LOCK_REMINDER_SKIPPED"];

/** Publishes one reminder; returns the announcement id. */
export type AnnounceLockReminder = (
	tx: DatabaseTransaction,
	reminder: {
		periodName: string;
		lastDay: string;
		pendingEvaluators: number;
		now: Date;
	},
) => Promise<string>;

/** Open periods past their end date, or without one (checked against the tenure). */
export async function listScheduledPeriodIds(db: Database, now: Date) {
	const rows = await db
		.select({ id: evaluationPeriods.id })
		.from(evaluationPeriods)
		.where(
			and(
				eq(evaluationPeriods.status, "OPEN"),
				or(
					isNull(evaluationPeriods.endsOn),
					lt(evaluationPeriods.endsOn, jakartaTodayIso(now)),
				),
				sql`${evaluationPeriods.lockSchedule}->>'enabled' = 'true'`,
			),
		);
	return rows.map((row) => row.id);
}

async function dueAction(
	tx: Database | DatabaseTransaction,
	period: Period,
	today: string,
) {
	const reminders = await tx
		.select({ afterState: evaluationAudits.afterState })
		.from(evaluationAudits)
		.where(
			and(
				eq(evaluationAudits.evaluationPeriodId, period.id),
				inArray(evaluationAudits.action, REMINDER_ACTIONS),
			),
		);
	// A moved end date starts the reminders over.
	const lastDay = Math.max(
		0,
		...reminders
			.filter((row) => row.afterState?.endsOn === period.endsOn)
			.map((row) => Number(row.afterState?.day ?? 0)),
	);
	return nextScheduleAction(period, today, lastDay);
}

/**
 * Pedoman §10.3: locks one period or reminds its evaluators. The period row is
 * locked and re-checked, so a second server waits, sees FINAL and does nothing.
 */
export async function reconcileScheduledPeriod(
	db: Database,
	evaluationPeriodId: string,
	options: { now: Date; announce: AnnounceLockReminder },
): Promise<"LOCKED" | "REMINDED" | null> {
	const { now, announce } = options;
	const today = jakartaTodayIso(now);
	const byId = eq(evaluationPeriods.id, evaluationPeriodId);
	const [current] = await db.select().from(evaluationPeriods).where(byId);
	if (!current) return null;
	const range = await periodRange(db, current);
	if (!(await dueAction(db, { ...current, ...range }, today))) return null;
	// Nobody may have opened the module since the last event finished.
	await syncAutoDerivedPeriodEvents(db, evaluationPeriodId);

	const result = await db
		.transaction(async (tx) => {
			const [row] = await tx
				.select()
				.from(evaluationPeriods)
				.where(byId)
				.for("update");
			if (!row) return null;
			const period = { ...row, ...(await periodRange(tx, row)) };
			const action = await dueAction(tx, period, today);
			if (!action) return null;
			if (action.type === "LOCK") {
				await lockEvaluationPeriod(tx, period, {
					actorUserId: null,
					reason: `Penguncian otomatis ${period.lockSchedule.daysAfterEnd} hari setelah periode berakhir`,
					allowIncomplete: true,
				});
				return "LOCKED" as const;
			}
			const progress = await readPeriodProgress(tx, period);
			const pending = new Set(
				[
					...progress.events.filter((event) => !event.pastDeadline),
					progress.department,
				].flatMap((part) => part.pendingEvaluators.map((row) => row.userId)),
			);
			const lastDay = autoLockLastDay(period);
			const broadcastId =
				pending.size > 0 && lastDay
					? await announce(tx, {
							periodName: period.name,
							lastDay,
							pendingEvaluators: pending.size,
							now,
						})
					: null;
			await tx.insert(evaluationAudits).values({
				evaluationPeriodId: period.id,
				entityType: "PERIOD",
				entityId: period.id,
				actorUserId: null,
				action: broadcastId ? "LOCK_REMINDER_SENT" : "LOCK_REMINDER_SKIPPED",
				reason: broadcastId
					? `Pengingat penguncian H+${action.day} dikirim`
					: `Pengingat H+${action.day} tidak perlu dikirim: semua penilai sudah mengisi`,
				afterState: {
					actor: "SYSTEM",
					day: action.day,
					endsOn: period.endsOn,
					pendingEvaluators: pending.size,
					broadcastId,
				},
			});
			return broadcastId ? ("REMINDED" as const) : null;
		})
		.catch((error: unknown) => {
			// A tenure without members has nothing to freeze; HCO still can lock later.
			if (
				error instanceof TRPCError &&
				error.message === "EVALUATION_INCOMPLETE_CANNOT_FINALIZE"
			)
				return null;
			throw error;
		});
	if (result === "LOCKED") invalidatePeriodRecapCache(evaluationPeriodId);
	return result;
}

/**
 * Pedoman §10.3: once the active period is over and locked, the quarter covering
 * today becomes active; a new SR tenure gets its quarters generated.
 */
export async function reconcileActivePeriod(db: Database, now: Date) {
	const today = jakartaTodayIso(now);
	const released = await db.transaction(async (tx) => {
		await tx.execute(
			sql`SELECT pg_advisory_xact_lock(hashtext('resora:penilaian-period-admin'))`,
		);
		const [active] = await tx
			.select()
			.from(evaluationPeriods)
			.where(eq(evaluationPeriods.isActive, true))
			.for("update");
		if (!active) return true;
		// A locked period without dates must not hold back the current quarter.
		if (active.status !== "FINAL" || (active.endsOn && active.endsOn >= today))
			return false;
		const tenure = await readActiveSrPeriod(tx, today);
		if (!tenure) return false;
		const siblings = await tx
			.select({
				startsOn: evaluationPeriods.startsOn,
				endsOn: evaluationPeriods.endsOn,
			})
			.from(evaluationPeriods)
			.where(eq(evaluationPeriods.srPeriodId, tenure.id));
		const hasNext =
			siblings.length === 0 ||
			siblings.some(
				(row) =>
					row.startsOn !== null &&
					row.endsOn !== null &&
					row.startsOn <= today &&
					today <= row.endsOn,
			);
		if (!hasNext) return false;
		await tx
			.update(evaluationPeriods)
			.set({ isActive: false })
			.where(eq(evaluationPeriods.id, active.id));
		return true;
	});
	if (!released) return;
	await ensureActiveEvaluationPeriod(db, { today });
	invalidateAllPeriodRecapCache();
}
