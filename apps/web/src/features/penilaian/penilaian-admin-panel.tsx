"use client";

import type { gformSourceTypeSchema } from "@resora/api/modules/penilaian/penilaian.contracts";
import { BottomSheet } from "@resora/ui/components/bottom-sheet";
import { Checkbox } from "@resora/ui/components/checkbox";
import { Input } from "@resora/ui/components/input";
import { Select } from "@resora/ui/components/select";
import { Textarea } from "@resora/ui/components/textarea";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
	Calendar,
	CheckCircle2,
	Download,
	FileSpreadsheet,
	FileUp,
	Grid2x2,
	Lock,
	Pencil,
	RefreshCw,
	Search,
	Tag,
	Upload,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import type { z } from "zod";
import { statusMeta } from "@/components/event-feedback";
import {
	DetailList,
	ListGroup,
	ListMessage,
	ListRow,
	ListSkeleton,
	Segmented,
	StatusDot,
} from "@/components/native/list";
import { Button } from "@/components/ui/button";
import { PointsRecap } from "@/features/attendance/public";
import { cn } from "@/lib/utils";
import { trpc } from "@/utils/trpc";
import { ConfirmSheet } from "./confirm-sheet";
import {
	CompactList,
	CompactRow,
	DataCard,
	FieldGroup,
	FilterPills,
	InfoTip,
	MetricTile,
	PaginationBar,
	PenilaianCallout,
	PenilaianSection,
	PenilaianStack,
	PenilaianSurface,
	ResponsiveLabel,
} from "./penilaian-shared";
import {
	buildGformCsvPreviewRows,
	formatDateRange,
	formatPenilaianScore,
	formatPeriodDisplayName,
	penilaianErrorMessage,
	sampleGformCsvTemplate,
	triggerCsvDownload,
} from "./penilaian-ui";

export type ScheduleWindow = {
	startsOn: string | null;
	endsOn: string | null;
	cadenceNote: string | null;
};

export type EvaluationSchedules = {
	annualEvent: ScheduleWindow;
	monthlyEvent: ScheduleWindow;
	weeklyEvent: ScheduleWindow;
	department: ScheduleWindow;
	gform: ScheduleWindow;
	external: ScheduleWindow;
};

export type PeriodSummary = {
	id: string;
	srPeriodId: string;
	name: string;
	status: "OPEN" | "FINAL" | "REVISING";
	version: number;
	isActive: boolean;
	sidakMaxPoints: number;
	performanceThreshold: number | null;
	schedules?: EvaluationSchedules;
};

const defaultSchedules: EvaluationSchedules = {
	annualEvent: {
		startsOn: null,
		endsOn: null,
		cadenceNote: "Evaluasi setiap 3 bulan",
	},
	monthlyEvent: {
		startsOn: null,
		endsOn: null,
		cadenceNote: "Evaluasi setiap 3 bulan",
	},
	weeklyEvent: {
		startsOn: null,
		endsOn: null,
		cadenceNote: "Evaluasi setiap 2 minggu",
	},
	department: {
		startsOn: null,
		endsOn: null,
		cadenceNote: "Evaluasi setiap 3 bulan",
	},
	gform: {
		startsOn: null,
		endsOn: null,
		cadenceNote: "Evaluasi setiap 3 bulan",
	},
	external: {
		startsOn: null,
		endsOn: null,
		cadenceNote: "Jadwal evaluasi eksternal belum ditentukan",
	},
};

const scheduleItems: Array<{
	key: keyof EvaluationSchedules;
	label: string;
	weight: string;
}> = [
	{ key: "annualEvent", label: "Event Tahunan", weight: "25%" },
	{ key: "monthlyEvent", label: "Event Bulanan", weight: "10%" },
	{ key: "weeklyEvent", label: "Event Mingguan", weight: "10%" },
	{ key: "department", label: "Penilaian Departemen", weight: "25%" },
	{ key: "gform", label: "Formulir / GForm SR & Maba", weight: "50%" },
	{ key: "external", label: "Eksternal ASUS / Ditmawa", weight: "Terpisah" },
];

const EVENT_CATEGORY_META = {
	ANNUAL: {
		label: "Tahunan",
		weight: "25%",
		hint: "Event besar kepengurusan",
	},
	MONTHLY: {
		label: "Bulanan",
		weight: "10%",
		hint: "Program rutin bulanan",
	},
	WEEKLY: {
		label: "Mingguan",
		weight: "10%",
		hint: "Kegiatan berkala mingguan",
	},
} as const;

const PREVIEW_STATUS_LABEL = {
	VALID: { label: "Siap", tone: "success" as const },
	INVALID: { label: "Perlu diperbaiki", tone: "danger" as const },
	DUPLICATE: { label: "Duplikat", tone: "warning" as const },
};

/* ───────────────────────────────────────────────────────────────────────────
   Governance BottomSheets (Create, Config & Schedule, Finalize, Revision,
   Score Correction) — triggered cleanly instead of stacked permanent forms.
   ─────────────────────────────────────────────────────────────────────────── */

