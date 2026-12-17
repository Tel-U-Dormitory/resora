"use client";

import { useQuery } from "@tanstack/react-query";
import {
	BadgeCheck,
	Building2,
	CalendarDays,
	CircleCheck,
	History,
	Hourglass,
	QrCode,
	UsersRound,
} from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { ChipTabs } from "@/components/native/chip-tabs";
import {
	ListGroup,
	ListMessage,
	ListRow,
	ListSkeleton,
	SectionLabel,
	StatusDot,
} from "@/components/native/list";
import { type AppBarMenuItem, Page } from "@/components/native/page";
import { StatCard } from "@/components/native/stat";
import { usePageSubnav, useUrlTab } from "@/components/page-subnav";
import { Button } from "@/components/ui/button";
import { trpc } from "@/utils/trpc";
import {
	dtErrorMessage,
	dtStatusLabel,
	dtStatusTone,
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
	const menu: AppBarMenuItem[] = [
		{
			label: "Riwayat kehadiran",
			href: "/attendance/history" as Route,
			icon: <History aria-hidden="true" />,
		},
		{
			label: "Scan QR",
			href: "/scan" as Route,
			icon: <QrCode aria-hidden="true" />,
		},
	];

	if (portal.isPending) {
		return (
			<Page title={title} subtitle={subtitle} menu={menu}>
				<ListSkeleton
					rows={4}
					label="Memuat status keanggotaan dan kegiatan Dorm Team…"
				/>
			</Page>
		);
	}

	if (portal.isError || !portal.data) {
		return (
			<Page title={title} subtitle={subtitle} menu={menu}>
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
	const summary = data.attendanceSummary;

	return (
		<Page
			title={title}
			subtitle={subtitle}
			menu={menu}
			toolbar={
				<ChipTabs
					label="Navigasi portal Dorm Team"
					className="resora-subnav-tabs"
					fullWidth
					value={activeTab}
					onValueChange={setActiveTab}
					options={[
						{
							value: "participation",
							icon: <CalendarDays aria-hidden="true" />,
							label: (
								<>
									<span className="sm:hidden">Kegiatan</span>
									<span className="hidden sm:inline">
										Kegiatan & kepanitiaan
									</span>
								</>
							),
						},
						{
							value: "history",
							icon: <History aria-hidden="true" />,
							label: (
								<>
									<span className="sm:hidden">Riwayat</span>
									<span className="hidden sm:inline">Riwayat periode</span>
								</>
							),
						},
					]}
				/>
			}
		>
			<div className="grid w-full min-w-0 grid-cols-[minmax(0,1fr)] gap-5">
				{active && (
					<section aria-labelledby="dt-membership-title" className="grid gap-2">
						<SectionLabel id="dt-membership-title">
							Keanggotaan aktif
						</SectionLabel>
						<ListGroup label="Keanggotaan aktif">
							<ListRow
								leading={<BadgeCheck />}
								tone={
									dtStatusTone(active.effectiveStatus) === "neutral"
										? "primary"
										: dtStatusTone(active.effectiveStatus)
								}
								title={active.periodName}
								supporting={[
									formatDtPeriodRange(active.startsOn, active.endsOn),
									active.buildingName ?? "Gedung belum ditentukan",
									active.workProgram,
								]
									.filter(Boolean)
									.join(" · ")}
								trailing={
									<StatusDot tone={dtStatusTone(active.effectiveStatus)}>
										{dtStatusLabel(active.effectiveStatus)}
									</StatusDot>
								}
							/>
						</ListGroup>
					</section>
				)}

				<section
					aria-label="Ringkasan kehadiran Dorm Team"
					className="n-stat-grid"
				>
					<StatCard
						tone="primary"
						icon={<CalendarDays />}
						label="Diundang"
						value={summary.invited}
					/>
					<StatCard
						tone="success"
						icon={<CircleCheck />}
						label="Hadir"
						value={summary.present}
					/>
					<StatCard
						tone="warning"
						icon={<Hourglass />}
						label="Belum absen"
						value={summary.pending}
					/>
					<StatCard
						tone="accent"
						icon={<UsersRound />}
						label="Kepanitiaan"
						value={data.committees.length}
					/>
				</section>

				{activeTab === "participation" && (
					<div className="grid gap-5 lg:grid-cols-2 lg:items-start">
						<section aria-labelledby="dt-events-title" className="grid gap-2">
							<SectionLabel
								id="dt-events-title"
								action={
									<Link href="/events" className="n-text-action">
										Semua
									</Link>
								}
							>
								Kegiatan terundang ({data.events.length})
							</SectionLabel>
							{data.events.length === 0 ? (
								<ListMessage
									icon={<CalendarDays />}
									title="Belum ada kegiatan yang mengundang kamu"
									description="Kegiatan yang melibatkan Dorm Team atau kepanitiaanmu akan muncul di sini."
								/>
							) : (
								<ListGroup label="Kegiatan terundang">
									{data.events.map((ev) => (
										<ListRow
											key={ev.eventId}
											href={`/events/${ev.eventId}` as Route}
											leading={<CalendarDays />}
											tone="primary"
											title={ev.title}
											supporting={`${formatDtDateTime(ev.startsAt)}${ev.committeeName ? ` · ${ev.committeeName}` : ""}`}
											trailing={
												<StatusDot tone={dtStatusTone(ev.presence)}>
													{ev.presence === "PRESENT"
														? "Hadir"
														: ev.presence === "PENDING"
															? "Belum absen"
															: "Tidak hadir"}
												</StatusDot>
											}
											chevron
										/>
									))}
								</ListGroup>
							)}
						</section>

						<section
							aria-labelledby="dt-committees-title"
							className="grid gap-2"
						>
							<SectionLabel id="dt-committees-title">
								Kepanitiaan diikuti ({data.committees.length})
							</SectionLabel>
							{data.committees.length === 0 ? (
								<ListMessage
									icon={<UsersRound />}
									title="Belum tergabung kepanitiaan"
									description="Penugasan kepanitiaan event akan tampil di sini."
								/>
							) : (
								<ListGroup label="Kepanitiaan diikuti">
									{data.committees.map((c) => (
										<ListRow
											key={`${c.committeeId}-${c.divisionName}`}
											leading={<UsersRound />}
											tone="accent"
											title={c.committeeName}
											supporting={`${c.divisionName} · ${c.positionCode}`}
										/>
									))}
								</ListGroup>
							)}
						</section>
					</div>
				)}

				{activeTab === "history" && (
					<div className="grid gap-5 lg:grid-cols-2 lg:items-start">
						<section aria-labelledby="dt-periods-title" className="grid gap-2">
							<SectionLabel id="dt-periods-title">
								Periode keanggotaan ({data.memberships.length})
							</SectionLabel>
							<ListGroup label="Periode keanggotaan">
								{data.memberships.map((m) => (
									<ListRow
										key={m.id}
										leading={<BadgeCheck />}
										tone="primary"
										title={m.periodName}
										supporting={formatDtPeriodRange(m.startsOn, m.endsOn)}
										trailing={
											<StatusDot tone={dtStatusTone(m.effectiveStatus)}>
												{dtStatusLabel(m.effectiveStatus)}
											</StatusDot>
										}
									/>
								))}
							</ListGroup>
						</section>

						<section
							aria-labelledby="dt-assignments-title"
							className="grid gap-2"
						>
							<SectionLabel id="dt-assignments-title">
								Riwayat penugasan ({data.assignmentHistory.length})
							</SectionLabel>
							{data.assignmentHistory.length === 0 ? (
								<ListMessage
									icon={<Building2 />}
									title="Belum ada perubahan penugasan"
								/>
							) : (
								<ListGroup label="Riwayat penugasan">
									{data.assignmentHistory.map((item) => (
										<ListRow
											key={item.id}
											leading={<Building2 />}
											tone="info"
											title={`${item.buildingName ?? "Tanpa gedung"}${item.workProgram ? ` · ${item.workProgram}` : ""}`}
											supporting={`${formatDtDateTime(item.effectiveFrom)} s/d ${item.effectiveTo ? formatDtDateTime(item.effectiveTo) : "berjalan"} · ${item.reason}`}
										/>
									))}
								</ListGroup>
							)}
						</section>
					</div>
				)}
			</div>
		</Page>
	);
}
