import type { CommitteeEventCategory } from "@resora/db/schema/committee";

export type { CommitteeEventCategory };

/** Positions that receive a bonus (Pedoman §8.1); every other position gets 0. */
export type BonusPosition = "PIC" | "KADIV";

export const DEFAULT_POSITION_BONUS: Record<
	CommitteeEventCategory,
	Record<BonusPosition, number>
> = {
	ANNUAL: { PIC: 10, KADIV: 5 },
	MONTHLY: { PIC: 10, KADIV: 5 },
	WEEKLY: { PIC: 5, KADIV: 0 },
};

/** HCO's number wins; otherwise the default of the main event's category. */
export function resolvePositionBonus(
	position: BonusPosition,
	category: CommitteeEventCategory | null,
	override: number | null,
) {
	if (override !== null) return override;
	return category ? DEFAULT_POSITION_BONUS[category][position] : 0;
}

/** An event marked NONE (meeting) carries no category of its own. */
export function scoredCategory(
	category: CommitteeEventCategory | "NONE" | null | undefined,
): CommitteeEventCategory | null {
	return category && category !== "NONE" ? category : null;
}
