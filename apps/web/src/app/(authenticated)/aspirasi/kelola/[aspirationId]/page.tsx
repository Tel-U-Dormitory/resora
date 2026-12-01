import { notFound, redirect } from "next/navigation";
import { AspirationManageDetail } from "@/features/aspiration/public";
import { getSrSession } from "@/features/identity/server";

const uuid =
	/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export default async function DetailAspirasiPage({
	params,
}: {
	params: Promise<{ aspirationId: string }>;
}) {
	const session = await getSrSession();
	if (!session) redirect("/login?reason=session");
	if (session.requiresPasswordChange) redirect("/change-password");
	if (!session.canManageAspiration) redirect("/dashboard");
	const { aspirationId } = await params;
	if (!uuid.test(aspirationId)) notFound();
	return <AspirationManageDetail aspirationId={aspirationId} />;
}
