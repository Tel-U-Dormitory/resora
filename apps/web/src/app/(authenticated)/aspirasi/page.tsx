import { redirect } from "next/navigation";
import { AspirationSubmit } from "@/features/aspiration/public";
import { getSrSession } from "@/features/identity/server";

// Presentation gate only; every aspiration procedure rechecks live access.
export default async function AspirasiPage() {
	const session = await getSrSession();
	if (!session) redirect("/login?reason=session");
	if (session.requiresPasswordChange) redirect("/change-password");
	if (!session.canSubmitAspiration) {
		if (session.canManageAspiration) redirect("/aspirasi/kelola");
		redirect("/dashboard");
	}
	return <AspirationSubmit canManage={session.canManageAspiration} />;
}
