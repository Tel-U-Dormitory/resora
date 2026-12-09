"use client";

import { Checkbox } from "@resora/ui/components/checkbox";
import { Input } from "@resora/ui/components/input";
import { Select } from "@resora/ui/components/select";
import { Textarea } from "@resora/ui/components/textarea";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
	CalendarPlus,
	Plus,
	RotateCcw,
	Save,
	ShieldCheck,
	SlidersHorizontal,
	Users,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { ListMessage, ListSkeleton, StatusDot } from "@/components/native/list";
import { Button } from "@/components/ui/button";
import { trpc } from "@/utils/trpc";
import {
	FieldGroup,
	InfoTip,
	PenilaianCallout,
	PenilaianSection,
	PenilaianStack,
	PenilaianSurface,
} from "./penilaian-shared";
import { penilaianErrorMessage } from "./penilaian-ui";

type WeightsConfig = {
	annual: number;
	monthly: number;
	weekly: number;
	department: number;
	gform: number;
};

type RulesConfig = {
	allowPostDeadlinePartial: boolean;
	committeePeerSameDivision: boolean;
	kadivEvaluatesPeers: boolean;
	custom5kCategories: string[];
};

const PEDOMAN_DEFAULT_WEIGHTS: WeightsConfig = {
	annual: 0.25,
	monthly: 0.1,
	weekly: 0.1,
	department: 0.25,
	gform: 0.5,
};

const SCOPE_LABELS: Record<string, string> = {
	ALL_COMMITTEE: "Menilai seluruh panitia event",
	OWN_DIVISION: "Menilai anggota divisinya",
	PEER_DIVISION: "Saling menilai satu divisi",
	NONE: "Tidak mendapat tugas menilai",
};

