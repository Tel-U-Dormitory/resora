"use client";

import {
	ArrowCounterClockwise,
	LockSimple,
	PencilSimpleLine,
} from "@phosphor-icons/react";
import { ActionMenu } from "@resora/ui/components/action-menu";
import { Badge } from "@resora/ui/components/badge";
import { Button } from "@resora/ui/components/button";
import { Card, CardBody, CardHeader } from "@resora/ui/components/card";
import { Chip } from "@resora/ui/components/chip";
import { Dialog } from "@resora/ui/components/dialog";
import { TextAreaField, TextField } from "@resora/ui/components/field";
import { ListRow } from "@resora/ui/components/list-row";
import { LoadingBar } from "@resora/ui/components/loading-bar";
import { Sheet } from "@resora/ui/components/sheet";
import { SkeletonRow } from "@resora/ui/components/skeleton";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as React from "react";
import { GeserAksi } from "@/components/pola/geser-aksi";
import { kelolaErrorMessage } from "@/features/penilaian-kelola/kelola-errors";
import { formatDay } from "@/features/penilaian-kelola/lock-schedule-card";
import { MissingScoresCard } from "@/features/penilaian-kelola/missing-scores-card";
import { READINESS } from "@/features/penilaian-kelola/monitoring-panel";
import { notify } from "@/lib/notify";
import { trpc } from "@/utils/trpc";

export interface GovernancePanelProps {
	evaluationPeriodId: string;
	periodName: string;
	isLocked: boolean;
	isRevising: boolean;
	/** Tanggal selesai periode sudah lewat (WIB). */
	hasEnded: boolean;
	/** Hari terakhir pengisian sebelum kunci otomatis; null = manual. */
	autoLockLastDay: string | null;
	lockedBySystem: boolean;
	/** Hanya KADEP HCO dan Superadmin (A-11). */
	canOpenRevision: boolean;
	/** Hak mengisi nilai manual atas nama penilai. */
	canFillScores: boolean;
}

interface CorrectableTarget {
	id: string;
	scoreType: "EVENT_SCORE" | "DEPARTMENT_SCORE";
	targetName: string;
	label: string;
	evaluatorName: string;
	commitment: number;
	teamwork: number;
	communication: number;
	contribution: number;
}

const skorTidakSah = (teks) => !/^\d{1,3}$/.test(teks) || Number(teks) > 100;