export function CreatePeriodSheet({
	open,
	onOpenChange,
	onCreated,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	onCreated: (periodId: string) => void;
}) {
	const queryClient = useQueryClient();
	const [srPeriodId, setSrPeriodId] = useState("");
	const [name, setName] = useState("");
	const [sidakMax, setSidakMax] = useState("10");
	const [threshold, setThreshold] = useState("");
	const [activate, setActivate] = useState(true);

	const tenureQuery = useQuery({
		...trpc.penilaian.srTenureOptions.queryOptions(),
		enabled: open,
		retry: false,
		meta: { errorHandledLocally: true },
	});

	const createMutation = useMutation({
		...trpc.penilaian.createPeriod.mutationOptions(),
		onSuccess: (created) => {
			toast.success(`Periode "${created.name}" berhasil dibuat.`);
			setName("");
			setSrPeriodId("");
			setThreshold("");
			onOpenChange(false);
			onCreated(created.id);
			return queryClient.invalidateQueries({
				queryKey: trpc.penilaian.pathKey(),
				refetchType: "all",
			});
		},
		onError: (err) => toast.error(penilaianErrorMessage(err)),
	});

	const canSubmit =
		Boolean(srPeriodId) && Boolean(name.trim()) && !createMutation.isPending;

	return (
		<BottomSheet
			open={open}
			onOpenChange={onOpenChange}
			title="Buat Periode Penilaian"
			description="Hubungkan periode evaluasi ke periode kepengurusan SR aktif."
			footer={
				<div className="grid grid-cols-2 gap-2">
					<Button
						type="button"
						variant="outline"
						size="lg"
						disabled={createMutation.isPending}
						onClick={() => onOpenChange(false)}
					>
						Batal
					</Button>
					<Button
						type="button"
						size="lg"
						loading={createMutation.isPending}
						disabled={!canSubmit}
						onClick={() =>
							createMutation.mutate({
								srPeriodId,
								name: name.trim(),
								sidakMaxPoints: Number(sidakMax) || 10,
								performanceThreshold: threshold.trim()
									? Number(threshold)
									: null,
								isActive: activate,
							})
						}
					>
						Buat Periode
					</Button>
				</div>
			}
		>
			<div className="space-y-4">
				<FieldGroup htmlFor="cp-sr-period" label="Periode Menjabat SR">
					<Select
						id="cp-sr-period"
						value={srPeriodId}
						onChange={(e) => setSrPeriodId(e.target.value)}
					>
						<option value="">Pilih periode kepengurusan…</option>
						{(tenureQuery.data ?? []).map((opt) => (
							<option key={opt.periodId} value={opt.periodId}>
								{opt.name} ({formatDateRange(opt.startsOn, opt.endsOn)})
							</option>
						))}
					</Select>
				</FieldGroup>

				<FieldGroup htmlFor="cp-name" label="Nama Periode Penilaian">
					<Input
						id="cp-name"
						placeholder="Contoh: Penilaian SR 2026/2027"
						value={name}
						onChange={(e) => setName(e.target.value)}
					/>
				</FieldGroup>

				<div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
					<FieldGroup
						htmlFor="cp-sidak"
						label="Maks Poin Sidak"
						tip="Batas poin maksimum per kegiatan sidak (1–100)."
					>
						<Input
							id="cp-sidak"
							type="number"
							min={1}
							max={100}
							value={sidakMax}
							onChange={(e) => setSidakMax(e.target.value)}
						/>
					</FieldGroup>

					<FieldGroup
						htmlFor="cp-threshold"
						label="Ambang Kinerja (Opsional)"
						tip="Nilai batas Memenuhi Standar. Kosongkan jika belum disahkan resmi."
					>
						<Input
							id="cp-threshold"
							type="number"
							min={0}
							max={300}
							step={0.5}
							placeholder="Belum ditetapkan"
							value={threshold}
							onChange={(e) => setThreshold(e.target.value)}
						/>
					</FieldGroup>
				</div>

				<label
					htmlFor="cp-activate"
					className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl bg-surface-subtle px-3.5 py-2.5 text-body text-foreground"
				>
					<Checkbox
						id="cp-activate"
						checked={activate}
						onCheckedChange={(checked) => setActivate(Boolean(checked))}
					/>
					<span>Jadikan periode aktif setelah dibuat</span>
				</label>
			</div>
		</BottomSheet>
	);
}

export function PeriodConfigSheet({
	open,
	onOpenChange,
	period,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	period: PeriodSummary;
}) {
	const queryClient = useQueryClient();
	const [tab, setTab] = useState<"umum" | "jadwal">("umum");
	const [sidakMax, setSidakMax] = useState(String(period.sidakMaxPoints ?? 10));
	const [threshold, setThreshold] = useState(
		period.performanceThreshold !== null &&
			period.performanceThreshold !== undefined
			? String(period.performanceThreshold)
			: "",
	);
	const [schedules, setSchedules] = useState<EvaluationSchedules>(
		() => period.schedules ?? defaultSchedules,
	);
	const [reason, setReason] = useState("");

	const updateMutation = useMutation({
		...trpc.penilaian.updatePeriodConfig.mutationOptions(),
		onSuccess: () => {
			toast.success("Pengaturan periode berhasil disimpan.");
			setReason("");
			onOpenChange(false);
			return queryClient.invalidateQueries({
				queryKey: trpc.penilaian.pathKey(),
				refetchType: "all",
			});
		},
		onError: (err) => toast.error(penilaianErrorMessage(err)),
	});

	const setActiveMutation = useMutation({
		...trpc.penilaian.setActivePeriod.mutationOptions(),
		onSuccess: () => {
			toast.success("Periode ditetapkan sebagai periode aktif.");
			return queryClient.invalidateQueries({
				queryKey: trpc.penilaian.pathKey(),
				refetchType: "all",
			});
		},
		onError: (err) => toast.error(penilaianErrorMessage(err)),
	});

	return (
		<BottomSheet
			open={open}
			onOpenChange={onOpenChange}
			title="Pengaturan & Jadwal Periode"
			description={formatPeriodDisplayName(period.name)}
			footer={
				<div className="grid grid-cols-2 gap-2">
					<Button
						type="button"
						variant="outline"
						size="lg"
						disabled={updateMutation.isPending}
						onClick={() => onOpenChange(false)}
					>
						Batal
					</Button>
					<Button
						type="button"
						size="lg"
						loading={updateMutation.isPending}
						disabled={!reason.trim() || updateMutation.isPending}
						onClick={() =>
							updateMutation.mutate({
								evaluationPeriodId: period.id,
								sidakMaxPoints: Number(sidakMax) || 10,
								performanceThreshold: threshold.trim()
									? Number(threshold)
									: null,
								schedules,
								reason: reason.trim(),
							})
						}
					>
						Simpan Perubahan
					</Button>
				</div>
			}
		>
			<div className="space-y-4">
				<Segmented
					label="Bagian pengaturan periode"
					value={tab}
					onChange={setTab}
					options={[
						{ value: "umum", label: "Aturan Utama" },
						{ value: "jadwal", label: "Jadwal 6 Instrumen" },
					]}
				/>

				{tab === "umum" ? (
					<div className="space-y-4">
						{!period.isActive && (
							<PenilaianCallout
								tone="info"
								title="Periode ini belum aktif"
								action={
									<Button
										type="button"
										size="sm"
										variant="outline"
										leftIcon={
											<CheckCircle2 className="size-3.5" aria-hidden="true" />
										}
										loading={setActiveMutation.isPending}
										onClick={() =>
											setActiveMutation.mutate({
												evaluationPeriodId: period.id,
											})
										}
									>
										Aktifkan
									</Button>
								}
							>
								Tetapkan sebagai periode aktif agar muncul default di semua SR.
							</PenilaianCallout>
						)}

						<div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
							<FieldGroup
								htmlFor="cfg-sidak"
								label="Maks Poin Sidak"
								tip="Batas maksimum poin per kegiatan sidak (1–100)."
							>
								<Input
									id="cfg-sidak"
									type="number"
									min={1}
									max={100}
									value={sidakMax}
									onChange={(e) => setSidakMax(e.target.value)}
								/>
							</FieldGroup>

							<FieldGroup
								htmlFor="cfg-threshold"
								label="Ambang Batas Kinerja"
								tip="Kosongkan jika belum ada ambang kelulusan resmi."
							>
								<Input
									id="cfg-threshold"
									type="number"
									min={0}
									max={300}
									step={0.5}
									placeholder="Belum ditetapkan"
									value={threshold}
									onChange={(e) => setThreshold(e.target.value)}
								/>
							</FieldGroup>
						</div>
					</div>
				) : (
					<div className="space-y-3">
						{scheduleItems.map(({ key, label, weight }) => {
							const win = schedules[key];
							return (
								<div
									key={key}
									className="space-y-2.5 rounded-xl bg-surface-subtle p-3.5"
								>
									<div className="flex items-center justify-between gap-2">
										<p className="text-foreground text-label">{label}</p>
										<span className="rounded-md bg-surface px-2 py-0.5 text-caption text-text-secondary">
											{weight}
										</span>
									</div>
									<div className="grid grid-cols-2 gap-2">
										<FieldGroup htmlFor={`sch-start-${key}`} label="Mulai">
											<Input
												id={`sch-start-${key}`}
												type="date"
												value={win.startsOn ?? ""}
												onChange={(e) =>
													setSchedules((prev) => ({
														...prev,
														[key]: {
															...prev[key],
															startsOn: e.target.value || null,
														},
													}))
												}
											/>
										</FieldGroup>
										<FieldGroup htmlFor={`sch-end-${key}`} label="Selesai">
											<Input
												id={`sch-end-${key}`}
												type="date"
												value={win.endsOn ?? ""}
												onChange={(e) =>
													setSchedules((prev) => ({
														...prev,
														[key]: {
															...prev[key],
															endsOn: e.target.value || null,
														},
													}))
												}
											/>
										</FieldGroup>
									</div>
									<Input
										aria-label={`Catatan frekuensi ${label}`}
										placeholder="Catatan frekuensi (mis. setiap 3 bulan)"
										value={win.cadenceNote ?? ""}
										onChange={(e) =>
											setSchedules((prev) => ({
												...prev,
												[key]: {
													...prev[key],
													cadenceNote: e.target.value || null,
												},
											}))
										}
									/>
								</div>
							);
						})}
					</div>
				)}

				<FieldGroup
					htmlFor="cfg-reason"
					label="Alasan Perubahan (Wajib)"
					tip="Tercatat permanen pada riwayat audit penilaian."
				>
					<Input
						id="cfg-reason"
						placeholder="Contoh: Penyesuaian jadwal triwulan 2"
						value={reason}
						onChange={(e) => setReason(e.target.value)}
					/>
				</FieldGroup>
			</div>
		</BottomSheet>
	);
}

