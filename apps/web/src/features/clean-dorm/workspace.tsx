"use client";

import { Select } from "@resora/ui/components/select";
import { skipToken, useQuery } from "@tanstack/react-query";
import {
	CircleCheck,
	CircleDashed,
	ClipboardPen,
	DoorClosed,
	PencilLine,
	Settings2,
} from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { useState } from "react";
import { EmptyState } from "@/components/empty-state";
import { formatEventSchedule } from "@/components/event-feedback";
import { AppBarAction, Fab, Page } from "@/components/native/page";
import { cn } from "@/lib/utils";
import { queryErrorMessage } from "@/utils/request-error";
import { getPersonalTrpc } from "@/utils/trpc";
import {
	CleanDormError,
	CleanDormLoading,
	PeriodBadge,
	periodStatusLabel,
} from "./presentation";

type RoomRow = {
	floorId: string;
	floorLabel: string;
	roomId: string | null;
	roomLabel: string | null;
	inspectionStatus?: "NONE" | "DRAFT" | "FINALIZED";
};

const roomStatus = {
	NONE: {
		label: "Belum diperiksa",
		icon: CircleDashed,
		tile: "bg-surface hover:bg-[var(--primary-tint)]",
		badge: "text-muted-foreground",
	},
	DRAFT: {
		label: "Draf",
		icon: PencilLine,
		tile: "bg-[var(--warning-tint)]",
		badge: "text-warning",
	},
	FINALIZED: {
		label: "Terkirim",
		icon: CircleCheck,
		tile: "bg-[var(--success-tint)]",
		badge: "text-success",
	},
} as const;

function groupByFloor(rows: RoomRow[]) {
	const floors = new Map<string, { label: string; rooms: RoomRow[] }>();
	for (const row of rows) {
		const floor = floors.get(row.floorId);
		if (floor) floor.rooms.push(row);
		else floors.set(row.floorId, { label: row.floorLabel, rooms: [row] });
	}
	return Array.from(floors, ([id, floor]) => ({ id, ...floor }));
}

/** Rooms as tappable tiles; each opens the inspection for the selected period. */
function RoomTiles({ rows, periodId }: { rows: RoomRow[]; periodId?: string }) {
	return (
		<div className="space-y-5">
			{groupByFloor(rows).map((floor) => {
				const rooms = floor.rooms.filter((room) => room.roomId);
				return (
					<section key={floor.id} aria-labelledby={`floor-${floor.id}`}>
						<h3
							id={`floor-${floor.id}`}
							className="mb-2 font-semibold text-muted-foreground text-xs uppercase tracking-wide"
						>
							{floor.label}
						</h3>
						{rooms.length ? (
							<ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
								{rooms.map((room) => {
									const status = roomStatus[room.inspectionStatus ?? "NONE"];
									const Icon = status.icon;
									const body = (
										<>
											<span className="flex items-center gap-2 font-semibold text-foreground text-sm">
												<DoorClosed
													aria-hidden="true"
													className="size-4 shrink-0 text-[var(--primary-text)]"
												/>
												<span className="truncate">{room.roomLabel}</span>
											</span>
											{periodId && (
												<span
													className={cn(
														"flex items-center gap-1 font-medium text-xs",
														status.badge,
													)}
												>
													<Icon aria-hidden="true" className="size-3.5" />
													{status.label}
												</span>
											)}
										</>
									);
									return (
										<li key={room.roomId}>
											{periodId ? (
												<Link
													href={
														`/kebersihan-kamar/inspeksi/${periodId}/${room.roomId}` as Route
													}
													aria-label={`Buka inspeksi ${room.roomLabel}, ${status.label}`}
													className={cn(
														"focus-ring flex min-h-16 flex-col justify-center gap-1 rounded-xl border border-border px-3 py-2.5 transition-colors active:scale-[0.98]",
														status.tile,
													)}
												>
													{body}
												</Link>
											) : (
												<div className="flex min-h-12 flex-col justify-center gap-1 rounded-xl border border-border bg-surface-subtle px-3 py-2">
													{body}
												</div>
											)}
										</li>
									);
								})}
							</ul>
						) : (
							<p className="text-muted-foreground text-sm">
								Belum ada kamar di lantai ini.
							</p>
						)}
					</section>
				);
			})}
		</div>
	);
}

