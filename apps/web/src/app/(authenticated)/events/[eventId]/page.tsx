import { registrationOperator } from "@/features/event-registration/public";
import { EventDetail } from "@/features/events/public";
import { getSrSession } from "@/features/identity/server";
export default async function EventPage({
	params,
}: {
	params: Promise<{ eventId: string }>;
}) {
	const [{ eventId }, session] = await Promise.all([params, getSrSession()]);
	return (
		<EventDetail
			eventId={eventId}
			registrationAccount={registrationOperator(session)}
		/>
	);
}
