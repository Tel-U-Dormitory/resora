import type { ActiveIdentity } from "@resora/auth/sr-access";
import type { Database } from "@resora/db";
import { evaluationPeriods } from "@resora/db/schema/penilaian";
import { TRPCError } from "@trpc/server";
import { eq } from "drizzle-orm";
import type { z } from "zod";
import { readEvents } from "../events/events.public";
import {
	canManageManualEvaluation,
	readOperationalIdentity,
	readSrPeriodEvaluationRoster,
} from "../identity/identity.public";
import { evaluationPeriodIdSchema } from "./penilaian.contracts";
import {
	departmentEvaluatorRole,
	fixedQuarterForPeriod,
} from "./penilaian-policy";
import { loadLivePeriodComputation } from "./penilaian-recap.service";
import { hasEventEnded } from "./penilaian-scoring.service";

/**
 * Scores that never came in, for HCO to backfill from its own records
 * (Pedoman §10.3, §12). Rows about the viewer are left out: nobody fills in or
 * looks up the evaluators of their own score.
 */
export async function listMissingScores(
	db: Database,
	identity: ActiveIdentity,
	input: z.input<typeof evaluationPeriodIdSchema>,
) {
	const { evaluationPeriodId } = evaluationPeriodIdSchema.parse(input);
	return db.transaction(
		async (tx) => {
			const live = await readOperationalIdentity(tx, identity.userId);
			if (!live || !(await canManageManualEvaluation(tx, live)))
				throw new TRPCError({
					code: "FORBIDDEN",
					message: "EVALUATION_MANUAL_MANAGE_REQUIRED",
				});
			const [period] = await tx
				.select()
				.from(evaluationPeriods)
				.where(eq(evaluationPeriods.id, evaluationPeriodId));
			if (!period)
				throw new TRPCError({
					code: "NOT_FOUND",
					message: "EVALUATION_PERIOD_NOT_FOUND",
				});
			const fixedQuarter = fixedQuarterForPeriod(period);
			if (period.status === "FINAL")
				return { canFill: false, fixedQuarter, items: [] };

			const [computed, roster] = await Promise.all([
				loadLivePeriodComputation(tx, period, { cacheScope: db }),
				readSrPeriodEvaluationRoster(tx, period.srPeriodId),
			]);
			const events = await readEvents(tx, [
				...new Set(
					computed.members.flatMap((m) =>
						m.eventBreakdowns.map((b) => b.eventId),
					),
				),
			]);
			const now = new Date();
			const endedEventIds = new Set(
				events
					.filter((event) => hasEventEnded(event.endsAt, now, event.status))
					.map((event) => event.id),
			);
			const byId = new Map(roster.map((member) => [member.userId, member]));
			const evaluator = (userId: string) => ({
				userId,
				name: byId.get(userId)?.name ?? userId,
			});

			const items = computed.members
				.filter((member) => member.target.userId !== live.userId)
				.flatMap((member) => {
					const target = {
						targetUserId: member.target.userId,
						targetName: member.target.name,
						targetNim: member.target.nim,
					};
					const eventItems = member.eventBreakdowns
						.filter(
							(b) =>
								b.missingEvaluatorUserIds.length > 0 &&
								endedEventIds.has(b.eventId),
						)
						.map((b) => ({
							...target,
							kind: "EVENT" as const,
							periodEventId: b.periodEventId as string | null,
							label: b.title,
							/** False when the total no longer waits for this score. */
							isRequired: b.isMandatory && !b.isComplete,
							evaluators: b.missingEvaluatorUserIds.map(evaluator),
						}));
					if (member.departmentScoreAverage !== null) return eventItems;
					const self = byId.get(member.target.userId);
					return [
						...eventItems,
						{
							...target,
							kind: "DEPARTMENT" as const,
							periodEventId: null as string | null,
							label: "Penilaian departemen",
							isRequired: true,
							evaluators: roster
								.filter(
									(row) =>
										self &&
										row.userId !== self.userId &&
										departmentEvaluatorRole(
											{
												departmentCode: row.currentDepartmentCode,
												positionCode: row.currentPositionCode,
											},
											{
												departmentCode: self.currentDepartmentCode,
												positionCode: self.currentPositionCode,
											},
										) === "primary",
								)
								.map((row) => evaluator(row.userId)),
						},
					];
				})
				.sort((a, b) => Number(b.isRequired) - Number(a.isRequired));
			return { canFill: true, fixedQuarter, items };
		},
		{ isolationLevel: "repeatable read", accessMode: "read only" },
	);
}