export function CleanDormWorkspace({
	userId,
	initialPeriodId = "",
}: {
	userId: string;
	initialPeriodId?: string;
}) {
	const api = getPersonalTrpc(userId).cleanDorm;
	const options = { meta: { errorHandledLocally: true } };
	const workspace = useQuery({ ...api.workspace.queryOptions(), ...options });
	const [periodId, setPeriodId] = useState(initialPeriodId);
	const buildingId = workspace.data?.building?.id ?? "";
	const defaultPeriodId =
		workspace.data?.periods.find((period) => period.status === "OPEN")?.id ??
		"";
	const activePeriodId = periodId || defaultPeriodId;
	const selectedPeriod = workspace.data?.periods.find(
		(period) => period.id === activePeriodId,
	);
	const targets = useQuery({
		...api.periodTargets.queryOptions(
			buildingId && selectedPeriod
				? { buildingId, periodId: selectedPeriod.id }
				: skipToken,
		),
		...options,
	});
	const targetRooms = targets.data?.targets ?? [];
	// Primary action: continue a draft first, otherwise the next unchecked room.
	const nextRoom =
		targetRooms.find((t) => t.inspectionStatus === "DRAFT") ??
		targetRooms.find((t) => t.inspectionStatus !== "FINALIZED");
	const progress =
		targets.data && targets.data.targetCount > 0
			? Math.round(
					(targets.data.inspectedCount / targets.data.targetCount) * 100,
				)
			: 0;

	const subtitle = workspace.data
		? `${workspace.data.building?.name ?? "Gedung"} · ${workspace.data.inspector.name}`
		: "Laporan mingguan kebersihan kamar gedung penempatan Anda";

	return (
		<Page
			title="Kebersihan Kamar"
			subtitle={subtitle}
			actions={
				!workspace.isError && workspace.data?.canManage ? (
					<AppBarAction
						label="Kelola periode"
						href="/kebersihan-kamar/periode"
						icon={<Settings2 aria-hidden="true" />}
					/>
				) : undefined
			}
			fab={
				selectedPeriod && nextRoom ? (
					<Fab
						href={
							`/kebersihan-kamar/inspeksi/${selectedPeriod.id}/${nextRoom.roomId}` as Route
						}
						icon={<ClipboardPen aria-hidden="true" />}
						label={
							nextRoom.inspectionStatus === "DRAFT"
								? "Lanjutkan inspeksi"
								: "Catat inspeksi"
						}
					/>
				) : undefined
			}
		>
			<div className="grid w-full min-w-0 grid-cols-[minmax(0,1fr)] gap-4">
				{workspace.isPending && (
					<CleanDormLoading label="Memuat data gedung…" />
				)}
				{workspace.isError && (
					<CleanDormError
						message={queryErrorMessage(workspace.error)}
						busy={workspace.isFetching}
						retry={() => workspace.refetch()}
					/>
				)}
				{!workspace.isError && workspace.data && (
					<>
						<section
							aria-labelledby="clean-dorm-period-title"
							className="grid gap-4 rounded-xl bg-surface p-4 shadow-[var(--elevation-card)] sm:p-5"
						>
							<div className="flex flex-wrap items-start justify-between gap-3">
								<div className="min-w-0 space-y-1">
									<h2
										id="clean-dorm-period-title"
										className="font-semibold text-base text-foreground"
									>
										Periode inspeksi
									</h2>
									{selectedPeriod && (
										<div className="flex flex-wrap items-center gap-x-2 gap-y-1">
											<PeriodBadge status={selectedPeriod.status} />
											<span className="text-muted-foreground text-xs">
												{formatEventSchedule(
													selectedPeriod.startsAt,
													selectedPeriod.endsAt,
												)}
											</span>
										</div>
									)}
								</div>
								{workspace.data.periods.length > 0 && (
									<div className="w-full sm:w-72">
										<label htmlFor="clean-dorm-period" className="sr-only">
											Pilih periode
										</label>
										<Select
											id="clean-dorm-period"
											className="min-w-0 truncate"
											value={selectedPeriod?.id ?? ""}
											onChange={(event) => setPeriodId(event.target.value)}
										>
											<option value="">Pilih periode</option>
											{workspace.data.periods.map((period) => (
												<option key={period.id} value={period.id}>
													{period.name} · {periodStatusLabel(period.status)}
												</option>
											))}
										</Select>
									</div>
								)}
							</div>

							{workspace.data.periods.length === 0 && (
								<EmptyState
									compact
									variant="calendar"
									title="Belum ada periode untuk gedung ini."
									description="Pengelola kebersihan akan membuka periode inspeksi."
								/>
							)}

							{selectedPeriod && targets.isPending && (
								<CleanDormLoading label="Memuat cakupan kamar…" />
							)}
							{selectedPeriod && targets.isError && (
								<CleanDormError
									message={queryErrorMessage(targets.error)}
									busy={targets.isFetching}
									retry={() => targets.refetch()}
								/>
							)}
							{selectedPeriod && !targets.isError && targets.data && (
								<div className="grid gap-2 rounded-xl bg-[var(--primary-tint)] p-3.5">
									<div className="flex items-end justify-between gap-3">
										<p role="status" className="text-foreground text-sm">
											<span className="font-bold text-2xl tabular-nums">
												{targets.data.inspectedCount}
											</span>
											<span className="text-muted-foreground">
												{" "}
												/ {targets.data.targetCount} kamar diperiksa
											</span>
										</p>
										<span className="font-semibold text-[var(--primary-text)] text-sm tabular-nums">
											{progress}%
										</span>
									</div>
									<div
										className="h-2 overflow-hidden rounded-full bg-surface"
										aria-hidden="true"
									>
										<div
											className="h-full rounded-full bg-primary transition-[width]"
											style={{ width: `${progress}%` }}
										/>
									</div>
									<p className="flex flex-wrap gap-x-3 gap-y-1 text-xs">
										<span className="font-semibold text-success">
											{targets.data.finalizedCount} terkirim
										</span>
										<span className="font-semibold text-warning">
											{targets.data.draftCount} draf
										</span>
										<span className="text-muted-foreground">
											{targets.data.remainingCount} tersisa
										</span>
									</p>
								</div>
							)}
						</section>

						<section
							aria-labelledby="clean-dorm-rooms-title"
							className="grid gap-4 rounded-xl bg-surface p-4 shadow-[var(--elevation-card)] sm:p-5"
						>
							<div className="flex items-baseline justify-between gap-3">
								<h2
									id="clean-dorm-rooms-title"
									className="font-semibold text-base text-foreground"
								>
									{selectedPeriod && targets.data
										? "Kamar periode ini"
										: `Kamar ${workspace.data.building?.name ?? "gedung"}`}
								</h2>
								{selectedPeriod && targets.data && (
									<span className="text-muted-foreground text-xs">
										Ketuk kamar untuk mencatat
									</span>
								)}
							</div>
							{selectedPeriod && targets.data ? (
								targetRooms.length ? (
									<RoomTiles rows={targetRooms} periodId={selectedPeriod.id} />
								) : (
									<EmptyState
										compact
										title="Belum ada kamar dalam cakupan periode ini."
									/>
								)
							) : workspace.data.inventory.length ? (
								<RoomTiles rows={workspace.data.inventory} />
							) : (
								<EmptyState
									compact
									title="Daftar lantai dan kamar belum tersedia."
								/>
							)}
						</section>
					</>
				)}
			</div>
		</Page>
	);
}
