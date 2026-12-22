"use client";

import {
	ArrowCounterClockwise,
	ChartBar,
	Prohibit,
	Users,
} from "@phosphor-icons/react";
import { ActionMenu } from "@resora/ui/components/action-menu";
import { Badge } from "@resora/ui/components/badge";
import { Card, CardBody, CardHeader } from "@resora/ui/components/card";
import { Dialog } from "@resora/ui/components/dialog";
import { EmptyState } from "@resora/ui/components/empty-state";
import { TextAreaField } from "@resora/ui/components/field";
import { ListRow } from "@resora/ui/components/list-row";
import { LoadingBar } from "@resora/ui/components/loading-bar";
import { SearchFilterBar } from "@resora/ui/components/search-filter-bar";
import { Sheet } from "@resora/ui/components/sheet";
import { SkeletonRow } from "@resora/ui/components/skeleton";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as React from "react";
import { notify } from "@/lib/notify";
import { trpc } from "@/utils/trpc";
import { formErrorMessage } from "./form-errors";

export interface FormResultsPanelProps {
	formId: string;
	periodFinal: boolean;
}

function formatDateTime(value: string): string {
	const d = new Date(value);
	if (Number.isNaN(d.getTime())) return value;
	return new Intl.DateTimeFormat("id-ID", {
		day: "numeric",
		month: "short",
		hour: "2-digit",
		minute: "2-digit",
		timeZone: "Asia/Jakarta",
	}).format(d);
}

function formatScore(value: number): string {
	return value.toLocaleString("id-ID", { maximumFractionDigits: 1 });
}

