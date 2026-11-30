"use client";

import { BottomSheet } from "@resora/ui/components/bottom-sheet";
import { Textarea } from "@resora/ui/components/textarea";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BarChart3, ShieldAlert, UserRound } from "lucide-react";
import { useState } from "react";
import {
	ListGroup,
	ListMessage,
	ListRow,
	ListSkeleton,
	SectionLabel,
	StatusDot,
} from "@/components/native/list";
import { Button } from "@/components/ui/button";
import { trpc } from "@/utils/trpc";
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
	const [selectedTargetId, setSelectedTargetId] = useState<string | null>(null);
	const [exclusionModal, setExclusionModal] = useState<{
		responseId: string;
		exclude: boolean;
		respondentName: string;
	} | null>(null);
	const [reason, setReason] = useState("");
	const [actionError, setActionError] = useState("");
	const [actionFeedback, setActionFeedback] = useState("");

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
			setActionError("");
			setActionFeedback("Respons dikecualikan dari rekap.");
			setExclusionModal(null);
			setReason("");
			void queryClient.invalidateQueries();
		},
		onError: (err) => setActionError(penilaianErrorMessage(err)),
	});

	const restoreMutation = useMutation({
		...trpc.penilaian.forms.restoreResponse.mutationOptions(),
		onSuccess: () => {
			setActionError("");
			setActionFeedback("Respons dipulihkan ke rekap.");
			setExclusionModal(null);
			setReason("");
			void queryClient.invalidateQueries();
		},
		onError: (err) => setActionError(penilaianErrorMessage(err)),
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
					<Button variant="outline" onClick={() => void resultsQuery.refetch()}>
						Coba lagi
					</Button>
				}
			/>
		);
	}

	const summary = resultsQuery.data;
	const selectedTarget = summary.targets.find(
		(t) => t.userId === activeTargetId,
	);
	const mutationPending =
		excludeMutation.isPending || restoreMutation.isPending;

	return (
		<div className="space-y-4">
			<div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
				{[
					["Respons valid", summary.responseCount],
					["Responden", summary.respondentCount],
					["Target dinilai", summary.targetsWithResponses],
					["Dikecualikan", summary.excludedCount],
				].map(([label, val]) => (
					<div
						key={String(label)}
						className="rounded-2xl border border-border bg-surface p-3"
					>
						<p className="text-[11px] text-text-secondary">{label}</p>
						<p className="mt-0.5 font-bold text-foreground text-xl tabular-nums">
							{val}
						</p>
					</div>
				))}
			</div>

			{actionFeedback && (
				<p
					role="status"
					className="rounded-xl border border-border bg-[var(--success-tint)] px-3.5 py-2.5 font-medium text-sm text-success"
				>
					{actionFeedback}
				</p>
			)}

			<SectionLabel>Pilih target SR ({summary.targets.length})</SectionLabel>
			{!summary.targets.length ? (
				<ListMessage
					icon={<BarChart3 aria-hidden="true" />}
					title="Belum ada target"
					description="Belum ada SR aktif pada roster periode ini."
				/>
			) : (
				<ListGroup label="Daftar target SR">
					{summary.targets.map((target) => {
						const selected = target.userId === activeTargetId;
						const sub = [
							formatBuildingLabel(target.buildingName, target.buildingCode),
							target.departmentName,
						]
							.filter(Boolean)
							.join(" · ");
						return (
							<ListRow
								key={target.userId}
								leading={<UserRound aria-hidden="true" />}
								tone={selected ? "primary" : "neutral"}
								title={target.name}
								supporting={sub || undefined}
								meta={
									mode === "results"
										? target.averageScaleTotal !== null
											? `Rata-rata ${formatPenilaianScore(target.averageScaleTotal)}`
											: "Belum ada skor"
										: `${target.responseCount} respons`
								}
								trailing={
									<StatusDot
										tone={target.responseCount > 0 ? "success" : "neutral"}
									>
										{target.responseCount}
									</StatusDot>
								}
								onClick={() => {
									setSelectedTargetId(target.userId);
									setActionFeedback("");
								}}
							/>
						);
					})}
				</ListGroup>
			)}

			{selectedTarget && (
				<section className="space-y-3">
					<SectionLabel>
						{mode === "results"
							? `Rincian pertanyaan · ${selectedTarget.name}`
							: `Respons individual · ${selectedTarget.name}`}
					</SectionLabel>

					{targetDetailQuery.isLoading ? (
						<ListSkeleton rows={3} label="Memuat detail target…" />
					) : targetDetailQuery.error || !targetDetailQuery.data ? (
						<ListMessage
							alert
							title="Gagal memuat detail target"
							description={penilaianErrorMessage(targetDetailQuery.error)}
						/>
					) : mode === "results" ? (
						<div className="space-y-2.5">
							{targetDetailQuery.data.perQuestion.map((q, index) => (
								<div
									key={q.id}
									className="rounded-2xl border border-border bg-surface p-3.5"
								>
									<div className="flex items-start justify-between gap-2">
										<p className="font-semibold text-foreground text-sm">
											{index + 1}. {q.title}
										</p>
										<span className="shrink-0 text-text-secondary text-xs tabular-nums">
											{q.answered} jawaban
										</span>
									</div>
									{q.kind === "SCALE_5" && (
										<div className="mt-2 space-y-1.5">
											<p className="font-semibold text-[var(--primary-text)] text-xs">
												Rata-rata: {formatPenilaianScore(q.average)} / 5
											</p>
											<div className="grid grid-cols-5 gap-1.5 text-center text-[11px]">
												{(q.distribution ?? []).map((cnt, idx) => (
													<div
														key={idx}
														className="rounded-lg bg-surface-subtle py-1.5"
													>
														<p className="text-text-secondary">
															Skala {idx + 1}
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
										<div className="mt-2 space-y-1">
											{(q.options ?? []).map((opt, idx) => (
												<div
													key={`${q.id}-opt-${idx}`}
													className="flex items-center justify-between rounded-lg bg-surface-subtle px-2.5 py-1.5 text-xs"
												>
													<span>{opt}</span>
													<span className="font-bold tabular-nums">
														{q.distribution?.[idx] ?? 0}
													</span>
												</div>
											))}
										</div>
									)}
								</div>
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
						<div className="space-y-2.5">
							{targetDetailQuery.data.responses.map((resp) => (
								<div
									key={resp.id}
									className="space-y-2 rounded-2xl border border-border bg-surface p-3.5"
								>
									<div className="flex flex-wrap items-start justify-between gap-2">
										<div className="min-w-0">
											<p className="font-semibold text-foreground text-sm">
												{resp.respondentName}
											</p>
											<p className="text-text-secondary text-xs">
												NIM/Kunci: {resp.respondentKey} ·{" "}
												{formatFormDateTime(resp.submittedAt)}
											</p>
										</div>
										<div className="flex items-center gap-2">
											{resp.scaleTotal !== null && (
												<span className="rounded-lg bg-surface-subtle px-2 py-1 font-bold text-xs tabular-nums">
													Skor {resp.scaleTotal}
												</span>
											)}
											<StatusDot tone={resp.excluded ? "danger" : "success"}>
												{resp.excluded ? "Dikecualikan" : "Aktif"}
											</StatusDot>
										</div>
									</div>

									{resp.excluded && (
										<p className="rounded-lg bg-[var(--danger-tint)] px-3 py-2 text-danger text-xs">
											Alasan pengecualian: {resp.excluded.reason}
										</p>
									)}

									<div className="space-y-1 border-border border-t pt-2 text-xs">
										{targetDetailQuery.data.perQuestion.map((q) => {
											const val = resp.answers[q.id];
											if (val === undefined) return null;
											const display =
												q.kind === "CHOICE" && typeof val === "number"
													? (q.options?.[val] ?? String(val))
													: String(val);
											return (
												<div key={q.id} className="flex gap-2">
													<span className="min-w-0 flex-1 text-text-secondary">
														{q.title}:
													</span>
													<span className="font-medium text-foreground">
														{display}
													</span>
												</div>
											);
										})}
									</div>

									<div className="flex justify-end pt-1">
										<Button
											type="button"
											size="sm"
											variant="outline"
											disabled={periodFinal}
											onClick={() => {
												setActionError("");
												setReason("");
												setExclusionModal({
													responseId: resp.id,
													exclude: !resp.excluded,
													respondentName: resp.respondentName,
												});
											}}
										>
											{resp.excluded ? "Pulihkan respons" : "Kecualikan"}
										</Button>
									</div>
								</div>
							))}
						</div>
					)}
				</section>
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
					<>
						<Button
							type="button"
							variant="outline"
							disabled={mutationPending}
							onClick={() => setExclusionModal(null)}
						>
							Batal
						</Button>
						<Button
							type="button"
							variant={exclusionModal?.exclude ? "danger" : "primary"}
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
							{mutationPending
								? "Menyimpan…"
								: exclusionModal?.exclude
									? "Kecualikan"
									: "Pulihkan"}
						</Button>
					</>
				}
			>
				<div className="space-y-3">
					{actionError && (
						<p
							role="alert"
							className="rounded-xl border border-border bg-[var(--danger-tint)] px-3 py-2 font-medium text-danger text-xs"
						>
							{actionError}
						</p>
					)}
					<div className="space-y-1.5">
						<label
							htmlFor="exclusion-reason"
							className="font-medium text-foreground text-xs"
						>
							Alasan wajib
						</label>
						<Textarea
							id="exclusion-reason"
							rows={3}
							maxLength={500}
							value={reason}
							onChange={(e) => setReason(e.target.value)}
							placeholder="Contoh: NIM tidak sesuai atau pengisian asal-asalan"
						/>
					</div>
				</div>
			</BottomSheet>
		</div>
	);
}
