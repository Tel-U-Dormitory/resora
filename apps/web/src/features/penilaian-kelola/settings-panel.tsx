"use client";

import {
	CalendarBlank,
	CheckCircle,
	Scales,
	ShieldCheck,
	SlidersHorizontal,
} from "@phosphor-icons/react";
import { Badge } from "@resora/ui/components/badge";
import { Button } from "@resora/ui/components/button";
import { Card, CardBody, CardHeader } from "@resora/ui/components/card";
import { Chip } from "@resora/ui/components/chip";
import {
	SelectField,
	TextAreaField,
	TextField,
} from "@resora/ui/components/field";
import { ListRow } from "@resora/ui/components/list-row";
import { LoadingBar } from "@resora/ui/components/loading-bar";
import { SearchFilterBar } from "@resora/ui/components/search-filter-bar";
import { SkeletonRow } from "@resora/ui/components/skeleton";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as React from "react";
import { notify } from "@/lib/notify";
import { trpc } from "@/utils/trpc";
import { kelolaErrorMessage } from "./kelola-errors";

interface PeriodSummary {
	id: string;
	srPeriodId: string;
	name: string;
	isActive: boolean;
	isLocked: boolean;
	isCustomWeights: boolean;
	configVersion: number;
	performanceThreshold: number | null;
	weightsConfig: {
		annual: number;
		monthly: number;
		weekly: number;
		department: number;
		gform: number;
	};
	evaluatorRulesConfig: {
		allowPostDeadlinePartial: boolean;
		committeePeerSameDivision: boolean;
		kadivEvaluatesPeers: boolean;
		custom5kCategories: string[];
	};
}

export type SettingsSection = "periode" | "kategori" | "delegasi";

export interface SettingsPanelProps {
	period: PeriodSummary;
	/** Bagian yang ditampilkan; tanpa nilai = semua (kompatibel lama). */
	section?: SettingsSection;
}

type EventCategory = "ANNUAL" | "MONTHLY" | "WEEKLY";

