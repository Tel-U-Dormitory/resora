import { getSrSession } from "@/features/identity/server";
import { ViolationsList } from "@/features/violations/public";

export default async function ViolationsPage() {
	const session = await getSrSession();
	const canAccess = Boolean(
		session && (session.actor === "SR" || session.isSuperadmin),
	);
	return <ViolationsList canFilterBuilding={canAccess} canCreate={canAccess} />;
}
