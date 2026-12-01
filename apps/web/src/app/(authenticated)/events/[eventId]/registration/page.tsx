import { notFound, redirect } from "next/navigation";
import {
	RegistrationSettings,
	registrationOperator,
} from "@/features/event-registration/public";
import { getSrSession } from "@/features/identity/server";

export default async function EventRegistrationPage({
	params,
}: {
	params: Promise<{ eventId: string }>;
}) {
	const [{ eventId }, session] = await Promise.all([params, getSrSession()]);
	const accountId = registrationOperator(session);
	const departmentCode = session?.departmentCode;
	if (!accountId || !departmentCode) redirect("/events");
	if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(eventId))
		notFound();
	return (
		<RegistrationSettings
			key={`${accountId}:${departmentCode}:${eventId}`}
			accountId={accountId}
			departmentCode={departmentCode}
			eventId={eventId}
		/>
	);
}
