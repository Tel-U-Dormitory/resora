import { notFound } from "next/navigation";
import { DailyLogBuilding } from "@/features/daily-log/public";
import { requireDailyLogSession, uuidPattern } from "../../guard";

export default async function GedungBeritaAcaraPage({
	params,
}: {
	params: Promise<{ buildingId: string }>;
}) {
	await requireDailyLogSession();
	const { buildingId } = await params;
	if (!uuidPattern.test(buildingId)) notFound();
	return <DailyLogBuilding buildingId={buildingId} />;
}
