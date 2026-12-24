import type { RosterCriteria } from "./events.public";

/** Closed before it started: the event was cancelled, never held. */
export function isCancelledEvent(event: {
	startsAt: Date;
	closedAt?: Date | null;
}) {
	return Boolean(event.closedAt && event.closedAt < event.startsAt);
}

export function isDtScopedCriteria(
	criteria: Pick<
		RosterCriteria,
		| "allSr"
		| "inti"
		| "kadep"
		| "departments"
		| "allDt"
		| "individuals"
		| "include"
	>,
	organizationContext: string | null | undefined,
	dtUserIds: ReadonlySet<string>,
) {
	if ((organizationContext ?? "SR") !== "SR") return false;
	if (
		criteria.allSr ||
		criteria.inti ||
		criteria.kadep ||
		criteria.departments.length > 0
	) {
		return false;
	}
	const explicit = [...criteria.individuals, ...criteria.include];
	if (!explicit.every((id) => dtUserIds.has(id))) return false;
	return Boolean(criteria.allDt || explicit.length > 0);
}
