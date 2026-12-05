import type { Viewport } from "next";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { AppShell } from "@/components/app-shell";
import { registrationOperator } from "@/features/event-registration/public";
import { getSrSession } from "@/features/identity/server";
export const viewport: Viewport = {
	width: "device-width",
	initialScale: 1,
	viewportFit: "cover",
};
export default async function AuthenticatedLayout({
	children,
}: {
	children: ReactNode;
}) {
	const session = await getSrSession();
	if (!session) redirect("/login?reason=session");
	if (session.requiresPasswordChange) redirect("/change-password");
	return (
		<AppShell
			userId={session.userId}
			name={session.name}
			departmentCode={session.departmentCode}
			canManageEvents={session.canManageInternalEvents}
			canManageRegistration={Boolean(registrationOperator(session))}
			canManageCommittee={session.canManageCommittee}
			canReadAttendancePoints={session.canReadAttendancePoints}
			canAccessPenilaianWorkspace={session.canAccessPenilaianWorkspace}
			canManageDt={session.canManageDt}
			canManageCms={session.canManageCms}
			canSubmitAspiration={session.canSubmitAspiration}
			canManageAspiration={session.canManageAspiration}
			canAccessDailyLog={session.canAccessDailyLog}
			isSuperadmin={session.isSuperadmin}
			isSr={session.actor === "SR"}
			isDt={session.actor === "DT"}
			isDitmawa={session.actor === "DITMAWA"}
		>
			{children}
		</AppShell>
	);
}
