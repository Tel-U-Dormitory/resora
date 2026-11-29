import { ChartNoAxesCombined, ClipboardCheck, FileWarning } from "lucide-react";
import { redirect } from "next/navigation";
import { BroadcastFeed } from "@/features/broadcast/public";
import {
	DashboardActivities,
	DashboardCommitteeCard,
	LiveDashboardMetrics as DashboardMetrics,
	DashboardPreviewProvider,
} from "@/features/dashboard/public";
import { getSrSession } from "./server-session";

export default async function SrDashboard() {
	const session = await getSrSession();
	if (!session) redirect("/login?reason=session");
	if (session.requiresPasswordChange) redirect("/change-password");
	const isSr = session.actor === "SR";
	const isDt = session.actor === "DT";
	const isParticipant = isSr || isDt;
	const canManageDashboard = session.canManageBroadcast || session.isSuperadmin;
	// Backend KPI modules are not integrated yet; real /dashboard renders all 4 cards as "Segera hadir".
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
					canAccessPenilaian={session.canAccessPenilaianWorkspace}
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
			<section aria-label="Modul mendatang" className="sr-only">
				<h2>Modul mendatang</h2>
				<div>
					{[
						{ title: "Penilaian & Analitik", icon: ChartNoAxesCombined },
						{ title: "Pelanggaran", icon: FileWarning },
						{ title: "Kebersihan Kamar", icon: ClipboardCheck },
					].map(({ title, icon: Icon }) => (
						<div key={title}>
							<Icon size={18} aria-hidden="true" />
							<span>{title}</span>
							<span>Segera hadir</span>
						</div>
					))}
				</div>
			</section>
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
