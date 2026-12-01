import type { EventFact } from "../events/events.public";
import type { RegistrationConfiguration } from "./activity.contracts";

export function evaluateRegistrationFacts(
	window: { opensAt: Date | null; closesAt: Date | null },
	event: Pick<EventFact, "status" | "visibility">,
	now: Date,
): RegistrationConfiguration["facts"] {
	return {
		evaluatedAt: now.toISOString(),
		windowConfigured: window.opensAt !== null && window.closesAt !== null,
		openingReached: window.opensAt === null ? null : now >= window.opensAt,
		closingReached: window.closesAt === null ? null : now >= window.closesAt,
		eventStatus: event.status,
		eventVisibility: event.visibility,
	};
}
