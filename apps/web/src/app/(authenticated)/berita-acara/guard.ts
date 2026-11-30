import { redirect } from "next/navigation";
import { getSrSession } from "@/features/identity/server";

export const uuidPattern =
	/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

// Presentation gate only; every tRPC procedure rechecks access on the server.
export async function requireDailyLogSession() {
	const session = await getSrSession();
	if (!session) redirect("/login?reason=session");
	if (session.requiresPasswordChange) redirect("/change-password");
	if (!session.canAccessDailyLog) redirect("/dashboard");
	return session;
}
