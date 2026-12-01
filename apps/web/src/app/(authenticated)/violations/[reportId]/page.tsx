import { getSrSession } from "@/features/identity/server";
import { ViolationDetail } from "@/features/violations/public";

export default async function ViolationDetailPage({
	params,
}: {
	params: Promise<{ reportId: string }>;
}) {
	const [{ reportId }, session] = await Promise.all([params, getSrSession()]);
	if (!session) return null;
	return (
		<ViolationDetail
			reportId={reportId}
			userId={session.userId}
			isSuperadmin={session.isSuperadmin}
		/>
	);
}
