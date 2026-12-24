"use client";

import { CheckCircle, FloppyDisk, WarningCircle } from "@phosphor-icons/react";
import { Badge } from "@resora/ui/components/badge";
import { Button } from "@resora/ui/components/button";
import { Dialog } from "@resora/ui/components/dialog";
import { TextAreaField, TextField } from "@resora/ui/components/field";
import { Sheet } from "@resora/ui/components/sheet";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import * as React from "react";
import {
	buildDraftKey,
	clearScoreDraft,
	defaultScoreDraft,
	loadScoreDraft,
	saveScoreDraft,
} from "@/features/penilaian/draft-storage";
import { penilaianErrorMessage } from "@/features/penilaian/penilaian-errors";
import { notify } from "@/lib/notify";
import { trpc } from "@/utils/trpc";
import type { ScoreDraft } from "./draft-storage";

export type ScoringTargetContext =
	| {
			kind: "event";
			evaluationPeriodId: string;
			periodEventId: string;
			eventTitle: string;
			targetUserId: string;
			targetName: string;
			targetNim: string | null;
			targetSubtitle: string;
	  }
	| {
			kind: "department";
			evaluationPeriodId: string;
			quarterNumber: number;
			targetUserId: string;
			targetName: string;
			targetNim: string | null;
			targetSubtitle: string;
	  };

export interface ScoreFormSheetProps {
	target: ScoringTargetContext | null;
	onClose: () => void;
	/**
	 * Dipanggil setelah nilai terkirim. Kembalikan `true` bila induk sudah
	 * memindahkan lembar ke target berikutnya (mode antrean), agar lembar tidak
	 * ditutup.
	 */
	onSubmitted?: (submitted: ScoringTargetContext) => boolean | undefined;
	/** Mis. "Rekan 3 dari 6"; tampil di deskripsi lembar. */
	queueLabel?: string;
	/** Ada target berikutnya → tombol menjadi "Kirim & lanjut". */
	hasNext?: boolean;
}

interface IndicatorField {
	key: "commitment" | "teamwork" | "communication" | "contribution";
	label: string;
	hint: string;
}

const INDICATORS: readonly IndicatorField[] = [
	{
		key: "commitment",
		label: "Komitmen",
		hint: "Tanggung jawab dan ketuntasan amanah (0–100).",
	},
	{
		key: "teamwork",
		label: "Teamwork",
		hint: "Kerja sama dan saling membantu dengan rekan (0–100).",
	},
	{
		key: "communication",
		label: "Komunikasi",
		hint: "Informasi jelas dan tepat waktu, responsif, serta santun (0–100).",
	},
	{
		key: "contribution",
		label: "Kontribusi",
		hint: "Dampak nyata dan inisiatif selama tugas (0–100).",
	},
];

