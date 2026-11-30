"use client";

import { useQuery } from "@tanstack/react-query";
import { Building2, TriangleAlert } from "lucide-react";
import { useState } from "react";
import { ListMessage, Segmented } from "@/components/native/list";
import { Page } from "@/components/native/page";
import { Button } from "@/components/ui/button";
import { trpc } from "@/utils/trpc";
import { DailyLogTimeline } from "./daily-log-timeline";
import { dailyLogErrorMessage, formatActivityDate } from "./daily-log-ui";

type Tab = "ALL" | "KEJADIAN" | "FOLLOW_UP";

/** Building "profile" with its activity history (FR-LOG-011). */
export function DailyLogBuilding({ buildingId }: { buildingId: string }) {
	const [tab, setTab] = useState<Tab>("ALL");
	const profile = useQuery({
		...trpc.dailyLog.buildingProfile.queryOptions({ buildingId }),
		meta: { errorHandledLocally: true },
	});
	const name = profile.data?.name ?? "Gedung";

	return (
		<Page title={name} subtitle="Riwayat berita acara" back="/berita-acara">
			{profile.isError ? (
				<ListMessage
					alert
					tone="danger"
					icon={<TriangleAlert aria-hidden="true" />}
					title="Gedung tidak dapat dibuka"
					description={dailyLogErrorMessage(profile.error)}
					action={
						<Button variant="outline" onClick={() => void profile.refetch()}>
							Coba lagi
						</Button>
					}
				/>
			) : (
				<div className="grid gap-4">
					<header className="bal-profile rounded-2xl bg-surface p-4 shadow-[0_0_0_1px_var(--border)]">
						<span className="bal-avatar" data-size="lg" aria-hidden="true">
							<Building2 size={28} />
						</span>
						<div className="grid min-w-0 gap-2">
							<div className="bal-stats" aria-live="polite">
								<div>
									<strong>{profile.data?.total ?? "–"}</strong>
									<span>Laporan</span>
								</div>
								<div>
									<strong>{profile.data?.incidents ?? "–"}</strong>
									<span>Kejadian</span>
								</div>
								<div>
									<strong>{profile.data?.needsFollowUp ?? "–"}</strong>
									<span>Tindak lanjut</span>
								</div>
							</div>
							<p className="text-center text-text-secondary text-xs">
								{profile.data?.latestActivityDate
									? `Aktivitas terakhir ${formatActivityDate(profile.data.latestActivityDate)}`
									: profile.isPending
										? "Memuat…"
										: "Belum ada aktivitas tercatat"}
							</p>
						</div>
					</header>
					<Segmented
						label="Saring riwayat gedung"
						value={tab}
						onChange={setTab}
						options={[
							{ value: "ALL", label: "Semua" },
							{ value: "KEJADIAN", label: "Kejadian" },
							{ value: "FOLLOW_UP", label: "Tindak lanjut" },
						]}
					/>
					<DailyLogTimeline
						label={`Berita acara ${name}`}
						input={{
							scope: "ALL",
							buildingId,
							activityType: tab === "KEJADIAN" ? "KEJADIAN" : undefined,
							reviewStatus:
								tab === "FOLLOW_UP" ? "PERLU_TINDAK_LANJUT" : undefined,
						}}
						empty={{
							title:
								tab === "ALL"
									? "Belum ada berita acara untuk gedung ini"
									: "Tidak ada laporan pada tab ini",
							description:
								"Hanya laporan yang dapat kamu lihat yang ditampilkan.",
						}}
					/>
				</div>
			)}
		</Page>
	);
}
