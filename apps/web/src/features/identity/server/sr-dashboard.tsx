import {
	CalendarDays,
	ChartNoAxesCombined,
	ChevronRight,
	ClipboardCheck,
	FileWarning,
	History,
	ListChecks,
	Plus,
	ScanLine,
	Users,
} from "lucide-react";
import Link from "next/link";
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
	const actions = [
		...(isParticipant
			? [
					{
						href: "/scan" as const,
						title: "Scan QR kehadiran",
						shortTitle: "Scan QR",
						icon: ScanLine,
						highlight: true,
					},
					{
						href: "/events" as const,
						title: "Kegiatan",
						shortTitle: "Kegiatan",
						icon: CalendarDays,
						highlight: false,
					},
					{
						href: "/attendance/history" as const,
						title: "Riwayat kehadiran",
						shortTitle: "Riwayat",
						icon: History,
						highlight: false,
					},
				]
			: []),
		...(isDt
			? [
					{
						href: "/dt" as const,
						title: "Portal Dorm Team",
						shortTitle: "Portal DT",
						icon: Users,
						highlight: false,
					},
				]
			: []),
		...(session.canManageDt || session.isSuperadmin
			? [
					{
						href: "/dt" as const,
						title: "Kelola Dorm Team",
						shortTitle: "Kelola DT",
						icon: Users,
						highlight: false,
					},
				]
			: []),
		...(session.canAccessPenilaianWorkspace
			? [
					{
						href: "/penilaian" as const,
						title: "Penilaian SR",
						shortTitle: "Penilaian SR",
						icon: ChartNoAxesCombined,
						highlight: false,
					},
				]
			: []),
		...(session.canManageInternalEvents
			? [
					{
						href: "/events?view=manage" as const,
						title: "Kelola kegiatan",
						shortTitle: "Kelola event",
						icon: ListChecks,
						highlight: false,
					},
				]
			: []),
		...(session.isSuperadmin
			? [
					{
						href: "/admin/users" as const,
						title: "Kelola akun SR",
						shortTitle: "Kelola akun",
						icon: Users,
						highlight: false,
					},
					...(isSr
						? []
						: [
								{
									href: "/admin/users/new" as const,
									title: "Tambah akun SR",
									shortTitle: "Tambah akun",
									icon: Plus,
									highlight: true,
								},
							]),
				]
			: []),
	];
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
					<section
						aria-labelledby="dashboard-quick-title"
						className="resora-dashboard-quick resora-mm-section"
					>
						<div className="resora-mm-card-head">
							<h2 id="dashboard-quick-title" className="resora-mm-card-title">
								Akses Cepat
							</h2>
						</div>
						<ul className="resora-mm-quick">
							{actions.map(({ href, title, icon: Icon }, index) => (
								<li key={href}>
									<Link href={href} className="resora-mm-list-row focus-ring">
										<span
											className="resora-mm-list-icon"
											data-tone={
												["primary", "accent", "success", "warning", "info"][
													index % 5
												]
											}
											aria-hidden="true"
										>
											<Icon size={20} strokeWidth={1.75} />
										</span>
										<span className="resora-mm-list-title min-w-0 flex-1">
											{title}
										</span>
										<ChevronRight
											size={18}
											aria-hidden="true"
											className="text-muted-foreground"
										/>
									</Link>
								</li>
							))}
						</ul>
						<Link
							href="/events"
							className="resora-mm-button resora-mm-button-block"
						>
							Lihat semua kegiatan
						</Link>
					</section>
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
