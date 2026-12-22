"use client";

import {
	PencilSimpleLine,
	Plus,
	SquaresFour,
	Trash,
	UserPlus,
} from "@phosphor-icons/react";
import { ActionMenu } from "@resora/ui/components/action-menu";
import { Avatar } from "@resora/ui/components/avatar";
import { Badge } from "@resora/ui/components/badge";
import { Button } from "@resora/ui/components/button";
import { Card } from "@resora/ui/components/card";
import { Chip } from "@resora/ui/components/chip";
import { Dialog } from "@resora/ui/components/dialog";
import { EmptyState } from "@resora/ui/components/empty-state";
import { TextAreaField, TextField } from "@resora/ui/components/field";
import { ListPreview } from "@resora/ui/components/list-preview";
import { ListRow } from "@resora/ui/components/list-row";
import { LoadingBar } from "@resora/ui/components/loading-bar";
import { ModuleHeader } from "@resora/ui/components/module-header";
import { SearchFilterBar } from "@resora/ui/components/search-filter-bar";
import { SectionCard } from "@resora/ui/components/section-card";
import { Sheet } from "@resora/ui/components/sheet";
import { Skeleton } from "@resora/ui/components/skeleton";
import { StatusDot } from "@resora/ui/components/status-dot";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Route } from "next";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import * as React from "react";
import { useAccess } from "@/components/providers";
import { adminErrorMessage } from "@/lib/admin-errors";
import { notify } from "@/lib/notify";
import { hasPermission } from "@/lib/rbac";
import { trpc } from "@/utils/trpc";
import {
	BonusCard,
	type BonusDraft,
	BonusField,
	BonusSheet,
	parseBonus,
} from "./bonus-fields";
import {
	AddMembersSheet,
	type CommitteeMember,
	MemberSheet,
} from "./member-sheets";

type View = "divisi" | "anggota";

/** Anggota yang tampil per kartu divisi sebelum "Lihat n lainnya". */
const MEMBER_PREVIEW = 3;
/** Kolom cari anggota muncul bila anggota lebih dari ini. */
const SEARCH_THRESHOLD = 8;

