import type { Database, DatabaseTransaction } from "@resora/db";
import { evaluationPeriods } from "@resora/db/schema/penilaian";
import { TRPCError } from "@trpc/server";
import {
	type BonusPosition,
	type CommitteeEventCategory,
	readCommitteeBonusSources,
	resolvePositionBonus,
	scoredCategory,
} from "../committee/committee.public";
import { finishedCommitteeEvents } from "../events/events.public";
import { readSrPeriod } from "../identity/identity.public";

/** One committee's bonus for one member (Pedoman §8). */
export type PositionBonusItem = {
	committeeId: string;
	committeeName: string;
	position: BonusPosition;
	divisionName: string;
	category: CommitteeEventCategory | null;
	eventTitle: string;
	points: number;
};

type FinishedEvent = {
	title: string;
	committeeId: string;
	evaluationCategory: CommitteeEventCategory | "NONE" | null;
	isMainEvent: boolean;
};
type BonusSource = Awaited<
	ReturnType<typeof readCommitteeBonusSources>
>[number];

/**
 * Pedoman §8.2: a committee pays once, through its main event, so meetings and
 * other sessions of the same committee never add up.
 */
export function buildPositionBonuses(
	finished: readonly FinishedEvent[],
	sources: readonly BonusSource[],
) {
	const mainByCommittee = new Map(
		finished
			.filter((event) => event.isMainEvent)
			.map((event) => [event.committeeId, event]),
	);
	const byUser = new Map<string, PositionBonusItem[]>();
	for (const source of sources) {
		const main = mainByCommittee.get(source.committeeId);
		if (!main) continue;
		const category =
			scoredCategory(main.evaluationCategory) ?? source.eventCategory;
		for (const holder of source.holders) {
			const points = resolvePositionBonus(
				holder.position,
				category,
				holder.override,
			);
			if (points === 0) continue;
			const items = byUser.get(holder.userId) ?? [];
			items.push({
				committeeId: source.committeeId,
				committeeName: source.committeeName,
				position: holder.position,
				divisionName: holder.divisionName,
				category,
				eventTitle: main.title,
				points,
			});
			byUser.set(holder.userId, items);
		}
	}
	return byUser;
}

/** Older periods may lack dates; they then span their whole SR tenure. */
export async function periodRange(
	tx: Database | DatabaseTransaction,
	period: {
		srPeriodId: string;
		startsOn?: string | null;
		endsOn?: string | null;
	},
) {
	if (period.startsOn && period.endsOn)
		return { startsOn: period.startsOn, endsOn: period.endsOn };
	const tenure = await readSrPeriod(tx, period.srPeriodId);
	if (!tenure)
		throw new TRPCError({ code: "NOT_FOUND", message: "SR_PERIOD_NOT_FOUND" });
	return {
		startsOn: period.startsOn ?? tenure.startsOn,
		endsOn: period.endsOn ?? tenure.endsOn,
	};
}

export async function loadPositionBonuses(
	tx: Database | DatabaseTransaction,
	period: Parameters<typeof periodRange>[1],
) {
	const { startsOn, endsOn } = await periodRange(tx, period);
	const finished = await finishedCommitteeEvents(tx, startsOn, endsOn);
	const withoutMain = new Map(
		finished
			.filter(
				(event) => !event.hasMainEvent && event.evaluationCategory !== "NONE",
			)
			.map((event) => [event.committeeId, event.committeeName ?? event.title]),
	);
	return {
		byUser: buildPositionBonuses(
			finished,
			await readCommitteeBonusSources(
				tx,
				finished
					.filter((event) => event.isMainEvent)
					.map((event) => event.committeeId),
			),
		),
		/** Finished events whose committee would silently get no bonus. */
		committeesWithoutMainEvent: [...withoutMain.values()],
	};
}

const jakartaDate = new Intl.DateTimeFormat("en-CA", {
	timeZone: "Asia/Jakarta",
});

/**
 * Pedoman §8.2: once the period is locked, a bonus only changes via revision.
 * SHARE serializes with finalization, which updates the same period row.
 */
export async function assertEvaluationDateUnlocked(
	tx: DatabaseTransaction,
	finishedAt: Date,
) {
	const day = jakartaDate.format(finishedAt);
	const periods = await tx
		.select({
			srPeriodId: evaluationPeriods.srPeriodId,
			startsOn: evaluationPeriods.startsOn,
			endsOn: evaluationPeriods.endsOn,
			status: evaluationPeriods.status,
		})
		.from(evaluationPeriods)
		.for("share");
	for (const period of periods) {
		if (period.status !== "FINAL") continue;
		// A locked period without dates spans its tenure only where no dated
		// period applies; otherwise it would freeze the quarters after it.
		if (
			!(period.startsOn && period.endsOn) &&
			periods.some(
				(other) =>
					other.srPeriodId === period.srPeriodId &&
					other.startsOn !== null &&
					other.endsOn !== null &&
					other.startsOn <= day &&
					day <= other.endsOn,
			)
		)
			continue;
		const range = await periodRange(tx, period);
		if (range.startsOn <= day && day <= range.endsOn)
			throw new TRPCError({
				code: "CONFLICT",
				message: "EVALUATION_PERIOD_FINALIZED",
			});
	}
}
