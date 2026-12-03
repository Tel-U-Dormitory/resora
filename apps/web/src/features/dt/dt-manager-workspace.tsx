"use client";

import { BottomSheet } from "@resora/ui/components/bottom-sheet";

import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@resora/ui/components/dropdown-menu";
import { Input } from "@resora/ui/components/input";
import { Label } from "@resora/ui/components/label";
import { Select } from "@resora/ui/components/select";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
	Archive,
	Briefcase,
	CalendarDays,
	CalendarPlus,
	ChevronLeft,
	ChevronRight,
	Eye,
	KeyRound,
	MoreHorizontal,
	Plus,
	QrCode,
	RefreshCw,
	RotateCcw,
	Search,
	SlidersHorizontal,
	UserCheck,
	UserX,
	XCircle,
} from "lucide-react";
import type { Route } from "next";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { DonutWithLegend } from "@/components/charts/charts";
import { EmptyState } from "@/components/empty-state";
import {
	eventErrorMessage,
	formatEventSchedule,
	statusMeta,
} from "@/components/event-feedback";
import {
	ListGroup,
	ListMessage,
	ListRow,
	ListSkeleton,
	SectionLabel,
	StatusDot,
} from "@/components/native/list";
import { AppBarAction, Fab, Page } from "@/components/native/page";
import { usePageSubnav, useUrlTab } from "@/components/page-subnav";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { IconAction } from "@/components/ui/icon-action";
import { trpc, trpcClient } from "@/utils/trpc";
import {
	ActivateMembershipDialog,
	DtCredentialsDialog,
	type DtIssuedCredentials,
	type DtMemberItem,
	ExtendPeriodDialog,
	ReasonConfirmDialog,
	RegisterCandidateDialog,
	UpdateAssignmentDialog,
} from "./dt-dialogs";
import { DtMemberDetailDialog } from "./dt-member-detail-dialog";
import {
	DT_STATUS_LABELS,
	type DtEffectiveStatus,
	dtErrorMessage,
	dtStatusBadgeClass,
	dtStatusLabel,
	dtStatusTone,
	formatDtPeriodRange,
} from "./dt-ui";

type TabId = "members" | "events" | "recap";
type ActiveModal =
	| { kind: "register" }
	| { kind: "detail"; membershipId: string }
	| { kind: "activate"; member: DtMemberItem }
	| { kind: "reject"; member: DtMemberItem }
	| { kind: "assign"; member: DtMemberItem }
	| { kind: "extend"; member: DtMemberItem }
	| { kind: "end"; member: DtMemberItem }
	| { kind: "archive"; member: DtMemberItem }
	| { kind: "resetPassword"; member: DtMemberItem };

const memberInitials = (name: string) =>
	name
		.split(" ")
		.filter(Boolean)
		.slice(0, 2)
		.map((part) => part[0]?.toUpperCase())
		.join("");

