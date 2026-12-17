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
	BarChart3,
	Briefcase,
	CalendarDays,
	CalendarPlus,
	Hourglass,
	KeyRound,
	MoreHorizontal,
	Plus,
	RotateCcw,
	Search,
	SlidersHorizontal,
	UserCheck,
	Users,
	UserX,
	XCircle,
} from "lucide-react";
import type { Route } from "next";
import { useState } from "react";
import { toast } from "sonner";

import { ChipTabs } from "@/components/native/chip-tabs";

import { Fab, Page, RefreshButton } from "@/components/native/page";
import { StatCard } from "@/components/native/stat";
import { usePageSubnav, useUrlTab } from "@/components/page-subnav";
import { Button } from "@/components/ui/button";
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
import { DtEventsTab } from "./dt-events-tab";
import { DtMemberDetailDialog } from "./dt-member-detail-dialog";
import { DtMembersTab } from "./dt-members-tab";
import { DtRecapTab } from "./dt-recap-tab";
import { DT_STATUS_LABELS, type DtEffectiveStatus } from "./dt-ui";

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
	const resetFilters = () => {
		setSearch("");
		setPeriodName("");
		setBuildingId("");
		setStatus("");
		setPage(0);
	};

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
				<Label
					htmlFor={`${prefix}-period`}
					className="font-normal text-caption"
				>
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
				<Label htmlFor={`${prefix}-bldg`} className="font-normal text-caption">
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
				<Label
					htmlFor={`${prefix}-status`}
					className="font-normal text-caption"
				>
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
		{
			id: "members",
			label: "Daftar & Kelola DT",
			shortLabel: "Anggota",
			icon: <Users aria-hidden="true" />,
		},
		{
			id: "events",
			label: "Absensi & Event DT",
			shortLabel: "Absensi",
			icon: <CalendarDays aria-hidden="true" />,
		},
		{
			id: "recap",
			label: "Rekap Partisipasi",
			shortLabel: "Rekap",
			icon: <BarChart3 aria-hidden="true" />,
		},
	] as const;
	return (
		<Page
			title="Manajemen Dorm Team"
			subtitle="Calon, keanggotaan, penugasan, dan rekap partisipasi DT"
			actions={
				<RefreshButton
					label="Refresh data DT"
					loading={listQuery.isFetching || eventsQuery.isFetching}
					onClick={() => void invalidateDt()}
				/>
			}
			toolbar={
				<ChipTabs
					label="Navigasi manajemen Dorm Team"
					className="resora-subnav-tabs"
					fullWidth
					value={activeTab}
					onValueChange={setActiveTab}
					options={tabs.map((tab) => ({
						value: tab.id,
						icon: tab.icon,
						label: (
							<>
								<span className="sm:hidden">{tab.shortLabel}</span>
								<span className="hidden sm:inline">{tab.label}</span>
							</>
						),
					}))}
				/>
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
					<section
						aria-label="Ringkasan keanggotaan Dorm Team"
						className="n-stat-grid"
					>
						<StatCard
							tone="primary"
							icon={<Users />}
							label="Total tercatat"
							value={counts.total}
						/>
						<StatCard
							tone="success"
							icon={<UserCheck />}
							label="Aktif"
							value={counts.active}
						/>
						<StatCard
							tone="warning"
							icon={<Hourglass />}
							label="Menunggu review"
							value={counts.candidate}
						/>
						<StatCard
							tone="accent"
							icon={<Archive />}
							label="Berakhir / arsip"
							value={counts.expired + counts.ended + counts.archived}
						/>
					</section>
				)}

				{activeTab !== "events" && (
					<section aria-label="Filter anggota DT">
						<div className="flex items-center gap-2 sm:flex-wrap sm:items-end sm:gap-3">
							<div className="min-w-0 flex-1">
								<Label htmlFor="dt-search" className="sr-only">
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
										className="h-11 rounded-xl pl-9"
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
										<span className="absolute -top-1 -right-1 grid size-5 place-items-center rounded-full bg-primary text-caption text-white">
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
					<DtEventsTab
						eventsQuery={eventsQuery}
						dtScopedEvents={dtScopedEvents}
					/>
				)}

				{activeTab === "members" && (
					<DtMembersTab
						listQuery={listQuery}
						hasFilters={hasFilters}
						page={page}
						totalPages={totalPages}
						onPageChange={setPage}
						onResetFilters={resetFilters}
						onRegister={() => setModal({ kind: "register" })}
						onOpenDetail={(membershipId) =>
							setModal({ kind: "detail", membershipId })
						}
						renderMemberMenu={renderMemberMenu}
					/>
				)}

				{activeTab === "recap" && <DtRecapTab recapQuery={recapQuery} />}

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
