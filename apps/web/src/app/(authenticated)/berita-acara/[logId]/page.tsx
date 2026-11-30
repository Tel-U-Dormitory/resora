import { notFound } from "next/navigation";
import { DailyLogDetail } from "@/features/daily-log/public";
import { requireDailyLogSession, uuidPattern } from "../guard";

export default async function DetailBeritaAcaraPage({
	params,
}: {
	params: Promise<{ logId: string }>;
}) {
	await requireDailyLogSession();
	const { logId } = await params;
	if (!uuidPattern.test(logId)) notFound();
	return <DailyLogDetail logId={logId} />;
}
