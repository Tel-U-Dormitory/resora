import { notFound, redirect } from "next/navigation";
import {
	RegistrationReport,
	RegistrationSettings,
	registrationOperator,
} from "@/features/event-registration/public";
import { getSrSession } from "@/features/identity/server";

export default async function EventRegistrationPage({
	params,
	searchParams,
}: {
	params: Promise<{ eventId: string }>;
	searchParams: Promise<{ view?: string }>;
}) {
	const [{ eventId }, session, { view }] = await Promise.all([
		params,
		getSrSession(),
		searchParams,
	]);
	const accountId = registrationOperator(session);
	const departmentCode = session?.departmentCode;
	if (!accountId || !departmentCode) redirect("/events");
	if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(eventId))
		notFound();
	const View = view === "report" ? RegistrationReport : RegistrationSettings;
	return (
		<View
			key={`${accountId}:${departmentCode}:${eventId}`}
			accountId={accountId}
			departmentCode={departmentCode}
			eventId={eventId}
		/>
	);
}