export function DtManagerWorkspace() {
	const queryClient = useQueryClient();
	const [activeTab, setActiveTab] = useUrlTab<TabId>(
		["members", "events", "recap"],
		"members",
	);
	usePageSubnav(
		"dt-manager",
		[
			{ id: "members", label: "Daftar & Kelola DT" },
			{ id: "events", label: "Absensi & Event DT" },
			{ id: "recap", label: "Rekap Partisipasi" },
		],
		activeTab,
	);
	const [search, setSearch] = useState("");
	const [periodName, setPeriodName] = useState("");
	const [buildingId, setBuildingId] = useState("");
	const [status, setStatus] = useState<DtEffectiveStatus | "">("");
	const [page, setPage] = useState(0);
	const [modal, setModal] = useState<ActiveModal | null>(null);
	const [credentialsBanner, setCredentialsBanner] = useState<{
		title: string;
		subtitle: string;
		credentials: DtIssuedCredentials;
	} | null>(null);

	const refsQuery = useQuery({
		...trpc.dt.references.queryOptions(),
		meta: { errorHandledLocally: true },
	});

	const filterPayload = {
		search: search.trim(),
		periodName,
		buildingId: buildingId || undefined,
		status: status || undefined,
	};

	const listQuery = useQuery({
		...trpc.dt.list.queryOptions({
			...filterPayload,
			limit: 20,
			offset: page * 20,
		}),
		meta: { errorHandledLocally: true },
	});

	const recapQuery = useQuery({
		...trpc.dt.participationRecap.queryOptions(filterPayload),
		enabled: activeTab === "recap",
		meta: { errorHandledLocally: true },
	});

	const eventsQuery = useQuery({
		...trpc.attendance.list.queryOptions({ visibility: "NON_ARCHIVED" }),
		enabled: activeTab === "events",
		meta: { errorHandledLocally: true },
	});
	const dtScopedEvents =
		eventsQuery.data?.events.filter((ev) =>
			Boolean((ev as { isDtScoped?: boolean }).isDtScoped),
		) ?? [];

	const invalidateDt = () =>
		Promise.all([
			queryClient.invalidateQueries({ queryKey: trpc.dt.pathKey() }),
			queryClient.invalidateQueries({ queryKey: trpc.attendance.pathKey() }),
		]);

	const registerMutation = useMutation({
		mutationFn: (
			input: Parameters<typeof trpcClient.dt.registerCandidate.mutate>[0],
		) => trpcClient.dt.registerCandidate.mutate(input),
		onSuccess: async () => {
			toast.success("Calon anggota DT berhasil didaftarkan.");
			await invalidateDt();
		},
	});

	const rejectMutation = useMutation({
		mutationFn: (input: Parameters<typeof trpcClient.dt.reject.mutate>[0]) =>
			trpcClient.dt.reject.mutate(input),
		onSuccess: async () => {
			toast.success("Pendaftaran calon DT ditolak.");
			await invalidateDt();
		},
	});

	const assignMutation = useMutation({
		mutationFn: (
			input: Parameters<typeof trpcClient.dt.updateAssignment.mutate>[0],
		) => trpcClient.dt.updateAssignment.mutate(input),
		onSuccess: async () => {
			toast.success("Penugasan anggota DT diperbarui.");
			await invalidateDt();
		},
	});

	const extendMutation = useMutation({
		mutationFn: (
			input: Parameters<typeof trpcClient.dt.extendPeriod.mutate>[0],
		) => trpcClient.dt.extendPeriod.mutate(input),
		onSuccess: async () => {
			toast.success("Periode keanggotaan DT diperpanjang.");
			await invalidateDt();
		},
	});

	const endMutation = useMutation({
		mutationFn: (
			input: Parameters<typeof trpcClient.dt.endMembership.mutate>[0],
		) => trpcClient.dt.endMembership.mutate(input),
		onSuccess: async () => {
			toast.success("Keanggotaan DT diakhiri dan sesi login dicabut.");
			await invalidateDt();
		},
	});

	const archiveMutation = useMutation({
		mutationFn: (input: Parameters<typeof trpcClient.dt.archive.mutate>[0]) =>
			trpcClient.dt.archive.mutate(input),
		onSuccess: async () => {
			toast.success("Riwayat keanggotaan DT diarsipkan.");
			await invalidateDt();
		},
	});

	const counts = listQuery.data?.counts;
	const references = refsQuery.data ?? { buildings: [] };
	const totalPages = Math.max(1, Math.ceil((listQuery.data?.total ?? 0) / 20));
	const hasFilters = Boolean(search || periodName || buildingId || status);

	function renderMemberMenu(member: DtMemberItem) {
		const hasLifecycleActions =
			member.effectiveStatus === "CANDIDATE" ||
			member.effectiveStatus === "ACTIVE" ||
			member.effectiveStatus === "EXPIRED" ||
			member.effectiveStatus === "ENDED" ||
			member.effectiveStatus === "REJECTED";
		if (!hasLifecycleActions) return null;
		return (
			<DropdownMenu>
				<DropdownMenuTrigger
					render={
						<Button
							variant="ghost"
							size="icon-sm"
							data-resora-icon-action=""
							aria-label={`Tindakan untuk ${member.name}`}
							className="text-muted-foreground hover:bg-surface-subtle hover:text-foreground"
						/>
					}
				>
					<MoreHorizontal size={16} aria-hidden="true" />
				</DropdownMenuTrigger>
				<DropdownMenuContent align="end">
					{member.effectiveStatus === "CANDIDATE" && (
						<>
							<DropdownMenuItem
								onClick={() => setModal({ kind: "activate", member })}
							>
								<UserCheck aria-hidden="true" /> Aktifkan keanggotaan
							</DropdownMenuItem>
							<DropdownMenuSeparator />
							<DropdownMenuItem
								variant="destructive"
								onClick={() => setModal({ kind: "reject", member })}
							>
								<XCircle aria-hidden="true" /> Tolak calon
							</DropdownMenuItem>
						</>
					)}
					{member.effectiveStatus === "ACTIVE" && (
						<>
							<DropdownMenuItem
								onClick={() => setModal({ kind: "assign", member })}
							>
								<Briefcase aria-hidden="true" /> Ubah penugasan
							</DropdownMenuItem>
							<DropdownMenuItem
								onClick={() => setModal({ kind: "extend", member })}
							>
								<CalendarPlus aria-hidden="true" /> Perpanjang periode
							</DropdownMenuItem>
							<DropdownMenuItem
								onClick={() => setModal({ kind: "resetPassword", member })}
							>
								<KeyRound aria-hidden="true" /> Reset password
							</DropdownMenuItem>
							<DropdownMenuSeparator />
							<DropdownMenuItem
								variant="destructive"
								onClick={() => setModal({ kind: "end", member })}
							>
								<UserX aria-hidden="true" /> Akhiri keanggotaan
							</DropdownMenuItem>
						</>
					)}
					{member.effectiveStatus === "EXPIRED" && (
						<>
							<DropdownMenuItem
								onClick={() => setModal({ kind: "extend", member })}
							>
								<CalendarPlus aria-hidden="true" /> Perpanjang periode
							</DropdownMenuItem>
							<DropdownMenuItem
								onClick={() => setModal({ kind: "archive", member })}
							>
								<Archive aria-hidden="true" /> Arsipkan riwayat
							</DropdownMenuItem>
						</>
					)}
					{(member.effectiveStatus === "ENDED" ||
						member.effectiveStatus === "REJECTED") && (
						<DropdownMenuItem
							onClick={() => setModal({ kind: "archive", member })}
						>
							<Archive aria-hidden="true" /> Arsipkan riwayat
						</DropdownMenuItem>
					)}
				</DropdownMenuContent>
			</DropdownMenu>
		);
	}

	const [filterSheetOpen, setFilterSheetOpen] = useState(false);
	const activeFilterCount = [periodName, buildingId, status].filter(
		Boolean,
	).length;
	const renderFilterFields = (prefix: string) => (
		<>
			<div className="w-full space-y-1.5 sm:w-40">
				<Label htmlFor={`${prefix}-period`} className="text-xs">
					Periode
				</Label>
				<Select
					id={`${prefix}-period`}
					value={periodName}
					onChange={(e) => {
						setPeriodName(e.target.value);
						setPage(0);
					}}
				>
					<option value="">Semua periode</option>
					{(listQuery.data?.periodOptions ?? []).map((p) => (
						<option key={p} value={p}>
							{p}
						</option>
					))}
				</Select>
			</div>
			<div className="w-full space-y-1.5 sm:w-40">
				<Label htmlFor={`${prefix}-bldg`} className="text-xs">
					Gedung
				</Label>
				<Select
					id={`${prefix}-bldg`}
					value={buildingId}
					onChange={(e) => {
						setBuildingId(e.target.value);
						setPage(0);
					}}
				>
					<option value="">Semua gedung</option>
					{references.buildings.map((b) => (
						<option key={b.id} value={b.id}>
							{b.name}
						</option>
					))}
				</Select>
			</div>
			<div className="w-full space-y-1.5 sm:w-40">
				<Label htmlFor={`${prefix}-status`} className="text-xs">
					Status
				</Label>
				<Select
					id={`${prefix}-status`}
					value={status}
					onChange={(e) => {
						setStatus(e.target.value as DtEffectiveStatus | "");
						setPage(0);
					}}
				>
					<option value="">Semua status</option>
					{Object.entries(DT_STATUS_LABELS).map(([code, label]) => (
						<option key={code} value={code}>
							{String(label)}
						</option>
					))}
				</Select>
			</div>
		</>
	);
	const tabs = [
		{ id: "members", label: "Daftar & Kelola DT" },
		{ id: "events", label: "Absensi & Event DT" },
		{ id: "recap", label: "Rekap Partisipasi" },
	] as const;
	return (
		<Page
			title="Manajemen Dorm Team"
			subtitle="Calon, keanggotaan, penugasan, dan rekap partisipasi DT"
			actions={
				<AppBarAction
					label="Perbarui data DT"
					icon={
						<RefreshCw
							aria-hidden="true"
							className={
								listQuery.isFetching || eventsQuery.isFetching
									? "animate-spin"
									: undefined
							}
						/>
					}
					onClick={() => void invalidateDt()}
				/>
			}
			toolbar={
				<fieldset className="n-chip-row resora-subnav-tabs border-0 p-0">
					<legend className="sr-only">Navigasi manajemen Dorm Team</legend>
					{tabs.map((tab) => (
						<button
							key={tab.id}
							type="button"
							className="n-chip"
							aria-pressed={activeTab === tab.id}
							onClick={() => setActiveTab(tab.id)}
						>
							{tab.label}
						</button>
					))}
				</fieldset>
			}
			fab={
				activeTab === "members" ? (
					<Fab
						icon={<Plus aria-hidden="true" />}
						label="Daftarkan calon DT"
						onClick={() => setModal({ kind: "register" })}
					/>
				) : activeTab === "events" ? (
					<Fab
						icon={<Plus aria-hidden="true" />}
						label="Buat absensi DT"
						href={"/events/new?scope=dt" as Route}
					/>
				) : undefined
			}
		>
			<div className="grid w-full min-w-0 grid-cols-[minmax(0,1fr)] gap-4">
				{counts && (
					<dl
						aria-label="Ringkasan keanggotaan Dorm Team"
						className="grid grid-cols-2 gap-y-3 rounded-xl bg-surface py-3 shadow-[var(--elevation-card)] sm:grid-cols-4 sm:divide-x sm:divide-border"
					>
						{[
							{ label: "Total tercatat", value: counts.total, tone: "" },
							{ label: "Aktif", value: counts.active, tone: "text-success" },
							{
								label: "Menunggu review",
								value: counts.candidate,
								tone: "text-warning",
							},
							{
								label: "Berakhir / Arsip",
								value: counts.expired + counts.ended + counts.archived,
								tone: "text-text-secondary",
							},
						].map((stat) => (
							<div key={stat.label} className="min-w-0 px-4 text-center">
								<dt className="truncate text-muted-foreground text-xs">
									{stat.label}
								</dt>
								<dd
									className={`mt-0.5 font-bold text-2xl text-foreground tabular-nums ${stat.tone}`}
								>
									{stat.value}
								</dd>
							</div>
						))}
					</dl>
				)}

				{activeTab !== "events" && (
					<section
						aria-label="Filter anggota DT"
						className="rounded-xl bg-surface p-3.5 shadow-[var(--elevation-card)] sm:p-4"
					>
						<div className="flex flex-wrap items-end gap-3">
							<div className="min-w-52 flex-1 space-y-1.5">
								<Label htmlFor="dt-search" className="text-xs">
									Cari nama / NIM / proker
								</Label>
								<div className="relative">
									<Search
										size={15}
										aria-hidden="true"
										className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
									/>
									<Input
										id="dt-search"
										type="search"
										maxLength={100}
										placeholder="Cari anggota DT…"
										value={search}
										className="pl-9"
										onChange={(e) => {
											setSearch(e.target.value);
											setPage(0);
										}}
									/>
								</div>
							</div>
							<div className="shrink-0 sm:hidden">
								<button
									type="button"
									className="n-icon-btn relative size-11 shrink-0 rounded-xl border border-border bg-surface"
									aria-label={
										activeFilterCount
											? `Filter, ${activeFilterCount} aktif`
											: "Buka filter"
									}
									onClick={() => setFilterSheetOpen(true)}
								>
									<SlidersHorizontal size={18} aria-hidden="true" />
									{activeFilterCount > 0 && (
										<span className="absolute -top-1 -right-1 grid size-5 place-items-center rounded-full bg-primary font-semibold text-[0.6875rem] text-white">
											{activeFilterCount}
										</span>
									)}
								</button>
							</div>
							<div className="hidden flex-wrap items-end gap-3 sm:flex">
								{renderFilterFields("dt-filter")}
							</div>
							{hasFilters && (
								<IconAction
									label="Reset filter DT"
									tooltip="Reset filter"
									icon={<RotateCcw size={15} aria-hidden="true" />}
									onClick={() => {
										setSearch("");
										setPeriodName("");
										setBuildingId("");
										setStatus("");
										setPage(0);
									}}
								/>
							)}
						</div>
					</section>
				)}
				<BottomSheet
					open={filterSheetOpen}
					onOpenChange={setFilterSheetOpen}
					title="Filter anggota DT"
					footer={
						<div className="flex gap-2">
							<Button
								variant="outline"
								size="lg"
								className="flex-1"
								disabled={!activeFilterCount}
								onClick={() => {
									setPeriodName("");
									setBuildingId("");
									setStatus("");
									setPage(0);
								}}
							>
								Hapus
							</Button>
							<Button
								size="lg"
								className="flex-1"
								onClick={() => setFilterSheetOpen(false)}
							>
								Selesai
							</Button>
						</div>
					}
				>
					<div className="grid gap-4 [&>div]:w-full">
						{renderFilterFields("dt-sheet")}
					</div>
				</BottomSheet>

				{activeTab === "events" && (
					<section aria-labelledby="dt-events-heading" className="grid gap-2">
						<SectionLabel id="dt-events-heading">
							Absensi & event Dorm Team
						</SectionLabel>
						{eventsQuery.isPending ? (
							<ListSkeleton label="Memuat daftar event & absensi DT…" />
						) : eventsQuery.isError ? (
							<ListMessage
								alert
								tone="danger"
								title="Daftar absensi DT gagal dimuat"
								description={eventErrorMessage(eventsQuery.error)}
								action={
									<Button
										variant="outline"
										onClick={() => void eventsQuery.refetch()}
									>
										Coba kembali
									</Button>
								}
							/>
						) : !dtScopedEvents.length ? (
							<EmptyState
								variant="folder"
								title="Belum ada kegiatan atau absensi DT"
								description="Buat kegiatan absensi pertama untuk anggota Dorm Team."
							/>
						) : (
							<ListGroup
								label="Daftar event & absensi DT"
								busy={eventsQuery.isFetching}
							>
								{dtScopedEvents.map((ev) => {
									const external = Boolean(
										(ev as { isExternalCommitteeQr?: boolean })
											.isExternalCommitteeQr,
									);
									return (
										<ListRow
											key={ev.id}
											href={`/events/${ev.id}` as Route}
											leading={external ? <QrCode /> : <CalendarDays />}
											tone="accent"
											overline={
												external ? "Kepanitiaan HCO · QR DT" : undefined
											}
											title={ev.title}
											supporting={formatEventSchedule(ev.startsAt, ev.endsAt)}
											trailing={
												<StatusDot tone={statusMeta(ev.status).tone}>
													{statusMeta(ev.status).label}
												</StatusDot>
											}
											chevron
										/>
									);
								})}
							</ListGroup>
						)}
					</section>
				)}

				{activeTab === "members" && (
					<Card>
						<CardContent className="space-y-4 p-4">
							{listQuery.isPending ? (
								<p role="status" className="text-muted-foreground text-sm">
									Memuat daftar Dorm Team…
								</p>
							) : listQuery.isError ? (
								<div role="alert" className="space-y-3">
									<p className="text-danger text-sm">
										{dtErrorMessage(listQuery.error)}
									</p>
									<Button
										variant="outline"
										onClick={() => void listQuery.refetch()}
									>
										Coba kembali
									</Button>
								</div>
							) : !listQuery.data?.items.length ? (
								<EmptyState
									variant="folder"
									title="Belum ada anggota Dorm Team"
									description={
										search || periodName || buildingId || status
											? "Tidak ada anggota DT yang sesuai dengan filter pencarian."
											: "Daftarkan mahasiswa sebagai calon DT untuk memulai pengelolaan."
									}
									action={
										search || periodName || buildingId || status ? (
											<Button
												variant="outline"
												onClick={() => {
													setSearch("");
													setPeriodName("");
													setBuildingId("");
													setStatus("");
													setPage(0);
												}}
											>
												Reset filter
											</Button>
										) : (
											<Button onClick={() => setModal({ kind: "register" })}>
												+ Daftarkan calon DT
											</Button>
										)
									}
								/>
							) : (
								<>
									<ul
										aria-label="Daftar anggota Dorm Team"
										className="n-list md:hidden"
									>
										{listQuery.data.items.map((member) => (
											<li key={member.id} className="n-row-item">
												<div className="flex items-center">
													<button
														type="button"
														className="n-row min-w-0 flex-1"
														data-interactive=""
														onClick={() =>
															setModal({
																kind: "detail",
																membershipId: member.id,
															})
														}
													>
														<span
															className="n-row-leading"
															data-tone={dtStatusTone(member.effectiveStatus)}
															aria-hidden="true"
														>
															<span className="font-semibold text-sm">
																{memberInitials(member.name)}
															</span>
														</span>
														<span className="n-row-text">
															<span className="n-row-title">{member.name}</span>
															<span className="n-row-supporting">
																{[
																	member.nim,
																	member.buildingName ?? "Tanpa gedung",
																	member.workProgram,
																]
																	.filter(Boolean)
																	.join(" · ")}
															</span>
															<span className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-muted-foreground text-xs">
																<StatusDot
																	tone={dtStatusTone(member.effectiveStatus)}
																>
																	{dtStatusLabel(member.effectiveStatus)}
																</StatusDot>
																<span>
																	{formatDtPeriodRange(
																		member.startsOn,
																		member.endsOn,
																	)}
																</span>
															</span>
														</span>
													</button>
													<div className="shrink-0 pr-2">
														{renderMemberMenu(member)}
													</div>
												</div>
											</li>
										))}
									</ul>

									<div className="hidden overflow-x-auto md:block">
										<table className="w-full border-collapse text-left text-sm">
											<thead>
												<tr className="border-border border-b text-muted-foreground text-xs">
													<th className="px-3 py-2.5 font-semibold">Anggota</th>
													<th className="px-3 py-2.5 font-semibold">Periode</th>
													<th className="px-3 py-2.5 font-semibold">
														Penugasan
													</th>
													<th className="px-3 py-2.5 font-semibold">Status</th>
													<th className="px-3 py-2.5 text-right font-semibold">
														Aksi
													</th>
												</tr>
											</thead>
											<tbody className="divide-y divide-border">
												{listQuery.data.items.map((member) => (
													<tr key={member.id} className="align-middle">
														<td className="px-3 py-3">
															<p className="font-semibold text-foreground">
																{member.name}
															</p>
															<p className="text-muted-foreground text-xs">
																{member.nim} · {member.email}
															</p>
														</td>
														<td className="px-3 py-3">
															<p className="font-medium">{member.periodName}</p>
															<p className="text-muted-foreground text-xs">
																{formatDtPeriodRange(
																	member.startsOn,
																	member.endsOn,
																)}
															</p>
														</td>
														<td className="px-3 py-3">
															<p className="font-medium">
																{member.buildingName ?? "—"}
															</p>
															{member.workProgram && (
																<p className="text-muted-foreground text-xs">
																	{member.workProgram}
																</p>
															)}
														</td>
														<td className="px-3 py-3">
															<span
																className={`inline-flex rounded-full border px-2.5 py-0.5 font-semibold text-xs ${dtStatusBadgeClass(member.effectiveStatus)}`}
															>
																{dtStatusLabel(member.effectiveStatus)}
															</span>
														</td>
														<td className="px-3 py-3">
															<div className="flex items-center justify-end gap-1">
																<IconAction
																	size="sm"
																	label={`Lihat detail ${member.name}`}
																	tooltip="Lihat detail"
																	icon={<Eye size={16} aria-hidden="true" />}
																	onClick={() =>
																		setModal({
																			kind: "detail",
																			membershipId: member.id,
																		})
																	}
																/>
																{renderMemberMenu(member)}
															</div>
														</td>
													</tr>
												))}
											</tbody>
										</table>
									</div>

									<nav
										aria-label="Halaman daftar DT"
										className="flex items-center justify-between gap-3 border-border border-t pt-3"
									>
										<span className="text-muted-foreground text-xs tabular-nums">
											{listQuery.data.total} anggota · Halaman {page + 1} dari{" "}
											{totalPages}
										</span>
										<div className="flex items-center gap-1">
											<IconAction
												size="sm"
												label="Halaman sebelumnya"
												tooltip="Sebelumnya"
												disabled={page === 0 || listQuery.isFetching}
												icon={<ChevronLeft size={16} aria-hidden="true" />}
												onClick={() => setPage(page - 1)}
											/>
											<IconAction
												size="sm"
												label="Halaman berikutnya"
												tooltip="Berikutnya"
												disabled={
													(page + 1) * 20 >= listQuery.data.total ||
													listQuery.isFetching
												}
												icon={<ChevronRight size={16} aria-hidden="true" />}
												onClick={() => setPage(page + 1)}
											/>
										</div>
									</nav>
								</>
							)}
						</CardContent>
					</Card>
				)}

				{activeTab === "recap" && (
					<section
						aria-labelledby="dt-recap-heading"
						className="grid gap-4 rounded-xl bg-surface p-4 shadow-[var(--elevation-card)] sm:p-5"
					>
						<div className="space-y-1">
							<h2
								id="dt-recap-heading"
								className="font-semibold text-base text-foreground"
							>
								Rekap kehadiran & partisipasi DT
							</h2>
							<p className="text-muted-foreground text-xs sm:text-sm">
								Akumulasi undangan event, kehadiran QR/manual, dan keterlibatan
								kepanitiaan. Skor poin partisipasi belum ditetapkan.
							</p>
						</div>

						{recapQuery.data && (
							<dl
								aria-label="Ringkasan rekap partisipasi DT"
								data-keep-cols=""
								className="grid grid-cols-3 divide-x divide-border rounded-xl bg-surface-subtle py-2.5"
							>
								{[
									{ label: "Anggota", value: recapQuery.data.totals.members },
									{
										label: "Hadir",
										value: `${recapQuery.data.totals.present}/${recapQuery.data.totals.invited}`,
									},
									{
										label: "Panitia",
										value: recapQuery.data.totals.committeeAssignments,
									},
								].map((stat) => (
									<div key={stat.label} className="min-w-0 px-3 text-center">
										<dt className="truncate text-muted-foreground text-xs">
											{stat.label}
										</dt>
										<dd className="mt-0.5 font-bold text-foreground text-lg tabular-nums">
											{stat.value}
										</dd>
									</div>
								))}
							</dl>
						)}

						{recapQuery.data && recapQuery.data.totals.invited > 0 && (
							<DonutWithLegend
								centerValue={`${Math.round(
									(recapQuery.data.totals.present /
										recapQuery.data.totals.invited) *
										100,
								)}%`}
								centerLabel="Hadir"
								caption={`Dari ${recapQuery.data.totals.invited} undangan event untuk anggota DT yang sesuai filter.`}
								segments={[
									{
										name: "Hadir",
										value: recapQuery.data.totals.present,
										token: "--success-fill",
									},
									{
										name: "Pending",
										value: recapQuery.data.items.reduce(
											(sum, row) => sum + row.attendance.pending,
											0,
										),
										token: "--warning-fill",
									},
									{
										name: "Tidak hadir",
										value: recapQuery.data.items.reduce(
											(sum, row) => sum + row.attendance.absent,
											0,
										),
										token: "--danger-fill",
									},
								]}
							/>
						)}

						{recapQuery.isPending ? (
							<p role="status" className="text-muted-foreground text-sm">
								Memuat rekap partisipasi DT…
							</p>
						) : recapQuery.isError ? (
							<div role="alert" className="space-y-3">
								<p className="text-danger text-sm">
									{dtErrorMessage(recapQuery.error)}
								</p>
								<Button
									variant="outline"
									onClick={() => void recapQuery.refetch()}
								>
									Coba kembali
								</Button>
							</div>
						) : !recapQuery.data?.items.length ? (
							<EmptyState
								variant="folder"
								title="Belum ada data rekap partisipasi"
								description="Tidak ada anggota DT yang sesuai filter untuk direkap."
							/>
						) : (
							<>
								<ul className="grid gap-2 md:hidden">
									{recapQuery.data.items.map((row) => (
										<li
											key={row.membershipId}
											className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 rounded-xl bg-surface-subtle px-3.5 py-3"
										>
											<p className="truncate font-semibold text-foreground text-sm">
												{row.name}
											</p>
											<p className="row-span-2 text-right">
												<span className="block font-bold text-foreground text-lg tabular-nums leading-tight">
													{row.attendance.present}/{row.attendance.invited}
												</span>
												<span className="text-[0.6875rem] text-muted-foreground">
													hadir
												</span>
											</p>
											<p className="truncate text-muted-foreground text-xs">
												{row.nim} · {dtStatusLabel(row.effectiveStatus)}
											</p>
											<p className="col-span-2 text-muted-foreground text-xs tabular-nums">
												<span
													className={
														row.attendance.pending ? "text-warning" : undefined
													}
												>
													Pending {row.attendance.pending}
												</span>{" "}
												·{" "}
												<span
													className={
														row.attendance.absent ? "text-danger" : undefined
													}
												>
													Tidak hadir {row.attendance.absent}
												</span>{" "}
												· Panitia {row.committeeCount}
											</p>
										</li>
									))}
								</ul>
								<div className="hidden overflow-x-auto md:block">
									<table className="w-full border-collapse text-left text-sm">
										<thead>
											<tr className="border-border border-b text-muted-foreground text-xs">
												<th className="px-3 py-2 font-semibold">Anggota DT</th>
												<th className="px-3 py-2 font-semibold">Status</th>
												<th className="px-3 py-2 text-right font-semibold">
													Diundang
												</th>
												<th className="px-3 py-2 text-right font-semibold">
													Hadir
												</th>
												<th className="px-3 py-2 text-right font-semibold">
													Pending
												</th>
												<th className="px-3 py-2 text-right font-semibold">
													Tidak Hadir
												</th>
												<th className="px-3 py-2 text-right font-semibold">
													Panitia
												</th>
											</tr>
										</thead>
										<tbody className="divide-y divide-border tabular-nums">
											{recapQuery.data.items.map((row) => (
												<tr key={row.membershipId}>
													<td className="px-3 py-2.5">
														<p className="font-semibold">{row.name}</p>
														<p className="text-muted-foreground text-xs">
															{row.nim} · {row.periodName}
														</p>
													</td>
													<td className="px-3 py-2.5">
														<span
															className={`inline-flex rounded-full border px-2 py-0.5 font-semibold text-xs ${dtStatusBadgeClass(row.effectiveStatus)}`}
														>
															{dtStatusLabel(row.effectiveStatus)}
														</span>
													</td>
													<td className="px-3 py-2.5 text-right">
														{row.attendance.invited}
													</td>
													<td className="px-3 py-2.5 text-right font-semibold text-success">
														{row.attendance.present}
													</td>
													<td className="px-3 py-2.5 text-right text-warning">
														{row.attendance.pending}
													</td>
													<td className="px-3 py-2.5 text-right text-danger">
														{row.attendance.absent}
													</td>
													<td className="px-3 py-2.5 text-right">
														{row.committeeCount}
													</td>
												</tr>
											))}
										</tbody>
									</table>
								</div>
							</>
						)}
					</section>
				)}

				{modal?.kind === "register" && (
					<RegisterCandidateDialog
						references={references}
						onClose={() => setModal(null)}
						onSubmit={(values) => registerMutation.mutateAsync(values)}
					/>
				)}
				{modal?.kind === "detail" && (
					<DtMemberDetailDialog
						membershipId={modal.membershipId}
						onClose={() => setModal(null)}
					/>
				)}
				{modal?.kind === "activate" && (
					<ActivateMembershipDialog
						member={modal.member}
						references={references}
						onClose={() => setModal(null)}
						onActivate={async (values) => {
							const issued = await trpcClient.dt.activate.mutate(values);
							setModal(null);
							setCredentialsBanner({
								title: "Anggota DT berhasil diaktifkan",
								subtitle:
									"Bagikan password sementara ini secara privat kepada anggota DT untuk login pertama.",
								credentials: issued,
							});
							await invalidateDt();
							return issued;
						}}
					/>
				)}
				{modal?.kind === "reject" && (
					<ReasonConfirmDialog
						title="Tolak calon anggota DT"
						description={`Tolak pendaftaran ${modal.member.name} (${modal.member.nim})? Akun tidak akan diaktifkan untuk login.`}
						submitLabel="Tolak calon"
						variant="danger"
						onClose={() => setModal(null)}
						onSubmit={(reason) =>
							rejectMutation.mutateAsync({
								membershipId: modal.member.id,
								reason,
							})
						}
					/>
				)}
				{modal?.kind === "assign" && (
					<UpdateAssignmentDialog
						member={modal.member}
						references={references}
						onClose={() => setModal(null)}
						onSubmit={(values) => assignMutation.mutateAsync(values)}
					/>
				)}
				{modal?.kind === "extend" && (
					<ExtendPeriodDialog
						member={modal.member}
						onClose={() => setModal(null)}
						onSubmit={(values) => extendMutation.mutateAsync(values)}
					/>
				)}
				{modal?.kind === "end" && (
					<ReasonConfirmDialog
						title="Akhiri keanggotaan DT"
						description={`Akhiri keanggotaan ${modal.member.name} (${modal.member.nim}) sekarang? Akses login dan sesi aktif DT akan segera dicabut tanpa menghapus riwayat.`}
						submitLabel="Akhiri keanggotaan"
						variant="danger"
						onClose={() => setModal(null)}
						onSubmit={(reason) =>
							endMutation.mutateAsync({
								membershipId: modal.member.id,
								reason,
							})
						}
					/>
				)}
				{modal?.kind === "archive" && (
					<ReasonConfirmDialog
						title="Arsipkan riwayat DT"
						description={`Arsipkan keanggotaan ${modal.member.name} (${modal.member.nim})? Seluruh riwayat periode, penugasan, dan absensi tetap dipertahankan.`}
						submitLabel="Arsipkan riwayat"
						defaultReason="Pengarsipan riwayat keanggotaan DT"
						requireReason={false}
						onClose={() => setModal(null)}
						onSubmit={(reason) =>
							archiveMutation.mutateAsync({
								membershipId: modal.member.id,
								reason: reason || "Pengarsipan riwayat keanggotaan DT",
							})
						}
					/>
				)}
				{modal?.kind === "resetPassword" && (
					<ReasonConfirmDialog
						title="Reset password akun DT"
						description={`Reset password untuk ${modal.member.name} (${modal.member.nim})? Sesi aktif DT akan dicabut dan pemilik akun wajib mengganti password saat login.`}
						submitLabel="Reset password"
						defaultReason="Reset password oleh Departemen Adaptif"
						requireReason={false}
						onClose={() => setModal(null)}
						onSubmit={async () => {
							const issued = await trpcClient.dt.resetPassword.mutate({
								membershipId: modal.member.id,
							});
							setCredentialsBanner({
								title: "Password akun DT direset",
								subtitle:
									"Bagikan password sementara baru ini secara privat. Pemilik akun wajib mengganti password setelah masuk.",
								credentials: issued,
							});
							await invalidateDt();
						}}
					/>
				)}
				{credentialsBanner && (
					<DtCredentialsDialog
						title={credentialsBanner.title}
						subtitle={credentialsBanner.subtitle}
						credentials={credentialsBanner.credentials}
						onClose={() => setCredentialsBanner(null)}
					/>
				)}
			</div>
		</Page>
	);
}
