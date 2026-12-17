"use client";

import { BottomSheet } from "@resora/ui/components/bottom-sheet";
import { Input } from "@resora/ui/components/input";
import { Textarea } from "@resora/ui/components/textarea";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
	Ban,
	BarChart3,
	ChevronDown,
	RefreshCw,
	RotateCcw,
	Search,
	ShieldAlert,
	UserRound,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import {
	ListGroup,
	ListMessage,
	ListRow,
	ListSkeleton,
	StatusDot,
} from "@/components/native/list";
import { Button } from "@/components/ui/button";
import { trpc } from "@/utils/trpc";
import {
	CompactList,
	CompactRow,
	FieldGroup,
	MetricTile,
	PenilaianCallout,
	PenilaianSection,
	PenilaianStack,
	PenilaianSurface,
} from "../penilaian-shared";
import { formatPenilaianScore, penilaianErrorMessage } from "../penilaian-ui";
import { formatBuildingLabel, formatFormDateTime } from "./forms-ui";

export function FormResultsPanel({
	formId,
	mode,
	canViewComments,
	periodFinal,
}: {
	formId: string;
	mode: "results" | "responses";
	canViewComments: boolean;
	periodFinal: boolean;
}) {
	const queryClient = useQueryClient();
	const [targetSearch, setTargetSearch] = useState("");
	const [targetPickerOpen, setTargetPickerOpen] = useState(false);
	const [selectedTargetId, setSelectedTargetId] = useState<string | null>(null);
	const [exclusionModal, setExclusionModal] = useState<{
		responseId: string;
		exclude: boolean;
		respondentName: string;
	} | null>(null);
	const [reason, setReason] = useState("");

	const resultsQuery = useQuery({
		...trpc.penilaian.forms.results.queryOptions({ formId }),
		retry: false,
		meta: { errorHandledLocally: true },
	});

	const activeTargetId =
		selectedTargetId ?? resultsQuery.data?.targets[0]?.userId ?? null;

	const targetDetailQuery = useQuery({
		...trpc.penilaian.forms.targetResult.queryOptions({
			formId,
			targetUserId: activeTargetId ?? "",
		}),
		enabled: Boolean(activeTargetId),
		retry: false,
		meta: { errorHandledLocally: true },
	});

	const excludeMutation = useMutation({
		...trpc.penilaian.forms.excludeResponse.mutationOptions(),
		onSuccess: () => {
			toast.success("Respons dikecualikan dari rekap.");
			setExclusionModal(null);
			setReason("");
			void queryClient.invalidateQueries({
				queryKey: trpc.penilaian.pathKey(),
			});
		},
		onError: (err) => toast.error(penilaianErrorMessage(err)),
	});

	const restoreMutation = useMutation({
		...trpc.penilaian.forms.restoreResponse.mutationOptions(),
		onSuccess: () => {
			toast.success("Respons dipulihkan ke rekap.");
			setExclusionModal(null);
			setReason("");
			void queryClient.invalidateQueries({
				queryKey: trpc.penilaian.pathKey(),
			});
		},
		onError: (err) => toast.error(penilaianErrorMessage(err)),
	});

	if (resultsQuery.isLoading) {
		return <ListSkeleton rows={4} label="Memuat rekap formulir…" />;
	}

	if (resultsQuery.error || !resultsQuery.data) {
		return (
			<ListMessage
				alert
				title="Gagal memuat hasil"
				description={penilaianErrorMessage(resultsQuery.error)}
				action={
					<Button
						variant="outline"
						size="sm"
						leftIcon={<RefreshCw className="size-3.5" aria-hidden="true" />}
						onClick={() => void resultsQuery.refetch()}
					>
						Coba lagi
					</Button>
				}
			/>
		);
	}

	const summary = resultsQuery.data;
	const needle = targetSearch.trim().toLowerCase();
	const filteredTargets = summary.targets.filter(
		(t) =>
			!needle ||
			t.name.toLowerCase().includes(needle) ||
			(t.departmentName ?? "").toLowerCase().includes(needle) ||
			(t.buildingName ?? "").toLowerCase().includes(needle),
	);
	const selectedTarget = summary.targets.find(
		(t) => t.userId === activeTargetId,
	);
	const mutationPending =
		excludeMutation.isPending || restoreMutation.isPending;

	const targetSubtitle = (target: (typeof summary.targets)[number]) =>
		[
			formatBuildingLabel(target.buildingName, target.buildingCode),
			target.departmentName,
		]
			.filter(Boolean)
			.join(" · ");
	const targetMeta = (target: (typeof summary.targets)[number]) =>
		mode === "results"
			? target.averageScaleTotal !== null
				? `Rata-rata ${formatPenilaianScore(target.averageScaleTotal)}`
				: "Belum ada skor"
			: `${target.responseCount} respons`;

	return (
		<PenilaianStack>
			<div className="grid grid-cols-2 gap-2 sm:grid-cols-4 md:gap-2.5">
				<MetricTile label="Respons valid" value={summary.responseCount} />
				<MetricTile label="Responden" value={summary.respondentCount} />
				<MetricTile
					label="Target dinilai"
					value={summary.targetsWithResponses}
				/>
				<MetricTile
					label="Dikecualikan"
					value={summary.excludedCount}
					tone={summary.excludedCount > 0 ? "danger" : "neutral"}
				/>
			</div>

			{/* Phones: pick the target in a sheet so its result stays in view */}
			{selectedTarget && (
				<button
					type="button"
					aria-haspopup="dialog"
					onClick={() => setTargetPickerOpen(true)}
					className="flex min-h-14 w-full items-center gap-3 rounded-2xl bg-surface px-3.5 py-2 text-left shadow-[var(--elevation-card)] focus-visible:outline-2 focus-visible:outline-ring active:bg-surface-subtle md:hidden"
				>
					<span className="min-w-0 flex-1">
						<span className="block font-normal text-caption text-text-secondary">
							Target SR · {targetMeta(selectedTarget)}
						</span>
						<span className="block truncate font-semibold text-foreground text-label">
							{selectedTarget.name}
						</span>
					</span>
					<span className="flex shrink-0 items-center gap-1 font-semibold text-caption text-primary-text">
						Ganti
						<ChevronDown className="size-4" aria-hidden="true" />
					</span>
				</button>
			)}

			<BottomSheet
				open={targetPickerOpen}
				onOpenChange={setTargetPickerOpen}
				title={`Pilih Target SR (${summary.targets.length})`}
			>
				<div className="space-y-2">
					<div className="relative">
						<Search
							aria-hidden="true"
							className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-text-secondary"
						/>
						<Input
							aria-label="Cari target SR"
							type="search"
							className="pl-9"
							placeholder="Cari nama, departemen, atau gedung…"
							value={targetSearch}
							onChange={(e) => setTargetSearch(e.target.value)}
						/>
					</div>
					{filteredTargets.length === 0 ? (
						<ListMessage
							title="Target tidak ditemukan"
							description="Coba kata kunci lain."
						/>
					) : (
						<CompactList label="Daftar target SR" className="-mx-3.5">
							{filteredTargets.map((target) => (
								<CompactRow
									key={target.userId}
									title={target.name}
									supporting={targetSubtitle(target) || undefined}
									trailing={
										<span
											className={
												target.userId === activeTargetId
													? "font-semibold text-caption text-primary-text"
													: "text-caption text-text-secondary"
											}
										>
											{target.userId === activeTargetId
												? "Dipilih"
												: targetMeta(target)}
										</span>
									}
									chevron={false}
									onClick={() => {
										setSelectedTargetId(target.userId);
										setTargetPickerOpen(false);
									}}
								/>
							))}
						</CompactList>
					)}
				</div>
			</BottomSheet>

			<PenilaianSection
				title={`Pilih Target SR (${summary.targets.length})`}
				className={selectedTarget ? "max-md:hidden" : undefined}
			>
				{!summary.targets.length ? (
					<ListMessage
						icon={<BarChart3 aria-hidden="true" />}
						title="Belum ada target"
						description="Belum ada SR aktif pada roster periode ini."
					/>
				) : (
					<div className="space-y-3">
						{summary.targets.length > 6 && (
							<div className="relative sm:max-w-xs">
								<Search
									aria-hidden="true"
									className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-text-secondary"
								/>
								<Input
									aria-label="Cari target SR"
									type="search"
									className="pl-9"
									placeholder="Cari nama, departemen, atau gedung…"
									value={targetSearch}
									onChange={(e) => setTargetSearch(e.target.value)}
								/>
							</div>
						)}

						{filteredTargets.length === 0 ? (
							<ListMessage
								title="Target tidak ditemukan"
								description="Coba kata kunci lain."
							/>
						) : (
							<ListGroup label="Daftar target SR">
								{filteredTargets.map((target) => {
									const selected = target.userId === activeTargetId;
									return (
										<ListRow
											key={target.userId}
											leading={<UserRound aria-hidden="true" />}
											tone={selected ? "primary" : "neutral"}
											title={target.name}
											supporting={targetSubtitle(target) || undefined}
											meta={targetMeta(target)}
											trailing={
												<StatusDot
													tone={
														target.responseCount > 0 ? "success" : "neutral"
													}
												>
													{target.responseCount}
												</StatusDot>
											}
											onClick={() => setSelectedTargetId(target.userId)}
										/>
									);
								})}
							</ListGroup>
						)}
					</div>
				)}
			</PenilaianSection>

			{selectedTarget && (
				<PenilaianSection
					title={
						mode === "results"
							? `Rincian Pertanyaan · ${selectedTarget.name}`
							: `Respons Individual · ${selectedTarget.name}`
					}
				>
					{targetDetailQuery.isLoading ? (
						<ListSkeleton rows={3} label="Memuat detail target…" />
					) : targetDetailQuery.error || !targetDetailQuery.data ? (
						<ListMessage
							alert
							title="Gagal memuat detail target"
							description={penilaianErrorMessage(targetDetailQuery.error)}
						/>
					) : mode === "results" ? (
						<div className="space-y-2 md:space-y-3">
							{targetDetailQuery.data.perQuestion.map((q, index) => (
								<PenilaianSurface
									key={q.id}
									className="space-y-2 md:space-y-2.5"
								>
									<div className="flex items-start justify-between gap-2">
										<p className="text-foreground text-subtitle">
											{index + 1}. {q.title}
										</p>
										<span className="shrink-0 font-normal text-caption text-text-secondary tabular-nums">
											{q.answered} jawaban
										</span>
									</div>
									{q.kind === "SCALE_5" && (
										<div className="space-y-2">
											<p className="text-caption text-primary-text">
												Rata-rata: {formatPenilaianScore(q.average)} / 5
											</p>
											<div className="grid grid-cols-5 gap-1.5 text-center font-normal text-caption">
												{(q.distribution ?? []).map((cnt, idx) => (
													<div
														key={idx}
														className="rounded-xl bg-surface-subtle py-1 md:py-2"
													>
														<p className="text-text-secondary">
															<span className="max-md:sr-only">Skala </span>
															{idx + 1}
														</p>
														<p className="font-bold text-foreground tabular-nums">
															{cnt}
														</p>
													</div>
												))}
											</div>
										</div>
									)}
									{q.kind === "CHOICE" && (
										<div className="space-y-1.5">
											{(q.options ?? []).map((opt, idx) => (
												<div
													key={`${q.id}-opt-${idx}`}
													className="flex items-center justify-between rounded-xl bg-surface-subtle px-3 py-2 font-normal text-caption"
												>
													<span className="text-foreground">{opt}</span>
													<span className="font-bold tabular-nums">
														{q.distribution?.[idx] ?? 0}
													</span>
												</div>
											))}
										</div>
									)}
								</PenilaianSurface>
							))}
						</div>
					) : !canViewComments ? (
						<ListMessage
							icon={<ShieldAlert aria-hidden="true" />}
							title="Akses dibatasi"
							description="Identitas responden dan komentar hanya dapat diakses oleh HCO aktif dan SUPERADMIN."
						/>
					) : !targetDetailQuery.data.responses.length ? (
						<ListMessage
							title="Belum ada respons"
							description="Target ini belum menerima respons pada formulir ini."
						/>
					) : (
						<div className="space-y-3">
							{targetDetailQuery.data.responses.map((resp) => (
								<PenilaianSurface key={resp.id} className="space-y-3">
									<div className="flex flex-wrap items-start justify-between gap-2">
										<div className="min-w-0">
											<p className="text-foreground text-subtitle">
												{resp.respondentName}
											</p>
											<p className="font-normal text-caption text-text-secondary">
												{resp.respondentKey} ·{" "}
												{formatFormDateTime(resp.submittedAt)}
											</p>
										</div>
										<div className="flex items-center gap-2">
											{resp.scaleTotal !== null && (
												<span className="rounded-md bg-surface-subtle px-2 py-0.5 text-caption text-foreground tabular-nums">
													Skor {resp.scaleTotal}
												</span>
											)}
											<StatusDot tone={resp.excluded ? "danger" : "success"}>
												{resp.excluded ? "Dikecualikan" : "Aktif"}
											</StatusDot>
										</div>
									</div>

									{resp.excluded && (
										<PenilaianCallout tone="danger">
											Alasan pengecualian: {resp.excluded.reason}
										</PenilaianCallout>
									)}

									<div className="space-y-1.5 border-border border-t pt-2.5 font-normal text-caption">
										{targetDetailQuery.data.perQuestion.map((q) => {
											const val = resp.answers[q.id];
											if (val === undefined) return null;
											const display =
												q.kind === "CHOICE" && typeof val === "number"
													? (q.options?.[val] ?? String(val))
													: String(val);
											return (
												<div key={q.id} className="flex gap-3">
													<span className="min-w-0 flex-1 text-text-secondary">
														{q.title}
													</span>
													<span className="font-semibold text-foreground">
														{display}
													</span>
												</div>
											);
										})}
									</div>

									<div className="flex justify-end border-border border-t pt-2.5">
										<Button
											type="button"
											size="sm"
											variant="outline"
											leftIcon={
												resp.excluded ? (
													<RotateCcw className="size-3.5" aria-hidden="true" />
												) : (
													<Ban className="size-3.5" aria-hidden="true" />
												)
											}
											disabled={periodFinal}
											onClick={() => {
												setReason("");
												setExclusionModal({
													responseId: resp.id,
													exclude: !resp.excluded,
													respondentName: resp.respondentName,
												});
											}}
										>
											{resp.excluded
												? "Pulihkan Respons"
												: "Kecualikan Respons"}
										</Button>
									</div>
								</PenilaianSurface>
							))}
						</div>
					)}
				</PenilaianSection>
			)}

			<BottomSheet
				open={Boolean(exclusionModal)}
				onOpenChange={(next) => {
					if (!next) setExclusionModal(null);
				}}
				title={
					exclusionModal?.exclude ? "Kecualikan Respons" : "Pulihkan Respons"
				}
				description={
					exclusionModal
						? `Responden: ${exclusionModal.respondentName}. Aksi ini tercatat di audit.`
						: undefined
				}
				footer={
					<div className="grid grid-cols-2 gap-2">
						<Button
							type="button"
							variant="outline"
							size="lg"
							disabled={mutationPending}
							onClick={() => setExclusionModal(null)}
						>
							Batal
						</Button>
						<Button
							type="button"
							size="lg"
							variant={exclusionModal?.exclude ? "danger" : "primary"}
							loading={mutationPending}
							disabled={mutationPending || !reason.trim()}
							onClick={() => {
								if (!exclusionModal) return;
								const payload = {
									responseId: exclusionModal.responseId,
									reason: reason.trim(),
								};
								if (exclusionModal.exclude) excludeMutation.mutate(payload);
								else restoreMutation.mutate(payload);
							}}
						>
							{exclusionModal?.exclude ? "Kecualikan" : "Pulihkan"}
						</Button>
					</div>
				}
			>
				<FieldGroup htmlFor="exclusion-reason" label="Alasan (Wajib)">
					<Textarea
						id="exclusion-reason"
						rows={3}
						maxLength={500}
						value={reason}
						onChange={(e) => setReason(e.target.value)}
						placeholder="Contoh: NIM tidak sesuai atau pengisian asal-asalan"
					/>
				</FieldGroup>
			</BottomSheet>
		</PenilaianStack>
	);
}
