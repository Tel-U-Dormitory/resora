"use client";

import { Plus } from "@phosphor-icons/react";
import { Badge } from "@resora/ui/components/badge";
import { Button } from "@resora/ui/components/button";
import { Card, CardBody, CardHeader } from "@resora/ui/components/card";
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
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as React from "react";
import { useAccess } from "@/components/providers";
import { RouteGuard } from "@/components/route-guard";
import { PeriodPicker } from "@/features/penilaian/period-picker";
import {
	FormEditorPanel,
	formErrorMessage,
} from "@/features/penilaian-forms/public";
import { notify } from "@/lib/notify";
import { trpc } from "@/utils/trpc";

type Audience = "SR" | "EXTERNAL";
type RespondentRole = "SR" | "MABA" | "ASUS" | "DITMAWA";
type TargetScope = "BUILDING" | "DEPARTMENT" | "ALL";
type LinkedComponent = "NONE" | "SR_MABA" | "EXTERNAL_ASUS_DITMAWA";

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

export default function PenilaianFormulirPage() {
	const { access } = useAccess();
	const queryClient = useQueryClient();

	const [selectedPeriodId, setSelectedPeriodId] = React.useState("");
	// Periode dibawa dari Penilaian › Kelola (?periode=) agar tidak dipilih ulang.
	React.useEffect(() => {
		const fromUrl = new URLSearchParams(window.location.search).get("periode");
		if (fromUrl) setSelectedPeriodId(fromUrl);
	}, []);
	const [selectedFormId, setSelectedFormId] = React.useState<string | null>(
		null,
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
			notify.error("Isi judul formulir terlebih dahulu.");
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
			notify.success("Draf formulir berhasil dibuat.");
			setSelectedFormId(res.formId);
		} catch (error) {
			notify.error(formErrorMessage(error));
		}
	}

	const forms = formsQuery.data ?? [];
	const q = search.trim().toLowerCase();
	const filteredForms = forms.filter((item) => {
		if (!q) return true;
		return `${item.title} ${item.audience} ${item.respondentRole}`
			.toLowerCase()
			.includes(q);
	});

	return (
		<RouteGuard title="Formulir penilaian">
			<div
				className="@container flex flex-col @min-[720px]:gap-6 gap-4"
				data-testid="screen-FRM-01"
			>
				{!selectedFormId && (
					<HeroPanel
						art="/assets/tile-formulir.svg"
						title="Formulir penilaian"
						note="Buat dan pantau formulir untuk SR maupun responden publik."
						actions={
							activePeriod && !activePeriod.isLocked ? (
								<Button
									type="button"
									variant="secondary"
									leadingIcon={<Plus size={18} />}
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
				)}

				{selectedFormId ? (
					<FormEditorPanel
						formId={selectedFormId}
						onBack={() => setSelectedFormId(null)}
						onDeleted={() => setSelectedFormId(null)}
					/>
				) : periodsQuery.isLoading ? (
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
						<div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
							<PeriodPicker
								id="forms-period-select"
								periods={periods}
								value={activePeriod}
								onChange={setSelectedPeriodId}
							/>
							<div className="md:w-96">
								<SearchFilterBar
									value={search}
									onValueChange={setSearch}
									ariaLabel="Cari formulir penilaian"
									placeholder="Cari judul formulir"
								/>
							</div>
						</div>

						{formsQuery.isLoading ? (
							<Card>
								<CardBody className="flex flex-col gap-3">
									<SkeletonRow />
									<SkeletonRow />
								</CardBody>
							</Card>
						) : filteredForms.length === 0 ? (
							<EmptyState
								art="/assets/tile-formulir.svg"
								title={
									q
										? "Tidak ada formulir yang cocok"
										: "Belum ada formulir pada periode ini"
								}
								description={
									q
										? "Ubah kata kunci pencarian untuk melihat formulir lain."
										: "Buat formulir baru untuk mengumpulkan penilaian sesama SR, Maba, atau pihak eksternal."
								}
							/>
						) : (
							<Card>
								<CardHeader
									title={`Daftar formulir (${filteredForms.length})`}
								/>
								<CardBody className="p-0">
									<div className="flex flex-col divide-y divide-[var(--rs-line)]">
										{filteredForms.map((item) => (
											<ListRow
												key={item.id}
												title={item.title}
												meta={`${item.audience === "EXTERNAL" ? "Publik" : "Internal SR"} · ${item.responseCount} respons · tutup ${formatDateShort(item.closesAt)}`}
												onPress={() => setSelectedFormId(item.id)}
												data-testid={`form-list-item-${item.id}`}
												trailing={
													<Badge
														tone={
															item.status === "PUBLISHED"
																? "success"
																: item.status === "DRAFT"
																	? "warning"
																	: "neutral"
														}
													>
														{item.status === "PUBLISHED"
															? "Terbit"
															: item.status === "DRAFT"
																? "Draf"
																: "Tutup"}
													</Badge>
												}
											/>
										))}
									</div>
								</CardBody>
							</Card>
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
					description="Mulai dari pengaturan dasar; pertanyaan dapat disusun langsung setelah draf dibuat."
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
								if (next === "SR") {
									setNewRole("SR");
								} else {
									setNewRole("MABA");
									if (newScope === "DEPARTMENT") setNewScope("BUILDING");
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
								newAudience === "SR"
									? [{ value: "SR", label: "Sesama SR" }]
									: [
											{ value: "MABA", label: "Mahasiswa Baru (Maba)" },
											{ value: "ASUS", label: "Asrama / ASUS" },
											{ value: "DITMAWA", label: "Ditmawa" },
										]
							}
						/>
						<SelectField
							id="new-form-scope"
							label="Cakupan target SR"
							value={newScope}
							onChange={(e) => setNewScope(e.target.value as TargetScope)}
							options={[
								{ value: "BUILDING", label: "SR segedung" },
								...(newAudience === "SR"
									? [{ value: "DEPARTMENT", label: "SR sedepartemen" }]
									: []),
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
								{ value: "SR_MABA", label: "GForm SR/Maba (50% · 20 skala)" },
								{
									value: "EXTERNAL_ASUS_DITMAWA",
									label: "Evaluasi Eksternal (10 skala)",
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
