import { redirect } from "next/navigation";
import { registrationOperator } from "@/features/event-registration/public";
import { EventForm } from "@/features/events/public";
import { getSrSession } from "@/features/identity/server";
export default async function NewEventPage({
	searchParams,
}: {
	searchParams: Promise<{ scope?: string; registration?: string }>;
}) {
	const { scope, registration } = await searchParams;
	if (registration === "1" && scope !== "dt") {
		const accountId = registrationOperator(await getSrSession());
		if (!accountId) redirect("/events");
		return <EventForm key={accountId} registrationAccount={accountId} />;
	}
	return <EventForm dtOnlyScope={scope === "dt"} />;
}
