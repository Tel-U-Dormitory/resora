import { notFound, redirect } from "next/navigation";
import { CmsEditor } from "@/features/cms/public";
import { getSrSession } from "@/features/identity/server";

const uuid =
	/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export default async function CmsEditPage({
	params,
}: {
	params: Promise<{ contentId: string }>;
}) {
	const session = await getSrSession();
	if (!session) redirect("/login?reason=session");
	if (session.requiresPasswordChange) redirect("/change-password");
	if (!session.canManageCms) redirect("/dashboard");
	const { contentId } = await params;
	if (!uuid.test(contentId)) notFound();
	return <CmsEditor contentId={contentId} />;
}
