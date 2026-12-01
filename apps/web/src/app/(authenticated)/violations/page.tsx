import { getSrSession } from "@/features/identity/server";
import { ViolationsList } from "@/features/violations/public";

export default async function ViolationsPage() {
	const session = await getSrSession();
	return (
		<ViolationsList
			canFilterBuilding={session?.isSuperadmin ?? false}
			canCreate={session?.isSuperadmin ?? false}
		/>
	);
}
