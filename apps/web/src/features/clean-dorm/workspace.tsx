"use client";

import { BottomSheet } from "@resora/ui/components/bottom-sheet";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "@resora/ui/components/dropdown-menu";
import { Input } from "@resora/ui/components/input";
import { Select } from "@resora/ui/components/select";
import { Switch } from "@resora/ui/components/switch";
import {
	skipToken,
	useMutation,
	useQuery,
	useQueryClient,
} from "@tanstack/react-query";
import {
	ChevronDown,
	CircleCheck,
	CircleDashed,
	DoorClosed,
	MoreVertical,
	PencilLine,
	Plus,
	Settings2,
	SlidersHorizontal,
} from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { EmptyState } from "@/components/empty-state";
import { formatEventSchedule } from "@/components/event-feedback";
import { AppBarAction, Page } from "@/components/native/page";
import { Button } from "@/components/ui/button";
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
	isActive?: boolean | null;
	inactiveReason?: string | null;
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
function RoomTiles({
	rows,
	periodId,
	onToggleRoom,
	onRequestDeactivate,
}: {
	rows: RoomRow[];
	periodId?: string;
	onToggleRoom?: (roomId: string, nextActive: boolean, reason?: string) => void;
	onRequestDeactivate?: (room: {
		roomId: string;
		roomLabel: string;
		reason?: string;
	}) => void;
}) {
	return (
		<div className="space-y-2">
			{groupByFloor(rows).map((floor) => {
				const rooms = floor.rooms.filter(
					(room): room is RoomRow & { roomId: string } => Boolean(room.roomId),
				);
				const sent = rooms.filter(
					(room) => room.inspectionStatus === "FINALIZED",
				).length;
				const drafts = rooms.filter(
					(room) => room.inspectionStatus === "DRAFT",
				).length;
				const inactive = rooms.filter((room) => room.isActive === false).length;
				return (
					<details
						key={floor.id}
						className="group overflow-hidden rounded-xl border border-border bg-surface"
					>
						<summary
							id={`floor-${floor.id}`}
							className="focus-ring flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-3 py-2.5 transition-colors hover:bg-surface-subtle [&::-webkit-details-marker]:hidden"
						>
							<span className="min-w-0">
								<span className="block truncate text-foreground text-label uppercase tracking-wide">
									{floor.label}
								</span>
								<span className="flex flex-wrap items-center gap-x-2 text-caption text-muted-foreground">
									{periodId ? (
										<>
											<span className="tabular-nums">
												{sent}/{rooms.length - inactive} kamar terkirim
											</span>
											{drafts > 0 && (
												<span className="font-medium text-warning">
													{drafts} draf
												</span>
											)}
										</>
									) : (
										<span className="tabular-nums">{rooms.length} kamar</span>
									)}
									{inactive > 0 && <span>{inactive} nonaktif</span>}
								</span>
							</span>
							<ChevronDown
								aria-hidden="true"
								className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-180"
							/>
						</summary>
						<div className="border-border border-t p-3">
							{rooms.length ? (
								<ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
									{rooms.map((room) => {
										const active = room.isActive !== false;
										const status = roomStatus[room.inspectionStatus ?? "NONE"];
										const Icon = status.icon;
										const body = (
											<>
												<span className="flex items-center gap-2 text-foreground text-label">
													<DoorClosed
														aria-hidden="true"
														className={cn(
															"size-4 shrink-0",
															active
																? "text-[var(--primary-text)]"
																: "text-muted-foreground",
														)}
													/>
													<span className="truncate">{room.roomLabel}</span>
												</span>
												{!active ? (
													<span
														title={`Nonaktif: ${room.inactiveReason || "Staf"}`}
														className="inline-flex w-fit max-w-full items-center truncate rounded-md bg-muted px-1.5 py-0.5 font-medium text-[11px] text-muted-foreground"
													>
														Nonaktif · {room.inactiveReason || "Staf"}
													</span>
												) : (
													periodId && (
														<span
															className={cn(
																"flex items-center gap-1 text-caption",
																status.badge,
															)}
														>
															<Icon aria-hidden="true" className="size-3.5" />
															{status.label}
														</span>
													)
												)}
											</>
										);
										return (
											<li key={room.roomId} className="relative">
												{periodId && active ? (
													<Link
														href={
															`/kebersihan-kamar/inspeksi/${periodId}/${room.roomId}` as Route
														}
														aria-label={`Buka inspeksi ${room.roomLabel}, ${status.label}`}
														className={cn(
															"focus-ring flex min-h-16 flex-col justify-center gap-1 rounded-xl border border-border px-3 py-2.5 transition-colors active:scale-[0.98]",
															onToggleRoom && "pr-9",
															status.tile,
														)}
													>
														{body}
													</Link>
												) : (
													<div
														className={cn(
															"flex h-full min-h-14 flex-col justify-center gap-1 rounded-xl border px-3 py-2",
															active
																? "border-border bg-surface-subtle"
																: "border-border/80 border-dashed bg-muted/40 opacity-85",
															onToggleRoom && "pr-9",
														)}
													>
														{body}
													</div>
												)}
												{onToggleRoom && (
													<div className="absolute top-1/2 right-1.5 -translate-y-1/2">
														<DropdownMenu>
															<DropdownMenuTrigger
																aria-label={`Opsi kamar ${room.roomLabel}`}
																className="focus-ring relative flex size-7 items-center justify-center rounded-lg text-muted-foreground after:absolute after:-inset-x-2 after:-inset-y-1.5 after:content-[''] hover:bg-surface-hover hover:text-foreground"
															>
																<MoreVertical
																	className="size-4"
																	aria-hidden="true"
																/>
															</DropdownMenuTrigger>
															<DropdownMenuContent align="end">
																{active ? (
																	<DropdownMenuItem
																		onClick={() =>
																			onRequestDeactivate?.({
																				roomId: room.roomId,
																				roomLabel: room.roomLabel ?? "",
																			})
																		}
																	>
																		Nonaktifkan kamar
																	</DropdownMenuItem>
																) : (
																	<>
																		<DropdownMenuItem
																			onClick={() =>
																				onToggleRoom(room.roomId, true)
																			}
																		>
																			Aktifkan kembali
																		</DropdownMenuItem>
																		<DropdownMenuItem
																			onClick={() =>
																				onRequestDeactivate?.({
																					roomId: room.roomId,
																					roomLabel: room.roomLabel ?? "",
																					reason: room.inactiveReason || "Staf",
																				})
																			}
																		>
																			Ubah alasan nonaktif...
																		</DropdownMenuItem>
																	</>
																)}
															</DropdownMenuContent>
														</DropdownMenu>
													</div>
												)}
											</li>
										);
									})}
								</ul>
							) : (
								<p className="text-body text-muted-foreground">
									Belum ada kamar di lantai ini.
								</p>
							)}
						</div>
					</details>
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
	const queryClient = useQueryClient();
	const options = { meta: { errorHandledLocally: true } };
	const workspace = useQuery({ ...api.workspace.queryOptions(), ...options });
	const [periodId, setPeriodId] = useState(initialPeriodId);
	const [showInactive, setShowInactive] = useState(true);
	const [roomsSheetOpen, setRoomsSheetOpen] = useState(false);
	const [newFloorId, setNewFloorId] = useState("");
	const [newRoomLabel, setNewRoomLabel] = useState("");
	const [editingRoom, setEditingRoom] = useState<{
		id: string;
		label: string;
	} | null>(null);
	const [deactivateTarget, setDeactivateTarget] = useState<{
		roomId: string;
		roomLabel: string;
		reason: string;
	} | null>(null);

	const refreshRooms = () =>
		queryClient.invalidateQueries({ queryKey: api.pathKey() });
	const initDefaults = useMutation({
		...api.initDefaultRooms.mutationOptions(),
		onSuccess: () => {
			toast.success("Kamar default (4 lantai) berhasil dibuat.");
			return refreshRooms();
		},
		onError: (err) => toast.error(queryErrorMessage(err)),
	});
	const createRoom = useMutation({
		...api.createRoom.mutationOptions(),
		onSuccess: () => {
			toast.success("Kamar berhasil ditambahkan.");
			setNewRoomLabel("");
			return refreshRooms();
		},
		onError: (err) => toast.error(queryErrorMessage(err)),
	});
	const updateRoom = useMutation({
		...api.updateRoom.mutationOptions(),
		onMutate: async (vars) => {
			const wsKey = api.workspace.queryKey();
			await queryClient.cancelQueries({ queryKey: wsKey });
			const previous = queryClient.getQueryData(wsKey);
			if (vars.isActive !== undefined || vars.label !== undefined) {
				queryClient.setQueryData(wsKey, (old) => {
					if (!old) return old;
					return {
						...old,
						inventory: old.inventory.map((row) =>
							row.roomId === vars.roomId
								? {
										...row,
										...(vars.isActive !== undefined
											? {
													isActive: vars.isActive,
													inactiveReason: vars.isActive
														? null
														: (vars.inactiveReason ?? "Staf"),
												}
											: {}),
										...(vars.label !== undefined
											? { roomLabel: vars.label }
											: {}),
									}
								: row,
						),
					};
				});
			}
			return { previous };
		},
		onSuccess: (_data, vars) => {
			setEditingRoom(null);
			if (vars.isActive === false) toast.success("Kamar dinonaktifkan.");
			else if (vars.isActive === true) toast.success("Kamar diaktifkan.");
			else toast.success("Nama kamar diperbarui.");
		},
		onError: (err, _vars, context) => {
			if (context?.previous !== undefined) {
				queryClient.setQueryData(api.workspace.queryKey(), context.previous);
			}
			toast.error(queryErrorMessage(err));
		},
		onSettled: () => refreshRooms(),
	});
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
	const progress =
		targets.data && targets.data.targetCount > 0
			? Math.round(
					(targets.data.inspectedCount / targets.data.targetCount) * 100,
				)
			: 0;

	const inactiveRooms =
		workspace.data?.inventory.filter((r) => r.roomId && r.isActive === false) ??
		[];
	// Inactive rooms sit inside their own floor (after its active rooms) so each
	// floor appears once; they are out of the period scope and not tappable.
	const periodRows: RoomRow[] = (() => {
		if (!showInactive || inactiveRooms.length === 0) return targetRooms;
		const floorOrder = new Map<string, number>();
		for (const row of workspace.data?.inventory ?? []) {
			if (!floorOrder.has(row.floorId))
				floorOrder.set(row.floorId, floorOrder.size);
		}
		// A room can be both in the period scope and now inactive: list it once.
		const inScope = new Set<string | null>(
			targetRooms.map((row) => row.roomId),
		);
		const merged: RoomRow[] = [
			...targetRooms,
			...inactiveRooms.filter((row) => !inScope.has(row.roomId)),
		];
		const position = new Map(merged.map((row, index) => [row, index]));
		return merged.sort(
			(a, b) =>
				(floorOrder.get(a.floorId) ?? 0) - (floorOrder.get(b.floorId) ?? 0) ||
				(position.get(a) ?? 0) - (position.get(b) ?? 0),
		);
	})();
	const activeRoomCount =
		(workspace.data?.inventory.filter((r) => Boolean(r.roomId)).length ?? 0) -
		inactiveRooms.length;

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
							className="n-panel"
						>
							{/* Title, picker, then the chosen period's status and schedule —
							    one column so long period names never push the page wide. */}
							<div className="grid min-w-0 gap-2">
								<h2
									id="clean-dorm-period-title"
									className="text-foreground text-label"
								>
									Periode inspeksi
								</h2>
								{workspace.data.periods.length > 0 && (
									<Select
										id="clean-dorm-period"
										aria-labelledby="clean-dorm-period-title"
										className="sm:max-w-md"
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
								)}
								{selectedPeriod && (
									<div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
										<PeriodBadge status={selectedPeriod.status} />
										<span className="min-w-0 font-normal text-caption text-muted-foreground">
											{formatEventSchedule(
												selectedPeriod.startsAt,
												selectedPeriod.endsAt,
											)}
										</span>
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
								<div className="grid gap-2 rounded-2xl bg-[var(--primary-tint)] p-4">
									<div className="flex items-end justify-between gap-3">
										<p role="status" className="text-body text-foreground">
											<span className="text-metric tabular-nums">
												{targets.data.inspectedCount}
											</span>
											<span className="text-muted-foreground">
												{" "}
												/ {targets.data.targetCount} kamar diperiksa
											</span>
										</p>
										<span className="text-[var(--primary-text)] text-subtitle tabular-nums">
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
									<p className="flex flex-wrap gap-x-3 gap-y-1 font-normal text-caption">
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
							className="n-panel"
						>
							<div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
								<div>
									<h2
										id="clean-dorm-rooms-title"
										className="text-foreground text-subtitle"
									>
										{selectedPeriod && targets.data
											? "Kamar periode ini"
											: `Kamar ${workspace.data.building?.name ?? "gedung"}`}
									</h2>
									<p className="text-caption text-muted-foreground">
										{selectedPeriod && targets.data
											? "Ketuk kamar untuk mencatat hasil inspeksi"
											: inactiveRooms.length > 0
												? `${activeRoomCount} aktif · ${inactiveRooms.length} nonaktif (dikecualikan dari periode baru)`
												: `${activeRoomCount} kamar aktif`}
									</p>
								</div>
								<div className="flex items-center justify-between gap-2 sm:justify-end">
									{inactiveRooms.length > 0 ? (
										<label
											htmlFor="show-inactive-rooms"
											className="inline-flex h-8 min-w-0 cursor-pointer select-none items-center gap-2 rounded-full border border-border-control bg-surface px-3 font-medium text-label text-muted-foreground transition-colors hover:bg-surface-subtle hover:text-foreground"
										>
											<span className="truncate">
												Tampilkan nonaktif ({inactiveRooms.length})
											</span>
											<Switch
												id="show-inactive-rooms"
												checked={showInactive}
												onCheckedChange={setShowInactive}
												aria-label="Tampilkan kamar nonaktif"
												className="h-4 w-7 shrink-0 border-0 p-0.5 [&_[data-slot=switch-thumb]]:size-3 [&_[data-slot=switch-thumb]]:shadow-xs [&_[data-slot=switch-thumb]]:data-checked:translate-x-3"
											/>
										</label>
									) : (
										<span className="sm:hidden" />
									)}
									<Button
										type="button"
										size="sm"
										variant="outline"
										aria-label="Kelola kamar"
										title="Kelola kamar"
										className="size-8 shrink-0 px-0 sm:w-auto sm:px-3.5"
										onClick={() => setRoomsSheetOpen(true)}
									>
										<SlidersHorizontal
											className="size-3.5 shrink-0"
											aria-hidden="true"
										/>
										<span className="sr-only sm:not-sr-only">Kelola kamar</span>
									</Button>
								</div>
							</div>
							{selectedPeriod && targets.data ? (
								<div className="space-y-6">
									{periodRows.length ? (
										<RoomTiles
											rows={periodRows}
											periodId={selectedPeriod.id}
											onToggleRoom={(roomId, nextActive, inactiveReason) =>
												updateRoom.mutate({
													roomId,
													isActive: nextActive,
													...(nextActive ? {} : { inactiveReason }),
												})
											}
											onRequestDeactivate={(room) =>
												setDeactivateTarget({
													roomId: room.roomId,
													roomLabel: room.roomLabel,
													reason: room.reason ?? "Staf",
												})
											}
										/>
									) : (
										<EmptyState
											compact
											title="Belum ada kamar dalam cakupan periode ini."
										/>
									)}
								</div>
							) : workspace.data.inventory.filter(
									(r) => showInactive || r.isActive !== false,
								).length ? (
								<RoomTiles
									rows={workspace.data.inventory.filter(
										(r) => showInactive || r.isActive !== false,
									)}
									onToggleRoom={(roomId, nextActive, inactiveReason) =>
										updateRoom.mutate({
											roomId,
											isActive: nextActive,
											...(nextActive ? {} : { inactiveReason }),
										})
									}
									onRequestDeactivate={(room) =>
										setDeactivateTarget({
											roomId: room.roomId,
											roomLabel: room.roomLabel,
											reason: room.reason ?? "Staf",
										})
									}
								/>
							) : (
								<EmptyState
									compact
									title="Daftar lantai dan kamar aktif belum tersedia."
									description="Klik Kelola kamar untuk generate default 4 lantai atau tambah kamar."
								/>
							)}
						</section>

						<BottomSheet
							open={roomsSheetOpen}
							onOpenChange={setRoomsSheetOpen}
							title={`Kelola Kamar · ${workspace.data.building?.name ?? "Gedung"}`}
							description="Untuk menonaktifkan kamar staf, gunakan menu titik tiga (⋮) langsung pada kartu kamar."
						>
							<div className="space-y-4">
								<div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border p-3">
									<div className="text-caption text-muted-foreground">
										Default: 4 lantai (Lt 1: 101–122, Lt 2–4: 201–424)
									</div>
									<Button
										type="button"
										size="sm"
										variant="outline"
										loading={initDefaults.isPending}
										onClick={() => initDefaults.mutate()}
									>
										Generate Default 4 Lantai
									</Button>
								</div>

								{groupByFloor(workspace.data.inventory).length > 0 && (
									<div className="flex flex-col gap-2 rounded-xl border border-border p-3 sm:flex-row">
										<Select
											aria-label="Pilih lantai"
											value={
												newFloorId ||
												groupByFloor(workspace.data.inventory)[0]?.id ||
												""
											}
											onChange={(e) => setNewFloorId(e.target.value)}
										>
											{groupByFloor(workspace.data.inventory).map((f) => (
												<option key={f.id} value={f.id}>
													{f.label}
												</option>
											))}
										</Select>
										<Input
											aria-label="Nama atau nomor kamar baru"
											placeholder="Contoh: 123 atau 205A"
											value={newRoomLabel}
											onChange={(e) => setNewRoomLabel(e.target.value)}
										/>
										<Button
											type="button"
											size="sm"
											loading={createRoom.isPending}
											disabled={!newRoomLabel.trim() || createRoom.isPending}
											leftIcon={<Plus className="size-4" aria-hidden="true" />}
											onClick={() => {
												const floorId =
													newFloorId ||
													groupByFloor(workspace.data.inventory)[0]?.id;
												if (!floorId || !newRoomLabel.trim()) return;
												createRoom.mutate({
													floorId,
													label: newRoomLabel.trim(),
												});
											}}
										>
											Tambah
										</Button>
									</div>
								)}

								<div className="space-y-4">
									{groupByFloor(workspace.data.inventory).map((floor) => {
										const rooms = floor.rooms.filter(
											(r): r is RoomRow & { roomId: string } =>
												Boolean(r.roomId),
										);
										return (
											<details
												key={floor.id}
												className="group overflow-hidden rounded-xl border border-border"
											>
												<summary className="focus-ring flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 px-3 py-2 transition-colors hover:bg-surface-subtle [&::-webkit-details-marker]:hidden">
													<span className="font-semibold text-caption text-foreground uppercase tracking-wide">
														{floor.label}{" "}
														<span className="font-normal text-muted-foreground normal-case tracking-normal">
															· {rooms.length} kamar
														</span>
													</span>
													<ChevronDown
														aria-hidden="true"
														className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-180"
													/>
												</summary>
												<div className="grid grid-cols-1 gap-2 border-border border-t p-3 sm:grid-cols-2">
													{rooms.map((room) => {
														const active = room.isActive !== false;
														const isEditing = editingRoom?.id === room.roomId;
														return (
															<div
																key={room.roomId}
																className="flex items-center justify-between gap-2 rounded-xl border border-border px-3 py-2"
															>
																{isEditing ? (
																	<div className="flex flex-1 items-center gap-1.5">
																		<Input
																			value={editingRoom.label}
																			onChange={(e) =>
																				setEditingRoom({
																					id: room.roomId,
																					label: e.target.value,
																				})
																			}
																		/>
																		<Button
																			type="button"
																			size="sm"
																			disabled={
																				!editingRoom.label.trim() ||
																				updateRoom.isPending
																			}
																			onClick={() =>
																				updateRoom.mutate({
																					roomId: room.roomId,
																					label: editingRoom.label.trim(),
																				})
																			}
																		>
																			Simpan
																		</Button>
																	</div>
																) : (
																	<>
																		<span className="min-w-0 truncate font-medium text-label">
																			{room.roomLabel}
																			{!active && (
																				<span className="ml-1.5 text-caption text-muted-foreground">
																					({room.inactiveReason || "Staf"})
																				</span>
																			)}
																		</span>
																		<button
																			type="button"
																			aria-label={`Ubah nama kamar ${room.roomLabel}`}
																			title="Ubah nama"
																			className="focus-ring flex size-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-surface-hover hover:text-foreground"
																			onClick={() =>
																				setEditingRoom({
																					id: room.roomId,
																					label: room.roomLabel ?? "",
																				})
																			}
																		>
																			<PencilLine
																				className="size-4"
																				aria-hidden="true"
																			/>
																		</button>
																	</>
																)}
															</div>
														);
													})}
												</div>
											</details>
										);
									})}
								</div>
							</div>
						</BottomSheet>

						<BottomSheet
							open={Boolean(deactivateTarget)}
							onOpenChange={(open) => {
								if (!open) setDeactivateTarget(null);
							}}
							title={
								deactivateTarget
									? `Nonaktifkan Kamar ${deactivateTarget.roomLabel}`
									: "Nonaktifkan Kamar"
							}
						>
							{deactivateTarget && (
								<form
									className="space-y-4"
									onSubmit={(e) => {
										e.preventDefault();
										const reason = deactivateTarget.reason.trim() || "Staf";
										const targetId = deactivateTarget.roomId;
										setDeactivateTarget(null);
										updateRoom.mutate({
											roomId: targetId,
											isActive: false,
											inactiveReason: reason,
										});
									}}
								>
									<div className="flex flex-wrap gap-1.5">
										{["Staf", "Renovasi", "Kosong", "Gudang"].map((preset) => (
											<button
												key={preset}
												type="button"
												onClick={() =>
													setDeactivateTarget({
														...deactivateTarget,
														reason: preset,
													})
												}
												className={cn(
													"rounded-full border px-2.5 py-1 font-medium text-xs transition-colors",
													deactivateTarget.reason === preset
														? "border-primary bg-primary/10 text-primary"
														: "border-border text-muted-foreground hover:bg-muted",
												)}
											>
												{preset}
											</button>
										))}
									</div>
									<div className="space-y-1.5">
										<label
											htmlFor="room-inactive-reason"
											className="font-medium text-foreground text-label"
										>
											Alasan nonaktif
										</label>
										<Input
											id="room-inactive-reason"
											value={deactivateTarget.reason}
											onChange={(e) =>
												setDeactivateTarget({
													...deactivateTarget,
													reason: e.target.value,
												})
											}
											placeholder="Contoh: Staf, Renovasi, Kosong"
											maxLength={120}
										/>
									</div>
									<div className="flex justify-end gap-2">
										<Button
											type="button"
											variant="outline"
											onClick={() => setDeactivateTarget(null)}
										>
											Batal
										</Button>
										<Button type="submit">Nonaktifkan</Button>
									</div>
								</form>
							)}
						</BottomSheet>
					</>
				)}
			</div>
		</Page>
	);
}
