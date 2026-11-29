import { redirect } from "next/navigation";
import { DashboardHome } from "@/features/dashboard/public";
import { getSrSession } from "./server-session";

/** Beranda: SSR identity and capabilities; data loads client-side per section. */
export default async function SrDashboard() {
	const session = await getSrSession();
	if (!session) redirect("/login?reason=session");
	if (session.requiresPasswordChange) redirect("/change-password");
	const isSr = session.actor === "SR";
	const isDt = session.actor === "DT";
	return (
		<DashboardHome
			key={session.userId}
			firstName={session.name.trim().split(/\s+/)[0] || session.name}
			roleLabel={
				session.actor === "SYSTEM_ADMIN"
					? "Administrator Sistem"
					: isDt
						? "Dorm Team"
						: "Senior Resident"
			}
			isParticipant={isSr || isDt}
			isDt={isDt}
			canManage={session.canManageBroadcast || session.isSuperadmin}
			canManageBroadcast={session.canManageBroadcast}
			canAccessPenilaian={session.canAccessPenilaianWorkspace}
		/>
	);
}
