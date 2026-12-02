"use client";

import { buttonVariants } from "@resora/ui/components/button";
import { Select } from "@resora/ui/components/select";
import { skipToken, useQuery } from "@tanstack/react-query";
import {
	ArrowRight,
	Building2,
	CalendarDays,
	Settings2,
	UserCheck,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { EmptyState } from "@/components/empty-state";
import { formatEventSchedule } from "@/components/event-feedback";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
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

function RoomFloors({
	rows,
	periodId,
}: {
	rows: RoomRow[];
	periodId?: string;
}) {
	const floors = new Map<string, RoomRow[]>();
	for (const row of rows) {
		const floor = floors.get(row.floorId);
		if (floor) floor.push(row);
		else floors.set(row.floorId, [row]);
	}

	return (
		<ul className="divide-y divide-border">
			{Array.from(floors, ([id, [first, ...rest]]) => (
				<li key={id} className="space-y-2 py-3 first:pt-0 last:pb-0">
					<h3 className="wrap-break-word font-semibold text-sm">
						{first?.floorLabel}
					</h3>
					{first?.roomId ? (
						<ul className="flex flex-wrap gap-2">
							{[first, ...rest].map((room) => (
								<li
									key={room.roomId}
									className={cn(
										"wrap-break-word min-w-0 max-w-full rounded-lg border px-2.5 py-1 text-sm",
										room.inspectionStatus === "FINALIZED"
											? "border-success/30 bg-success-tint"
											: room.inspectionStatus === "DRAFT"
												? "border-warning/30 bg-warning-tint"
												: "border-border bg-surface-subtle",
									)}
								>
									{periodId && room.roomId ? (
										<Link
											href={`/kebersihan-kamar/inspeksi/${periodId}/${room.roomId}`}
											className="focus-ring inline-flex min-h-11 max-w-full items-center gap-1.5 rounded-md px-2 font-semibold text-link underline-offset-4 hover:underline"
											aria-label={`Buka inspeksi ${room.roomLabel}`}
										>
											<span>{room.roomLabel}</span>
											{room.inspectionStatus === "FINALIZED" && (
												<span className="rounded bg-success/15 px-1.5 py-0.5 font-semibold text-[10px] text-success">
													Terkirim
												</span>
											)}
											{room.inspectionStatus === "DRAFT" && (
												<span className="rounded bg-warning/15 px-1.5 py-0.5 font-semibold text-[10px] text-warning">
													Draf
												</span>
											)}
										</Link>
									) : (
										room.roomLabel
									)}
								</li>
							))}
						</ul>
					) : (
						<p className="text-muted-foreground text-sm">
							Belum ada kamar di lantai ini.
						</p>
					)}
				</li>
			))}
		</ul>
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
	const [selectedRoomId, setSelectedRoomId] = useState("");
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
	const quickRoomId = targetRooms.some((t) => t.roomId === selectedRoomId)
		? selectedRoomId
		: (targetRooms[0]?.roomId ?? "");

	return (
		<section className="resora-page min-w-0 space-y-6">
			<header className="flex flex-wrap items-center justify-between gap-4">
				<div className="space-y-1">
					<h1 className="font-bold text-2xl tracking-tight">
						Kebersihan Kamar
					</h1>
					<p className="text-muted-foreground text-sm">
						Catat laporan mingguan kebersihan kamar untuk gedung penempatan
						Anda.
					</p>
				</div>
				{!workspace.isError && workspace.data?.canManage && (
					<Link
						href="/kebersihan-kamar/periode"
						data-slot="button"
						className={cn(
							buttonVariants(),
							"focus-ring min-h-11 w-full px-4 font-semibold sm:w-auto",
						)}
					>
						<Settings2 aria-hidden="true" className="size-4" />
						Kelola periode
					</Link>
				)}
			</header>
			{workspace.isPending && <CleanDormLoading label="Memuat data gedung…" />}
			{workspace.isError && (
				<CleanDormError
					message={queryErrorMessage(workspace.error)}
					busy={workspace.isFetching}
					retry={() => workspace.refetch()}
				/>
			)}
			{!workspace.isError && workspace.data && (
				<>
					<div className="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-xl border border-border bg-surface px-4 py-3 text-sm shadow-2xs">
						<div className="flex items-center gap-2">
							<UserCheck
								aria-hidden="true"
								className="size-4 shrink-0 text-link"
							/>
							<span className="text-muted-foreground">Senior Resident:</span>
							<span className="font-semibold text-foreground">
								{workspace.data.inspector.name}
							</span>
						</div>
						<div className="flex items-center gap-2">
							<Building2
								aria-hidden="true"
								className="size-4 shrink-0 text-link"
							/>
							<span className="text-muted-foreground">Asal Gedung:</span>
							<span className="font-semibold text-foreground">
								{workspace.data.building?.name ?? "Gedung"}
							</span>
						</div>
					</div>
					<div className="grid min-w-0 items-start gap-6 xl:grid-cols-2">
						<Card className="resora-panel min-w-0">
							<CardHeader className="flex items-center gap-3 border-border border-b pb-5">
								<Building2
									aria-hidden="true"
									className="size-5 shrink-0 text-link"
								/>
								<h2 className="wrap-break-word min-w-0">
									{workspace.data.building?.name ?? "Gedung"}
								</h2>
							</CardHeader>
							<CardContent>
								{workspace.data.inventory.length ? (
									<RoomFloors rows={workspace.data.inventory} />
								) : (
									<EmptyState
										compact
										title="Daftar lantai dan kamar belum tersedia."
									/>
								)}
							</CardContent>
						</Card>
						<Card className="resora-panel min-w-0">
							<CardHeader className="flex items-center gap-3 border-border border-b pb-5">
								<CalendarDays
									aria-hidden="true"
									className="size-5 shrink-0 text-link"
								/>
								<h2>Pencatatan periode inspeksi</h2>
							</CardHeader>
							<CardContent className="space-y-4">
								{workspace.data.periods.length === 0 ? (
									<EmptyState
										compact
										variant="calendar"
										title="Belum ada periode untuk gedung ini."
									/>
								) : (
									<label
										htmlFor="clean-dorm-period"
										className="grid gap-2 font-medium text-sm"
									>
										Pilih periode
										<Select
											id="clean-dorm-period"
											className="min-w-0 truncate"
											value={selectedPeriod?.id ?? ""}
											onChange={(event) => {
												setPeriodId(event.target.value);
												setSelectedRoomId("");
											}}
										>
											<option value="">Pilih periode</option>
											{workspace.data.periods.map((period) => (
												<option key={period.id} value={period.id}>
													{period.name} · {periodStatusLabel(period.status)}
												</option>
											))}
										</Select>
									</label>
								)}
								{selectedPeriod && (
									<>
										<div className="flex flex-wrap items-center gap-x-3 gap-y-2">
											<PeriodBadge status={selectedPeriod.status} />
											<p className="text-muted-foreground text-sm">
												{formatEventSchedule(
													selectedPeriod.startsAt,
													selectedPeriod.endsAt,
												)}
											</p>
										</div>
										{targets.isPending && (
											<CleanDormLoading label="Memuat cakupan kamar…" />
										)}
										{targets.isError && (
											<CleanDormError
												message={queryErrorMessage(targets.error)}
												busy={targets.isFetching}
												retry={() => targets.refetch()}
											/>
										)}
										{!targets.isError && targets.data && (
											<div className="space-y-4 border-border border-t pt-4">
												{targetRooms.length > 0 && (
													<div className="grid gap-2 rounded-xl border border-border bg-surface-subtle p-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
														<label
															htmlFor="clean-dorm-quick-room"
															className="grid min-w-0 gap-1.5 font-medium text-sm"
														>
															Nomor kamar penghuni
															<Select
																id="clean-dorm-quick-room"
																value={quickRoomId}
																onChange={(event) =>
																	setSelectedRoomId(event.target.value)
																}
															>
																{targetRooms.map((target) => (
																	<option
																		key={target.roomId}
																		value={target.roomId}
																	>
																		{target.floorLabel} · {target.roomLabel}
																		{target.inspectionStatus === "FINALIZED"
																			? " (Terkirim)"
																			: target.inspectionStatus === "DRAFT"
																				? " (Draf)"
																				: ""}
																	</option>
																))}
															</Select>
														</label>
														{quickRoomId && (
															<Link
																href={`/kebersihan-kamar/inspeksi/${selectedPeriod.id}/${quickRoomId}`}
																data-slot="button"
																className={cn(
																	buttonVariants(),
																	"focus-ring min-h-11 gap-2 px-4 font-semibold",
																)}
															>
																<span>Catat inspeksi</span>
																<ArrowRight
																	aria-hidden="true"
																	className="size-4"
																/>
															</Link>
														)}
													</div>
												)}
												<div className="space-y-2">
													<div className="flex flex-wrap items-center justify-between gap-2">
														<p role="status" className="font-semibold text-sm">
															{targets.data.inspectedCount} /{" "}
															{targets.data.targetCount} kamar diperiksa
														</p>
														<div className="flex flex-wrap items-center gap-1.5 text-xs">
															<span className="rounded-md bg-success-tint px-2 py-0.5 font-semibold text-success">
																{targets.data.finalizedCount} terkirim
															</span>
															<span className="rounded-md bg-warning-tint px-2 py-0.5 font-semibold text-warning">
																{targets.data.draftCount} draf
															</span>
															<span className="rounded-md bg-surface-subtle px-2 py-0.5 font-medium text-muted-foreground">
																{targets.data.remainingCount} tersisa
															</span>
														</div>
													</div>
													<div
														className="h-2 overflow-hidden rounded-full bg-surface-subtle"
														aria-hidden="true"
													>
														<div
															className="h-full rounded-full bg-primary transition-all"
															style={{
																width: `${targets.data.targetCount > 0 ? Math.round((targets.data.inspectedCount / targets.data.targetCount) * 100) : 0}%`,
															}}
														/>
													</div>
												</div>
												<RoomFloors
													rows={targets.data.targets}
													periodId={selectedPeriod.id}
												/>
											</div>
										)}
									</>
								)}
							</CardContent>
						</Card>
					</div>
				</>
			)}
		</section>
	);
}
