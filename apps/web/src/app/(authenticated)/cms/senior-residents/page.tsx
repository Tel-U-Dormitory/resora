import { redirect } from "next/navigation";
import { CmsSeniorResidentsPreview } from "@/features/cms/public";
import { getSrSession } from "@/features/identity/server";

// Presentation gate only; every CMS procedure rechecks live access on the server.
export default async function CmsSeniorResidentsPage() {
	const session = await getSrSession();
	if (!session) redirect("/login?reason=session");
	if (session.requiresPasswordChange) redirect("/change-password");
	if (!session.canManageCms) redirect("/dashboard");
	return <CmsSeniorResidentsPreview />;
}
