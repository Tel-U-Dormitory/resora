import { redirect } from "next/navigation";
import { AspirationManageList } from "@/features/aspiration/public";
import { getSrSession } from "@/features/identity/server";

export default async function KelolaAspirasiPage() {
	const session = await getSrSession();
	if (!session) redirect("/login?reason=session");
	if (session.requiresPasswordChange) redirect("/change-password");
	if (!session.canManageAspiration) redirect("/dashboard");
	return <AspirationManageList />;
}