export function ScoreFormSheet({
	target,
	onClose,
	onSubmitted,
	queueLabel,
	hasNext = false,
}: ScoreFormSheetProps) {
	const queryClient = useQueryClient();
	const [draft, setDraft] = React.useState<ScoreDraft>(defaultScoreDraft);
	const [restoredFromDraft, setRestoredFromDraft] = React.useState(false);
	const [confirmOpen, setConfirmOpen] = React.useState(false);
	const [submitError, setSubmitError] = React.useState<string | null>(null);
	// Isian di luar 0–100 ditampilkan apa adanya, tidak diubah diam-diam.
	const [skorSalah, setSkorSalah] = React.useState<
		Partial<Record<IndicatorField["key"], string>>
	>({});
	const [sudahCoba, setSudahCoba] = React.useState(false);
	const draftKey = React.useMemo(() => {
		if (!target) return null;
		return buildDraftKey({
			kind: target.kind,
			periodId: target.evaluationPeriodId,
			scopeId:
				target.kind === "event"
					? target.periodEventId
					: `q${target.quarterNumber}`,
			targetUserId: target.targetUserId,
		});
	}, [target]);
	React.useEffect(() => {
		if (!draftKey) return;
		setSubmitError(null);
		setSkorSalah({});
		setSudahCoba(false);
		setConfirmOpen(false);
		const saved = loadScoreDraft(draftKey);
		if (saved) {
			setDraft(saved);
			setRestoredFromDraft(true);
		} else {
			setDraft(defaultScoreDraft());
			setRestoredFromDraft(false);
		}
	}, [draftKey]);
	const updateDraft = React.useCallback(
		(patch: Partial<ScoreDraft>) => {
			setSubmitError(null);
			setDraft((prev) => {
				const next = { ...prev, ...patch };
				if (draftKey) saveScoreDraft(draftKey, next);
				return next;
			});
		},
		[draftKey],
	);
	const eventMutation = useMutation(
		trpc.penilaian.submitEventScore.mutationOptions(),
	);
	const deptMutation = useMutation(
		trpc.penilaian.submitDepartmentScore.mutationOptions(),
	);
	const submitting = eventMutation.isPending || deptMutation.isPending;
	const average =
		INDICATORS.reduce((jumlah, { key }) => jumlah + (draft[key] ?? 0), 0) /
		INDICATORS.length;
	const belumSah = INDICATORS.filter(
		({ key }) => key in skorSalah || draft[key] === null,
	);
	function mintaKirim() {
		if (belumSah.length === 0) return setConfirmOpen(true);
		setSudahCoba(true);
		document.getElementById(`score-${belumSah[0]?.key}`)?.focus();
	}
	async function handleConfirmSubmit() {
		const { commitment, teamwork, communication, contribution } = draft;
		if (
			!target ||
			commitment === null ||
			teamwork === null ||
			communication === null ||
			contribution === null
		)
			return;
		setSubmitError(null);
		const trimmedComment = draft.comment.trim();
		try {
			if (target.kind === "event") {
				await eventMutation.mutateAsync({
					evaluationPeriodId: target.evaluationPeriodId,
					periodEventId: target.periodEventId,
					targetUserId: target.targetUserId,
					commitment,
					teamwork,
					communication,
					contribution,
					comment: trimmedComment || undefined,
				});
			} else {
				await deptMutation.mutateAsync({
					evaluationPeriodId: target.evaluationPeriodId,
					quarterNumber: target.quarterNumber,
					targetUserId: target.targetUserId,
					commitment,
					teamwork,
					communication,
					contribution,
					comment: trimmedComment || undefined,
				});
			}
			if (draftKey) clearScoreDraft(draftKey);
			setConfirmOpen(false);
			await queryClient.invalidateQueries({ queryKey: [["penilaian"]] });
			notify.success(`Mantap! Nilai untuk ${target.targetName} terkirim.`);
			const advanced = onSubmitted?.(target) === true;
			if (!advanced) onClose();
		} catch (error) {
			setConfirmOpen(false);
			const message = penilaianErrorMessage(error);
			setSubmitError(message);
			notify.error(message);
		}
	}
	const title = target ? `Nilai ${target.targetName}` : "Isi penilaian";
	const description = target
		? [
				queueLabel,
				target.kind === "event"
					? target.eventTitle
					: `Penilaian Departemen Triwulan ${target.quarterNumber}`,
				target.targetSubtitle,
			]
				.filter(Boolean)
				.join(" · ")
		: undefined;
	return (
		<>
			<Sheet
				tanpaJaga
				open={Boolean(target)}
				onOpenChange={(open) => {
					if (!open && !submitting) onClose();
				}}
				side="right"
				title={title}
				description={description}
				footer={
					<div className="flex items-center justify-between gap-3">
						<Button
							type="button"
							variant="secondary"
							disabled={submitting}
							onClick={onClose}
						>
							Tutup
						</Button>
						<Button
							type="button"
							variant="primary"
							disabled={submitting}
							data-testid="score-form-open-confirm"
							onClick={mintaKirim}
						>
							{hasNext ? "Kirim & lanjut" : "Kirim nilai"}
						</Button>
					</div>
				}
			>
				{target && (
					<div
						className="flex flex-col gap-4"
						data-testid="score-form-sheet"
						data-target-user-id={target.targetUserId}
					>
						<div className="flex flex-wrap items-center justify-between gap-2 rounded-rs-md bg-[var(--rs-glass-bg-thick)] px-3.5 py-2.5 shadow-[var(--rs-glass-highlight),var(--rs-shadow-1)]">
							<div>
								<p className="rs-text-caption text-[var(--rs-ink-muted)]">
									Rata-rata sementara
								</p>
								<p
									className="rs-text-section rs-tabular text-[var(--rs-ink)]"
									data-testid="score-form-average"
								>
									{belumSah.length === 0 ? average.toFixed(1) : "–"}
								</p>
							</div>
							<div className="flex flex-wrap items-center gap-1.5">
								{target.targetNim && (
									<Badge tone="neutral">
										<span className="rs-tabular">
											{"NIM "}
											{target.targetNim}
										</span>
									</Badge>
								)}
								{restoredFromDraft && (
									<Badge
										tone="info"
										data-testid="score-draft-restored-badge"
										icon={<FloppyDisk size={14} weight="fill" />}
									>
										Drafmu selamat, kami pulihkan
									</Badge>
								)}
							</div>
						</div>
						{submitError && (
							<div
								role="alert"
								data-testid="score-form-error"
								className="flex items-start gap-2.5 rounded-rs-md bg-[var(--rs-danger-bg)] px-3.5 py-3 text-[var(--rs-danger-ink)]"
							>
								<WarningCircle
									size={18}
									weight="fill"
									className="mt-0.5 shrink-0"
									aria-hidden="true"
								/>
								<p className="rs-text-support">{submitError}</p>
							</div>
						)}
						<div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
							{INDICATORS.map((indicator) => (
								<TextField
									key={indicator.key}
									id={`score-${indicator.key}`}
									label={indicator.label}
									helper={indicator.hint}
									type="number"
									inputMode="numeric"
									min={0}
									max={100}
									step={1}
									required
									value={
										skorSalah[indicator.key] ??
										String(draft[indicator.key] ?? "")
									}
									error={
										indicator.key in skorSalah ||
										(sudahCoba && draft[indicator.key] === null)
											? "Isi angka 0–100."
											: undefined
									}
									onFocus={(e) => e.target.select()}
									onChange={(e) => {
										const teks = e.target.value;
										const { [indicator.key]: _, ...lain } = skorSalah;
										if (/^\d{0,3}$/.test(teks) && Number(teks) <= 100) {
											setSkorSalah(lain);
											updateDraft({
												[indicator.key]: teks === "" ? null : Number(teks),
											});
										} else setSkorSalah({ ...lain, [indicator.key]: teks });
									}}
									data-testid={`score-input-${indicator.key}`}
								/>
							))}
						</div>
						<div className="flex items-center justify-between gap-2">
							<p className="rs-text-meta text-[var(--rs-ink-muted)]">
								Drafnya tersimpan sendiri. Santai saja.
							</p>
							<Button
								type="button"
								variant="ghost"
								size="sm"
								onClick={() => {
									const reset = defaultScoreDraft();
									setSkorSalah({});
									setSudahCoba(false);
									setDraft(reset);
									setRestoredFromDraft(false);
									if (draftKey) clearScoreDraft(draftKey);
								}}
							>
								Atur ulang
							</Button>
						</div>
						<TextAreaField
							id="score-comment"
							label="Catatan / masukan (opsional)"
							helper="Tampil tanpa namamu kepada rekan. HCO dapat menyembunyikan spam, hinaan, atau data pribadi."
							rows={3}
							maxLength={1000}
							placeholder="Tulis apresiasi atau saran. Jujur boleh, jahat jangan."
							value={draft.comment}
							onChange={(e) => updateDraft({ comment: e.target.value })}
							data-testid="score-input-comment"
						/>
					</div>
				)}
			</Sheet>
			<Dialog
				open={confirmOpen}
				onOpenChange={(open) => {
					if (!submitting) setConfirmOpen(open);
				}}
				icon={<CheckCircle size={24} />}
				title="Kirim penilaian ini?"
				description={
					target
						? `Penilaian untuk ${target.targetName} (rata-rata ${average.toFixed(1)}) hanya bisa dikirim sekali dan tidak bisa diubah setelah dikirim.`
						: undefined
				}
				cancelLabel="Periksa lagi"
				confirmLabel="Ya, kirim sekarang"
				confirmLoading={submitting}
				closeDisabled={submitting}
				onConfirm={() => void handleConfirmSubmit()}
			>
				{target && (
					<div className="grid grid-cols-2 gap-2 rounded-rs-md bg-[var(--rs-surface-2)] p-3">
						<div>
							<p className="rs-text-caption text-[var(--rs-ink-muted)]">
								Komitmen
							</p>
							<p className="rs-text-item rs-tabular text-[var(--rs-ink)]">
								{draft.commitment}
							</p>
						</div>
						<div>
							<p className="rs-text-caption text-[var(--rs-ink-muted)]">
								Teamwork
							</p>
							<p className="rs-text-item rs-tabular text-[var(--rs-ink)]">
								{draft.teamwork}
							</p>
						</div>
						<div>
							<p className="rs-text-caption text-[var(--rs-ink-muted)]">
								Komunikasi
							</p>
							<p className="rs-text-item rs-tabular text-[var(--rs-ink)]">
								{draft.communication}
							</p>
						</div>
						<div>
							<p className="rs-text-caption text-[var(--rs-ink-muted)]">
								Kontribusi
							</p>
							<p className="rs-text-item rs-tabular text-[var(--rs-ink)]">
								{draft.contribution}
							</p>
						</div>
					</div>
				)}
			</Dialog>
		</>
	);
}