export function CommitteeDetail({
	committeeId,
	onLoadedName,
}: {
	committeeId: string;
	onLoadedName?: (name: string) => void;
}) {
	const router = useRouter();
	const pathname = usePathname();
	const searchParams = useSearchParams();
	const queryClient = useQueryClient();
	const { access } = useAccess();
	const canSetBonus = hasPermission(access, "penilaian.setup");
	const view: View =
		searchParams.get("tampil") === "anggota" ? "anggota" : "divisi";
	const detail = useQuery({
		...trpc.committee.detail.queryOptions({ committeeId }),
		retry: false,
	});
	const data = detail.data;
	React.useEffect(() => {
		if (data?.name) onLoadedName?.(data.name);
	}, [data?.name, onLoadedName]);
	const refresh = () => queryClient.invalidateQueries();

	const update = useMutation(trpc.committee.update.mutationOptions());
	const updateBonus = useMutation(trpc.committee.updateBonus.mutationOptions());
	const remove = useMutation(trpc.committee.delete.mutationOptions());
	const createDivision = useMutation(
		trpc.committee.createDivision.mutationOptions(),
	);
	const updateDivision = useMutation(
		trpc.committee.updateDivision.mutationOptions(),
	);
	const deleteDivision = useMutation(
		trpc.committee.deleteDivision.mutationOptions(),
	);
	const addMembers = useMutation(trpc.committee.addMembers.mutationOptions());
	const updateMember = useMutation(
		trpc.committee.updateMember.mutationOptions(),
	);
	const removeMember = useMutation(
		trpc.committee.removeMember.mutationOptions(),
	);

	const [editOpen, setEditOpen] = React.useState(false);
	const [name, setName] = React.useState("");
	const [description, setDescription] = React.useState("");
	const [confirmDelete, setConfirmDelete] = React.useState(false);
	const [bonusOpen, setBonusOpen] = React.useState(false);
	const [divisionDraft, setDivisionDraft] = React.useState<{
		id: string | null;
		name: string;
		kadivBonus?: BonusDraft;
	} | null>(null);
	const [divisionDelete, setDivisionDelete] = React.useState<{
		id: string;
		name: string;
	} | null>(null);
	const [addOpen, setAddOpen] = React.useState(false);
	const [addDivision, setAddDivision] = React.useState("");
	const [selected, setSelected] = React.useState<CommitteeMember | null>(null);
	const [removing, setRemoving] = React.useState<CommitteeMember | null>(null);
	const [search, setSearch] = React.useState("");
	const [divisionFilter, setDivisionFilter] = React.useState<string | null>(
		null,
	);
	const [positionFilter, setPositionFilter] = React.useState<string | null>(
		null,
	);
	const [error, setError] = React.useState<string | null>(null);

	/** Menjalankan aksi; galat tampil di lembar yang terbuka, atau sebagai toast. */
	async function run(
		action: () => Promise<unknown>,
		done?: string,
		inSheet = true,
	) {
		setError(null);
		try {
			await action();
			await refresh();
			if (done) notify.success(done);
			return true;
		} catch (err) {
			const message = adminErrorMessage(err);
			if (inSheet) setError(message);
			else notify.error(message);
			return false;
		}
	}

	function setView(next: View) {
		const params = new URLSearchParams(searchParams.toString());
		if (next === "divisi") params.delete("tampil");
		else params.set("tampil", next);
		const qs = params.toString();
		router.replace((qs ? `${pathname}?${qs}` : pathname) as Route, {
			scroll: false,
		});
	}

	if (detail.isLoading)
		return (
			<Card className="flex flex-col gap-4" data-testid="screen-KEL-02">
				<LoadingBar label="Memuat anggota kepanitiaan" />
				<div className="grid grid-cols-1 gap-3 md:grid-cols-2">
					<Skeleton className="h-40" />
					<Skeleton className="h-40" />
				</div>
			</Card>
		);
	if (!data)
		return (
			<EmptyState
				title="Kepanitiaan tidak ditemukan"
				description="Mungkin sudah dihapus. Kembali ke daftar kepanitiaan."
				action={
					<Button
						variant="secondary"
						onClick={() => router.push("/kelola/kepanitiaan" as Route)}
					>
						Ke daftar
					</Button>
				}
			/>
		);

	const positionRank = new Map(
		data.positionCatalog.map((p, index) => [p.code, index]),
	);
	const positionLabel = (code: string) =>
		data.positionCatalog.find((p) => p.code === code)?.label ?? code;
	const divisionName = (id: string) =>
		data.divisions.find((d) => d.id === id)?.name ?? "";
	/** Jabatan inti (urutan katalog lebih awal) tampil lebih dulu. */
	const byRank = (a: CommitteeMember, b: CommitteeMember) =>
		(positionRank.get(a.positionCode) ?? 999) -
			(positionRank.get(b.positionCode) ?? 999) ||
		a.name.localeCompare(b.name, "id");
	const members = [...data.members].sort(byRank);
	const inactive = members.filter((m) => !m.eligible).length;
	const divisionOptions = data.divisions.map((d) => ({
		value: d.id,
		label: d.name,
	}));
	const positionOptions = data.positionCatalog
		.filter((p) => p.isActive)
		.map((p) => ({ value: p.code, label: p.label }));
	const usedPositions = data.positionCatalog.filter((p) =>
		members.some((m) => m.positionCode === p.code),
	);

	const term = search.trim().toLowerCase();
	const showSearch = members.length > SEARCH_THRESHOLD || term.length > 0;
	const filtered = members.filter(
		(m) =>
			(!term ||
				m.name.toLowerCase().includes(term) ||
				m.nim.toLowerCase().includes(term)) &&
			(view === "divisi" ||
				!divisionFilter ||
				m.divisionId === divisionFilter) &&
			(view === "divisi" ||
				!positionFilter ||
				m.positionCode === positionFilter),
	);
	const flatList = view === "anggota" || term.length > 0;

	function openAdd(divisionId?: string) {
		setError(null);
		setAddDivision(divisionId ?? data?.divisions[0]?.id ?? "");
		setAddOpen(true);
	}
	function openDivision(draft: { id: string | null; name: string }) {
		setError(null);
		setDivisionDraft(draft);
	}

	const memberRow = (member: CommitteeMember, showDivision: boolean) => (
		<ListRow
			leading={<Avatar name={member.name} />}
			title={member.name}
			meta={
				<span className="flex min-w-0 flex-wrap items-center gap-x-1.5">
					<span>
						{positionLabel(member.positionCode)}
						{showDivision ? ` · ${divisionName(member.divisionId)}` : ""}
					</span>
					{!member.eligible && <StatusDot tone="warning" label="Tidak aktif" />}
				</span>
			}
			trailing={
				member.actorType === "DT" ? <Badge tone="info">DT</Badge> : undefined
			}
			showChevron
			onPress={() => {
				setError(null);
				setSelected(member);
			}}
			data-testid="committee-member-row"
		/>
	);

	const hasDivisions = data.divisions.length > 0;
	const defaultKadiv = data.category
		? data.bonusDefaults[data.category].KADIV
		: 0;
	/** Isian divisi baru; bonus hanya dikirim bila HCO mengubah bawaannya. */
	const kadivBonus = parseBonus(
		divisionDraft?.kadivBonus ?? null,
		defaultKadiv,
	);
	const newDivision = (trimmed: string) => ({
		committeeId,
		name: trimmed,
		...(kadivBonus.ok && kadivBonus.value !== null
			? { kadivBonus: kadivBonus.value }
			: {}),
	});

	return (
		<div
			className="@container flex flex-col @min-[720px]:gap-6 gap-4"
			data-testid="screen-KEL-02"
		>
			<ModuleHeader
				title={data.name}
				meta={[
					`${data.divisions.length} divisi`,
					`${members.length} anggota`,
					inactive > 0 ? `${inactive} tidak aktif` : null,
				]
					.filter(Boolean)
					.join(" · ")}
				onBack={() => router.push("/kelola/kepanitiaan" as Route)}
				backLabel="Kembali ke daftar kepanitiaan"
				tabs={
					hasDivisions
						? [
								{ value: "divisi", label: "Per divisi", shortLabel: "Divisi" },
								{
									value: "anggota",
									label: "Semua anggota",
									shortLabel: "Anggota",
								},
							]
						: undefined
				}
				activeTab={view}
				onTabChange={setView}
				tabsLabel="Tampilan anggota"
				primaryAction={
					hasDivisions
						? {
								label: "Tambah anggota",
								icon: <UserPlus size={18} weight="bold" />,
								onClick: () => openAdd(),
								testId: "committee-member-add",
							}
						: {
								label: "Tambah divisi",
								icon: <Plus size={18} weight="bold" />,
								onClick: () => openDivision({ id: null, name: "" }),
								testId: "committee-division-add",
							}
				}
				menu={[
					...(hasDivisions
						? [
								{
									label: "Tambah divisi",
									icon: <SquaresFour size={18} />,
									onSelect: () => openDivision({ id: null, name: "" }),
								},
							]
						: []),
					{
						label: "Ubah kepanitiaan",
						icon: <PencilSimpleLine size={18} />,
						onSelect: () => {
							setName(data.name);
							setDescription(data.description ?? "");
							setError(null);
							setEditOpen(true);
						},
					},
					{
						label: "Hapus kepanitiaan",
						icon: <Trash size={18} />,
						tone: "danger" as const,
						onSelect: () => setConfirmDelete(true),
					},
				]}
				menuLabel="Aksi kepanitiaan"
				testId="committee-header"
			/>

			{hasDivisions && view === "divisi" && !term && (
				<BonusCard
					data={data}
					onEdit={
						canSetBonus
							? () => {
									setError(null);
									setBonusOpen(true);
								}
							: undefined
					}
				/>
			)}

			{!hasDivisions ? (
				<Card>
					<EmptyState
						art="/assets/tile-jabatan.svg"
						title="Belum ada divisi"
						description="Tambahkan divisi dulu, lalu masukkan anggota ke divisinya."
						action={
							<Button
								variant="primary"
								leadingIcon={<Plus size={18} weight="bold" />}
								onClick={() => openDivision({ id: null, name: "" })}
							>
								Tambah divisi
							</Button>
						}
					/>
				</Card>
			) : (
				<>
					{(showSearch || view === "anggota") && (
						<div className="flex flex-col gap-2">
							{showSearch && (
								<SearchFilterBar
									id="committee-member-search"
									ariaLabel="Cari anggota"
									placeholder="Cari nama atau NIM…"
									value={search}
									onValueChange={setSearch}
								/>
							)}
							{view === "anggota" && (
								<div
									className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1"
									data-testid="committee-member-filters"
								>
									<Chip
										selected={!divisionFilter && !positionFilter}
										onSelectedChange={() => {
											setDivisionFilter(null);
											setPositionFilter(null);
										}}
									>
										Semua
									</Chip>
									{data.divisions.map((d) => (
										<Chip
											key={d.id}
											selected={divisionFilter === d.id}
											onSelectedChange={(on) =>
												setDivisionFilter(on ? d.id : null)
											}
										>
											{d.name}
										</Chip>
									))}
									{usedPositions.map((p) => (
										<Chip
											key={p.code}
											selected={positionFilter === p.code}
											onSelectedChange={(on) =>
												setPositionFilter(on ? p.code : null)
											}
										>
											{p.label}
										</Chip>
									))}
								</div>
							)}
						</div>
					)}

					{flatList ? (
						<SectionCard
							as="div"
							title={term ? "Hasil pencarian" : "Semua anggota"}
							count={filtered.length}
							data-testid="committee-member-list"
						>
							{filtered.length === 0 ? (
								<p className="rs-text-support py-2 text-[var(--rs-ink-muted)]">
									Tidak ada anggota yang cocok.
								</p>
							) : (
								<ul className="-mx-2 flex flex-col">
									{filtered.map((member) => (
										<li
											key={member.userId}
											className="[&+&]:border-[var(--rs-line)] [&+&]:border-t"
										>
											{memberRow(member, true)}
										</li>
									))}
								</ul>
							)}
						</SectionCard>
					) : (
						<div className="grid @min-[900px]:grid-cols-2 grid-cols-1 items-start gap-4 [&>*]:min-w-0">
							{data.divisions.map((division) => {
								const inDivision = members.filter(
									(m) => m.divisionId === division.id,
								);
								return (
									<SectionCard
										key={division.id}
										aria-label={`Divisi ${division.name}`}
										data-testid={`division-${division.name}`}
										title={division.name}
										count={inDivision.length}
										trailing={
											<ActionMenu
												label={`Aksi divisi ${division.name}`}
												items={[
													{
														label: "Tambah anggota ke divisi ini",
														icon: <UserPlus size={18} />,
														onSelect: () => openAdd(division.id),
													},
													{
														label: "Ubah nama",
														icon: <PencilSimpleLine size={18} />,
														onSelect: () =>
															openDivision({
																id: division.id,
																name: division.name,
															}),
													},
													{
														label: "Hapus divisi",
														icon: <Trash size={18} />,
														tone: "danger" as const,
														onSelect: () =>
															setDivisionDelete({
																id: division.id,
																name: division.name,
															}),
													},
												]}
											/>
										}
									>
										{inDivision.length === 0 ? (
											<div className="flex flex-col items-start gap-2 py-1">
												<p className="rs-text-support text-[var(--rs-ink-muted)]">
													Belum ada anggota di divisi ini.
												</p>
												<Button
													variant="secondary"
													size="sm"
													leadingIcon={<UserPlus size={16} weight="bold" />}
													onClick={() => openAdd(division.id)}
												>
													Tambah anggota
												</Button>
											</div>
										) : (
											<ListPreview
												items={inDivision}
												limit={MEMBER_PREVIEW}
												getKey={(m) => m.userId}
												listClassName="-mx-2 [&>li+li]:border-[var(--rs-line)] [&>li+li]:border-t"
												renderItem={(m) => memberRow(m, false)}
												moreTestId={`division-more-${division.name}`}
											/>
										)}
									</SectionCard>
								);
							})}
						</div>
					)}
				</>
			)}

			<MemberSheet
				member={selected}
				divisions={divisionOptions}
				positions={positionOptions}
				saving={updateMember.isPending}
				error={error}
				onClose={() => setSelected(null)}
				onSave={async (divisionId, positionCode) => {
					if (!selected) return;
					const ok = await run(
						() =>
							updateMember.mutateAsync({
								committeeId,
								userId: selected.userId,
								divisionId,
								positionCode,
							}),
						"Posisi anggota diperbarui.",
					);
					if (ok) setSelected(null);
				}}
				onRemove={() => {
					setRemoving(selected);
					setSelected(null);
				}}
			/>

			<AddMembersSheet
				open={addOpen}
				committeeId={committeeId}
				divisions={divisionOptions}
				positions={positionOptions}
				defaultDivisionId={addDivision}
				saving={addMembers.isPending}
				error={error}
				onClose={() => setAddOpen(false)}
				onSubmit={async (input) => {
					const ok = await run(
						() => addMembers.mutateAsync({ committeeId, ...input }),
						`${input.userIds.length} anggota ditambahkan ke ${divisionName(input.divisionId)}.`,
					);
					if (ok) setAddOpen(false);
				}}
			/>

			{bonusOpen && (
				<BonusSheet
					data={data}
					saving={updateBonus.isPending}
					error={error}
					onClose={() => setBonusOpen(false)}
					onSave={async (input) => {
						const ok = await run(
							() => updateBonus.mutateAsync({ committeeId, ...input }),
							"Bonus jabatan disimpan.",
						);
						if (ok) setBonusOpen(false);
					}}
				/>
			)}

			{/* Ubah kepanitiaan */}
			<Sheet
				open={editOpen}
				onOpenChange={setEditOpen}
				side="right"
				title="Ubah kepanitiaan"
				footer={
					<>
						<Button variant="secondary" onClick={() => setEditOpen(false)}>
							Batal
						</Button>
						<Button
							variant="primary"
							loading={update.isPending}
							onClick={async () => {
								if (!name.trim()) return setError("Nama wajib diisi.");
								if (
									await run(
										() =>
											update.mutateAsync({
												committeeId,
												name: name.trim(),
												description: description.trim(),
											}),
										"Kepanitiaan diperbarui.",
									)
								)
									setEditOpen(false);
							}}
						>
							Simpan
						</Button>
					</>
				}
			>
				<div className="flex flex-col gap-4">
					<TextField
						id="edit-committee-name"
						label="Nama kepanitiaan"
						value={name}
						onChange={(e) => setName(e.target.value)}
					/>
					<TextAreaField
						id="edit-committee-desc"
						label="Deskripsi"
						value={description}
						onChange={(e) => setDescription(e.target.value)}
					/>
					{error && (
						<p
							role="alert"
							className="rs-text-meta text-[var(--rs-danger-ink)]"
						>
							{error}
						</p>
					)}
				</div>
			</Sheet>

			{/* Divisi: tambah (bisa beruntun) / ubah nama */}
			<Sheet
				open={divisionDraft !== null}
				onOpenChange={(open) => !open && setDivisionDraft(null)}
				side="right"
				title={divisionDraft?.id ? "Ubah nama divisi" : "Tambah divisi"}
				description={
					divisionDraft?.id
						? undefined
						: "Pakai “Simpan & tambah lagi” untuk membuat beberapa divisi sekaligus."
				}
				footer={
					<>
						<Button variant="secondary" onClick={() => setDivisionDraft(null)}>
							Batal
						</Button>
						{!divisionDraft?.id && (
							<Button
								variant="secondary"
								loading={createDivision.isPending}
								data-testid="division-save-next"
								onClick={async () => {
									const trimmed = divisionDraft?.name.trim();
									if (!trimmed) return setError("Nama divisi wajib diisi.");
									if (!kadivBonus.ok) return;
									const ok = await run(
										() => createDivision.mutateAsync(newDivision(trimmed)),
										`Divisi ${trimmed} ditambahkan.`,
									);
									if (ok) setDivisionDraft({ id: null, name: "" });
								}}
							>
								Simpan & tambah lagi
							</Button>
						)}
						<Button
							variant="primary"
							loading={
								updateDivision.isPending ||
								(Boolean(divisionDraft?.id) && createDivision.isPending)
							}
							data-testid="division-save"
							onClick={async () => {
								if (!divisionDraft?.name.trim())
									return setError("Nama divisi wajib diisi.");
								if (!kadivBonus.ok) return;
								const trimmed = divisionDraft.name.trim();
								const ok = await run(
									() =>
										divisionDraft.id
											? updateDivision.mutateAsync({
													committeeId,
													divisionId: divisionDraft.id,
													name: trimmed,
												})
											: createDivision.mutateAsync(newDivision(trimmed)),
									"Divisi disimpan.",
								);
								if (ok) setDivisionDraft(null);
							}}
						>
							Simpan
						</Button>
					</>
				}
			>
				<div className="flex flex-col gap-3">
					<TextField
						id="division-name"
						label="Nama divisi"
						value={divisionDraft?.name ?? ""}
						onChange={(e) =>
							setDivisionDraft((cur) =>
								cur ? { ...cur, name: e.target.value } : cur,
							)
						}
					/>
					{canSetBonus && divisionDraft && !divisionDraft.id && (
						<BonusField
							label="Bonus Kadiv"
							draft={divisionDraft.kadivBonus ?? null}
							fallback={defaultKadiv}
							onChange={(next) =>
								setDivisionDraft((cur) =>
									cur ? { ...cur, kadivBonus: next } : cur,
								)
							}
							testId="division-kadiv-bonus"
						/>
					)}
					{error && (
						<p
							role="alert"
							className="rs-text-meta text-[var(--rs-danger-ink)]"
						>
							{error}
						</p>
					)}
				</div>
			</Sheet>

			<Dialog
				open={removing !== null}
				onOpenChange={(open) => !open && setRemoving(null)}
				title={`Keluarkan ${removing?.name ?? ""}?`}
				description="Orang ini tidak lagi menjadi peserta kegiatan yang memakai kepanitiaan ini. Bisa ditambahkan lagi nanti."
				confirmLabel="Keluarkan"
				confirmTone="danger"
				confirmLoading={removeMember.isPending}
				onConfirm={async () => {
					if (!removing) return;
					await run(
						() =>
							removeMember.mutateAsync({
								committeeId,
								userId: removing.userId,
							}),
						"Anggota dikeluarkan.",
						false,
					);
					setRemoving(null);
				}}
			/>
			<Dialog
				open={confirmDelete}
				onOpenChange={setConfirmDelete}
				title="Hapus kepanitiaan ini?"
				description="Hanya bisa dihapus bila kosong dan belum dipakai kegiatan. Tindakan ini tidak bisa dibatalkan."
				confirmLabel="Hapus"
				confirmTone="danger"
				confirmLoading={remove.isPending}
				onConfirm={async () => {
					const ok = await run(
						() => remove.mutateAsync({ committeeId }),
						"Kepanitiaan dihapus.",
						false,
					);
					setConfirmDelete(false);
					if (ok) router.push("/kelola/kepanitiaan" as Route);
				}}
			/>
			<Dialog
				open={divisionDelete !== null}
				onOpenChange={(open) => !open && setDivisionDelete(null)}
				title={`Hapus divisi ${divisionDelete?.name ?? ""}?`}
				description="Divisi hanya bisa dihapus bila tidak punya anggota."
				confirmLabel="Hapus"
				confirmTone="danger"
				confirmLoading={deleteDivision.isPending}
				onConfirm={async () => {
					if (!divisionDelete) return;
					await run(
						() =>
							deleteDivision.mutateAsync({
								committeeId,
								divisionId: divisionDelete.id,
							}),
						"Divisi dihapus.",
						false,
					);
					setDivisionDelete(null);
				}}
			/>
		</div>
	);
}
