"use client";

import { useQuery } from "@tanstack/react-query";
import { CalendarDays, History, QrCode } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { EmptyState } from "@/components/empty-state";
import {
	DetailList,
	ListMessage,
	ListSkeleton,
	Segmented,
} from "@/components/native/list";
import { AppBarAction, Page } from "@/components/native/page";
import { usePageSubnav, useUrlTab } from "@/components/page-subnav";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { trpc } from "@/utils/trpc";
import {
	dtErrorMessage,
	dtStatusBadgeClass,
	dtStatusLabel,
	formatDtDateTime,
	formatDtPeriodRange,
} from "./dt-ui";

type PortalTab = "participation" | "history";

export function DtPortalWorkspace() {
	const [activeTab, setActiveTab] = useUrlTab<PortalTab>(
		["participation", "history"],
		"participation",
	);
	usePageSubnav(
		"dt-portal",
		[
			{ id: "participation", label: "Kegiatan & Kepanitiaan" },
			{ id: "history", label: "Riwayat Periode & Penugasan" },
		],
		activeTab,
	);
	const portal = useQuery({
		...trpc.dt.myPortal.queryOptions(),
		meta: { errorHandledLocally: true },
	});

	const title = "Portal Dorm Team";
	const subtitle = "Keanggotaan, penugasan, dan kegiatanmu";
	const actions = (
		<>
			<AppBarAction
				label="Riwayat kehadiran"
				href="/attendance/history"
				icon={<History aria-hidden="true" />}
			/>
			<AppBarAction
				label="Scan QR"
				href="/scan"
				icon={<QrCode aria-hidden="true" />}
			/>
		</>
	);

	if (portal.isPending) {
		return (
			<Page title={title} subtitle={subtitle} actions={actions}>
				<ListSkeleton
					rows={4}
					label="Memuat status keanggotaan dan kegiatan Dorm Team…"
				/>
			</Page>
		);
	}

	if (portal.isError || !portal.data) {
		return (
			<Page title={title} subtitle={subtitle} actions={actions}>
				<ListMessage
					alert
					tone="danger"
					title="Portal DT gagal dimuat"
					description={dtErrorMessage(portal.error)}
					action={
						<Button variant="outline" onClick={() => void portal.refetch()}>
							Coba kembali
						</Button>
					}
				/>
			</Page>
		);
	}

	const data = portal.data;
	const active = data.activeMembership;
	const stats = [
		{ label: "Diundang", value: data.attendanceSummary.invited, tone: "" },
		{
			label: "Hadir",
			value: data.attendanceSummary.present,
			tone: "text-success",
		},
		{
			label: "Pending",
			value: data.attendanceSummary.pending,
			tone: "text-warning",
		},
		{ label: "Kepanitiaan", value: data.committees.length, tone: "" },
	];

	return (
		<Page
			title={title}
			subtitle={subtitle}
			actions={actions}
			toolbar={
				<div className="resora-subnav-tabs">
					<Segmented
						label="Navigasi portal Dorm Team"
						value={activeTab}
						onChange={setActiveTab}
						options={[
							{ value: "participation", label: "Kegiatan & kepanitiaan" },
							{ value: "history", label: "Riwayat periode" },
						]}
					/>
				</div>
			}
		>
			<div className="grid w-full min-w-0 grid-cols-[minmax(0,1fr)] gap-4">
				{active && (
					<section
						aria-labelledby="dt-membership-title"
						className="grid gap-4 rounded-xl bg-surface p-4 shadow-[var(--elevation-card)] sm:p-5"
					>
						<div className="flex items-start justify-between gap-3">
							<div className="min-w-0">
								<p className="text-muted-foreground text-xs">
									Status keanggotaan saat ini
								</p>
								<h2
									id="dt-membership-title"
									className="truncate font-semibold text-base text-foreground"
								>
									{active.periodName}
								</h2>
							</div>
							<span
								className={`shrink-0 rounded-full border px-3 py-1 font-semibold text-xs ${dtStatusBadgeClass(active.effectiveStatus)}`}
							>
								{dtStatusLabel(active.effectiveStatus)}
							</span>
						</div>
						<DetailList
							items={[
								{
									label: "Masa berlaku",
									value: formatDtPeriodRange(active.startsOn, active.endsOn),
								},
								{
									label: "Gedung tugas",
									value: active.buildingName ?? "Belum ditentukan",
								},
								{
									label: "Program kerja",
									value: active.workProgram ?? "Belum ditentukan",
								},
							]}
						/>
					</section>
				)}

				<dl
					aria-label="Ringkasan kehadiran Dorm Team"
					className="grid grid-cols-4 divide-x divide-border rounded-xl bg-surface py-3 shadow-[var(--elevation-card)]"
				>
					{stats.map((stat) => (
						<div key={stat.label} className="min-w-0 px-2 text-center sm:px-4">
							<dt className="truncate text-[0.6875rem] text-muted-foreground sm:text-xs">
								{stat.label}
							</dt>
							<dd
								className={`mt-0.5 font-bold text-foreground text-xl tabular-nums sm:text-2xl ${stat.tone}`}
							>
								{stat.value}
							</dd>
						</div>
					))}
				</dl>

				{activeTab === "participation" && (
					<div className="grid gap-4 lg:grid-cols-2">
						<Card>
							<CardContent className="space-y-3 p-4">
								<h2 className="font-semibold text-base">
									Kepanitiaan Diikuti ({data.committees.length})
								</h2>
								{data.committees.length === 0 ? (
									<EmptyState
										compact
										variant="folder"
										title="Belum tergabung kepanitiaan"
										description="Penugasan kepanitiaan event akan tampil di sini."
									/>
								) : (
									<ul className="space-y-2 text-sm">
										{data.committees.map((c) => (
											<li
												key={`${c.committeeId}-${c.divisionName}`}
												className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border p-3"
											>
												<span className="font-semibold">{c.committeeName}</span>
												<span className="text-muted-foreground text-xs">
													{c.divisionName} · {c.positionCode}
												</span>
											</li>
										))}
									</ul>
								)}
							</CardContent>
						</Card>

						<Card>
							<CardContent className="space-y-3 p-4">
								<div className="flex items-center justify-between gap-2">
									<h2 className="font-semibold text-base">
										Kegiatan Terundang ({data.events.length})
									</h2>
									<Link
										href="/events"
										className="focus-ring inline-flex items-center gap-1 rounded-md font-semibold text-primary text-xs hover:underline"
									>
										<CalendarDays size={14} aria-hidden="true" /> Semua kegiatan
									</Link>
								</div>
								{data.events.length === 0 ? (
									<EmptyState
										compact
										variant="calendar"
										title="Belum ada kegiatan yang mengundang kamu"
										description="Kegiatan yang melibatkan Dorm Team atau kepanitiaanmu akan muncul di sini."
									/>
								) : (
									<ul className="space-y-2 text-sm">
										{data.events.map((ev) => (
											<li
												key={ev.eventId}
												className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border p-3"
											>
												<div className="min-w-0">
													<Link
														href={`/events/${ev.eventId}`}
														className="focus-ring block truncate font-semibold hover:text-primary"
													>
														{ev.title}
													</Link>
													<p className="text-muted-foreground text-xs">
														{formatDtDateTime(ev.startsAt)}
														{ev.committeeName ? ` · ${ev.committeeName}` : ""}
													</p>
												</div>
												<span
													className={`shrink-0 rounded-full border px-2.5 py-0.5 font-semibold text-xs ${dtStatusBadgeClass(ev.presence)}`}
												>
													{ev.presence === "PRESENT"
														? "Hadir"
														: ev.presence === "PENDING"
															? "Belum absen"
															: "Tidak hadir"}
												</span>
											</li>
										))}
									</ul>
								)}
							</CardContent>
						</Card>
					</div>
				)}

				{activeTab === "history" && (
					<div className="grid gap-4 lg:grid-cols-2">
						<Card>
							<CardContent className="space-y-3 p-4">
								<h2 className="font-semibold text-base">
									Riwayat Periode Keanggotaan ({data.memberships.length})
								</h2>
								<ul className="space-y-2 text-sm">
									{data.memberships.map((m) => (
										<li
											key={m.id}
											className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border p-3"
										>
											<div>
												<p className="font-semibold">{m.periodName}</p>
												<p className="text-muted-foreground text-xs">
													{formatDtPeriodRange(m.startsOn, m.endsOn)}
												</p>
											</div>
											<span
												className={`rounded-full border px-2.5 py-0.5 font-semibold text-xs ${dtStatusBadgeClass(m.effectiveStatus)}`}
											>
												{dtStatusLabel(m.effectiveStatus)}
											</span>
										</li>
									))}
								</ul>
							</CardContent>
						</Card>

						<Card>
							<CardContent className="space-y-3 p-4">
								<h2 className="font-semibold text-base">
									Riwayat Penugasan ({data.assignmentHistory.length})
								</h2>
								{data.assignmentHistory.length === 0 ? (
									<p className="text-muted-foreground text-sm">
										Belum ada catatan perubahan penugasan.
									</p>
								) : (
									<ul className="space-y-2 text-sm">
										{data.assignmentHistory.map((item) => (
											<li
												key={item.id}
												className="space-y-1 rounded-xl border border-border p-3"
											>
												<p className="font-semibold">
													{item.buildingName ?? "Tanpa gedung"}
													{item.workProgram ? ` · ${item.workProgram}` : ""}
												</p>
												<p className="text-muted-foreground text-xs">
													{formatDtDateTime(item.effectiveFrom)} s/d{" "}
													{item.effectiveTo
														? formatDtDateTime(item.effectiveTo)
														: "Berjalan"}
												</p>
												<p className="text-xs">Catatan: {item.reason}</p>
											</li>
										))}
									</ul>
								)}
							</CardContent>
						</Card>
					</div>
				)}
			</div>
		</Page>
	);
}