export function FinalizeOrRevisionSheet({
	open,
	onOpenChange,
	period,
	assessedCount,
	totalRosterCount,
	isReady,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	period: PeriodSummary;
	assessedCount: number;
	totalRosterCount: number;
	isReady: boolean;
}) {
	const queryClient = useQueryClient();
	const [reason, setReason] = useState("");
	const isFinal = period.status === "FINAL";

	const finalizeMutation = useMutation({
		...trpc.penilaian.finalizePeriod.mutationOptions(),
		onSuccess: () => {
			toast.success(
				"Periode difinalisasi. Snapshot nilai dibekukan dan terbit untuk SR.",
			);
			setReason("");
			onOpenChange(false);
			return queryClient.invalidateQueries({
				queryKey: trpc.penilaian.pathKey(),
				refetchType: "all",
			});
		},
		onError: (err) => toast.error(penilaianErrorMessage(err)),
	});

	const revisionMutation = useMutation({
		...trpc.penilaian.openRevision.mutationOptions(),
		onSuccess: (res) => {
			toast.success(
				`Revisi v${res.version} dibuka. Pengisian dan koreksi kembali aktif.`,
			);
			setReason("");
			onOpenChange(false);
			return queryClient.invalidateQueries({
				queryKey: trpc.penilaian.pathKey(),
				refetchType: "all",
			});
		},
		onError: (err) => toast.error(penilaianErrorMessage(err)),
	});

	const busy = finalizeMutation.isPending || revisionMutation.isPending;

	if (isFinal) {
		return (
			<BottomSheet
				open={open}
				onOpenChange={onOpenChange}
				title="Buka Revisi Periode"
				description={`${formatPeriodDisplayName(period.name)} · saat ini Final v${period.version}`}
				footer={
					<div className="grid grid-cols-2 gap-2">
						<Button
							type="button"
							variant="outline"
							size="lg"
							disabled={busy}
							onClick={() => onOpenChange(false)}
						>
							Batal
						</Button>
						<Button
							type="button"
							size="lg"
							loading={revisionMutation.isPending}
							disabled={!reason.trim() || busy}
							onClick={() =>
								revisionMutation.mutate({
									evaluationPeriodId: period.id,
									reason: reason.trim(),
								})
							}
						>
							Buka Revisi v{period.version + 1}
						</Button>
					</div>
				}
			>
				<div className="space-y-4">
					<PenilaianCallout tone="warning">
						Membuka revisi mengubah status menjadi Revisi Terbuka (v
						{period.version + 1}) agar input dan koreksi nilai dapat dilakukan
						kembali.
					</PenilaianCallout>
					<FieldGroup
						htmlFor="rev-reason"
						label="Alasan Resmi Pembukaan Revisi (Wajib)"
					>
						<Textarea
							id="rev-reason"
							rows={3}
							placeholder="Contoh: Membuka input triwulan berikutnya atau koreksi nilai event X"
							value={reason}
							onChange={(e) => setReason(e.target.value)}
						/>
					</FieldGroup>
				</div>
			</BottomSheet>
		);
	}

	return (
		<ConfirmSheet
			open={open}
			title="Finalisasi Periode?"
			description={period.name}
			confirmLabel="Ya, Finalisasi"
			busy={finalizeMutation.isPending}
			onCancel={() => onOpenChange(false)}
			onConfirm={() => {
				if (!isReady) return;
				finalizeMutation.mutate({
					evaluationPeriodId: period.id,
					reason: reason.trim() || "Finalisasi hasil penilaian KPI periode",
				});
			}}
		>
			<div className="space-y-4">
				<DetailList
					items={[
						{
							label: "Kelengkapan SR",
							value: `${assessedCount} dari ${totalRosterCount} SR lengkap`,
						},
						{
							label: "Versi hasil",
							value: `v${period.version}`,
						},
					]}
				/>
				<p className="text-body text-text-secondary">
					Snapshot nilai seluruh SR akan dibekukan dan diterbitkan ke halaman
					Nilai Saya. Perubahan berikutnya hanya dapat dilakukan melalui Buka
					Revisi.
				</p>
				<FieldGroup htmlFor="fin-reason" label="Catatan Finalisasi (Opsional)">
					<Input
						id="fin-reason"
						placeholder="Contoh: Finalisasi penilaian Triwulan 1"
						value={reason}
						onChange={(e) => setReason(e.target.value)}
					/>
				</FieldGroup>
			</div>
		</ConfirmSheet>
	);
}

