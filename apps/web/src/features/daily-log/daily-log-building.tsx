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
				<div className="grid w-full max-w-[44rem] gap-4 min-[1200px]:max-w-none min-[1200px]:grid-cols-[minmax(0,1fr)_20rem] min-[1200px]:items-start min-[1200px]:gap-8">
					<header
						className="bal-profile rounded-2xl bg-surface p-4 shadow-[var(--elevation-card)] min-[1200px]:sticky min-[1200px]:top-24 min-[1200px]:col-start-2 min-[1200px]:row-span-2 min-[1200px]:row-start-1"
						data-aside=""
					>
						<span className="bal-avatar" data-size="lg" aria-hidden="true">
							<Building2 size={28} />
						</span>
						<div className="grid w-full min-w-0 gap-2">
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
							<p className="text-center font-normal text-caption text-text-secondary">
								{profile.data?.latestActivityDate
									? `Aktivitas terakhir ${formatActivityDate(profile.data.latestActivityDate)}`
									: profile.isPending
										? "Memuat…"
										: "Belum ada aktivitas tercatat"}
							</p>
						</div>
					</header>
					<div className="min-w-0 min-[1200px]:col-start-1 min-[1200px]:row-start-1 min-[1200px]:mx-auto min-[1200px]:w-full min-[1200px]:max-w-[42rem]">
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
					</div>
					<div className="flex min-w-0 flex-col min-[1200px]:col-start-1 min-[1200px]:row-start-2 min-[1200px]:mx-auto min-[1200px]:w-full min-[1200px]:max-w-[42rem]">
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
				</div>
			)}
		</Page>
	);
}
