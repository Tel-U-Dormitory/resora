import { registrationAttemptSchema } from "@resora/api/modules/activity/activity.contracts";
import { notFound } from "next/navigation";
import {
	ManagedRegistrationEvents,
	RegistrationHistory,
	RegistrationHistoryDetail,
	registrationOperator,
} from "@/features/event-registration/public";
import { EventList } from "@/features/events/public";
import { getSrSession } from "@/features/identity/server";
export default async function EventsPage({
	searchParams,
}: {
	searchParams: Promise<{ view?: string; registrationId?: string }>;
}) {
	const [session, { view, registrationId }] = await Promise.all([
		getSrSession(),
		searchParams,
	]);
	const accountId = registrationOperator(session);
	const departmentCode = session?.departmentCode;
	const canViewRegistrationHistory = Boolean(
		session &&
			!session.requiresPasswordChange &&
			(session.actor === "SR" || session.actor === "DT"),
	);
	if (
		view === "registration-history" &&
		session &&
		canViewRegistrationHistory
	) {
		if (registrationId !== undefined) {
			const input = registrationAttemptSchema.safeParse({ registrationId });
			if (!input.success) notFound();
			const id = input.data.registrationId.toLowerCase();
			return (
				<RegistrationHistoryDetail
					key={`${session.userId}:${id}`}
					accountId={session.userId}
					registrationId={id}
				/>
			);
		}
		return (
			<RegistrationHistory key={session.userId} accountId={session.userId} />
		);
	}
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
			canViewRegistrationHistory={canViewRegistrationHistory}
		/>
	);
}
