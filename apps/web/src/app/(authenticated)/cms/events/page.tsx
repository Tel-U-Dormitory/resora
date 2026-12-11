import { redirect } from "next/navigation";
import { CmsActivityList } from "@/features/cms/public";
import { getSrSession } from "@/features/identity/server";

export default async function CmsEventsPage() {
	const session = await getSrSession();
	if (!session) redirect("/login?reason=session");
	if (session.requiresPasswordChange) redirect("/change-password");
	if (!session.canManageCms) redirect("/dashboard");
	return <CmsActivityList />;
}
