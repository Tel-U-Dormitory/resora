import { notFound, redirect } from "next/navigation";
import { DailyLogCompose } from "@/features/daily-log/public";
import { requireDailyLogSession, uuidPattern } from "../guard";

export default async function TulisBeritaAcaraPage({
	searchParams,
}: {
	searchParams: Promise<{ id?: string }>;
}) {
	const session = await requireDailyLogSession();
	if (!session.canWriteDailyLog) redirect("/berita-acara");
	const { id } = await searchParams;
	if (id !== undefined && !uuidPattern.test(id)) notFound();
	return (
		<DailyLogCompose
			key={id ?? "new"}
			logId={id}
			authorName={session.name}
			userId={session.userId}
		/>
	);
}
