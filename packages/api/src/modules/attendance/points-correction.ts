import type { ActiveIdentity } from "@resora/auth/sr-access";
import type { Database, DatabaseTransaction } from "@resora/db";
import { attendanceAdjustments } from "@resora/db/schema/attendance";
import { TRPCError } from "@trpc/server";
import { and, desc, eq } from "drizzle-orm";
import type { z } from "zod";
import { notifyAttendanceDataChanged } from "../../utils/cache-invalidation";
import { lockEventForManagement } from "../events/events.public";
import {
	canManageManualAttendance,
	canReadAttendancePoints,
	getLiveOperationalIdentity,
	getUserDisplayNames,
	readOperationalIdentity,
} from "../identity/identity.public";
import {
	adjustmentHistorySchema,
	correctPointsSchema,
} from "./attendance.inputs";
import {
	type AssertDateUnlocked,
	assertNotSelf,
} from "./attendance-adjustments";
import {
	type LoadSidakMaximum,
	readPeriodAttendancePoints,
} from "./points-recap";

function denied(): never {
	throw new TRPCError({ code: "FORBIDDEN", message: "MANUAL_ACCESS_REQUIRED" });
}

/**
 * Pedoman §7.5: HCO sets the points of one member for one activity. The rule
 * stays visible in the audit, and `points: null` hands the member back to it.
 */
export async function correctPoints(
	db: Database,
	identity: ActiveIdentity,
	input: z.input<typeof correctPointsSchema>,
	deps: {
		assertUnlocked: AssertDateUnlocked;
		loadSidakMaximum: LoadSidakMaximum;
	},
) {
	if (!(await canManageManualAttendance(db, identity))) denied();
	const data = correctPointsSchema.parse(input);
	assertNotSelf(identity, data.userId);
	const readCell = async (tx: DatabaseTransaction) => {
		const recap = await readPeriodAttendancePoints(
			tx,
			data.periodId,
			[data.eventId],
			data.userId,
			undefined,
			undefined,
			true,
			deps.loadSidakMaximum,
		);
		return recap.participants[0]?.events[0];
	};
	const result = await db.transaction(async (tx) => {
		// The event lock serializes edits, so the before state is never stale.
		const [event] = await lockEventForManagement(tx, data.eventId);
		if (!event) throw new TRPCError({ code: "NOT_FOUND" });
		const live = await getLiveOperationalIdentity(tx, identity.userId);
		if (!live || !(await canManageManualAttendance(tx, live, true))) denied();
		await deps.assertUnlocked(tx, event.startsAt);

		const before = await readCell(tx);
		if (!before?.maximumPoints)
			throw new TRPCError({
				code: "BAD_REQUEST",
				message: "POINTS_CELL_NOT_SCORED",
			});
		if (data.points !== null && data.points > before.maximumPoints)
			throw new TRPCError({
				code: "BAD_REQUEST",
				message: "POINTS_ABOVE_MAXIMUM",
			});
		if (data.points === null && !before.isCorrected)
			throw new TRPCError({
				code: "CONFLICT",
				message: "POINTS_NOT_CORRECTED",
			});
		const state = (cell: typeof before) => ({
			attendanceStatus: cell.attendanceStatus,
			points: cell.points,
			maximumPoints: cell.maximumPoints,
			isCorrected: cell.isCorrected,
		});
		await tx.insert(attendanceAdjustments).values({
			eventId: data.eventId,
			userId: data.userId,
			kind: "POINTS",
			points: data.points,
			beforeState: state(before),
			afterState:
				data.points === null
					? { restoredToRule: true }
					: state({ ...before, points: data.points, isCorrected: true }),
			reason: data.reason,
			actorUserId: live.userId,
			createdAt: new Date(),
		});
		const after = await readCell(tx);
		return {
			points: after?.points ?? null,
			isCorrected: after?.isCorrected ?? false,
		};
	});
	notifyAttendanceDataChanged();
	return result;
}

/** Before, after, reason, time and editor of each HCO edit, newest first. */
export async function adjustmentHistory(
	db: Database,
	identity: ActiveIdentity,
	input: z.input<typeof adjustmentHistorySchema>,
) {
	if (!canReadAttendancePoints(identity)) denied();
	const { eventId, userId } = adjustmentHistorySchema.parse(input);
	return db.transaction(
		async (tx) => {
			if (
				!canReadAttendancePoints(
					await readOperationalIdentity(tx, identity.userId),
				)
			)
				denied();
			const rows = await tx
				.select({
					id: attendanceAdjustments.id,
					kind: attendanceAdjustments.kind,
					points: attendanceAdjustments.points,
					beforeState: attendanceAdjustments.beforeState,
					afterState: attendanceAdjustments.afterState,
					reason: attendanceAdjustments.reason,
					actorUserId: attendanceAdjustments.actorUserId,
					createdAt: attendanceAdjustments.createdAt,
				})
				.from(attendanceAdjustments)
				.where(
					and(
						eq(attendanceAdjustments.eventId, eventId),
						eq(attendanceAdjustments.userId, userId),
					),
				)
				.orderBy(desc(attendanceAdjustments.sequence))
				.limit(50);
			const names = await getUserDisplayNames(
				tx,
				rows.map((row) => row.actorUserId),
			);
			return rows.map(({ actorUserId, ...row }) => ({
				...row,
				actorName: names.get(actorUserId) ?? actorUserId,
			}));
		},
		{ isolationLevel: "repeatable read", accessMode: "read only" },
	);
}
