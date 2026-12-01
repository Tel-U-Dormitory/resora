import {
	ManagedRegistrationEvents,
	registrationOperator,
} from "@/features/event-registration/public";
import { EventList } from "@/features/events/public";
import { getSrSession } from "@/features/identity/server";
export default async function EventsPage({
	searchParams,
}: {
	searchParams: Promise<{ view?: string }>;
}) {
	const [session, { view }] = await Promise.all([getSrSession(), searchParams]);
	const accountId = registrationOperator(session);
	const departmentCode = session?.departmentCode;
	if (view === "registration" && accountId && departmentCode)
		return (
			<ManagedRegistrationEvents
				key={`${accountId}:${departmentCode}`}
				accountId={accountId}
				departmentCode={departmentCode}
			/>
		);
	return (
		<EventList
			canReadPoints={session?.canReadAttendancePoints ?? false}
			canCreateRegistration={Boolean(accountId)}
		/>
	);
}
