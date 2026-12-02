import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { getSrSession } from "@/features/identity/server";

// Presentation gate only; every dashboard.ditmawa procedure rechecks access on the server.
export default async function DitmawaLayout({
	children,
}: {
	children: ReactNode;
}) {
	const session = await getSrSession();
	if (!session) redirect("/login?reason=session");
	if (session.requiresPasswordChange) redirect("/change-password");
	if (session.actor !== "DITMAWA") redirect("/dashboard");
	return children;
}
