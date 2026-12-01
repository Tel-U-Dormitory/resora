import { redirect } from "next/navigation";
import { CleanDormWorkspace } from "@/features/clean-dorm/public";
import { getSrSession } from "@/features/identity/server";

export default async function CleanDormPage({
	searchParams,
}: {
	searchParams: Promise<{ periode?: string | string[] }>;
}) {
	const session = await getSrSession();
	if (!session) redirect("/login?reason=session");
	if (session.requiresPasswordChange) redirect("/change-password");
	if (session.actor !== "SR") redirect("/dashboard");
	const { periode } = await searchParams;
	return (
		<CleanDormWorkspace
			userId={session.userId}
			initialPeriodId={typeof periode === "string" ? periode : undefined}
		/>
	);
}