export function CorrectScoreSheet({
	open,
	onOpenChange,
	evaluationPeriodId,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	evaluationPeriodId: string;
}) {
	const queryClient = useQueryClient();
	const [search, setSearch] = useState("");
	const [selectedId, setSelectedId] = useState<string | null>(null);
	const [commitment, setCommitment] = useState("");
	const [teamwork, setTeamwork] = useState("");
	const [attitude, setAttitude] = useState("");
	const [contribution, setContribution] = useState("");
	const [reason, setReason] = useState("");

	const scoresQuery = useQuery({
		...trpc.penilaian.listCorrectableScores.queryOptions({
			evaluationPeriodId,
		}),
		enabled: open && Boolean(evaluationPeriodId),
		retry: false,
		meta: { errorHandledLocally: true },
	});

	const correctMutation = useMutation({
		...trpc.penilaian.correctScore.mutationOptions(),
		onSuccess: () => {
			toast.success("Koreksi nilai disimpan dan dicatat ke audit.");
			setSelectedId(null);
			setReason("");
			onOpenChange(false);
			return queryClient.invalidateQueries({
				queryKey: trpc.penilaian.pathKey(),
				refetchType: "all",
			});
		},
		onError: (err) => toast.error(penilaianErrorMessage(err)),
	});

	const items = scoresQuery.data?.items ?? [];
	const selected = items.find((item) => item.id === selectedId) ?? null;
	const needle = search.trim().toLowerCase();
	const filtered = items.filter(
		(item) => !needle || item.label.toLowerCase().includes(needle),
	);

	const parseScore = (val: string) => {
		const n = Number(val);
		return val.trim() !== "" && Number.isFinite(n) && n >= 0 && n <= 100
			? n
			: null;
	};
	const cVal = parseScore(commitment);
	const tVal = parseScore(teamwork);
	const aVal = parseScore(attitude);
	const ktVal = parseScore(contribution);
	const validScores =
		cVal !== null && tVal !== null && aVal !== null && ktVal !== null;

	return (
		<BottomSheet
			open={open}
			onOpenChange={(next) => {
				if (!next) setSelectedId(null);
				onOpenChange(next);
			}}
			title={selected ? "Ubah Nilai Terpilih" : "Koreksi Skor Ber-Audit"}
			description={
				selected
					? selected.label
					: "Cari dan pilih skor event atau departemen yang ingin dikoreksi."
			}
			footer={
				selected ? (
					<div className="grid grid-cols-2 gap-2">
						<Button
							type="button"
							variant="outline"
							size="lg"
							disabled={correctMutation.isPending}
							onClick={() => setSelectedId(null)}
						>
							Pilih Lain
						</Button>
						<Button
							type="button"
							size="lg"
							loading={correctMutation.isPending}
							disabled={
								!validScores || !reason.trim() || correctMutation.isPending
							}
							onClick={() =>
								correctMutation.mutate({
									evaluationPeriodId,
									scoreType: selected.scoreType,
									scoreId: selected.id,
									commitment: cVal as number,
									teamwork: tVal as number,
									attitude: aVal as number,
									contribution: ktVal as number,
									reason: reason.trim(),
								})
							}
						>
							Simpan Koreksi
						</Button>
					</div>
				) : undefined
			}
		>
			{selected ? (
				<div className="space-y-4">
					<div className="grid grid-cols-2 gap-3">
						<FieldGroup htmlFor="cs-k" label="Komitmen (0–100)">
							<Input
								id="cs-k"
								type="number"
								min={0}
								max={100}
								value={commitment}
								onChange={(e) => setCommitment(e.target.value)}
							/>
						</FieldGroup>
						<FieldGroup htmlFor="cs-t" label="Teamwork (0–100)">
							<Input
								id="cs-t"
								type="number"
								min={0}
								max={100}
								value={teamwork}
								onChange={(e) => setTeamwork(e.target.value)}
							/>
						</FieldGroup>
						<FieldGroup htmlFor="cs-s" label="Sikap (0–100)">
							<Input
								id="cs-s"
								type="number"
								min={0}
								max={100}
								value={attitude}
								onChange={(e) => setAttitude(e.target.value)}
							/>
						</FieldGroup>
						<FieldGroup htmlFor="cs-kt" label="Kontribusi (0–100)">
							<Input
								id="cs-kt"
								type="number"
								min={0}
								max={100}
								value={contribution}
								onChange={(e) => setContribution(e.target.value)}
							/>
						</FieldGroup>
					</div>
					<FieldGroup
						htmlFor="cs-reason"
						label="Alasan Koreksi (Wajib)"
						tip="Tersimpan permanen di log audit penilaian."
					>
						<Textarea
							id="cs-reason"
							rows={3}
							placeholder="Jelaskan dasar koreksi nilai"
							value={reason}
							onChange={(e) => setReason(e.target.value)}
						/>
					</FieldGroup>
				</div>
			) : scoresQuery.isLoading ? (
				<ListSkeleton rows={4} label="Memuat daftar skor…" />
			) : scoresQuery.error ? (
				<ListMessage
					alert
					title="Gagal memuat daftar skor"
					description={penilaianErrorMessage(scoresQuery.error)}
				/>
			) : !items.length ? (
				<ListMessage
					title="Belum ada skor yang bisa dikoreksi"
					description="Skor event dan departemen yang sudah dikirim akan muncul di sini."
				/>
			) : (
				<div className="space-y-3">
					<div className="relative">
						<Search
							aria-hidden="true"
							className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-text-secondary"
						/>
						<Input
							aria-label="Cari nama SR, penilai, atau event"
							type="search"
							className="pl-9"
							placeholder="Cari nama SR, penilai, atau event…"
							value={search}
							onChange={(e) => setSearch(e.target.value)}
						/>
					</div>
					{filtered.length === 0 ? (
						<ListMessage
							title="Tidak ditemukan"
							description="Coba kata kunci lain."
						/>
					) : (
						<ListGroup label="Daftar skor">
							{filtered.slice(0, 30).map((item) => (
								<ListRow
									key={item.id}
									title={item.label}
									supporting={`K:${item.commitment} · T:${item.teamwork} · S:${item.attitude} · Kt:${item.contribution}`}
									chevron
									onClick={() => {
										setSelectedId(item.id);
										setCommitment(String(item.commitment));
										setTeamwork(String(item.teamwork));
										setAttitude(String(item.attitude));
										setContribution(String(item.contribution));
										setReason("");
									}}
								/>
							))}
						</ListGroup>
					)}
					{filtered.length > 30 && (
						<p className="text-center font-normal text-caption text-text-secondary">
							Menampilkan 30 hasil teratas dari {filtered.length}. Gunakan
							pencarian untuk mempersempit.
						</p>
					)}
				</div>
			)}
		</BottomSheet>
	);
}

/* ───────────────────────────────────────────────────────────────────────────
   Event Categorization Panel (clean list + BottomSheet editor)
   ─────────────────────────────────────────────────────────────────────────── */