export function FormResultsPanel({
	formId,
	periodFinal,
}: FormResultsPanelProps) {
	const queryClient = useQueryClient();
	const [search, setSearch] = React.useState("");
	const [selectedTarget, setSelectedTarget] = React.useState<{
		userId: string;
		name: string;
	} | null>(null);
	const [moderationAction, setModerationAction] = React.useState<{
		kind: "exclude" | "restore";
		responseId: string;
		respondentName: string;
	} | null>(null);
	const [reason, setReason] = React.useState("");

	const resultsQuery = useQuery({
		...trpc.penilaian.forms.results.queryOptions({ formId }),
		enabled: Boolean(formId),
		retry: false,
	});

	const targetResultQuery = useQuery({
		...trpc.penilaian.forms.targetResult.queryOptions({
			formId,
			targetUserId: selectedTarget?.userId ?? "",
		}),
		enabled: Boolean(formId && selectedTarget?.userId),
		retry: false,
	});

	const excludeMutation = useMutation(
		trpc.penilaian.forms.excludeResponse.mutationOptions(),
	);
	const restoreMutation = useMutation(
		trpc.penilaian.forms.restoreResponse.mutationOptions(),
	);
	const moderating = excludeMutation.isPending || restoreMutation.isPending;

	async function handleConfirmModeration() {
		if (!moderationAction) return;
		const trimmed = reason.trim();
		if (trimmed.length < 3) {
			notify.error("Isi alasan minimal 3 karakter.");
			return;
		}
		try {
			if (moderationAction.kind === "exclude") {
				await excludeMutation.mutateAsync({
					responseId: moderationAction.responseId,
					reason: trimmed,
				});
				notify.success("Respons dikecualikan dari perhitungan.");
			} else {
				await restoreMutation.mutateAsync({
					responseId: moderationAction.responseId,
					reason: trimmed,
				});
				notify.success("Respons dipulihkan ke perhitungan.");
			}
			setModerationAction(null);
			setReason("");
			await queryClient.invalidateQueries({ queryKey: [["penilaian"]] });
		} catch (error) {
			notify.error(formErrorMessage(error));
		}
	}

	if (resultsQuery.isLoading) {
		return (
			<Card>
				<CardBody className="flex flex-col gap-3">
					<LoadingBar label="Memuat hasil formulir" />
					<SkeletonRow />
					<SkeletonRow />
				</CardBody>
			</Card>
		);
	}

	const results = resultsQuery.data;
	if (!results) {
		return (
			<EmptyState
				illustration={<ChartBar size={40} />}
				title="Hasil belum tersedia"
				description="Data progres dan respons akan muncul di sini setelah formulir diterbitkan."
			/>
		);
	}

	const q = search.trim().toLowerCase();
	const filteredTargets = results.targets.filter((target) => {
		if (!q) return true;
		return [target.name, target.buildingName ?? "", target.departmentName ?? ""]
			.join(" ")
			.toLowerCase()
			.includes(q);
	});

	return (
		<div className="flex flex-col gap-5" data-testid="form-results-panel">
			<div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
				<Card padding="default">
					<p className="rs-text-caption text-[var(--rs-ink-muted)]">
						Respons sah
					</p>
					<p
						className="rs-text-section rs-tabular mt-1 text-[var(--rs-ink)]"
						data-testid="form-results-valid-count"
					>
						{results.responseCount}
					</p>
				</Card>
				<Card padding="default">
					<p className="rs-text-caption text-[var(--rs-ink-muted)]">
						Responden unik
					</p>
					<p className="rs-text-section rs-tabular mt-1 text-[var(--rs-ink)]">
						{results.respondentCount}
					</p>
				</Card>
				<Card padding="default">
					<p className="rs-text-caption text-[var(--rs-ink-muted)]">
						Target terisi
					</p>
					<p className="rs-text-section rs-tabular mt-1 text-[var(--rs-ink)]">
						{results.targetsWithResponses}/{results.targets.length}
					</p>
				</Card>
				<Card padding="default">
					<p className="rs-text-caption text-[var(--rs-ink-muted)]">
						Dikecualikan
					</p>
					<p className="rs-text-section rs-tabular mt-1 text-[var(--rs-ink)]">
						{results.excludedCount}
					</p>
				</Card>
			</div>

			<SearchFilterBar
				value={search}
				onValueChange={setSearch}
				ariaLabel="Cari target hasil formulir"
				placeholder="Cari nama SR, gedung, atau departemen..."
			/>

			<Card>
				<CardHeader title="Ringkasan respons SR">
					<p className="rs-text-support mt-1 text-[var(--rs-ink-muted)]">
						Pilih target untuk melihat rincian per pertanyaan dan respons
						individual.
					</p>
				</CardHeader>
				<CardBody className="p-0">
					{filteredTargets.length === 0 ? (
						<div className="p-5">
							<EmptyState
								illustration={<Users size={36} />}
								title="Tidak ada target yang cocok"
								description="Ubah kata kunci pencarian untuk melihat daftar target SR."
							/>
						</div>
					) : (
						<div className="flex flex-col divide-y divide-[var(--rs-line)]">
							{filteredTargets.map((target) => (
								<ListRow
									key={target.userId}
									title={target.name}
									meta={[target.buildingName, target.departmentName]
										.filter(Boolean)
										.join(" · ")}
									onPress={() =>
										setSelectedTarget({
											userId: target.userId,
											name: target.name,
										})
									}
									data-testid={`form-result-target-${target.userId}`}
									trailing={
										<div className="flex items-center gap-2">
											{target.averageScore !== null && (
												<Badge tone="info">
													<span className="rs-tabular">
														Rata-rata {formatScore(target.averageScore)}/100
													</span>
												</Badge>
											)}
											<Badge
												tone={target.responseCount > 0 ? "success" : "neutral"}
											>
												<span className="rs-tabular">
													{target.responseCount} respons
												</span>
											</Badge>
										</div>
									}
								/>
							))}
						</div>
					)}
				</CardBody>
			</Card>

			<Sheet
				open={Boolean(selectedTarget)}
				onOpenChange={(open) => {
					if (!open) setSelectedTarget(null);
				}}
				side="right"
				title={selectedTarget ? `Hasil · ${selectedTarget.name}` : "Hasil"}
				description="Agregat per pertanyaan dan daftar respons individual."
			>
				{targetResultQuery.isLoading ? (
					<div className="flex flex-col gap-3">
						<LoadingBar label="Memuat jawaban" />
						<SkeletonRow />
						<SkeletonRow />
					</div>
				) : !targetResultQuery.data ? (
					<p className="rs-text-support text-[var(--rs-ink-muted)]">
						Data target tidak ditemukan.
					</p>
				) : (
					<div
						className="flex flex-col gap-5"
						data-testid="form-target-detail-sheet"
					>
						<div className="flex flex-col gap-3">
							<h3 className="rs-text-title text-[var(--rs-ink)]">
								Ringkasan per pertanyaan
							</h3>
							{targetResultQuery.data.perQuestion.map((q, idx) => (
								<div
									key={q.id}
									className="rounded-rs-md bg-[var(--rs-glass-bg-thick)] p-3 shadow-[var(--rs-glass-highlight),var(--rs-shadow-1)]"
								>
									<p className="rs-text-item text-[var(--rs-ink)]">
										{idx + 1}. {q.title}
									</p>
									<p className="rs-text-meta rs-tabular mt-1 text-[var(--rs-ink-muted)]">
										Terjawab {q.answered} kali
										{q.average !== null
											? ` · Rata-rata ${q.average.toFixed(2)}/5`
											: ""}
									</p>
								</div>
							))}
						</div>

						<div className="flex flex-col gap-3">
							<h3 className="rs-text-title text-[var(--rs-ink)]">
								Respons individual ({targetResultQuery.data.responses.length})
							</h3>
							{targetResultQuery.data.responses.length === 0 ? (
								<p className="rs-text-support text-[var(--rs-ink-muted)]">
									Belum ada respons individual yang bisa ditampilkan. Respons
									tentang dirimu sendiri selalu disembunyikan.
								</p>
							) : (
								targetResultQuery.data.responses.map((resp) => (
									<div
										key={resp.id}
										data-testid={`form-individual-response-${resp.id}`}
										className="rounded-rs-md bg-[var(--rs-glass-bg-thick)] p-3.5 shadow-[var(--rs-glass-highlight),var(--rs-shadow-1)]"
									>
										<div className="flex items-center justify-between gap-2">
											<div className="min-w-0">
												<p className="rs-text-item truncate text-[var(--rs-ink)]">
													{resp.respondentName}
												</p>
												<p className="rs-text-caption rs-tabular text-[var(--rs-ink-muted)]">
													{formatDateTime(resp.submittedAt)}
													{resp.score !== null
														? ` · nilai ${formatScore(resp.score)}/100`
														: ""}
												</p>
											</div>
											<div className="flex shrink-0 items-center gap-1">
												{resp.excluded && (
													<Badge tone="danger">Dikecualikan</Badge>
												)}
												{!periodFinal && (
													<ActionMenu
														label={`Aksi respons ${resp.respondentName}`}
														testId={`response-menu-${resp.id}`}
														items={[
															resp.excluded
																? {
																		label: "Pulihkan respons",
																		icon: <ArrowCounterClockwise size={18} />,
																		testId: `restore-response-btn-${resp.id}`,
																		onSelect: () => {
																			setReason("");
																			setModerationAction({
																				kind: "restore",
																				responseId: resp.id,
																				respondentName: resp.respondentName,
																			});
																		},
																	}
																: {
																		label: "Kecualikan respons",
																		icon: <Prohibit size={18} />,
																		tone: "danger",
																		testId: `exclude-response-btn-${resp.id}`,
																		onSelect: () => {
																			setReason("");
																			setModerationAction({
																				kind: "exclude",
																				responseId: resp.id,
																				respondentName: resp.respondentName,
																			});
																		},
																	},
														]}
													/>
												)}
											</div>
										</div>

										{resp.excluded && (
											<p className="rs-text-meta mt-2 text-[var(--rs-danger-ink)]">
												Alasan: {resp.excluded.reason}
											</p>
										)}
									</div>
								))
							)}
						</div>
					</div>
				)}
			</Sheet>

			<Dialog
				open={Boolean(moderationAction)}
				onOpenChange={(open) => {
					if (!open && !moderating) setModerationAction(null);
				}}
				title={
					moderationAction?.kind === "exclude"
						? "Kecualikan respons ini?"
						: "Pulihkan respons ini?"
				}
				description={
					moderationAction
						? moderationAction.kind === "exclude"
							? `Respons dari ${moderationAction.respondentName} akan dikeluarkan dari perhitungan komponen tertaut.`
							: `Respons dari ${moderationAction.respondentName} akan dimasukkan kembali ke perhitungan.`
						: undefined
				}
				confirmLabel={
					moderationAction?.kind === "exclude"
						? "Ya, kecualikan"
						: "Ya, pulihkan"
				}
				confirmTone={
					moderationAction?.kind === "exclude" ? "danger" : "primary"
				}
				confirmLoading={moderating}
				closeDisabled={moderating}
				onConfirm={() => void handleConfirmModeration()}
			>
				<TextAreaField
					id="moderation-reason"
					label="Alasan (wajib)"
					rows={2}
					maxLength={500}
					value={reason}
					onChange={(e) => setReason(e.target.value)}
					placeholder="Contoh: Respons duplikat atau tidak valid."
					data-testid="moderation-reason-input"
				/>
			</Dialog>
		</div>
	);
}