export function GovernancePanel({
	evaluationPeriodId,
	periodName,
	isLocked,
	isRevising,
	hasEnded,
	autoLockLastDay,
	lockedBySystem,
	canOpenRevision,
	canFillScores,
}: GovernancePanelProps) {
	const queryClient = useQueryClient();
	const [lockDialog, setLockDialog] = React.useState<"lock" | "revise" | null>(
		null,
	);
	const [lifecycleReason, setLifecycleReason] = React.useState("");
	const [allowIncomplete, setAllowIncomplete] = React.useState(false);
	const [editingScore, setEditingScore] =
		React.useState<CorrectableTarget | null>(null);
	const [commitment, setCommitment] = React.useState("");
	const [teamwork, setTeamwork] = React.useState("");
	const [communication, setCommunication] = React.useState("");
	const [contribution, setContribution] = React.useState("");
	const [correctReason, setCorrectReason] = React.useState("");
	const completenessQuery = useQuery({
		...trpc.penilaian.completenessStatus.queryOptions({ evaluationPeriodId }),
		enabled: Boolean(evaluationPeriodId),
		retry: false,
	});
	const correctableQuery = useQuery({
		...trpc.penilaian.listCorrectableScores.queryOptions({
			evaluationPeriodId,
		}),
		enabled: Boolean(evaluationPeriodId),
		retry: false,
	});
	const finalizeMutation = useMutation(
		trpc.penilaian.finalizePeriod.mutationOptions(),
	);
	const revisionMutation = useMutation(
		trpc.penilaian.openRevision.mutationOptions(),
	);
	const correctMutation = useMutation(
		trpc.penilaian.correctScore.mutationOptions(),
	);
	const comp = completenessQuery.data;
	const incomplete = comp ? comp.totalRosterCount - comp.assessedCount : 0;
	// Data kurang hanya boleh dibekukan setelah periode berakhir atau saat revisi.
	const mayLockIncomplete = hasEnded || isRevising;
	const lifecycleBusy =
		finalizeMutation.isPending || revisionMutation.isPending;
	async function handleLifecycleConfirm() {
		if (!lockDialog) return;
		try {
			if (lockDialog === "lock") {
				await finalizeMutation.mutateAsync({
					evaluationPeriodId,
					reason:
						lifecycleReason.trim() || "Penguncian periode penilaian (FINAL)",
					allowIncomplete: incomplete > 0 && allowIncomplete,
				});
				notify.success("Periode berhasil dikunci.");
			} else {
				const reason = lifecycleReason.trim();
				if (reason.length < 3) {
					notify.error("Isi alasan pembukaan revisi minimal 3 karakter.");
					return;
				}
				await revisionMutation.mutateAsync({
					evaluationPeriodId,
					reason,
				});
				notify.success("Periode dibuka kembali untuk revisi.");
			}
			setLockDialog(null);
			setLifecycleReason("");
			await queryClient.invalidateQueries({ queryKey: [["penilaian"]] });
		} catch (error) {
			notify.error(kelolaErrorMessage(error));
		}
	}
	async function handleSaveCorrection() {
		if (!editingScore) return;
		const reason = correctReason.trim();
		if (reason.length < 3) {
			notify.error("Isi alasan koreksi minimal 3 karakter.");
			return;
		}
		if (
			[commitment, teamwork, communication, contribution].some(skorTidakSah)
		) {
			notify.error("Isi setiap skor dengan angka 0–100.");
			return;
		}
		try {
			await correctMutation.mutateAsync({
				evaluationPeriodId,
				scoreType: editingScore.scoreType,
				scoreId: editingScore.id,
				commitment: Number(commitment),
				teamwork: Number(teamwork),
				communication: Number(communication),
				contribution: Number(contribution),
				reason,
			});
			setEditingScore(null);
			setCorrectReason("");
			await queryClient.invalidateQueries({ queryKey: [["penilaian"]] });
			notify.success("Skor dikoreksi dan tercatat di audit.");
		} catch (error) {
			notify.error(kelolaErrorMessage(error));
		}
	}
	const correctable = correctableQuery.data;
	const aksiSkor = (item) => [
		{
			label: "Koreksi skor",
			pendek: "Koreksi",
			icon: <PencilSimpleLine size={18} />,
			testId: `correct-score-btn-${item.id}`,
			onSelect: () => {
				setEditingScore(item);
				setCommitment(String(item.commitment));
				setTeamwork(String(item.teamwork));
				setCommunication(String(item.communication));
				setContribution(String(item.contribution));
				setCorrectReason("");
			},
		},
	];
	return (
		<div className="k-situs-meja" data-testid="kelola-governance-panel">
			<aside className="k-situs-samping k-samping-dulu @container">
				<Card as="section" aria-label="Kunci periode dan revisi">
					<CardHeader
						title="Status kunci"
						action={
							<Badge tone={isLocked ? "success" : "warning"}>
								{isLocked ? "Terkunci (FINAL)" : "Terbuka (Sementara)"}
							</Badge>
						}
					/>
					<CardBody className="flex flex-col gap-3 pt-0">
						<p className="rs-text-support text-[var(--rs-ink-muted)]">
							{isLocked
								? lockedBySystem
									? "Dikunci otomatis oleh sistem sesuai jadwal. Nilai sudah dibekukan."
									: "Nilai sudah dibekukan."
								: isRevising
									? "Sedang direvisi. Kunci lagi secara manual setelah koreksi selesai."
									: autoLockLastDay
										? `Dikunci otomatis setelah ${formatDay(autoLockLastDay)} pukul 23.59 WIB. Kamu juga bisa menguncinya sekarang.`
										: "Periode ini tidak dikunci otomatis. Kunci secara manual setelah penilaian selesai."}
						</p>
						<div className="rs-text-meta text-[var(--rs-ink-muted)]">
							{comp
								? `${READINESS[comp.readinessStatus]?.label ?? "Kesiapan"} · ${comp.assessedCount} dari ${comp.totalRosterCount} SR lengkap`
								: "Memuat kesiapan periode..."}
						</div>
						<div className="flex items-center gap-2">
							{!isLocked ? (
								<Button
									type="button"
									variant="primary"
									leadingIcon={<LockSimple size={16} />}
									data-testid="kelola-lock-period-btn"
									onClick={() => {
										setLifecycleReason("");
										setAllowIncomplete(false);
										setLockDialog("lock");
									}}
								>
									Kunci periode
								</Button>
							) : canOpenRevision ? (
								<Button
									type="button"
									variant="secondary"
									leadingIcon={<ArrowCounterClockwise size={16} />}
									data-testid="kelola-open-revision-btn"
									onClick={() => {
										setLifecycleReason("");
										setLockDialog("revise");
									}}
								>
									Buka revisi
								</Button>
							) : (
								<p
									className="rs-text-support text-[var(--rs-ink-muted)]"
									data-testid="kelola-revision-restricted"
								>
									Revisi hanya bisa dibuka oleh Kadep HCO atau Superadmin.
								</p>
							)}
						</div>
					</CardBody>
				</Card>
			</aside>
			<div className="k-daftar">
				{canFillScores && (
					<MissingScoresCard evaluationPeriodId={evaluationPeriodId} />
				)}
				<Card as="section" aria-label="Koreksi skor ber-audit">
					<CardHeader title="Daftar skor yang bisa dikoreksi" />
					<CardBody className="p-0">
						{correctableQuery.isLoading ? (
							<div className="flex flex-col gap-3 p-5">
								<LoadingBar label="Memuat skor yang bisa dikoreksi" />
								<SkeletonRow />
							</div>
						) : !correctable?.canCorrect ? (
							<p className="rs-text-support px-5 py-4 text-[var(--rs-ink-muted)]">
								{canOpenRevision
									? "Periode sudah dikunci. Buka revisi dulu untuk mengoreksi skor."
									: "Periode sudah dikunci. Skor bisa dikoreksi setelah revisi dibuka."}
							</p>
						) : correctable.items.length === 0 ? (
							<p className="rs-text-support px-5 py-4 text-[var(--rs-ink-muted)]">
								Belum ada skor event atau departemen yang masuk pada periode
								ini.
							</p>
						) : (
							<div className="flex flex-col divide-y divide-[var(--rs-line)]">
								{correctable.items.map((item) => (
									<GeserAksi
										key={`${item.scoreType}-${item.id}`}
										items={aksiSkor(item)}
										nama={item.targetName}
									>
										<ListRow
											title={item.targetName}
											meta={`${item.label} · oleh ${item.evaluatorName}`}
											data-testid={`correctable-score-${item.id}`}
											trailing={
												<ActionMenu
													label={`Aksi skor ${item.targetName}`}
													items={aksiSkor(item)}
												/>
											}
										/>
									</GeserAksi>
								))}
							</div>
						)}
					</CardBody>
				</Card>
			</div>
			<Dialog
				open={Boolean(lockDialog)}
				onOpenChange={(open) => {
					if (!open && !lifecycleBusy) setLockDialog(null);
				}}
				title={
					lockDialog === "lock"
						? "Kunci periode penilaian ini?"
						: "Buka revisi periode?"
				}
				description={
					lockDialog === "lock"
						? incomplete === 0
							? "Nilai semua SR akan dibekukan. Setelah itu, perubahan hanya bisa lewat revisi."
							: mayLockIncomplete
								? `${incomplete} SR belum lengkap. Bila tetap dikunci, mereka tampil “Belum lengkap” tanpa total resmi.`
								: `${incomplete} SR belum lengkap. Periode yang masih berjalan hanya bisa dikunci bila semua nilai lengkap.`
						: "Skor bisa dikoreksi lagi sampai periode dikunci ulang. Versi hasil sebelumnya tetap tersimpan."
				}
				confirmLabel={
					lockDialog === "lock" ? "Ya, kunci periode" : "Ya, buka revisi"
				}
				confirmLoading={lifecycleBusy}
				closeDisabled={lifecycleBusy}
				confirmDisabled={
					lockDialog === "lock" &&
					incomplete > 0 &&
					!(mayLockIncomplete && allowIncomplete)
				}
				onConfirm={() => void handleLifecycleConfirm()}
			>
				{lockDialog === "lock" && incomplete > 0 && mayLockIncomplete && (
					<div className="mb-3">
						<Chip
							selected={allowIncomplete}
							onClick={() => setAllowIncomplete((v) => !v)}
							data-testid="lock-allow-incomplete"
						>
							Kunci walau belum lengkap
						</Chip>
					</div>
				)}
				<TextAreaField
					id="lifecycle-reason"
					label={
						lockDialog === "revise" ? "Alasan revisi (wajib)" : "Catatan kunci"
					}
					rows={2}
					value={lifecycleReason}
					onChange={(e) => setLifecycleReason(e.target.value)}
					placeholder="Tulis alasan perubahan status periode..."
				/>
			</Dialog>
			<Sheet
				open={Boolean(editingScore)}
				onOpenChange={(open) => {
					if (!open && !correctMutation.isPending) setEditingScore(null);
				}}
				side="right"
				title={
					editingScore ? `Koreksi skor · ${editingScore.targetName}` : "Koreksi"
				}
				description={editingScore?.label}
				footer={
					<div className="flex items-center justify-between gap-3">
						<Button
							type="button"
							variant="secondary"
							disabled={correctMutation.isPending}
							onClick={() => setEditingScore(null)}
						>
							Batal
						</Button>
						<Button
							type="button"
							variant="primary"
							loading={correctMutation.isPending}
							data-testid="save-score-correction-btn"
							onClick={() => void handleSaveCorrection()}
						>
							Simpan koreksi
						</Button>
					</div>
				}
			>
				<div className="flex flex-col gap-4">
					<div className="grid grid-cols-2 gap-3">
						<TextField
							id="corr-commitment"
							label="Komitmen"
							type="number"
							inputMode="numeric"
							min={0}
							max={100}
							value={commitment}
							error={skorTidakSah(commitment) && "Isi 0–100."}
							onChange={(e) => setCommitment(e.target.value)}
						/>
						<TextField
							id="corr-teamwork"
							label="Teamwork"
							type="number"
							inputMode="numeric"
							min={0}
							max={100}
							value={teamwork}
							error={skorTidakSah(teamwork) && "Isi 0–100."}
							onChange={(e) => setTeamwork(e.target.value)}
						/>
						<TextField
							id="corr-communication"
							label="Komunikasi"
							type="number"
							inputMode="numeric"
							min={0}
							max={100}
							value={communication}
							error={skorTidakSah(communication) && "Isi 0–100."}
							onChange={(e) => setCommunication(e.target.value)}
						/>
						<TextField
							id="corr-contribution"
							label="Kontribusi"
							type="number"
							inputMode="numeric"
							min={0}
							max={100}
							value={contribution}
							error={skorTidakSah(contribution) && "Isi 0–100."}
							onChange={(e) => setContribution(e.target.value)}
						/>
					</div>
					<TextAreaField
						id="corr-reason"
						label="Alasan koreksi (wajib, min. 3 karakter)"
						rows={3}
						value={correctReason}
						onChange={(e) => setCorrectReason(e.target.value)}
						placeholder="Jelaskan dasar koreksi nilai ini untuk jejak audit."
					/>
				</div>
			</Sheet>
		</div>
	);
}