export function EventCategorizationPanel({
	selectedPeriod,
}: {
	selectedPeriod: PeriodSummary;
}) {
	const queryClient = useQueryClient();
	const [filter, setFilter] = useState<"todo" | "all">("todo");
	const [showMatrix, setShowMatrix] = useState(false);
	const [search, setSearch] = useState("");
	const [page, setPage] = useState(1);
	const [editingEventId, setEditingEventId] = useState<string | null>(null);
	const [draftCategory, setDraftCategory] = useState<
		"ANNUAL" | "MONTHLY" | "WEEKLY"
	>("MONTHLY");
	const [draftMandatory, setDraftMandatory] = useState(true);

	const candidateEventsQuery = useQuery({
		...trpc.penilaian.candidateEvents.queryOptions({
			evaluationPeriodId: selectedPeriod.id,
		}),
		retry: false,
		meta: { errorHandledLocally: true },
	});

	const configureMutation = useMutation({
		...trpc.penilaian.configurePeriodEvent.mutationOptions(),
		onSuccess: () => {
			toast.success("Kategori event berhasil disimpan.");
			setEditingEventId(null);
			return queryClient.invalidateQueries({
				queryKey: trpc.penilaian.pathKey(),
				refetchType: "all",
			});
		},
		onError: (err) => toast.error(penilaianErrorMessage(err)),
	});

	const events = candidateEventsQuery.data ?? [];
	const todoCount = events.filter(
		(e) => !e.configured && !e.otherPeriodName,
	).length;
	const needle = search.trim().toLowerCase();
	const visible = events.filter((evt) => {
		if (filter === "todo" && (evt.configured || evt.otherPeriodName))
			return false;
		if (needle && !evt.title.toLowerCase().includes(needle)) return false;
		return true;
	});

	const pageSize = 12;
	const totalPages = Math.max(1, Math.ceil(visible.length / pageSize));
	const safePage = Math.min(page, totalPages);
	const pageRows = visible.slice(
		(safePage - 1) * pageSize,
		safePage * pageSize,
	);

	const editingEvent =
		events.find((evt) => evt.eventId === editingEventId) ?? null;
	const isPeriodFinal = selectedPeriod.status === "FINAL";

	const openEditor = (evt: (typeof events)[number]) => {
		setEditingEventId(evt.eventId);
		setDraftCategory(
			(evt.configured?.category as "ANNUAL" | "MONTHLY" | "WEEKLY") ??
				"MONTHLY",
		);
		setDraftMandatory(evt.configured?.isMandatory ?? true);
	};

	return (
		<PenilaianStack>
			{isPeriodFinal && (
				<PenilaianCallout tone="warning">
					Periode berstatus FINAL. Perubahan kategori event dikunci sampai
					revisi dibuka.
				</PenilaianCallout>
			)}

			{showMatrix && (
				<PenilaianSurface>
					<PointsRecap onClose={() => setShowMatrix(false)} />
				</PenilaianSurface>
			)}

			<DataCard
				title="Kategorisasi Event SR"
				tip="Tetapkan event ke bobot Tahunan (25%), Bulanan (10%), atau Mingguan (10%). Satu event hanya dihitung di satu periode; event Dorm Team tidak ditampilkan."
				actions={
					<Button
						type="button"
						variant="outline"
						size="sm"
						leftIcon={<Grid2x2 className="size-4" aria-hidden="true" />}
						className="max-md:min-h-11"
						aria-expanded={showMatrix}
						onClick={() => setShowMatrix((prev) => !prev)}
					>
						<ResponsiveLabel
							full={showMatrix ? "Tutup Rincian" : "Rincian per Event"}
							short={showMatrix ? "Tutup" : "Rincian"}
						/>
					</Button>
				}
				toolbar={
					events.length > 0 ? (
						<>
							<FilterPills
								label="Filter status kategori event"
								value={filter}
								onChange={(next) => {
									setFilter(next);
									setPage(1);
								}}
								options={[
									{ value: "todo", label: `Belum (${todoCount})` },
									{ value: "all", label: `Semua (${events.length})` },
								]}
							/>
							{events.length > 5 && (
								<div className="relative min-w-28 flex-1 sm:w-64 sm:flex-none">
									<Search
										aria-hidden="true"
										className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-text-secondary"
									/>
									<Input
										aria-label="Cari nama event"
										type="search"
										className="pl-9"
										placeholder="Cari event…"
										value={search}
										onChange={(e) => {
											setSearch(e.target.value);
											setPage(1);
										}}
									/>
								</div>
							)}
						</>
					) : undefined
				}
				footer={
					totalPages > 1 ? (
						<PaginationBar
							page={safePage}
							totalPages={totalPages}
							totalItems={visible.length}
							itemLabel="event"
							onPageChange={setPage}
						/>
					) : undefined
				}
			>
				{candidateEventsQuery.isLoading ? (
					<div className="p-4 sm:p-5">
						<ListSkeleton rows={4} label="Memuat daftar event…" />
					</div>
				) : candidateEventsQuery.error ? (
					<div className="p-4 sm:p-5">
						<ListMessage
							alert
							title="Daftar event gagal dimuat"
							description={penilaianErrorMessage(candidateEventsQuery.error)}
							action={
								<Button
									variant="outline"
									size="sm"
									leftIcon={
										<RefreshCw className="size-3.5" aria-hidden="true" />
									}
									onClick={() => void candidateEventsQuery.refetch()}
								>
									Coba lagi
								</Button>
							}
						/>
					</div>
				) : events.length === 0 ? (
					<div className="p-4 sm:p-5">
						<ListMessage
							icon={<Calendar aria-hidden="true" />}
							title="Belum ada event SR pada periode ini"
							description="Event berstatus Dipublikasikan atau Ditutup dalam rentang periode akan muncul di sini."
						/>
					</div>
				) : pageRows.length === 0 ? (
					<div className="p-4 sm:p-5">
						<ListMessage
							title={
								filter === "todo" && !needle
									? "Semua event sudah dikategorikan"
									: "Event tidak ditemukan"
							}
							description={
								filter === "todo" && !needle
									? "Buka filter Semua untuk meninjau atau mengubah kategori event."
									: "Coba ubah filter atau kata pencarian."
							}
						/>
					</div>
				) : (
					<>
						<div className="border-border border-t md:hidden">
							<CompactList label="Daftar event SR">
								{pageRows.map((evt) => {
									const locked = isPeriodFinal || Boolean(evt.otherPeriodName);
									const catMeta = evt.configured
										? EVENT_CATEGORY_META[
												evt.configured
													.category as keyof typeof EVENT_CATEGORY_META
											]
										: null;

									return (
										<CompactRow
											key={evt.eventId}
											title={evt.title}
											supporting={[
												statusMeta(evt.status).label,
												`${evt.srParticipantCount} SR`,
												!evt.eventEnded ? "Belum selesai" : null,
											]
												.filter(Boolean)
												.join(" · ")}
											trailing={
												evt.otherPeriodName ? (
													<span className="inline-flex items-center gap-1">
														<StatusDot tone="neutral">Periode lain</StatusDot>
														<InfoTip
															label="Info periode lain"
															content={`Sudah dipakai di ${evt.otherPeriodName}`}
														/>
													</span>
												) : catMeta ? (
													<StatusDot tone="success">
														{catMeta.label} {catMeta.weight}
													</StatusDot>
												) : (
													<StatusDot tone="warning">Belum diatur</StatusDot>
												)
											}
											onClick={locked ? undefined : () => openEditor(evt)}
										/>
									);
								})}
							</CompactList>
						</div>

						{/* Crisp desktop table */}
						<div className="hidden overflow-x-auto border-border border-t md:block">
							<table className="w-full text-left text-body">
								<thead>
									<tr className="border-border border-b bg-surface-subtle/50 text-caption text-text-secondary">
										<th className="px-5 py-3 font-semibold">Nama Event</th>
										<th className="px-3 py-3 font-semibold">Status Event</th>
										<th className="px-3 py-3 text-right font-semibold">
											Peserta
										</th>
										<th className="px-3 py-3 font-semibold">Kategori</th>
										<th className="px-5 py-3 text-right font-semibold">Aksi</th>
									</tr>
								</thead>
								<tbody className="divide-y divide-border">
									{pageRows.map((evt) => {
										const locked =
											isPeriodFinal || Boolean(evt.otherPeriodName);
										const catMeta = evt.configured
											? EVENT_CATEGORY_META[
													evt.configured
														.category as keyof typeof EVENT_CATEGORY_META
												]
											: null;
										return (
											<tr
												key={evt.eventId}
												className="transition-colors hover:bg-surface-hover"
											>
												<td className="max-w-md px-5 py-3">
													<p className="truncate font-semibold text-foreground">
														{evt.title}
													</p>
												</td>
												<td className="px-3 py-3 font-normal text-caption text-text-secondary">
													{statusMeta(evt.status).label}
													{!evt.eventEnded ? " · Belum selesai" : ""}
												</td>
												<td className="px-3 py-3 text-right font-normal text-caption text-text-secondary tabular-nums">
													{evt.srParticipantCount} SR
												</td>
												<td className="px-3 py-3">
													{evt.otherPeriodName ? (
														<span className="inline-flex items-center gap-1.5">
															<StatusDot tone="neutral">Periode lain</StatusDot>
															<InfoTip
																label="Info periode lain"
																content={`Sudah dipakai di ${evt.otherPeriodName}`}
															/>
														</span>
													) : catMeta ? (
														<StatusDot tone="success">
															{catMeta.label} {catMeta.weight}
															{evt.configured?.isMandatory ? " · Wajib" : ""}
														</StatusDot>
													) : (
														<StatusDot tone="warning">Belum diatur</StatusDot>
													)}
												</td>
												<td className="px-5 py-3 text-right">
													{locked ? (
														<span className="inline-flex items-center gap-1 font-normal text-caption text-text-secondary">
															<Lock className="size-3.5" aria-hidden="true" />
															Terkunci
														</span>
													) : (
														<Button
															type="button"
															size="sm"
															variant={evt.configured ? "outline" : "tonal"}
															leftIcon={
																evt.configured ? (
																	<Pencil
																		className="size-3.5"
																		aria-hidden="true"
																	/>
																) : (
																	<Tag
																		className="size-3.5"
																		aria-hidden="true"
																	/>
																)
															}
															onClick={() => openEditor(evt)}
														>
															{evt.configured
																? "Ubah Kategori"
																: "Atur Kategori"}
														</Button>
													)}
												</td>
											</tr>
										);
									})}
								</tbody>
							</table>
						</div>
					</>
				)}
			</DataCard>

			<BottomSheet
				open={Boolean(editingEvent)}
				onOpenChange={(next) => {
					if (!next) setEditingEventId(null);
				}}
				title="Atur Kategori Event"
				description={editingEvent?.title}
				footer={
					editingEvent ? (
						<div className="grid grid-cols-2 gap-2">
							<Button
								type="button"
								variant="outline"
								size="lg"
								disabled={configureMutation.isPending}
								onClick={() => setEditingEventId(null)}
							>
								Batal
							</Button>
							<Button
								type="button"
								size="lg"
								loading={configureMutation.isPending}
								onClick={() =>
									configureMutation.mutate({
										evaluationPeriodId: selectedPeriod.id,
										eventId: editingEvent.eventId,
										category: draftCategory,
										isMandatory: draftMandatory,
									})
								}
							>
								Simpan Kategori
							</Button>
						</div>
					) : undefined
				}
			>
				{editingEvent && (
					<div className="space-y-4">
						<div className="space-y-2">
							<p className="text-foreground text-label">Pilih Bobot Event</p>
							<div className="grid gap-2">
								{(["ANNUAL", "MONTHLY", "WEEKLY"] as const).map((cat) => {
									const meta = EVENT_CATEGORY_META[cat];
									const active = draftCategory === cat;
									return (
										<button
											key={cat}
											type="button"
											aria-pressed={active}
											onClick={() => setDraftCategory(cat)}
											className={cn(
												"flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left transition-colors",
												active
													? "border-primary bg-primary-tint text-primary-text"
													: "border-border bg-surface-subtle text-foreground hover:border-border-control hover:bg-surface",
											)}
										>
											<div>
												<p className="text-subtitle">
													{meta.label} ({meta.weight})
												</p>
												<p className="font-normal text-caption opacity-80">
													{meta.hint}
												</p>
											</div>
											<span
												className={cn(
													"size-4 shrink-0 rounded-full border-2",
													active
														? "border-primary bg-primary"
														: "border-border-control",
												)}
												aria-hidden="true"
											/>
										</button>
									);
								})}
							</div>
						</div>

						<label
							htmlFor="evt-sheet-mandatory"
							className="flex min-h-11 cursor-pointer items-start gap-3 rounded-xl bg-surface-subtle px-3.5 py-3 text-body text-foreground"
						>
							<Checkbox
								id="evt-sheet-mandatory"
								className="mt-0.5"
								checked={draftMandatory}
								onCheckedChange={(checked) =>
									setDraftMandatory(Boolean(checked))
								}
							/>
							<span>
								<span className="block font-semibold text-label">
									Wajib untuk kelengkapan finalisasi
								</span>
								<span className="block font-normal text-caption text-text-secondary">
									Jika dicentang, seluruh penilaian peserta event ini harus
									masuk sebelum periode difinalisasi.
								</span>
							</span>
						</label>
					</div>
				)}
			</BottomSheet>
		</PenilaianStack>
	);
}