export function SettingsPanel({ period, section }: SettingsPanelProps) {
	const show = (part: SettingsSection) => !section || section === part;
	const queryClient = useQueryClient();

	// Bobot, ambang, & aturan penilai
	const [annualPct, setAnnualPct] = React.useState(
		String(Math.round(period.weightsConfig.annual * 100)),
	);
	const [monthlyPct, setMonthlyPct] = React.useState(
		String(Math.round(period.weightsConfig.monthly * 100)),
	);
	const [weeklyPct, setWeeklyPct] = React.useState(
		String(Math.round(period.weightsConfig.weekly * 100)),
	);
	const [deptPct, setDeptPct] = React.useState(
		String(Math.round(period.weightsConfig.department * 100)),
	);
	const [gformPct, setGformPct] = React.useState(
		String(Math.round(period.weightsConfig.gform * 100)),
	);
	const [threshold, setThreshold] = React.useState(
		period.performanceThreshold !== null
			? String(period.performanceThreshold)
			: "",
	);
	const [allowPartial, setAllowPartial] = React.useState(
		period.evaluatorRulesConfig.allowPostDeadlinePartial,
	);
	const [peerSameDiv, setPeerSameDiv] = React.useState(
		period.evaluatorRulesConfig.committeePeerSameDivision,
	);
	const [kadivPeers, setKadivPeers] = React.useState(
		period.evaluatorRulesConfig.kadivEvaluatesPeers,
	);
	const [configReason, setConfigReason] = React.useState("");

	React.useEffect(() => {
		setAnnualPct(String(Math.round(period.weightsConfig.annual * 100)));
		setMonthlyPct(String(Math.round(period.weightsConfig.monthly * 100)));
		setWeeklyPct(String(Math.round(period.weightsConfig.weekly * 100)));
		setDeptPct(String(Math.round(period.weightsConfig.department * 100)));
		setGformPct(String(Math.round(period.weightsConfig.gform * 100)));
		setThreshold(
			period.performanceThreshold !== null
				? String(period.performanceThreshold)
				: "",
		);
		setAllowPartial(period.evaluatorRulesConfig.allowPostDeadlinePartial);
		setPeerSameDiv(period.evaluatorRulesConfig.committeePeerSameDivision);
		setKadivPeers(period.evaluatorRulesConfig.kadivEvaluatesPeers);
	}, [period]);

	// Kategori event
	const [eventReason, setEventReason] = React.useState(
		"Penetapan kategori event evaluasi",
	);
	const [selectedCategories, setSelectedCategories] = React.useState<
		Record<string, EventCategory>
	>({});

	// Delegasi hak EVALUATION_SETUP_MANAGE (KADEP HCO & Superadmin)
	const [accountSearch, setAccountSearch] = React.useState("");
	const [selectedAccountId, setSelectedAccountId] = React.useState<
		string | null
	>(null);

	const candidatesQuery = useQuery({
		...trpc.penilaian.candidateEvents.queryOptions({
			evaluationPeriodId: period.id,
		}),
		enabled: show("kategori") && Boolean(period.id),
		retry: false,
	});

	const catalogQuery = useQuery({
		...trpc.identity.permissionCatalog.queryOptions(),
		retry: false,
	});
	const canAdminSetupPermission = Boolean(
		catalogQuery.data?.some((item) => item.code === "EVALUATION_SETUP_MANAGE"),
	);

	const rosterQuery = useQuery({
		...trpc.penilaian.recapList.queryOptions({
			evaluationPeriodId: period.id,
			aggregateOnly: false,
		}),
		enabled: canAdminSetupPermission && show("delegasi") && Boolean(period.id),
		retry: false,
	});

	const filteredRoster = React.useMemo(() => {
		const rows = rosterQuery.data?.rows ?? [];
		const q = accountSearch.trim().toLowerCase();
		const matched = q
			? rows.filter((acc) =>
					`${acc.name} ${acc.nim} ${acc.departmentCode} ${acc.positionCode}`
						.toLowerCase()
						.includes(q),
				)
			: rows;
		return matched.slice(0, 12);
	}, [accountSearch, rosterQuery.data]);

	const accountPermsQuery = useQuery({
		...trpc.identity.accountPermissions.queryOptions({
			userId: selectedAccountId ?? "",
		}),
		enabled: canAdminSetupPermission && Boolean(selectedAccountId),
		retry: false,
	});

	const updateConfigMutation = useMutation(
		trpc.penilaian.updatePeriodConfig.mutationOptions(),
	);
	const setActiveMutation = useMutation(
		trpc.penilaian.setActivePeriod.mutationOptions(),
	);
	const configureEventMutation = useMutation(
		trpc.penilaian.configurePeriodEvent.mutationOptions(),
	);
	const setPermissionMutation = useMutation(
		trpc.identity.setAccountPermission.mutationOptions(),
	);

	async function handleSaveConfig(e: React.FormEvent) {
		e.preventDefault();
		const reason = configReason.trim();
		if (reason.length < 3) {
			notify.error("Isi alasan perubahan konfigurasi minimal 3 karakter.");
			return;
		}
		const toWeight = (val: string) =>
			Math.max(0, Math.min(200, Number.parseFloat(val) || 0)) / 100;
		const parsedThreshold = threshold.trim()
			? Number.parseFloat(threshold.trim())
			: null;
		try {
			await updateConfigMutation.mutateAsync({
				evaluationPeriodId: period.id,
				weightsConfig: {
					annual: toWeight(annualPct),
					monthly: toWeight(monthlyPct),
					weekly: toWeight(weeklyPct),
					department: toWeight(deptPct),
					gform: toWeight(gformPct),
				},
				performanceThreshold:
					parsedThreshold !== null && Number.isFinite(parsedThreshold)
						? parsedThreshold
						: null,
				evaluatorRulesConfig: {
					...period.evaluatorRulesConfig,
					allowPostDeadlinePartial: allowPartial,
					committeePeerSameDivision: peerSameDiv,
					kadivEvaluatesPeers: kadivPeers,
				},
				reason,
			});
			setConfigReason("");
			await queryClient.invalidateQueries({ queryKey: [["penilaian"]] });
			notify.success(
				"Konfigurasi periode diperbarui dan versi konfigurasi dinaikkan.",
			);
		} catch (error) {
			notify.error(kelolaErrorMessage(error));
		}
	}

	async function handleConfigureEvent(eventId: string) {
		const category = selectedCategories[eventId] ?? "MONTHLY";
		const reason = eventReason.trim() || "Penetapan kategori event evaluasi";
		try {
			await configureEventMutation.mutateAsync({
				evaluationPeriodId: period.id,
				eventId,
				category,
				isMandatory: true,
				reason,
			});
			await queryClient.invalidateQueries({ queryKey: [["penilaian"]] });
			notify.success("Kategori kegiatan berhasil disimpan.");
		} catch (error) {
			notify.error(kelolaErrorMessage(error));
		}
	}

	async function handleToggleSetupGrant(userId: string, enabled: boolean) {
		try {
			await setPermissionMutation.mutateAsync({
				userId,
				permissionCode: "EVALUATION_SETUP_MANAGE",
				enabled,
			});
			await queryClient.invalidateQueries({ queryKey: [["identity"]] });
			await queryClient.invalidateQueries({ queryKey: [["penilaian"]] });
			notify.success(
				enabled
					? "Hak EVALUATION_SETUP_MANAGE diberikan."
					: "Hak EVALUATION_SETUP_MANAGE dicabut.",
			);
		} catch (error) {
			notify.error(kelolaErrorMessage(error));
		}
	}

	const setupPermEntry = accountPermsQuery.data?.permissions.find(
		(p) => p.code === "EVALUATION_SETUP_MANAGE",
	);

	return (
		<div className="flex flex-col gap-5" data-testid="kelola-settings-panel">
			{show("periode") && (
				<Card as="section" aria-label="Status parameter default periode">
					<CardHeader
						title={period.name}
						action={
							<Badge
								tone={period.isCustomWeights ? "info" : "neutral"}
								data-testid="kelola-default-status-badge"
							>
								{period.isCustomWeights ? "Disesuaikan" : "Memakai default"}
							</Badge>
						}
					>
						<p className="rs-text-support rs-tabular mt-1 text-[var(--rs-ink-muted)]">
							Konfigurasi v{period.configVersion} · Semua perubahan pengaturan
							wajib disertai alasan dan langsung memperbarui rekap.
						</p>
					</CardHeader>
					{!period.isActive && !period.isLocked && (
						<CardBody className="pt-0">
							<Button
								type="button"
								size="sm"
								variant="secondary"
								loading={setActiveMutation.isPending}
								onClick={async () => {
									try {
										await setActiveMutation.mutateAsync({
											evaluationPeriodId: period.id,
										});
										await queryClient.invalidateQueries({
											queryKey: [["penilaian"]],
										});
										notify.success("Periode diaktifkan.");
									} catch (error) {
										notify.error(kelolaErrorMessage(error));
									}
								}}
							>
								Jadikan periode aktif
							</Button>
						</CardBody>
					)}
				</Card>
			)}

			{show("periode") && (
				<Card as="section" aria-label="Bobot, ambang, dan aturan penilai">
					<CardHeader
						title="Bobot komponen, ambang kinerja, & aturan penilai"
						action={
							<Scales
								size={20}
								className="text-[var(--rs-ink-muted)]"
								aria-hidden="true"
							/>
						}
					/>
					<CardBody className="pt-0">
						<form
							onSubmit={(e) => void handleSaveConfig(e)}
							className="flex flex-col gap-4"
						>
							<div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
								<TextField
									id="weight-annual"
									label="Event Tahunan (%)"
									type="number"
									min={0}
									max={200}
									disabled={period.isLocked}
									value={annualPct}
									onChange={(e) => setAnnualPct(e.target.value)}
									data-testid="weight-input-annual"
								/>
								<TextField
									id="weight-monthly"
									label="Event Bulanan (%)"
									type="number"
									min={0}
									max={200}
									disabled={period.isLocked}
									value={monthlyPct}
									onChange={(e) => setMonthlyPct(e.target.value)}
									data-testid="weight-input-monthly"
								/>
								<TextField
									id="weight-weekly"
									label="Event Mingguan (%)"
									type="number"
									min={0}
									max={200}
									disabled={period.isLocked}
									value={weeklyPct}
									onChange={(e) => setWeeklyPct(e.target.value)}
									data-testid="weight-input-weekly"
								/>
								<TextField
									id="weight-dept"
									label="Departemen (%)"
									type="number"
									min={0}
									max={200}
									disabled={period.isLocked}
									value={deptPct}
									onChange={(e) => setDeptPct(e.target.value)}
									data-testid="weight-input-department"
								/>
								<TextField
									id="weight-gform"
									label="GForm SR/Maba (%)"
									type="number"
									min={0}
									max={200}
									disabled={period.isLocked}
									value={gformPct}
									onChange={(e) => setGformPct(e.target.value)}
									data-testid="weight-input-gform"
								/>
								<TextField
									id="perf-threshold"
									label="Ambang kinerja (opsional)"
									type="number"
									min={0}
									max={1000}
									disabled={period.isLocked}
									value={threshold}
									onChange={(e) => setThreshold(e.target.value)}
									placeholder="Contoh: 75"
									data-testid="threshold-input"
								/>
							</div>

							<div className="flex flex-wrap gap-2">
								<Chip
									selected={allowPartial}
									disabled={period.isLocked}
									onClick={() => setAllowPartial((v) => !v)}
								>
									Hitung parsial pasca-tenggat
								</Chip>
								<Chip
									selected={peerSameDiv}
									disabled={period.isLocked}
									onClick={() => setPeerSameDiv((v) => !v)}
								>
									Rekan panitia satu divisi saling menilai
								</Chip>
								<Chip
									selected={kadivPeers}
									disabled={period.isLocked}
									onClick={() => setKadivPeers((v) => !v)}
								>
									Kadiv menilai sesama Kadiv
								</Chip>
							</div>

							<TextAreaField
								id="config-reason"
								label="Alasan perubahan (wajib)"
								rows={2}
								disabled={period.isLocked}
								value={configReason}
								onChange={(e) => setConfigReason(e.target.value)}
								placeholder="Contoh: Penyesuaian bobot departemen untuk evaluasi triwulan ini."
								data-testid="config-reason-input"
							/>

							<div className="flex justify-end">
								<Button
									type="submit"
									variant="primary"
									leadingIcon={<SlidersHorizontal size={16} />}
									disabled={period.isLocked}
									loading={updateConfigMutation.isPending}
									data-testid="save-period-config-btn"
								>
									Simpan konfigurasi
								</Button>
							</div>
						</form>
					</CardBody>
				</Card>
			)}

			{show("kategori") && (
				<Card as="section" aria-label="Kategori event evaluasi">
					<CardHeader
						title="Kandidat kegiatan dalam periode"
						action={
							<CalendarBlank
								size={20}
								className="text-[var(--rs-ink-muted)]"
								aria-hidden="true"
							/>
						}
					>
						<p className="rs-text-support mt-1 text-[var(--rs-ink-muted)]">
							Kegiatan yang belum terkategori otomatis dapat ditetapkan secara
							manual di sini.
						</p>
					</CardHeader>
					<CardBody className="flex flex-col gap-3 pt-0">
						<TextField
							id="event-cat-reason"
							label="Alasan penetapan kategori"
							disabled={period.isLocked}
							value={eventReason}
							onChange={(e) => setEventReason(e.target.value)}
						/>
						{candidatesQuery.isLoading ? (
							<div className="flex flex-col gap-3">
								<LoadingBar label="Memuat kegiatan" />
								<SkeletonRow />
							</div>
						) : (candidatesQuery.data ?? []).length === 0 ? (
							<p className="rs-text-support text-[var(--rs-ink-muted)]">
								Belum ada kegiatan SR terbit/tutup dalam rentang periode ini.
							</p>
						) : (
							<div className="flex flex-col divide-y divide-[var(--rs-line)]">
								{(candidatesQuery.data ?? []).map((ev) => {
									const currentCat =
										selectedCategories[ev.eventId] ??
										ev.configured?.category ??
										"MONTHLY";
									return (
										<div
											key={ev.eventId}
											className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
										>
											<div className="min-w-0">
												<p className="rs-text-item text-[var(--rs-ink)]">
													{ev.title}
												</p>
												<p className="rs-text-caption text-[var(--rs-ink-muted)]">
													{ev.configured
														? `Terkategori: ${ev.configured.category}`
														: ev.otherPeriodName
															? `Sudah masuk periode ${ev.otherPeriodName}`
															: "Belum dikategorikan"}
												</p>
											</div>
											{!ev.otherPeriodName && !period.isLocked && (
												<div className="flex items-end gap-2">
													<div className="w-36">
														<SelectField
															id={`cat-${ev.eventId}`}
															label="Kategori"
															value={currentCat}
															onChange={(e) =>
																setSelectedCategories((prev) => ({
																	...prev,
																	[ev.eventId]: e.target.value as EventCategory,
																}))
															}
															options={[
																{ value: "ANNUAL", label: "Tahunan" },
																{ value: "MONTHLY", label: "Bulanan" },
																{ value: "WEEKLY", label: "Mingguan" },
															]}
														/>
													</div>
													<Button
														type="button"
														size="sm"
														variant="secondary"
														loading={configureEventMutation.isPending}
														onClick={() =>
															void handleConfigureEvent(ev.eventId)
														}
													>
														Tetapkan
													</Button>
												</div>
											)}
										</div>
									);
								})}
							</div>
						)}
					</CardBody>
				</Card>
			)}

			{show("delegasi") && canAdminSetupPermission && (
				<Card
					as="section"
					aria-label="Delegasi hak setup penilaian"
					data-testid="kelola-setup-permission-card"
				>
					<CardHeader
						title="Delegasi EVALUATION_SETUP_MANAGE"
						action={
							<ShieldCheck
								size={20}
								className="text-[var(--rs-brand-ink)]"
								aria-hidden="true"
							/>
						}
					>
						<p className="rs-text-support mt-1 text-[var(--rs-ink-muted)]">
							KADEP HCO dan Superadmin dapat memberi atau mencabut hak setup
							penilaian ke SR departemen mana pun.
						</p>
					</CardHeader>
					<CardBody className="flex flex-col gap-4 pt-0">
						<SearchFilterBar
							value={accountSearch}
							onValueChange={setAccountSearch}
							ariaLabel="Cari akun SR untuk hak setup"
							placeholder="Cari nama atau NIM SR..."
						/>
						{rosterQuery.isLoading ? (
							<div className="flex flex-col gap-3">
								<LoadingBar label="Memuat daftar SR" />
								<SkeletonRow />
							</div>
						) : (
							<div className="flex flex-col divide-y divide-[var(--rs-line)]">
								{filteredRoster.map((acc) => {
									const isSelected = selectedAccountId === acc.userId;
									return (
										<ListRow
											key={acc.userId}
											title={acc.name}
											meta={`${acc.nim} · ${acc.departmentCode} · ${acc.positionCode}`}
											onPress={() => setSelectedAccountId(acc.userId)}
											data-testid={`setup-perm-account-${acc.userId}`}
											aria-current={isSelected ? "true" : undefined}
											trailing={
												isSelected ? (
													<CheckCircle
														size={20}
														weight="fill"
														className="text-[var(--rs-nav-active-fg)]"
														aria-label="Terpilih"
													/>
												) : undefined
											}
										/>
									);
								})}
							</div>
						)}

						{selectedAccountId && accountPermsQuery.data && setupPermEntry && (
							<div
								className="rounded-rs-md bg-[var(--rs-glass-bg-thick)] p-4 shadow-[var(--rs-glass-highlight),var(--rs-shadow-1)]"
								data-testid="setup-perm-selected-box"
							>
								<div className="flex flex-wrap items-center justify-between gap-3">
									<div>
										<p className="rs-text-item text-[var(--rs-ink)]">
											{accountPermsQuery.data.target.name}
										</p>
										<p className="rs-text-caption text-[var(--rs-ink-muted)]">
											{setupPermEntry.label} · Status:{" "}
											{setupPermEntry.effective ? "Aktif" : "Tidak aktif"}
										</p>
									</div>
									<div className="flex items-center gap-2">
										<Badge
											tone={setupPermEntry.effective ? "success" : "neutral"}
											data-testid="setup-perm-status-badge"
										>
											{setupPermEntry.effective ? "Diberikan" : "Belum diberi"}
										</Badge>
										{setupPermEntry.eligibleForGrant && (
											<Button
												type="button"
												size="sm"
												variant={
													setupPermEntry.explicit ? "secondary" : "primary"
												}
												loading={setPermissionMutation.isPending}
												data-testid="setup-perm-toggle-btn"
												onClick={() =>
													void handleToggleSetupGrant(
														selectedAccountId,
														!setupPermEntry.explicit,
													)
												}
											>
												{setupPermEntry.explicit ? "Cabut hak" : "Beri hak"}
											</Button>
										)}
									</div>
								</div>
							</div>
						)}
					</CardBody>
				</Card>
			)}
		</div>
	);
}
