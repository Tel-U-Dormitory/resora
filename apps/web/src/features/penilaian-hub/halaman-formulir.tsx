"use client";

import { ChartBar, Eye, PencilSimple, Plus } from "@phosphor-icons/react";
import { ActionMenu } from "@resora/ui/components/action-menu";
import { Badge } from "@resora/ui/components/badge";
import { Button } from "@resora/ui/components/button";
import { Card, CardBody } from "@resora/ui/components/card";
import { Chip } from "@resora/ui/components/chip";
import { EmptyState } from "@resora/ui/components/empty-state";
import { ErrorState } from "@resora/ui/components/error-state";
import {
	SelectField,
	TextAreaField,
	TextField,
} from "@resora/ui/components/field";
import { HeroPanel } from "@resora/ui/components/hero-panel";
import { ListRow } from "@resora/ui/components/list-row";
import { SearchFilterBar } from "@resora/ui/components/search-filter-bar";
import { Sheet } from "@resora/ui/components/sheet";
import { SkeletonRow } from "@resora/ui/components/skeleton";
import { StatusDot } from "@resora/ui/components/status-dot";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@resora/ui/components/table";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as React from "react";
import type { AksiGeser } from "@/components/pola/geser-aksi";
import { GeserAksi } from "@/components/pola/geser-aksi";
import { useAccess } from "@/components/providers";
import { RouteGuard } from "@/components/route-guard";
import { PeriodPill } from "@/features/penilaian/public";
import {
	FormEditorPanel,
	type FormEditorTab,
	formErrorMessage,
} from "@/features/penilaian-forms/public";
import { perute } from "@/lib/navigasi";
import { notify } from "@/lib/notify";
import { trpc } from "@/utils/trpc";

type Audience = "SR" | "EXTERNAL";

type RespondentRole = "SR" | "MABA" | "ASUS" | "DITMAWA" | "KKA" | "HELP_DESK";

type TargetScope = "BUILDING" | "DEPARTMENT" | "ALL";

type LinkedComponent = "NONE" | "SR_MABA" | "EXTERNAL_ASUS_DITMAWA";

type FormView = "DRAFT" | "SCHEDULED" | "OPEN" | "CLOSED";

function defaultWindow() {
	const now = new Date();
	const wib = (d: Date) => {
		const shifted = new Date(d.getTime() + 7 * 3_600_000);
		const pad = (n: number) => String(n).padStart(2, "0");
		return `${shifted.getUTCFullYear()}-${pad(shifted.getUTCMonth() + 1)}-${pad(shifted.getUTCDate())}T${pad(shifted.getUTCHours())}:${pad(shifted.getUTCMinutes())}`;
	};
	return {
		opensAt: wib(new Date(now.getTime() - 10 * 60_000)),
		closesAt: wib(new Date(now.getTime() + 7 * 86_400_000)),
	};
}

function formatDateShort(iso: string): string {
	const d = new Date(iso);
	if (Number.isNaN(d.getTime())) return iso;
	return new Intl.DateTimeFormat("id-ID", {
		day: "numeric",
		month: "short",
		hour: "2-digit",
		minute: "2-digit",
		timeZone: "Asia/Jakarta",
	}).format(d);
}

const VIEW_LABEL: Record<FormView, string> = {
	DRAFT: "Draf",
	SCHEDULED: "Terjadwal",
	OPEN: "Aktif",
	CLOSED: "Ditutup",
};

const VIEW_TONE: Record<FormView, "warning" | "info" | "success" | "neutral"> =
	{
		DRAFT: "warning",
		SCHEDULED: "info",
		OPEN: "success",
		CLOSED: "neutral",
	};

const VIEW_ORDER: readonly FormView[] = [
	"OPEN",
	"SCHEDULED",
	"DRAFT",
	"CLOSED",
];

function viewOf(form: {
	status: "DRAFT" | "PUBLISHED" | "CLOSED";
	opensAt: string;
}): FormView {
	if (form.status === "DRAFT") return "DRAFT";
	if (form.status === "CLOSED") return "CLOSED";
	return new Date(form.opensAt).getTime() > Date.now() ? "SCHEDULED" : "OPEN";
}

const ROLE_LABEL: Record<string, string> = {
	SR: "Sesama SR",
	MABA: "Maba",
	ASUS: "ASUS",
	DITMAWA: "Ditmawa",
	KKA: "KKA",
	HELP_DESK: "Help Desk",
};

