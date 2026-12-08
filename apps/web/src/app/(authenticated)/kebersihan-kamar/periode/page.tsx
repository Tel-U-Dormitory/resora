import { redirect } from "next/navigation";
import { CleanDormManagement } from "@/features/clean-dorm/public";
import { getSrSession } from "@/features/identity/server";

export default async function CleanDormManagementPage() {
	const session = await getSrSession();
	if (!session) redirect("/login?reason=session");
	if (session.requiresPasswordChange) redirect("/change-password");
	return (
		<CleanDormManagement
			userId={session.userId}
			isSr={session.actor === "SR"}
		/>
	);
}
