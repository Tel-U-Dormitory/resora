import { redirect } from "next/navigation";
import { DailyLogSummary } from "@/features/daily-log/public";
import { requireDailyLogSession } from "../guard";

export default async function RingkasanBeritaAcaraPage() {
	const session = await requireDailyLogSession();
	if (!session.canOverseeDailyLog) redirect("/berita-acara");
	return <DailyLogSummary />;
}
