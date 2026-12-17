"use client";

import { BottomSheet } from "@resora/ui/components/bottom-sheet";
import { Input } from "@resora/ui/components/input";
import { Select } from "@resora/ui/components/select";
import { Textarea } from "@resora/ui/components/textarea";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Plus, Search, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { ListMessage, ListSkeleton, StatusDot } from "@/components/native/list";
import { Button } from "@/components/ui/button";
import { IconAction } from "@/components/ui/icon-action";
import { trpc } from "@/utils/trpc";
import {
	CompactList,
	CompactRow,
	DataCard,
	FieldGroup,
	FilterPills,
	PaginationBar,
	PenilaianStack,
	SectionTabs,
} from "./penilaian-shared";
import { formatPenilaianScore, penilaianErrorMessage } from "./penilaian-ui";

const transactionStatusMeta = {
	PENDING: { label: "Menunggu", tone: "warning" as const },
	APPROVED: { label: "Disetujui", tone: "success" as const },
	REJECTED: { label: "Ditolak", tone: "danger" as const },
};

export function PenilaianPointsPanel({
	evaluationPeriodId,
	periodStatus,
	canProposePoints,
	canApprovePoints,
	canViewPreFinal,
}: {
	evaluationPeriodId: string;
	periodStatus: "OPEN" | "FINAL" | "REVISING";
	sidakMaxPoints?: number;
	canManageRoutine?: boolean;
	canProposePoints: boolean;
	canApprovePoints: boolean;
	canViewPreFinal: boolean;
}) {
	const queryClient = useQueryClient();
	const canLoadSummary = canViewPreFinal || periodStatus === "FINAL";
	const [subTab, setSubTab] = useState<"attendance" | "transactions">(
		!canLoadSummary && (canProposePoints || canApprovePoints)
			? "transactions"
			: "attendance",
	);
	const [attendanceSearch, setAttendanceSearch] = useState("");
	const [attendancePage, setAttendancePage] = useState(1);
	const [txFilter, setTxFilter] = useState<"ALL" | "PENDING" | "DECIDED">(
		"ALL",
	);

	const [proposeOpen, setProposeOpen] = useState(false);

	const [txTargetUserId, setTxTargetUserId] = useState("");
	const [txType, setTxType] = useState<"ADDITION" | "DEDUCTION">("ADDITION");
	const [txPoints, setTxPoints] = useState("5");
	const [txCategory, setTxCategory] = useState("");
	const [txReason, setTxReason] = useState("");
	const [txOccurredOn, setTxOccurredOn] = useState(
		new Date().toISOString().slice(0, 10),
	);

	const attendanceQuery = useQuery({
		...trpc.penilaian.attendancePointsSummary.queryOptions({
			evaluationPeriodId,
		}),
		enabled: Boolean(evaluationPeriodId) && canLoadSummary,
		retry: false,
		meta: { errorHandledLocally: true },
	});

	const canLoadTransactions =
		canViewPreFinal || canProposePoints || periodStatus === "FINAL";
	const transactionsQuery = useQuery({
		...trpc.penilaian.listPointTransactions.queryOptions({
			evaluationPeriodId,
		}),
		enabled: Boolean(evaluationPeriodId) && canLoadTransactions,
		retry: false,
		meta: { errorHandledLocally: true },
	});

	const proposalTargetsQuery = useQuery({
		...trpc.penilaian.listPointProposalTargets.queryOptions({
			evaluationPeriodId,
		}),
		enabled: Boolean(evaluationPeriodId) && canProposePoints && !canLoadSummary,
		retry: false,
		meta: { errorHandledLocally: true },
	});

	const proposeTx = useMutation({
		...trpc.penilaian.proposePointTransaction.mutationOptions(),
		onSuccess: () => {
			toast.success("Usulan transaksi poin berhasil diajukan.");
			setTxCategory("");
			setTxReason("");
			setProposeOpen(false);
			return queryClient.invalidateQueries({
				queryKey: trpc.penilaian.pathKey(),
				refetchType: "all",
			});
		},
		onError: (err) => toast.error(penilaianErrorMessage(err)),
	});

	const decideTx = useMutation({
		...trpc.penilaian.decidePointTransaction.mutationOptions(),
		onSuccess: () => {
			toast.success("Keputusan transaksi poin disimpan.");
			return queryClient.invalidateQueries({
				queryKey: trpc.penilaian.pathKey(),
				refetchType: "all",
			});
		},
		onError: (err) => toast.error(penilaianErrorMessage(err)),
	});

	const rosterOptions =
		attendanceQuery.data?.map((row) => ({
			userId: row.userId,
			label: `${row.name} (${row.nim})`,
		})) ??
		proposalTargetsQuery.data?.map((row) => ({
			userId: row.userId,
			label: `${row.name} (${row.nim} · ${row.departmentCode})`,
		})) ??
		[];

	const allTransactions = transactionsQuery.data?.transactions ?? [];
	const pendingTxCount = allTransactions.filter(
		(t) => t.status === "PENDING",
	).length;
	const visibleTransactions = allTransactions.filter((t) => {
		if (txFilter === "PENDING") return t.status === "PENDING";
		if (txFilter === "DECIDED") return t.status !== "PENDING";
		return true;
	});

	const attendanceRows = attendanceQuery.data ?? [];
	const attendanceNeedle = attendanceSearch.trim().toLowerCase();
	const filteredAttendance = attendanceRows.filter(
		(row) =>
			!attendanceNeedle ||
			row.name.toLowerCase().includes(attendanceNeedle) ||
			(row.nim ?? "").toLowerCase().includes(attendanceNeedle),
	);
	const attendancePageSize = 15;
	const attendanceTotalPages = Math.max(
		1,
		Math.ceil(filteredAttendance.length / attendancePageSize),
	);
	const attendanceSafePage = Math.min(attendancePage, attendanceTotalPages);
	const visibleAttendance = filteredAttendance.slice(
		(attendanceSafePage - 1) * attendancePageSize,
		attendanceSafePage * attendancePageSize,
	);

	return (
		<PenilaianStack>
			<SectionTabs
				label="Pilih jenis poin"
				value={subTab}
				onChange={setSubTab}
				options={[
					{ value: "attendance", label: "Kehadiran" },
					{
						value: "transactions",
						label:
							pendingTxCount > 0
								? `Transaksi Poin (${pendingTxCount})`
								: "Transaksi Poin",
					},
				]}
			/>

			{subTab === "attendance" && (
				<DataCard
					stickyToolbar
					title="Rekap Poin Kehadiran"
					tip="Sumber utama berasal dari Attendance RESORA dan izin 5K/Non-5K terverifikasi di modul Absensi. Input kehadiran manual dilakukan pada fitur Kelola Event."
					toolbar={
						canLoadSummary && attendanceRows.length > 0 ? (
							<div className="relative w-full sm:max-w-xs">
								<Search
									aria-hidden="true"
									className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-text-secondary"
								/>
								<Input
									aria-label="Cari NIM atau nama SR pada poin kehadiran"
									type="search"
									className="pl-9"
									placeholder="Cari NIM atau nama SR…"
									value={attendanceSearch}
									onChange={(event) => {
										setAttendanceSearch(event.target.value);
										setAttendancePage(1);
									}}
								/>
							</div>
						) : undefined
					}
					footer={
						attendanceTotalPages > 1 ? (
							<PaginationBar
								page={attendanceSafePage}
								totalPages={attendanceTotalPages}
								totalItems={filteredAttendance.length}
								itemLabel="SR"
								onPageChange={setAttendancePage}
							/>
						) : undefined
					}
				>
					{!canLoadSummary ? (
						<div className="p-4 sm:p-5">
							<ListMessage
								title="Rekap semua SR dibuka setelah Final"
								description="Saat ini rekap kehadiran semua SR hanya tersedia untuk HCO, Inti, dan SUPERADMIN."
							/>
						</div>
					) : attendanceQuery.isLoading ? (
						<div className="p-4 sm:p-5">
							<ListSkeleton rows={5} label="Memuat poin kehadiran…" />
						</div>
					) : attendanceQuery.error ? (
						<div className="p-4 sm:p-5">
							<ListMessage
								alert
								title="Poin kehadiran gagal dimuat"
								description={penilaianErrorMessage(attendanceQuery.error)}
							/>
						</div>
					) : attendanceRows.length === 0 ? (
						<div className="p-4 sm:p-5">
							<ListMessage
								title="Belum ada data kehadiran"
								description="Poin kehadiran SR pada periode ini akan muncul otomatis."
							/>
						</div>
					) : visibleAttendance.length === 0 ? (
						<div className="p-4 sm:p-5">
							<ListMessage
								title="SR tidak ditemukan"
								description="Coba kata kunci lain."
							/>
						</div>
					) : (
						<>
							<div className="border-border border-t md:hidden">
								<CompactList label="Rekap poin kehadiran SR">
									{visibleAttendance.map((row) => (
										<CompactRow
											key={row.userId}
											title={row.name}
											supporting={`${row.nim} · Hadir ${row.attendedCount}/${row.eventCount} · RESORA ${formatPenilaianScore(row.resoraPoints)} · Fallback ${formatPenilaianScore(row.fallbackPoints)}`}
											trailing={
												<span className="font-semibold text-foreground text-subtitle tabular-nums">
													{formatPenilaianScore(row.totalAttendancePoints)}
												</span>
											}
										/>
									))}
								</CompactList>
							</div>

							<div className="hidden overflow-x-auto border-border border-t md:block">
								<table className="w-full text-left text-body">
									<thead>
										<tr className="border-border border-b bg-surface-subtle/50 text-caption text-text-secondary">
											<th className="px-5 py-3 font-semibold">
												Senior Resident
											</th>
											<th className="px-3 py-3 text-right font-semibold">
												Hadir / Event
											</th>
											<th className="px-3 py-3 text-right font-semibold">
												RESORA
											</th>
											<th className="px-3 py-3 text-right font-semibold">
												Fallback
											</th>
											<th className="px-5 py-3 text-right font-semibold">
												Total Poin
											</th>
										</tr>
									</thead>
									<tbody className="divide-y divide-border">
										{visibleAttendance.map((row) => (
											<tr
												key={row.userId}
												className="transition-colors hover:bg-surface-hover"
											>
												<td className="px-5 py-3">
													<p className="font-semibold text-foreground">
														{row.name}
													</p>
													<p className="font-normal text-caption text-text-secondary tabular-nums">
														{row.nim}
													</p>
												</td>
												<td className="px-3 py-3 text-right font-normal text-caption text-text-secondary tabular-nums">
													{row.attendedCount} / {row.eventCount}
												</td>
												<td className="px-3 py-3 text-right tabular-nums">
													{formatPenilaianScore(row.resoraPoints)}
												</td>
												<td className="px-3 py-3 text-right tabular-nums">
													{formatPenilaianScore(row.fallbackPoints)}
												</td>
												<td className="px-5 py-3 text-right font-bold text-foreground tabular-nums">
													{formatPenilaianScore(row.totalAttendancePoints)}
												</td>
											</tr>
										))}
									</tbody>
								</table>
							</div>
						</>
					)}
				</DataCard>
			)}

			{subTab === "transactions" && (
				<DataCard
					stickyToolbar
					title="Transaksi Poin"
					tip="Kadep mengajukan poin tambahan atau pengurangan; pengurus HCO atau Inti lain memverifikasi sebelum masuk rekap."
					actions={
						canProposePoints && periodStatus !== "FINAL" ? (
							<Button
								type="button"
								size="sm"
								leftIcon={<Plus className="size-4" aria-hidden="true" />}
								onClick={() => setProposeOpen(true)}
							>
								Ajukan Poin
							</Button>
						) : undefined
					}
					toolbar={
						canLoadTransactions && allTransactions.length > 0 ? (
							<FilterPills
								label="Filter status transaksi poin"
								value={txFilter}
								onChange={setTxFilter}
								options={[
									{
										value: "ALL",
										label: `Semua (${allTransactions.length})`,
									},
									{ value: "PENDING", label: `Menunggu (${pendingTxCount})` },
									{
										value: "DECIDED",
										label: `Selesai (${allTransactions.length - pendingTxCount})`,
									},
								]}
							/>
						) : undefined
					}
				>
					{!canLoadTransactions ? (
						<div className="p-4 sm:p-5">
							<ListMessage
								title="Riwayat transaksi tersedia setelah Final"
								description="Transaksi poinmu yang disetujui akan muncul setelah periode difinalisasi."
							/>
						</div>
					) : transactionsQuery.isLoading ? (
						<div className="p-4 sm:p-5">
							<ListSkeleton rows={4} label="Memuat transaksi poin…" />
						</div>
					) : transactionsQuery.error ? (
						<div className="p-4 sm:p-5">
							<ListMessage
								alert
								title="Transaksi poin gagal dimuat"
								description={penilaianErrorMessage(transactionsQuery.error)}
							/>
						</div>
					) : allTransactions.length === 0 ? (
						<div className="p-4 sm:p-5">
							<ListMessage
								title="Belum ada transaksi poin"
								description="Usulan penambahan atau pengurangan poin pada periode ini akan muncul di sini."
							/>
						</div>
					) : visibleTransactions.length === 0 ? (
						<div className="p-4 sm:p-5">
							<ListMessage
								title="Tidak ada transaksi pada filter ini"
								description="Pilih filter lain di atas."
							/>
						</div>
					) : (
						<>
							{/* Mobile list */}
							<ul className="divide-y divide-border border-border border-t md:hidden">
								{visibleTransactions.map((tx) => {
									const st = transactionStatusMeta[tx.status];
									return (
										<li
											key={tx.id}
											className="flex items-center gap-3 px-3.5 py-2.5"
										>
											<span
												className={`grid h-10 min-w-12 shrink-0 place-items-center rounded-xl px-2 font-semibold text-label tabular-nums ${
													tx.transactionType === "ADDITION"
														? "bg-[var(--success-tint)] text-success"
														: "bg-[var(--danger-tint)] text-danger"
												}`}
											>
												{tx.transactionType === "ADDITION" ? "+" : "−"}
												{formatPenilaianScore(tx.points)}
											</span>
											<div className="min-w-0 flex-1 space-y-0.5">
												<div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
													<span className="truncate font-semibold text-foreground text-label">
														{tx.targetName ?? tx.targetUserId}
													</span>
													<StatusDot tone={st.tone}>{st.label}</StatusDot>
												</div>
												<p className="font-normal text-caption text-foreground">
													{tx.category}
												</p>
												<p className="line-clamp-1 font-normal text-caption text-text-secondary">
													{tx.reason} ·{" "}
													{tx.proposedByName ?? tx.proposedByUserId} ·{" "}
													{tx.occurredOn}
												</p>
											</div>
											{canApprovePoints &&
												tx.status === "PENDING" &&
												periodStatus !== "FINAL" && (
													<div className="-mr-2 flex shrink-0 items-center">
														<IconAction
															icon={Check}
															label="Setujui transaksi poin"
															tooltip="Setujui"
															tone="success"
															className="size-11"
															loading={
																decideTx.isPending &&
																decideTx.variables?.transactionId === tx.id &&
																decideTx.variables?.decision === "APPROVED"
															}
															disabled={decideTx.isPending}
															onClick={() =>
																decideTx.mutate({
																	evaluationPeriodId,
																	transactionId: tx.id,
																	decision: "APPROVED",
																})
															}
														/>
														<IconAction
															icon={X}
															label="Tolak transaksi poin"
															tooltip="Tolak"
															tone="danger"
															className="size-11"
															loading={
																decideTx.isPending &&
																decideTx.variables?.transactionId === tx.id &&
																decideTx.variables?.decision === "REJECTED"
															}
															disabled={decideTx.isPending}
															onClick={() =>
																decideTx.mutate({
																	evaluationPeriodId,
																	transactionId: tx.id,
																	decision: "REJECTED",
																})
															}
														/>
													</div>
												)}
										</li>
									);
								})}
							</ul>

							{/* Desktop table */}
							<div className="hidden overflow-x-auto border-border border-t md:block">
								<table className="w-full text-left text-body">
									<thead>
										<tr className="border-border border-b bg-surface-subtle/50 text-caption text-text-secondary">
											<th className="px-5 py-3 font-semibold">Poin</th>
											<th className="px-3 py-3 font-semibold">Target SR</th>
											<th className="px-3 py-3 font-semibold">
												Kategori & Alasan
											</th>
											<th className="px-3 py-3 font-semibold">
												Pengaju / Tanggal
											</th>
											<th className="px-3 py-3 font-semibold">Status</th>
											{canApprovePoints && periodStatus !== "FINAL" && (
												<th className="px-5 py-3 text-right font-semibold">
													Verifikasi
												</th>
											)}
										</tr>
									</thead>
									<tbody className="divide-y divide-border">
										{visibleTransactions.map((tx) => {
											const st = transactionStatusMeta[tx.status];
											return (
												<tr
													key={tx.id}
													className="transition-colors hover:bg-surface-hover"
												>
													<td className="px-5 py-3">
														<span
															className={`inline-flex min-w-14 items-center justify-center rounded-lg px-2.5 py-1 font-bold text-caption tabular-nums ${
																tx.transactionType === "ADDITION"
																	? "bg-[var(--success-tint)] text-success"
																	: "bg-[var(--danger-tint)] text-danger"
															}`}
														>
															{tx.transactionType === "ADDITION" ? "+" : "−"}
															{formatPenilaianScore(tx.points)}
														</span>
													</td>
													<td className="px-3 py-3 font-semibold text-foreground">
														{tx.targetName ?? tx.targetUserId}
													</td>
													<td className="max-w-sm px-3 py-3">
														<p className="font-medium text-foreground">
															{tx.category}
														</p>
														<p
															className="line-clamp-1 font-normal text-caption text-text-secondary"
															title={tx.reason}
														>
															{tx.reason}
														</p>
													</td>
													<td className="px-3 py-3 font-normal text-caption text-text-secondary">
														<p>{tx.proposedByName ?? tx.proposedByUserId}</p>
														<p className="tabular-nums">{tx.occurredOn}</p>
													</td>
													<td className="px-3 py-3">
														<StatusDot tone={st.tone}>{st.label}</StatusDot>
													</td>
													{canApprovePoints && periodStatus !== "FINAL" && (
														<td className="px-5 py-3 text-right">
															{tx.status === "PENDING" ? (
																<div className="inline-flex items-center gap-1.5">
																	<Button
																		type="button"
																		size="sm"
																		variant="outline"
																		className="border-success/40 text-success hover:border-success/60 hover:bg-[var(--success-tint)] hover:text-success"
																		leftIcon={
																			<Check
																				className="size-3.5"
																				aria-hidden="true"
																			/>
																		}
																		loading={
																			decideTx.isPending &&
																			decideTx.variables?.transactionId ===
																				tx.id &&
																			decideTx.variables?.decision ===
																				"APPROVED"
																		}
																		disabled={decideTx.isPending}
																		onClick={() =>
																			decideTx.mutate({
																				evaluationPeriodId,
																				transactionId: tx.id,
																				decision: "APPROVED",
																			})
																		}
																	>
																		Setujui
																	</Button>
																	<Button
																		type="button"
																		size="sm"
																		variant="outline"
																		className="border-danger/40 text-danger hover:border-danger/60 hover:bg-[var(--danger-tint)] hover:text-danger"
																		leftIcon={
																			<X
																				className="size-3.5"
																				aria-hidden="true"
																			/>
																		}
																		loading={
																			decideTx.isPending &&
																			decideTx.variables?.transactionId ===
																				tx.id &&
																			decideTx.variables?.decision ===
																				"REJECTED"
																		}
																		disabled={decideTx.isPending}
																		onClick={() =>
																			decideTx.mutate({
																				evaluationPeriodId,
																				transactionId: tx.id,
																				decision: "REJECTED",
																			})
																		}
																	>
																		Tolak
																	</Button>
																</div>
															) : (
																<span className="font-normal text-caption text-text-secondary">
																	—
																</span>
															)}
														</td>
													)}
												</tr>
											);
										})}
									</tbody>
								</table>
							</div>
						</>
					)}
				</DataCard>
			)}

			{/* Sheet: Propose Point Transaction */}
			{canProposePoints && periodStatus !== "FINAL" && (
				<BottomSheet
					open={proposeOpen}
					onOpenChange={setProposeOpen}
					title="Ajukan Transaksi Poin"
					description="Usulan diverifikasi pengurus HCO/Inti lain sebelum masuk rekap."
					footer={
						<div className="grid grid-cols-2 gap-2">
							<Button
								type="button"
								variant="outline"
								size="lg"
								disabled={proposeTx.isPending}
								onClick={() => setProposeOpen(false)}
							>
								Batal
							</Button>
							<Button
								type="button"
								size="lg"
								loading={proposeTx.isPending}
								disabled={
									!txTargetUserId.trim() ||
									!txCategory.trim() ||
									!txReason.trim() ||
									!(Number(txPoints) > 0) ||
									proposeTx.isPending
								}
								onClick={() =>
									proposeTx.mutate({
										evaluationPeriodId,
										targetUserId: txTargetUserId.trim(),
										transactionType: txType,
										points: Number(txPoints),
										category: txCategory.trim(),
										reason: txReason.trim(),
										occurredOn: txOccurredOn,
									})
								}
							>
								Kirim Usulan
							</Button>
						</div>
					}
				>
					<div className="space-y-4">
						<FieldGroup htmlFor="tx-target" label="Anggota SR">
							{rosterOptions.length > 0 ? (
								<Select
									id="tx-target"
									value={txTargetUserId}
									onChange={(e) => setTxTargetUserId(e.target.value)}
								>
									<option value="">Pilih anggota SR…</option>
									{rosterOptions.map((opt) => (
										<option key={opt.userId} value={opt.userId}>
											{opt.label}
										</option>
									))}
								</Select>
							) : (
								<Input
									id="tx-target"
									placeholder="User ID SR"
									value={txTargetUserId}
									onChange={(e) => setTxTargetUserId(e.target.value)}
								/>
							)}
						</FieldGroup>

						<div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
							<FieldGroup htmlFor="tx-type" label="Jenis">
								<Select
									id="tx-type"
									value={txType}
									onChange={(e) =>
										setTxType(e.target.value as "ADDITION" | "DEDUCTION")
									}
								>
									<option value="ADDITION">Penambahan (+)</option>
									<option value="DEDUCTION">Pengurangan (−)</option>
								</Select>
							</FieldGroup>

							<FieldGroup htmlFor="tx-points" label="Jumlah Poin">
								<Input
									id="tx-points"
									type="number"
									min={0.5}
									max={1000}
									step={0.5}
									value={txPoints}
									onChange={(e) => setTxPoints(e.target.value)}
								/>
							</FieldGroup>

							<FieldGroup htmlFor="tx-date" label="Tanggal">
								<Input
									id="tx-date"
									type="date"
									value={txOccurredOn}
									onChange={(e) => setTxOccurredOn(e.target.value)}
								/>
							</FieldGroup>
						</div>

						<FieldGroup
							htmlFor="tx-category"
							label="Kategori Penghargaan / Pelanggaran"
						>
							<Input
								id="tx-category"
								placeholder="Contoh: Inisiatif Tambahan / Keterlambatan Jadwal"
								value={txCategory}
								onChange={(e) => setTxCategory(e.target.value)}
							/>
						</FieldGroup>

						<FieldGroup htmlFor="tx-reason" label="Justifikasi (Wajib)">
							<Textarea
								id="tx-reason"
								rows={3}
								placeholder="Ringkasan bukti atau konteks pengajuan"
								value={txReason}
								onChange={(e) => setTxReason(e.target.value)}
							/>
						</FieldGroup>
					</div>
				</BottomSheet>
			)}
		</PenilaianStack>
	);
}
