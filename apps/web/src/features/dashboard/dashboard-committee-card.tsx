"use client";

import { Card, CardContent } from "@resora/ui/components/card";
import { useQuery } from "@tanstack/react-query";
import { Users } from "lucide-react";
import { trpc } from "@/utils/trpc";
import { useDashboardPreview } from "./dashboard-preview-context";

export function DashboardCommitteeCard() {
	const { fixture, previewMode } = useDashboardPreview();
	const enabled = fixture === null && previewMode === "personal";
	const committee = useQuery({
		...trpc.committee.ownMemberships.queryOptions(),
		enabled,
		retry: false,
		meta: { errorHandledLocally: true },
	});
	if (!enabled) return null;

	return (
		<Card className="resora-mm-card">
			<CardContent className="resora-mm-card-body">
				<div className="resora-mm-card-head">
					<div className="min-w-0">
						<h2 className="resora-mm-card-title">Keaktifan Kepanitiaan</h2>
						<p className="resora-mm-card-subtitle">
							Divisi dan jabatan kepanitiaan aktifmu
						</p>
					</div>
					<span className="resora-mm-chip" data-tone="accent">
						<Users size={13} aria-hidden="true" />
						{committee.data?.totalCommittees ?? 0} kepanitiaan
					</span>
				</div>

				{committee.isPending ? (
					<p className="text-body text-muted-foreground">
						Memuat riwayat kepanitiaan…
					</p>
				) : committee.error ? (
					<p role="alert" className="text-body text-danger">
						Data keaktifan kepanitiaan belum dapat dimuat.
					</p>
				) : (committee.data?.items.length ?? 0) === 0 ? (
					<p className="text-body text-muted-foreground">
						Belum terdaftar pada kepanitiaan apa pun di periode ini.
					</p>
				) : (
					<ul className="resora-mm-list">
						{committee.data?.items.map((item, index) => (
							<li
								key={`${item.committeeId}:${item.divisionName}:${item.positionCode}`}
								className="resora-mm-list-row"
							>
								<span
									className="resora-mm-list-icon"
									data-tone={["primary", "accent", "success"][index % 3]}
									aria-hidden="true"
								>
									{item.committeeName.trim().charAt(0).toUpperCase()}
								</span>
								<span className="min-w-0 flex-1">
									<span className="resora-mm-list-title block truncate">
										{item.committeeName}
									</span>
									<span className="resora-mm-list-meta block truncate">
										Divisi {item.divisionName}
									</span>
								</span>
								<span className="resora-mm-chip" data-tone="neutral">
									{item.positionCode}
								</span>
							</li>
						))}
					</ul>
				)}
			</CardContent>
		</Card>
	);
}