export function PenilaianSetupPanel({
	period,
	onPeriodsGenerated,
}: {
	period: {
		id: string;
		srPeriodId: string;
		name: string;
		status: "OPEN" | "FINAL" | "REVISING";
		startsOn?: string | null;
		endsOn?: string | null;
		weightsConfig?: WeightsConfig;
		evaluatorRulesConfig?: RulesConfig;
		isCustomWeights?: boolean;
	};
	onPeriodsGenerated?: (firstPeriodId: string) => void;
}) {
	const queryClient = useQueryClient();
	const isLocked = period.status === "FINAL";

	// 1. Quarterly generator state
	const tenuresQuery = useQuery({
		...trpc.penilaian.srTenureOptions.queryOptions(),
		retry: false,
		meta: { errorHandledLocally: true },
	});
	const [selectedSrPeriodId, setSelectedSrPeriodId] = useState(
		period.srPeriodId,
	);
	const [setFirstActive, setSetFirstActive] = useState(true);

	const generateQuarters = useMutation({
		...trpc.penilaian.generateQuarterlyPeriods.mutationOptions(),
		onSuccess: (res) => {
			toast.success(`${res.createdCount} periode triwulan berhasil dibuat.`);
			const first = res.periods[0];
			if (first && onPeriodsGenerated) onPeriodsGenerated(first.id);
			return queryClient.invalidateQueries({
				queryKey: trpc.penilaian.pathKey(),
				refetchType: "all",
			});
		},
		onError: (err) => toast.error(penilaianErrorMessage(err)),
	});

	// 2. Position catalog state
	const catalogQuery = useQuery({
		...trpc.committee.listPositionCatalog.queryOptions(),
		retry: false,
		meta: { errorHandledLocally: true },
	});
	const [posCode, setPosCode] = useState("");
	const [posLabel, setPosLabel] = useState("");
	const [posScope, setPosScope] = useState<
		"ALL_COMMITTEE" | "OWN_DIVISION" | "PEER_DIVISION" | "NONE"
	>("PEER_DIVISION");
	const [posSortOrder, setPosSortOrder] = useState("60");

	const upsertPos = useMutation({
		...trpc.committee.upsertPositionCatalog.mutationOptions(),
		onSuccess: () => {
			toast.success("Jabatan kepanitiaan disimpan.");
			setPosCode("");
			setPosLabel("");
			return queryClient.invalidateQueries({
				queryKey: trpc.committee.pathKey(),
				refetchType: "all",
			});
		},
		onError: (err) => toast.error(penilaianErrorMessage(err)),
	});

	const togglePos = useMutation({
		...trpc.committee.togglePositionCatalog.mutationOptions(),
		onSuccess: () => {
			toast.success("Status jabatan diperbarui.");
			return queryClient.invalidateQueries({
				queryKey: trpc.committee.pathKey(),
				refetchType: "all",
			});
		},
		onError: (err) => toast.error(penilaianErrorMessage(err)),
	});

	// 3. Weights & Rules config state
	const initialWeights = period.weightsConfig ?? PEDOMAN_DEFAULT_WEIGHTS;
	const initialRules: RulesConfig = period.evaluatorRulesConfig ?? {
		allowPostDeadlinePartial: true,
		committeePeerSameDivision: true,
		kadivEvaluatesPeers: false,
		custom5kCategories: [
			"Kesehatan / Sakit",
			"Keluarga / Kedukaan",
			"Kuliah / Akademik",
			"Kegiatan Kampus Resmi",
			"Kondisi Darurat",
		],
	};

	const [startsOn, setStartsOn] = useState(period.startsOn ?? "");
	const [endsOn, setEndsOn] = useState(period.endsOn ?? "");
	const [wAnnual, setWAnnual] = useState(String(initialWeights.annual * 100));
	const [wMonthly, setWMonthly] = useState(
		String(initialWeights.monthly * 100),
	);
	const [wWeekly, setWWeekly] = useState(String(initialWeights.weekly * 100));
	const [wDept, setWDept] = useState(String(initialWeights.department * 100));
	const [wGform, setWGform] = useState(String(initialWeights.gform * 100));
	const [allowPartial, setAllowPartial] = useState(
		initialRules.allowPostDeadlinePartial,
	);
	const [peerSameDiv, setPeerSameDiv] = useState(
		initialRules.committeePeerSameDivision,
	);
	const [kadivPeers, setKadivPeers] = useState(
		initialRules.kadivEvaluatesPeers,
	);
	const [categories5kText, setCategories5kText] = useState(
		initialRules.custom5kCategories.join("\n"),
	);
	const [configReason, setConfigReason] = useState("");

	const updateConfig = useMutation({
		...trpc.penilaian.updatePeriodConfig.mutationOptions(),
		onSuccess: () => {
			toast.success("Konfigurasi bobot & aturan periode berhasil disimpan.");
			setConfigReason("");
			return queryClient.invalidateQueries({
				queryKey: trpc.penilaian.pathKey(),
				refetchType: "all",
			});
		},
		onError: (err) => toast.error(penilaianErrorMessage(err)),
	});

	const handleSaveConfig = () => {
		const parsePct = (val: string) => Math.max(0, Number(val) / 100);
		const categories = categories5kText
			.split("\n")
			.map((line) => line.trim())
			.filter(Boolean);
		if (!configReason.trim()) {
			toast.error("Alasan perubahan wajib diisi untuk catatan audit.");
			return;
		}
		if (categories.length === 0) {
			toast.error("Minimal isi 1 kategori izin 5K.");
			return;
		}
		updateConfig.mutate({
			evaluationPeriodId: period.id,
			startsOn: startsOn.trim() || null,
			endsOn: endsOn.trim() || null,
			weightsConfig: {
				annual: parsePct(wAnnual),
				monthly: parsePct(wMonthly),
				weekly: parsePct(wWeekly),
				department: parsePct(wDept),
				gform: parsePct(wGform),
			},
			evaluatorRulesConfig: {
				allowPostDeadlinePartial: allowPartial,
				committeePeerSameDivision: peerSameDiv,
				kadivEvaluatesPeers: kadivPeers,
				custom5kCategories: categories,
			},
			reason: configReason.trim(),
		});
	};

	return (
		<PenilaianStack>
			{isLocked && (
				<PenilaianCallout tone="warning">
					Periode ini sudah berstatus FINAL. Konfigurasi bobot dan rentang
					tanggal dikunci sampai revisi dibuka.
				</PenilaianCallout>
			)}

			{/* 1. Generator 4 Triwulan Otomatis */}
			<PenilaianSection
				title="Generator 4 Triwulan Kepengurusan"
				description="Pecah 1 tahun masa kepengurusan SR menjadi 4 Triwulan bertanggal secara otomatis (dapat diubah kembali kapan saja sebelum finalisasi)."
			>
				<PenilaianSurface>
					<div className="grid gap-3 sm:grid-cols-2">
						<FieldGroup label="Periode Kepengurusan SR">
							<Select
								value={selectedSrPeriodId}
								onChange={(e) => setSelectedSrPeriodId(e.target.value)}
							>
								{(tenuresQuery.data ?? []).map((t) => (
									<option key={t.periodId} value={t.periodId}>
										{t.name} ({t.startsOn} – {t.endsOn})
									</option>
								))}
							</Select>
						</FieldGroup>
						<div className="flex items-end pb-1.5">
							<div className="flex items-center gap-2 text-body">
								<Checkbox
									id="setup-set-first-active"
									checked={setFirstActive}
									onCheckedChange={(v) => setSetFirstActive(Boolean(v))}
								/>
								<label htmlFor="setup-set-first-active">
									Tetapkan Triwulan I langsung sebagai periode aktif
								</label>
							</div>
						</div>
					</div>
					<div className="mt-4 flex flex-wrap items-center justify-between gap-2">
						<p className="text-caption text-muted-foreground">
							Membuat Evaluasi Triwulan I–IV otomatis dengan bobot default
							Pedoman (25/10/10/25/50%).
						</p>
						<Button
							type="button"
							size="sm"
							loading={generateQuarters.isPending}
							disabled={!selectedSrPeriodId}
							leftIcon={<CalendarPlus className="size-4" aria-hidden="true" />}
							onClick={() =>
								generateQuarters.mutate({
									srPeriodId: selectedSrPeriodId,
									setFirstActive,
								})
							}
						>
							Generate 4 Triwulan
						</Button>
					</div>
				</PenilaianSurface>
			</PenilaianSection>

			{/* 2. Master Jabatan & Relasi Penilai */}
			<PenilaianSection
				title="Master Jabatan Kepanitiaan & Relasi Penilai"
				description="Sinkron di seluruh modul Kelola Kepanitiaan, Event, dan Penilaian SR. Tentukan jabatan baru serta cakupan siapa yang wajib dinilai."
			>
				<PenilaianSurface>
					{catalogQuery.isLoading ? (
						<ListSkeleton rows={4} label="Memuat master jabatan…" />
					) : catalogQuery.error ? (
						<ListMessage
							tone="danger"
							title="Gagal memuat master jabatan"
							description={penilaianErrorMessage(catalogQuery.error)}
						/>
					) : (
						<div className="space-y-4">
							<div className="divide-y divide-border/60 rounded-xl border border-border/60">
								{(catalogQuery.data ?? []).map((pos) => (
									<div
										key={pos.code}
										className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5"
									>
										<div className="min-w-0">
											<div className="flex flex-wrap items-center gap-2">
												<span className="font-mono font-semibold text-caption text-foreground">
													{pos.code}
												</span>
												<span className="font-medium text-body text-foreground">
													{pos.label}
												</span>
												{pos.isSystemDefault && (
													<StatusDot tone="info">Bawaan</StatusDot>
												)}
												{!pos.isActive && (
													<StatusDot tone="neutral">Nonaktif</StatusDot>
												)}
											</div>
											<p className="mt-0.5 text-caption text-muted-foreground">
												{SCOPE_LABELS[pos.evaluationScope] ??
													pos.evaluationScope}
											</p>
										</div>
										<Button
											type="button"
											size="sm"
											variant="outline"
											loading={togglePos.isPending}
											onClick={() =>
												togglePos.mutate({
													code: pos.code,
													isActive: !pos.isActive,
												})
											}
										>
											{pos.isActive ? "Nonaktifkan" : "Aktifkan"}
										</Button>
									</div>
								))}
							</div>

							<div className="rounded-xl bg-muted/30 p-3.5">
								<div className="mb-3 flex items-center gap-1.5 font-semibold text-body">
									<Users className="size-4 text-primary" aria-hidden="true" />
									<span>Tambah / Ubah Jabatan Kustom</span>
								</div>
								<div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
									<FieldGroup label="Kode (HURUF_BESAR)">
										<Input
											placeholder="Mis. KOORD_LAP"
											value={posCode}
											onChange={(e) =>
												setPosCode(
													e.target.value
														.toUpperCase()
														.replace(/[^A-Z0-9_]/g, ""),
												)
											}
										/>
									</FieldGroup>
									<FieldGroup label="Nama Jabatan">
										<Input
											placeholder="Mis. Koordinator Lapangan"
											value={posLabel}
											onChange={(e) => setPosLabel(e.target.value)}
										/>
									</FieldGroup>
									<FieldGroup label="Cakupan Tugas Menilai">
										<Select
											value={posScope}
											onChange={(e) =>
												setPosScope(e.target.value as typeof posScope)
											}
										>
											<option value="ALL_COMMITTEE">
												Seluruh panitia (seperti PIC)
											</option>
											<option value="OWN_DIVISION">
												Anggota divisi sendiri (seperti Kadiv)
											</option>
											<option value="PEER_DIVISION">
												Saling menilai satu divisi
											</option>
											<option value="NONE">Tidak menilai</option>
										</Select>
									</FieldGroup>
									<FieldGroup label="Urutan Tampil">
										<Input
											type="number"
											min={0}
											max={1000}
											value={posSortOrder}
											onChange={(e) => setPosSortOrder(e.target.value)}
										/>
									</FieldGroup>
								</div>
								<div className="mt-3 flex justify-end">
									<Button
										type="button"
										size="sm"
										loading={upsertPos.isPending}
										disabled={!posCode.trim() || !posLabel.trim()}
										leftIcon={<Plus className="size-4" aria-hidden="true" />}
										onClick={() =>
											upsertPos.mutate({
												code: posCode.trim(),
												label: posLabel.trim(),
												evaluationScope: posScope,
												sortOrder: Number(posSortOrder) || 100,
												isActive: true,
											})
										}
									>
										Simpan Jabatan
									</Button>
								</div>
							</div>
						</div>
					)}
				</PenilaianSurface>
			</PenilaianSection>

			{/* 3. Bobot, Rentang Tanggal, Kelengkapan & 5K */}
			<PenilaianSection
				title="Bobot Komponen, Aturan Penilai & Kategori Izin 5K"
				description="Default terkunci sesuai Pedoman (25% / 10% / 10% / 25% / 50%). Perubahan kustom wajib disertai alasan dan dicatat di log audit."
				action={
					period.isCustomWeights ? (
						<StatusDot tone="warning">Bobot Kustom</StatusDot>
					) : (
						<StatusDot tone="success">Sesuai Pedoman</StatusDot>
					)
				}
			>
				<PenilaianSurface>
					<div className="space-y-4">
						<div className="grid gap-3 sm:grid-cols-2">
							<FieldGroup label="Tanggal Mulai Periode (YYYY-MM-DD)">
								<Input
									type="date"
									value={startsOn}
									disabled={isLocked}
									onChange={(e) => setStartsOn(e.target.value)}
								/>
							</FieldGroup>
							<FieldGroup label="Tanggal Selesai Periode (YYYY-MM-DD)">
								<Input
									type="date"
									value={endsOn}
									disabled={isLocked}
									onChange={(e) => setEndsOn(e.target.value)}
								/>
							</FieldGroup>
						</div>

						<div className="space-y-2">
							<div className="flex flex-wrap items-center justify-between gap-2">
								<span className="flex items-center gap-1.5 font-semibold text-body">
									<SlidersHorizontal
										className="size-4 text-primary"
										aria-hidden="true"
									/>
									Bobot Penilaian (%)
									<InfoTip content="Sesuai Pedoman §2 & §10, setiap event dikalikan bobotnya lalu dijumlahkan (tidak dipotong di 100)." />
								</span>
								<Button
									type="button"
									size="sm"
									variant="ghost"
									disabled={isLocked}
									leftIcon={
										<RotateCcw className="size-3.5" aria-hidden="true" />
									}
									onClick={() => {
										setWAnnual("25");
										setWMonthly("10");
										setWWeekly("10");
										setWDept("25");
										setWGform("50");
									}}
								>
									Reset ke Default Pedoman
								</Button>
							</div>
							<div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
								<FieldGroup label="Event Tahunan (%)">
									<Input
										type="number"
										step="1"
										min="0"
										max="200"
										disabled={isLocked}
										value={wAnnual}
										onChange={(e) => setWAnnual(e.target.value)}
									/>
								</FieldGroup>
								<FieldGroup label="Event Bulanan (%)">
									<Input
										type="number"
										step="1"
										min="0"
										max="200"
										disabled={isLocked}
										value={wMonthly}
										onChange={(e) => setWMonthly(e.target.value)}
									/>
								</FieldGroup>
								<FieldGroup label="Event Mingguan (%)">
									<Input
										type="number"
										step="1"
										min="0"
										max="200"
										disabled={isLocked}
										value={wWeekly}
										onChange={(e) => setWWeekly(e.target.value)}
									/>
								</FieldGroup>
								<FieldGroup label="Departemen (%)">
									<Input
										type="number"
										step="1"
										min="0"
										max="200"
										disabled={isLocked}
										value={wDept}
										onChange={(e) => setWDept(e.target.value)}
									/>
								</FieldGroup>
								<FieldGroup label="GForm SR & Maba (%)">
									<Input
										type="number"
										step="1"
										min="0"
										max="200"
										disabled={isLocked}
										value={wGform}
										onChange={(e) => setWGform(e.target.value)}
									/>
								</FieldGroup>
							</div>
						</div>

						<div className="space-y-2.5 rounded-xl bg-muted/30 p-3.5">
							<div className="flex items-center gap-1.5 font-semibold text-body">
								<ShieldCheck
									className="size-4 text-primary"
									aria-hidden="true"
								/>
								<span>Aturan Otomatisasi & Kelengkapan</span>
							</div>
							<div className="flex items-start gap-2.5 text-body">
								<Checkbox
									id="rule-allow-partial"
									disabled={isLocked}
									checked={allowPartial}
									onCheckedChange={(v) => setAllowPartial(Boolean(v))}
								/>
								<label htmlFor="rule-allow-partial">
									<strong>Hitung rata-rata pasca-tenggat:</strong> setelah
									tenggat lewat, tetap hitung nilai dari penilai valid yang
									sudah masuk (minimal 1) tanpa memblokir finalisasi.
								</label>
							</div>
							<div className="flex items-start gap-2.5 text-body">
								<Checkbox
									id="rule-peer-same-div"
									disabled={isLocked}
									checked={peerSameDiv}
									onCheckedChange={(v) => setPeerSameDiv(Boolean(v))}
								/>
								<label htmlFor="rule-peer-same-div">
									<strong>Sesama anggota divisi saling menilai:</strong>{" "}
									anggota/sekre/bendahara pada divisi yang sama saling menilai
									sesuai Pedoman §3.4–3.6.
								</label>
							</div>
							<div className="flex items-start gap-2.5 text-body">
								<Checkbox
									id="rule-kadiv-peers"
									disabled={isLocked}
									checked={kadivPeers}
									onCheckedChange={(v) => setKadivPeers(Boolean(v))}
								/>
								<label htmlFor="rule-kadiv-peers">
									<strong>Kadiv juga menilai sesama Kadiv & PIC:</strong>{" "}
									aktifkan jika Kepala Divisi ikut menilai pimpinan divisi lain.
								</label>
							</div>
						</div>

						<FieldGroup
							label="Daftar Kategori Izin 5K (satu kategori per baris)"
							hint="Dipakai pada formulir pengajuan izin tidak hadir 5K (4 poin / 2,4 poin)."
						>
							<Textarea
								rows={4}
								disabled={isLocked}
								value={categories5kText}
								onChange={(e) => setCategories5kText(e.target.value)}
							/>
						</FieldGroup>

						<FieldGroup label="Alasan Perubahan (Wajib untuk Audit)">
							<Input
								placeholder="Mis. Penyesuaian tanggal triwulan & kategori 5K periode SR 14"
								disabled={isLocked}
								value={configReason}
								onChange={(e) => setConfigReason(e.target.value)}
							/>
						</FieldGroup>

						<div className="flex items-center justify-end gap-2">
							<Button
								type="button"
								loading={updateConfig.isPending}
								disabled={isLocked || !configReason.trim()}
								leftIcon={<Save className="size-4" aria-hidden="true" />}
								onClick={handleSaveConfig}
							>
								Simpan Konfigurasi Periode
							</Button>
						</div>
					</div>
				</PenilaianSurface>
			</PenilaianSection>
		</PenilaianStack>
	);
}
