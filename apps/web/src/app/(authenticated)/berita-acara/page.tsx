import { DailyLogFeed } from "@/features/daily-log/public";
import { requireDailyLogSession } from "./guard";

export default async function BeritaAcaraPage() {
	const session = await requireDailyLogSession();
	return (
		<DailyLogFeed
			canWrite={session.canWriteDailyLog}
			canOversee={session.canOverseeDailyLog}
		/>
	);
}
