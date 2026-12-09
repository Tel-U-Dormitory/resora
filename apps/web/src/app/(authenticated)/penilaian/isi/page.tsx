import { redirect } from "next/navigation";
import { getSrSession } from "@/features/identity/server";
import { SrFormsWorkspace } from "@/features/penilaian/public";

export default async function PenilaianIsiPage() {
	const session = await getSrSession();
	if (!session) redirect("/login?reason=session");
	if (session.requiresPasswordChange) redirect("/change-password");
	if (session.actor !== "SR") redirect("/dashboard");
	return <SrFormsWorkspace />;
}