/* ───────────────────────────────────────────────────────────────────────────
   CSV Import Panel (3 clear steps, full row pagination & status filter)
   ─────────────────────────────────────────────────────────────────────────── */

type ParsedPreviewRow = ReturnType<typeof buildGformCsvPreviewRows>[number];

export function GformImportPanel({
	selectedPeriod,
}: {
	selectedPeriod: PeriodSummary;
}) {
	const queryClient = useQueryClient();
	const [sourceType, setSourceType] =
		useState<z.infer<typeof gformSourceTypeSchema>>("SR_MABA");
	const [cycleNumber, setCycleNumber] = useState("1");
	const [sourceRef, setSourceRef] = useState("GForm Triwulan 1");
	const [csvText, setCsvText] = useState("");
	const [selectedFileName, setSelectedFileName] = useState("");
	const [skipDuplicates, setSkipDuplicates] = useState(false);
	const [parsedRows, setParsedRows] = useState<ParsedPreviewRow[]>([]);
	const [previewFilter, setPreviewFilter] = useState<
		"ALL" | "INVALID" | "DUPLICATE" | "VALID"
	>("ALL");
	const [previewPage, setPreviewPage] = useState(1);
	const [previewData, setPreviewData] = useState<{
		totalRows: number;
		validCount: number;
		invalidCount: number;
		duplicateCount: number;
		canCommit: boolean;
		rows: Array<{
			rowNumber: number;
			status: "VALID" | "INVALID" | "DUPLICATE";
			errors: string[];
			targetNim: string;
			targetName: string | null;
			normalizedRespondentKey: string;
			totalScore: number | null;
			comment: string | null;
		}>;
	} | null>(null);

	const gformImportsQuery = useQuery({
		...trpc.penilaian.listGformImports.queryOptions({
			evaluationPeriodId: selectedPeriod.id,
		}),
		retry: false,
		meta: { errorHandledLocally: true },
	});

	const previewMutation = useMutation({
		...trpc.penilaian.previewGformImport.mutationOptions(),
		onSuccess: (res) => {
			setPreviewData(res);
			setPreviewPage(1);
			setPreviewFilter(res.invalidCount > 0 ? "INVALID" : "ALL");
			toast.success(
				`Pemeriksaan selesai: ${res.validCount} siap, ${res.invalidCount} perlu diperbaiki, ${res.duplicateCount} duplikat.`,
			);
		},
		onError: (err) => toast.error(penilaianErrorMessage(err)),
	});

	const confirmMutation = useMutation({
		...trpc.penilaian.confirmGformImport.mutationOptions(),
		onSuccess: (res) => {
			setPreviewData(null);
			setCsvText("");
			setSelectedFileName("");
			setParsedRows([]);
			toast.success(
				`${res.insertedCount} respons tersimpan (${res.skippedDuplicates} duplikat dilewati).`,
			);
			return queryClient.invalidateQueries({
				queryKey: trpc.penilaian.pathKey(),
				refetchType: "all",
			});
		},
		onError: (err) => toast.error(penilaianErrorMessage(err)),
	});

	const handlePreview = () => {
		const rows = buildGformCsvPreviewRows(csvText, sourceType);
		if (!rows.length) {
			toast.error(
				"Berkas CSV belum terbaca. Pastikan header sesuai template (respondent_id, target_nim, q1..q20 atau q1..q10).",
			);
			return;
		}
		setParsedRows(rows);
		previewMutation.mutate({
			evaluationPeriodId: selectedPeriod.id,
			sourceType,
			cycleNumber: Number(cycleNumber) || 1,
			sourceReference: sourceRef.trim() || "GForm CSV Import",
			rows,
		});
	};

	const isFinal = selectedPeriod.status === "FINAL";
	const filteredPreviewRows = (previewData?.rows ?? []).filter(
		(r) => previewFilter === "ALL" || r.status === previewFilter,
	);
	const pageSize = 20;
	const totalPreviewPages = Math.max(
		1,
		Math.ceil(filteredPreviewRows.length / pageSize),
	);
	const visiblePreviewRows = filteredPreviewRows.slice(
		(previewPage - 1) * pageSize,
		previewPage * pageSize,
	);

	return (
		<PenilaianStack>
			{isFinal && (
				<PenilaianCallout tone="warning">
					Periode berstatus FINAL. Impor CSV baru dikunci sampai revisi dibuka.
				</PenilaianCallout>
			)}

			{(gformImportsQuery.data?.length ?? 0) > 0 && (
				<PenilaianCallout
					tone="info"
					title={`${gformImportsQuery.data?.length} respons GForm sudah tersimpan pada periode ini`}
				/>
			)}

			<PenilaianSection
				title="1. Pengaturan Sumber CSV"
				tip="Gunakan impor CSV bila pengisian dilakukan lewat Google Form di luar RESORA."
				action={
					<Button
						type="button"
						variant="outline"
						size="sm"
						leftIcon={<Download className="size-4" aria-hidden="true" />}
						onClick={() =>
							triggerCsvDownload(
								`template-${sourceType.toLowerCase()}.csv`,
								sampleGformCsvTemplate(sourceType),
							)
						}
					>
						Unduh Template
					</Button>
				}
			>
				<PenilaianSurface>
					<div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
						<FieldGroup
							htmlFor="imp-source"
							label="Jenis Sumber"
							className="max-sm:col-span-2"
						>
							<Select
								id="imp-source"
								value={sourceType}
								onChange={(e) => {
									setSourceType(
										e.target.value as z.infer<typeof gformSourceTypeSchema>,
									);
									setPreviewData(null);
								}}
							>
								<option value="SR_MABA">GForm SR & Maba (20 soal · 50%)</option>
								<option value="EXTERNAL_ASUS_DITMAWA">
									Eksternal ASUS / Ditmawa (10 soal)
								</option>
							</Select>
						</FieldGroup>

						<FieldGroup htmlFor="imp-cycle" label="Siklus / Triwulan">
							<Input
								id="imp-cycle"
								type="number"
								min={1}
								max={12}
								value={cycleNumber}
								onChange={(e) => setCycleNumber(e.target.value)}
							/>
						</FieldGroup>

						<FieldGroup htmlFor="imp-ref" label="Nama Referensi">
							<Input
								id="imp-ref"
								placeholder="Contoh: GForm Triwulan 1"
								value={sourceRef}
								onChange={(e) => setSourceRef(e.target.value)}
							/>
						</FieldGroup>
					</div>
				</PenilaianSurface>
			</PenilaianSection>

			<PenilaianSection
				title="2. Unggah atau Tempel CSV"
				tip="Semua baris diperiksa validitas dan duplikasinya terlebih dahulu sebelum disimpan ke periode."
			>
				<PenilaianSurface className="space-y-4">
					<FieldGroup htmlFor="imp-file" label="Pilih Berkas (.csv)">
						<label
							htmlFor="imp-file"
							className="flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-xl border border-border-control bg-surface px-3.5 py-2 transition-colors focus-within:ring-2 focus-within:ring-ring hover:bg-surface-subtle"
						>
							<span className="inline-flex min-w-0 items-center gap-2.5 text-body">
								<span className="inline-flex items-center gap-1.5 rounded-full bg-primary-tint px-3 py-1 font-semibold text-caption text-primary-text">
									<FileUp className="size-3.5" aria-hidden="true" />
									Pilih Berkas CSV
								</span>
								<span className="truncate font-normal text-caption text-text-secondary">
									{selectedFileName || "Belum ada berkas dipilih"}
								</span>
							</span>
							<input
								id="imp-file"
								type="file"
								accept=".csv,text/csv"
								className="sr-only"
								onChange={(e) => {
									const file = e.target.files?.[0];
									if (!file) return;
									setSelectedFileName(file.name);
									void file.text().then((content) => {
										setCsvText(content);
										setPreviewData(null);
									});
								}}
							/>
						</label>
					</FieldGroup>

					<FieldGroup htmlFor="imp-text" label="Atau Tempel Isi CSV">
						<Textarea
							id="imp-text"
							rows={4}
							placeholder="respondent_id,respondent_role,target_nim,building_code,q1,..."
							value={csvText}
							onChange={(e) => {
								setCsvText(e.target.value);
								setPreviewData(null);
							}}
						/>
					</FieldGroup>

					<div className="flex flex-wrap items-center justify-between gap-3">
						<label
							htmlFor="imp-skip-dup"
							className="inline-flex min-h-10 cursor-pointer items-center gap-2 text-body text-foreground"
						>
							<Checkbox
								id="imp-skip-dup"
								checked={skipDuplicates}
								onCheckedChange={(checked) =>
									setSkipDuplicates(Boolean(checked))
								}
							/>
							<span>Lewati baris duplikat saat simpan</span>
						</label>

						<Button
							type="button"
							variant={previewData ? "outline" : "primary"}
							leftIcon={
								<FileSpreadsheet className="size-4" aria-hidden="true" />
							}
							loading={previewMutation.isPending}
							disabled={!csvText.trim() || previewMutation.isPending}
							onClick={handlePreview}
						>
							Periksa Data CSV
						</Button>
					</div>
				</PenilaianSurface>
			</PenilaianSection>

			{previewData && (
				<PenilaianSection
					title="3. Hasil Pemeriksaan & Simpan"
					action={
						<Button
							type="button"
							leftIcon={<Upload className="size-4" aria-hidden="true" />}
							loading={confirmMutation.isPending}
							disabled={
								isFinal ||
								previewData.invalidCount > 0 ||
								(!skipDuplicates && previewData.duplicateCount > 0) ||
								confirmMutation.isPending
							}
							onClick={() =>
								confirmMutation.mutate({
									evaluationPeriodId: selectedPeriod.id,
									sourceType,
									cycleNumber: Number(cycleNumber) || 1,
									sourceReference: sourceRef.trim() || "GForm CSV Import",
									rows: parsedRows,
									skipDuplicates,
								})
							}
						>
							Simpan ke Periode
						</Button>
					}
				>
					<PenilaianSurface className="space-y-4">
						<div className="grid grid-cols-3 gap-2.5">
							<MetricTile
								label="Siap disimpan"
								value={previewData.validCount}
								tone="success"
							/>
							<MetricTile
								label="Perlu diperbaiki"
								value={previewData.invalidCount}
								tone={previewData.invalidCount > 0 ? "danger" : "neutral"}
							/>
							<MetricTile
								label="Duplikat"
								value={previewData.duplicateCount}
								tone={previewData.duplicateCount > 0 ? "warning" : "neutral"}
							/>
						</div>

						<FilterPills
							label="Filter hasil pemeriksaan CSV"
							value={previewFilter}
							onChange={(val) => {
								setPreviewFilter(val);
								setPreviewPage(1);
							}}
							options={[
								{ value: "ALL", label: `Semua (${previewData.totalRows})` },
								{
									value: "INVALID",
									label: `Bermasalah (${previewData.invalidCount})`,
								},
								{
									value: "DUPLICATE",
									label: `Duplikat (${previewData.duplicateCount})`,
								},
								{ value: "VALID", label: `Siap (${previewData.validCount})` },
							]}
						/>

						{visiblePreviewRows.length === 0 ? (
							<ListMessage
								title="Tidak ada baris pada kategori ini"
								description="Pilih filter lain di atas untuk melihat baris lainnya."
							/>
						) : (
							<>
								<CompactList
									label="Baris hasil pemeriksaan CSV"
									className="-mx-3.5 border-border border-t md:hidden"
								>
									{visiblePreviewRows.map((row) => {
										const status = PREVIEW_STATUS_LABEL[row.status];
										return (
											<CompactRow
												key={`${row.rowNumber}-${row.targetNim}`}
												title={row.targetName ?? "—"}
												supporting={`#${row.rowNumber} · ${row.targetNim} · Skor ${formatPenilaianScore(row.totalScore)}${row.errors.length ? ` · ${row.errors.join(", ")}` : ""}`}
												trailing={
													<StatusDot tone={status.tone}>
														{status.label}
													</StatusDot>
												}
											/>
										);
									})}
								</CompactList>
								<div className="hidden overflow-x-auto md:block">
									<table className="w-full text-left text-body">
										<thead>
											<tr className="border-border border-b text-caption text-text-secondary">
												<th className="py-2 pr-3 font-semibold">Baris</th>
												<th className="px-2 py-2 font-semibold">Target</th>
												<th className="px-2 py-2 text-right font-semibold">
													Skor
												</th>
												<th className="px-2 py-2 font-semibold">Status</th>
												<th className="py-2 pl-2 font-semibold">Catatan</th>
											</tr>
										</thead>
										<tbody className="divide-y divide-border">
											{visiblePreviewRows.map((row) => {
												const status = PREVIEW_STATUS_LABEL[row.status];
												return (
													<tr key={`${row.rowNumber}-${row.targetNim}`}>
														<td className="py-2.5 pr-3 font-normal text-caption tabular-nums">
															#{row.rowNumber}
														</td>
														<td className="px-2 py-2.5">
															<p className="font-medium text-foreground">
																{row.targetName ?? "—"}
															</p>
															<p className="font-normal text-caption text-text-secondary tabular-nums">
																{row.targetNim}
															</p>
														</td>
														<td className="px-2 py-2.5 text-right tabular-nums">
															{formatPenilaianScore(row.totalScore)}
														</td>
														<td className="px-2 py-2.5">
															<StatusDot tone={status.tone}>
																{status.label}
															</StatusDot>
														</td>
														<td className="py-2.5 pl-2 font-normal text-caption text-text-secondary">
															{row.errors.join(", ") || "Siap disimpan"}
														</td>
													</tr>
												);
											})}
										</tbody>
									</table>
								</div>
							</>
						)}

						<PaginationBar
							page={previewPage}
							totalPages={totalPreviewPages}
							totalItems={filteredPreviewRows.length}
							itemLabel="baris"
							onPageChange={setPreviewPage}
						/>
					</PenilaianSurface>
				</PenilaianSection>
			)}
		</PenilaianStack>
	);
}
