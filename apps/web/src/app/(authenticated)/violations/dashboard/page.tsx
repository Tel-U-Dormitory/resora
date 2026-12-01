import { getSrSession } from "@/features/identity/server";
import { ViolationsDashboard } from "@/features/violations/public";

export default async function ViolationsDashboardPage() {
	const session = await getSrSession();
	return (
		<ViolationsDashboard canFilterBuilding={session?.isSuperadmin ?? false} />
	);
}
