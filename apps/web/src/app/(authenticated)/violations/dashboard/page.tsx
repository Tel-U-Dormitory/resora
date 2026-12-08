import { getSrSession } from "@/features/identity/server";
import { ViolationsDashboard } from "@/features/violations/public";

export default async function ViolationsDashboardPage() {
	const session = await getSrSession();
	const canFilterBuilding = Boolean(
		session && (session.actor === "SR" || session.isSuperadmin),
	);
	return <ViolationsDashboard canFilterBuilding={canFilterBuilding} />;
}
