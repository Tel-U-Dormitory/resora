import { redirect } from "next/navigation";
import { CleanDormInspection } from "@/features/clean-dorm/public";
import { getSrSession } from "@/features/identity/server";

export default async function CleanDormInspectionPage({
	params,
}: {
	params: Promise<{ periodId: string; roomId: string }>;
}) {
	const session = await getSrSession();
	if (!session) redirect("/login?reason=session");
	if (session.requiresPasswordChange) redirect("/change-password");
	if (session.actor !== "SR") redirect("/dashboard");
	const { periodId, roomId } = await params;
	return (
		<CleanDormInspection
			userId={session.userId}
			periodId={periodId}
			roomId={roomId}
		/>
	);
}
