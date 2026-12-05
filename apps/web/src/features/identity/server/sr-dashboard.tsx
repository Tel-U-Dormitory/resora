import { redirect } from "next/navigation";
import { BroadcastFeed } from "@/features/broadcast/public";
import {
	DashboardActions,
	DashboardActivities,
	DashboardCommitteeCard,
	LiveDashboardMetrics as DashboardMetrics,
	DashboardPreviewProvider,
	DitmawaDashboard,
} from "@/features/dashboard/public";
import { getSrSession } from "./server-session";

export default async function SrDashboard() {
	const session = await getSrSession();
	if (!session) redirect("/login?reason=session");
	if (session.requiresPasswordChange) redirect("/change-password");
	if (session.actor === "DITMAWA")
		return <DitmawaDashboard name={session.name} />;
	const isSr = session.actor === "SR";
	const isDt = session.actor === "DT";
	const isParticipant = isSr || isDt;
	const canReadPenilaian = isSr || session.isSuperadmin;
	const canReadViolations = isSr || session.isSuperadmin;
	const canManageDashboard =
		session.canManageBroadcast ||
		session.canAccessPenilaianWorkspace ||
		session.isSuperadmin;
	const previewFixtures = null;
	const isSystem = session.actor === "SYSTEM_ADMIN";
	return (
		<section className="resora-page resora-dashboard resora-mm-dashboard">
			<DashboardPreviewProvider
				key={session.userId}
				identityKey={session.userId}
				simulateRequests={previewFixtures !== null}
				fixtures={previewFixtures}
				canManage={canManageDashboard}
				initialMode={canManageDashboard ? "management" : "personal"}
			>
				<DashboardMetrics
					actions={isParticipant ? <DashboardActions forms={isSr} /> : null}
					hero={{
						name: session.name,
						badge: isSystem
							? "Administrator Sistem"
							: isDt
								? "Dorm Team"
								: "Senior Resident",
						subtitle: isSystem
							? "Kelola kegiatan dan akun Senior Resident & Dorm Team."
							: "Ringkasan kinerja, jadwal kegiatan, kepanitiaan, dan pengumuman terkini.",
					}}
					showCleanliness={isSr}
					canAccessPenilaian={canReadPenilaian}
					canReadPenilaian={canReadPenilaian}
					canReadViolations={canReadViolations}
				/>
				<div className="resora-mm-row resora-mm-row-lists">
					<DashboardCommitteeCard />
					<DashboardActivities personalSr={isParticipant} part="upcoming" />
					{isDt ? null : (
						<div className="resora-dashboard-broadcasts resora-mm-section">
							<BroadcastFeed
								view="LATEST"
								canManage={session.canManageBroadcast}
							/>
						</div>
					)}
				</div>
				<div className="resora-mm-row resora-mm-row-bottom">
					<DashboardActivities personalSr={isParticipant} part="history" />
				</div>
			</DashboardPreviewProvider>
			<details className="sr-only">
				<summary>Informasi akun</summary>
				<p>
					{session.actor === "SYSTEM_ADMIN"
						? `Username: ${session.username}`
						: `NIM: ${session.nim}`}
				</p>
			</details>
		</section>
	);
}