export function HalamanFormulir() {
	const { access } = useAccess();
	const queryClient = useQueryClient();
	const [selectedPeriodId, setSelectedPeriodId] = React.useState("");
	// Periode dibawa dari Penilaian › Kelola (?periode=) agar tidak dipilih ulang.
	React.useEffect(() => {
		const params = new URLSearchParams(window.location.search);
		const fromUrl = params.get("periode");
		if (fromUrl) setSelectedPeriodId(fromUrl);
		const formFromUrl = params.get("formulir");
		if (formFromUrl) setSelectedFormId(formFromUrl);
	}, []);
	const [selectedFormId, setSelectedFormId] = React.useState<string | null>(
		null,
	);
	const [editorTab, setEditorTab] = React.useState<FormEditorTab>("editor");
	const [statusFilter, setStatusFilter] = React.useState<FormView | "ALL">(
		"ALL",
	);
	const [search, setSearch] = React.useState("");
	const [createOpen, setCreateOpen] = React.useState(false);
	// State formulir baru
	const [newTitle, setNewTitle] = React.useState("");
	const [newDesc, setNewDesc] = React.useState("");
	const [newAudience, setNewAudience] = React.useState<Audience>("SR");
	const [newRole, setNewRole] = React.useState<RespondentRole>("SR");
	const [newScope, setNewScope] = React.useState<TargetScope>("BUILDING");
	const [newComponent, setNewComponent] =
		React.useState<LinkedComponent>("SR_MABA");
	const [newCycle, setNewCycle] = React.useState("1");
	const [newOpensAt, setNewOpensAt] = React.useState(
		() => defaultWindow().opensAt,
	);
	const [newClosesAt, setNewClosesAt] = React.useState(
		() => defaultWindow().closesAt,
	);
	const periodsQuery = useQuery({
		...trpc.penilaian.listPeriods.queryOptions(),
		enabled: access.authenticated,
		retry: false,
	});
	const periods = periodsQuery.data ?? [];
	const defaultPeriod =
		periods.find((period) => period.isActive) ?? periods[0] ?? null;
	const activePeriod =
		periods.find((period) => period.id === selectedPeriodId) ?? defaultPeriod;
	const defaultPeriodId = defaultPeriod?.id ?? "";
	const activePeriodId = activePeriod?.id ?? "";
	// Periode & formulir terbuka ikut di URL: muat ulang dan tautan tetap di konteks yang sama.
	React.useEffect(() => {
		if (!activePeriodId) return;
		const params = new URLSearchParams(window.location.search);
		if (activePeriodId !== defaultPeriodId)
			params.set("periode", activePeriodId);
		else params.delete("periode");
		if (selectedFormId) params.set("formulir", selectedFormId);
		else params.delete("formulir");
		const qs = params.toString();
		perute.replace(
			qs ? `${window.location.pathname}?${qs}` : window.location.pathname,
			{ scroll: false },
		);
	}, [activePeriodId, defaultPeriodId, selectedFormId]);
	const formsQuery = useQuery({
		...trpc.penilaian.forms.list.queryOptions({
			evaluationPeriodId: activePeriod?.id ?? "",
		}),
		enabled: Boolean(activePeriod?.id),
		retry: false,
	});
	const createMutation = useMutation(
		trpc.penilaian.forms.create.mutationOptions(),
	);
	async function handleCreateForm(e: React.FormEvent) {
		e.preventDefault();
		if (!activePeriod) return;
		if (!newTitle.trim()) {
			notify.error("Formulirnya belum punya judul, nih.");
			return;
		}
		try {
			const res = await createMutation.mutateAsync({
				evaluationPeriodId: activePeriod.id,
				title: newTitle.trim(),
				description: newDesc.trim() || null,
				audience: newAudience,
				respondentRole: newRole,
				targetScope: newScope,
				linkedComponent: newComponent,
				cycleNumber: Math.max(
					1,
					Math.min(12, Number.parseInt(newCycle, 10) || 1),
				),
				opensAt: `${newOpensAt}:00+07:00`,
				closesAt: `${newClosesAt}:00+07:00`,
			});
			setCreateOpen(false);
			setNewTitle("");
			setNewDesc("");
			await queryClient.invalidateQueries({
				queryKey: [["penilaian", "forms"]],
			});
			notify.success("Draf formulir jadi! Yuk, isi pertanyaannya.");
			setSelectedFormId(res.formId);
		} catch (error) {
			notify.error(formErrorMessage(error));
		}
	}
	const forms = (formsQuery.data ?? []).map((item) => ({
		...item,
		view: viewOf(item),
	}));
	const q = search.trim().toLowerCase();
	const countOf = (view: FormView) =>
		forms.filter((f) => f.view === view).length;
	const filteredForms = forms
		.filter((item) => {
			if (statusFilter !== "ALL" && item.view !== statusFilter) return false;
			if (!q) return true;
			return `${item.title} ${item.audience} ${item.respondentRole}`
				.toLowerCase()
				.includes(q);
		})
		.sort(
			(a, b) =>
				VIEW_ORDER.indexOf(a.view) - VIEW_ORDER.indexOf(b.view) ||
				new Date(a.closesAt).getTime() - new Date(b.closesAt).getTime(),
		);
	const isFiltering = q !== "" || statusFilter !== "ALL";
	const canCreate = Boolean(activePeriod && !activePeriod.isLocked);
	function openForm(formId: string, tab: FormEditorTab = "editor") {
		setEditorTab(tab);
		setSelectedFormId(formId);
	}
	const aksiFormulir = (item: (typeof forms)[number]): AksiGeser[] => [
		{
			label: item.view === "CLOSED" ? "Lihat formulir" : "Ubah formulir",
			icon: <PencilSimple size={18} />,
			onSelect: () => openForm(item.id),
		},
		{
			label: "Pratinjau",
			icon: <Eye size={18} />,
			onSelect: () => openForm(item.id, "preview"),
		},
		{
			label: "Lihat hasil",
			pendek: "Hasil",
			icon: <ChartBar size={18} />,
			disabled: item.view === "DRAFT",
			onSelect: () => openForm(item.id, "results"),
		},
	];
	return (
		<RouteGuard title="Formulir penilaian">
			<div
				className="@container flex flex-col @min-[720px]:gap-5 gap-4"
				data-testid="screen-FRM-01"
			>
				{selectedFormId ? (
					<FormEditorPanel
						key={selectedFormId}
						formId={selectedFormId}
						initialTab={editorTab}
						onBack={() => setSelectedFormId(null)}
						onDeleted={() => setSelectedFormId(null)}
					/>
				) : (
					<>
						<div className="k-dua-kepala">
							<HeroPanel
								art="/assets/tile-formulir.svg"
								eyebrow={activePeriod?.name}
								title="Formulir penilaian"
								stats={
									formsQuery.data && [
										{ label: "Aktif", value: countOf("OPEN") },
										{ label: "Draf", value: countOf("DRAFT") },
										{
											label: "Respons",
											value: forms.reduce((n, f) => n + f.responseCount, 0),
										},
									]
								}
								actions={
									canCreate ? (
										<Button
											type="button"
											variant="secondary"
											leadingIcon={<Plus size={18} weight="bold" />}
											data-testid="create-form-open-btn"
											onClick={() => {
												const win = defaultWindow();
												setNewOpensAt(win.opensAt);
												setNewClosesAt(win.closesAt);
												setCreateOpen(true);
											}}
										>
											Buat formulir
										</Button>
									) : undefined
								}
							/>
						</div>
						{periodsQuery.isLoading ? (
							<Card>
								<CardBody className="flex flex-col gap-3">
									<SkeletonRow />
									<SkeletonRow />
								</CardBody>
							</Card>
						) : periodsQuery.isError ? (
							<ErrorState
								title="Formulir gagal dimuat"
								retrying={periodsQuery.isFetching}
								onRetry={() => void periodsQuery.refetch()}
							/>
						) : !activePeriod ? (
							<EmptyState
								art="/assets/tile-formulir.svg"
								title="Belum ada periode penilaian"
								description="Periode penilaian akan dibuat otomatis saat masa kepengurusan SR aktif tersedia."
							/>
						) : (
							<>
								<div className="flex flex-col gap-3">
									<div className="flex flex-col gap-3 md:flex-row md:items-center">
										<PeriodPill
											periods={periods}
											value={activePeriod}
											onChange={setSelectedPeriodId}
										/>
										<div className="min-w-0 md:flex-1">
											<SearchFilterBar
												value={search}
												onValueChange={setSearch}
												ariaLabel="Cari formulir penilaian"
												placeholder="Cari judul formulir"
											/>
										</div>
									</div>
									{forms.length > 0 && (
										<fieldset
											className="flex min-w-0 flex-wrap items-center gap-2"
											aria-label="Filter status formulir"
										>
											<Chip
												selected={statusFilter === "ALL"}
												count={forms.length}
												onClick={() => setStatusFilter("ALL")}
											>
												Semua
											</Chip>
											{VIEW_ORDER.filter((view) => countOf(view) > 0).map(
												(view) => (
													<Chip
														key={view}
														selected={statusFilter === view}
														count={countOf(view)}
														onClick={() =>
															setStatusFilter(
																statusFilter === view ? "ALL" : view,
															)
														}
													>
														{VIEW_LABEL[view]}
													</Chip>
												),
											)}
										</fieldset>
									)}
								</div>
								{formsQuery.isLoading ? (
									<Card>
										<CardBody className="flex flex-col gap-3">
											<SkeletonRow />
											<SkeletonRow />
										</CardBody>
									</Card>
								) : formsQuery.isError ? (
									<ErrorState
										title="Daftar formulir gagal dimuat"
										retrying={formsQuery.isFetching}
										onRetry={() => void formsQuery.refetch()}
									/>
								) : filteredForms.length === 0 ? (
									<EmptyState
										art="/assets/tile-formulir.svg"
										title={
											isFiltering
												? "Hmm, nggak ada formulir yang cocok"
												: "Belum ada formulir pada periode ini"
										}
										description={
											isFiltering
												? "Ubah kata kunci atau pilih status Semua untuk melihat formulir lain."
												: canCreate
													? "Buat formulir baru untuk mengumpulkan penilaian sesama SR, Maba, atau pihak eksternal."
													: "Periode ini terkunci sehingga formulir baru tidak bisa dibuat."
										}
										action={
											isFiltering ? (
												<Button
													type="button"
													variant="secondary"
													onClick={() => {
														setSearch("");
														setStatusFilter("ALL");
													}}
												>
													Reset pencarian dan filter
												</Button>
											) : undefined
										}
									/>
								) : (
									<>
										<div className="hidden md:block">
											<Table caption="Daftar formulir penilaian">
												<TableHeader>
													<TableRow>
														<TableHead>Formulir</TableHead>
														<TableHead>Responden</TableHead>
														<TableHead className="text-right">
															Respons
														</TableHead>
														<TableHead>Buka – tutup</TableHead>
														<TableHead>Status</TableHead>
														<TableHead className="w-12">
															<span className="sr-only">Aksi</span>
														</TableHead>
													</TableRow>
												</TableHeader>
												<TableBody>
													{filteredForms.map((item) => (
														<TableRow
															key={item.id}
															className="cursor-pointer"
															data-testid={`form-list-item-${item.id}`}
															onClick={() => openForm(item.id)}
														>
															<TableCell>
																<p className="rs-text-item text-[var(--rs-ink)]">
																	{item.title}
																</p>
																<p className="rs-text-caption text-[var(--rs-ink-muted)]">
																	{item.audience === "EXTERNAL"
																		? "Publik, tanpa login"
																		: "Internal SR"}{" "}
																	{"· "}
																	{item.questionCount}
																	{" pertanyaan"}
																</p>
															</TableCell>
															<TableCell>
																<span className="rs-text-meta text-[var(--rs-ink)]">
																	{ROLE_LABEL[item.respondentRole] ??
																		item.respondentRole}
																</span>
															</TableCell>
															<TableCell numeric>
																{item.responseCount}
															</TableCell>
															<TableCell>
																<span className="rs-text-meta rs-tabular text-[var(--rs-ink-muted)]">
																	{formatDateShort(item.opensAt)}
																	{" –"} {formatDateShort(item.closesAt)}
																</span>
															</TableCell>
															<TableCell>
																<Badge tone={VIEW_TONE[item.view]}>
																	{VIEW_LABEL[item.view]}
																</Badge>
															</TableCell>
															<TableCell
																className="text-right"
																onClick={(event) => event.stopPropagation()}
															>
																<ActionMenu
																	label={`Aksi untuk ${item.title}`}
																	testId={`form-row-menu-${item.id}`}
																	items={aksiFormulir(item)}
																/>
															</TableCell>
														</TableRow>
													))}
												</TableBody>
											</Table>
										</div>
										<Card padding="none" className="md:hidden">
											<div className="flex flex-col divide-y divide-[var(--rs-line)]">
												{filteredForms.map((item) => (
													<GeserAksi
														key={item.id}
														nama={item.title}
														items={aksiFormulir(item)}
													>
														<ListRow
															title={item.title}
															meta={
																<>
																	<StatusDot
																		tone={VIEW_TONE[item.view]}
																		label={VIEW_LABEL[item.view]}
																	/>
																	<span className="rs-tabular block truncate">
																		{item.responseCount}
																		{" respons · tutup"}{" "}
																		{formatDateShort(item.closesAt)}
																	</span>
																</>
															}
															showChevron
															onPress={() => openForm(item.id)}
															data-testid={`form-list-item-${item.id}`}
														/>
													</GeserAksi>
												))}
											</div>
										</Card>
									</>
								)}
							</>
						)}
					</>
				)}
				<Sheet
					open={createOpen}
					onOpenChange={(open) => {
						if (!open && !createMutation.isPending) setCreateOpen(false);
					}}
					side="right"
					title="Buat formulir baru"
					footer={
						<div className="flex items-center justify-between gap-3">
							<Button
								type="button"
								variant="secondary"
								disabled={createMutation.isPending}
								onClick={() => setCreateOpen(false)}
							>
								Batal
							</Button>
							<Button
								type="submit"
								form="create-form-el"
								variant="primary"
								loading={createMutation.isPending}
								data-testid="create-form-submit-btn"
							>
								Simpan draf
							</Button>
						</div>
					}
				>
					<form
						id="create-form-el"
						onSubmit={(e) => void handleCreateForm(e)}
						className="flex flex-col gap-3.5"
					>
						<TextField
							id="new-form-title"
							label="Judul formulir"
							required
							value={newTitle}
							onChange={(e) => setNewTitle(e.target.value)}
							placeholder="Contoh: GForm Penilaian SR oleh Maba TW 1"
							data-testid="new-form-title"
						/>
						<TextAreaField
							id="new-form-desc"
							label="Deskripsi (opsional)"
							rows={2}
							value={newDesc}
							onChange={(e) => setNewDesc(e.target.value)}
						/>
						<SelectField
							id="new-form-audience"
							label="Audiens"
							value={newAudience}
							onChange={(e) => {
								const next = e.target.value as Audience;
								setNewAudience(next);
								if (next === "EXTERNAL") {
									setNewRole("MABA");
									if (newScope === "DEPARTMENT") setNewScope("BUILDING");
								} else {
									setNewRole("SR");
								}
							}}
							options={[
								{ value: "SR", label: "Internal SR (wajib login)" },
								{
									value: "EXTERNAL",
									label: "Eksternal (tautan publik tanpa login)",
								},
							]}
						/>
						<SelectField
							id="new-form-role"
							label="Peran responden"
							value={newRole}
							onChange={(e) => setNewRole(e.target.value as RespondentRole)}
							options={
								newAudience === "EXTERNAL"
									? [
											{ value: "MABA", label: "Mahasiswa Baru (Maba)" },
											{ value: "ASUS", label: "Asrama / ASUS" },
											{ value: "DITMAWA", label: "Ditmawa" },
											{ value: "KKA", label: "KKA" },
											{ value: "HELP_DESK", label: "Help Desk" },
										]
									: [{ value: "SR", label: "Sesama SR" }]
							}
						/>
						<SelectField
							id="new-form-scope"
							label="Cakupan target SR"
							value={newScope}
							onChange={(e) => setNewScope(e.target.value as TargetScope)}
							options={[
								{ value: "BUILDING", label: "SR segedung" },
								...(newAudience === "EXTERNAL"
									? []
									: [{ value: "DEPARTMENT", label: "SR sedepartemen" }]),
								{ value: "ALL", label: "Semua SR aktif" },
							]}
						/>
						<SelectField
							id="new-form-component"
							label="Komponen tertaut ke rekap"
							value={newComponent}
							onChange={(e) =>
								setNewComponent(e.target.value as LinkedComponent)
							}
							options={[
								{ value: "SR_MABA", label: "GForm SR/Maba (50%)" },
								{
									value: "EXTERNAL_ASUS_DITMAWA",
									label: "Evaluasi eksternal (di luar nilai total)",
								},
								{ value: "NONE", label: "Tidak ditautkan (survei lepas)" },
							]}
						/>
						<TextField
							id="new-form-cycle"
							label="Siklus ke-"
							type="number"
							min={1}
							max={12}
							value={newCycle}
							onChange={(e) => setNewCycle(e.target.value)}
						/>
						<TextField
							id="new-form-opens"
							label="Waktu buka (WIB)"
							type="datetime-local"
							value={newOpensAt}
							onChange={(e) => setNewOpensAt(e.target.value)}
						/>
						<TextField
							id="new-form-closes"
							label="Waktu tutup (WIB)"
							type="datetime-local"
							value={newClosesAt}
							onChange={(e) => setNewClosesAt(e.target.value)}
						/>
					</form>
				</Sheet>
			</div>
		</RouteGuard>
	);
}
