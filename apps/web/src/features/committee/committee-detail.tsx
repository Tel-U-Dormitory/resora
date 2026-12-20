"use client";

import {
	PencilSimpleLine,
	Plus,
	SquaresFour,
	Trash,
	UserPlus,
	UsersThree,
} from "@phosphor-icons/react";
import { ActionMenu } from "@resora/ui/components/action-menu";
import { Avatar } from "@resora/ui/components/avatar";
import { Badge } from "@resora/ui/components/badge";
import { Button } from "@resora/ui/components/button";
import { Card } from "@resora/ui/components/card";
import { Chip } from "@resora/ui/components/chip";
import { Dialog } from "@resora/ui/components/dialog";
import { EmptyState } from "@resora/ui/components/empty-state";
import {
	SelectField,
	TextAreaField,
	TextField,
} from "@resora/ui/components/field";
import { HeroPanel } from "@resora/ui/components/hero-panel";
import { ListRow } from "@resora/ui/components/list-row";
import { SearchFilterBar } from "@resora/ui/components/search-filter-bar";
import { SectionCard } from "@resora/ui/components/section-card";
import { Sheet } from "@resora/ui/components/sheet";
import { SkeletonRow } from "@resora/ui/components/skeleton";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import * as React from "react";
import { adminErrorMessage } from "@/lib/admin-errors";
import { notify } from "@/lib/notify";
import { trpc } from "@/utils/trpc";

const MAX_BULK = 30;
/** Anggota yang tampil per divisi sebelum "Lihat lainnya". */
const MEMBER_PREVIEW = 5;

export function CommitteeDetail({
	committeeId,
	onLoadedName,
}: {
	committeeId: string;
	onLoadedName?: (name: string) => void;
}) {
	const router = useRouter();
	const queryClient = useQueryClient();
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
	const [expandedDivisions, setExpandedDivisions] = React.useState<Set<string>>(
		() => new Set(),
	);
	const [divisionDraft, setDivisionDraft] = React.useState<{
		id: string | null;
		name: string;
	} | null>(null);
	const [divisionDelete, setDivisionDelete] = React.useState<{
		id: string;
		name: string;
	} | null>(null);
	const [memberOpen, setMemberOpen] = React.useState(false);
	const [targetDivision, setTargetDivision] = React.useState("");
	const [position, setPosition] = React.useState("ANGGOTA");
	const [search, setSearch] = React.useState("");
	const [picked, setPicked] = React.useState<string[]>([]);
	const [error, setError] = React.useState<string | null>(null);

	const candidates = useQuery({
		...trpc.committee.candidates.queryOptions({ committeeId, search }),
		enabled: memberOpen && search.trim().length >= 2,
		retry: false,
	});

	async function run(action: () => Promise<unknown>, done?: string) {
		setError(null);
		try {
			await action();
			await refresh();
			if (done) notify.success(done);
			return true;
		} catch (err) {
			setError(adminErrorMessage(err));
			return false;
		}
	}

	if (detail.isLoading)
		return (
			<Card padding="none" className="p-2">
				<SkeletonRow />
				<SkeletonRow />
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

	const positions = data.positionCatalog.filter((p) => p.isActive);
	const positionLabel = (code: string) =>
		data.positionCatalog.find((p) => p.code === code)?.label ?? code;
	const firstDivision = data.divisions[0]?.id ?? "";

	return (
		<div
			className="@container flex flex-col @min-[720px]:gap-6 gap-4"
			data-testid="screen-KEL-02"
		>
			<HeroPanel
				eyebrow="Kepanitiaan"
				title={data.name}
				note={data.description || undefined}
				art="/assets/tile-jabatan.svg"
				chips={[
					{
						key: "divisi",
						icon: <SquaresFour size={14} weight="bold" />,
						label: `${data.divisions.length} divisi`,
					},
					{
						key: "anggota",
						icon: <UsersThree size={14} weight="bold" />,
						label: `${data.members.length} anggota`,
					},
				]}
				menuLabel="Aksi kepanitiaan"
				menu={[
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
						tone: "danger",
						onSelect: () => {
							setError(null);
							setConfirmDelete(true);
						},
					},
				]}
				actions={
					<>
						<Button
							variant="secondary"
							leadingIcon={<UserPlus size={18} weight="bold" />}
							disabled={data.divisions.length === 0}
							onClick={() => {
								setError(null);
								setTargetDivision(firstDivision);
								setPicked([]);
								setSearch("");
								setMemberOpen(true);
							}}
						>
							Anggota
						</Button>
						<Button
							variant="secondary"
							leadingIcon={<Plus size={18} weight="bold" />}
							onClick={() => {
								setError(null);
								setDivisionDraft({ id: null, name: "" });
							}}
						>
							Divisi
						</Button>
					</>
				}
			/>

			{error && !editOpen && !memberOpen && !divisionDraft && (
				<p
					role="alert"
					className="rs-text-meta rounded-rs-md bg-[var(--rs-danger-bg)] px-3.5 py-2.5 text-[var(--rs-danger-ink)]"
				>
					{error}
				</p>
			)}

			{data.divisions.length === 0 ? (
				<EmptyState
					art="/assets/tile-jabatan.svg"
					title="Belum ada divisi"
					description="Tambahkan divisi dulu, lalu masukkan anggota ke divisinya."
				/>
			) : (
				<div className="grid @min-[900px]:grid-cols-2 items-start @min-[720px]:gap-6 gap-4">
					{data.divisions.map((division) => {
						const members = data.members.filter(
							(m) => m.divisionId === division.id,
						);
						const expanded = expandedDivisions.has(division.id);
						const shown = expanded ? members : members.slice(0, MEMBER_PREVIEW);
						return (
							<SectionCard
								key={division.id}
								aria-label={`Divisi ${division.name}`}
								data-testid={`division-${division.name}`}
								title={division.name}
								meta={`${members.length} anggota`}
								trailing={
									<ActionMenu
										label={`Aksi divisi ${division.name}`}
										items={[
											{
												label: "Ubah nama",
												icon: <PencilSimpleLine size={18} />,
												onSelect: () => {
													setError(null);
													setDivisionDraft({
														id: division.id,
														name: division.name,
													});
												},
											},
											{
												label: "Hapus divisi",
												icon: <Trash size={18} />,
												tone: "danger",
												onSelect: () => {
													setError(null);
													setDivisionDelete({
														id: division.id,
														name: division.name,
													});
												},
											},
										]}
									/>
								}
							>
								{members.length === 0 ? (
									<p className="rs-text-support py-2 text-[var(--rs-ink-muted)]">
										Belum ada anggota di divisi ini.
									</p>
								) : (
									<ul className="-mx-2 flex flex-col">
										{shown.map((member) => (
											<li
												key={member.userId}
												className="[&+&]:border-[var(--rs-line)] [&+&]:border-t"
											>
												<ListRow
													leading={<Avatar name={member.name} />}
													title={member.name}
													meta={
														<span className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
															<strong className="font-[inherit] text-[var(--rs-brand-ink)]">
																{positionLabel(member.positionCode)}
															</strong>
															<span>· {member.nim}</span>
															{!member.eligible && (
																<Badge tone="warning">Tidak aktif</Badge>
															)}
															{member.actorType === "DT" && (
																<Badge tone="info">DT</Badge>
															)}
														</span>
													}
													trailing={
														<ActionMenu
															label={`Aksi untuk ${member.name}`}
															items={[
																...positions
																	.filter((p) => p.code !== member.positionCode)
																	.slice(0, 6)
																	.map((p) => ({
																		label: `Jadikan ${p.label}`,
																		onSelect: () =>
																			void run(
																				() =>
																					updateMember.mutateAsync({
																						committeeId,
																						userId: member.userId,
																						divisionId: member.divisionId,
																						positionCode: p.code,
																					}),
																				"Jabatan diperbarui.",
																			),
																	})),
																{
																	label: "Keluarkan",
																	icon: <Trash size={18} />,
																	tone: "danger" as const,
																	onSelect: () =>
																		void run(
																			() =>
																				removeMember.mutateAsync({
																					committeeId,
																					userId: member.userId,
																				}),
																			"Anggota dikeluarkan.",
																		),
																},
															]}
														/>
													}
												/>
											</li>
										))}
									</ul>
								)}
								{members.length > MEMBER_PREVIEW && (
									<Button
										variant="ghost"
										size="sm"
										block
										className="mt-2"
										aria-expanded={expanded}
										onClick={() =>
											setExpandedDivisions((prev) => {
												const next = new Set(prev);
												if (next.has(division.id)) next.delete(division.id);
												else next.add(division.id);
												return next;
											})
										}
									>
										{expanded
											? "Tampilkan lebih sedikit"
											: `Lihat ${members.length - MEMBER_PREVIEW} lainnya`}
									</Button>
								)}
							</SectionCard>
						);
					})}
				</div>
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

			{/* Divisi: tambah / ubah nama */}
			<Sheet
				open={divisionDraft !== null}
				onOpenChange={(open) => !open && setDivisionDraft(null)}
				side="right"
				title={divisionDraft?.id ? "Ubah nama divisi" : "Tambah divisi"}
				footer={
					<>
						<Button variant="secondary" onClick={() => setDivisionDraft(null)}>
							Batal
						</Button>
						<Button
							variant="primary"
							loading={createDivision.isPending || updateDivision.isPending}
							onClick={async () => {
								if (!divisionDraft?.name.trim())
									return setError("Nama divisi wajib diisi.");
								const trimmed = divisionDraft.name.trim();
								const ok = await run(
									() =>
										divisionDraft.id
											? updateDivision.mutateAsync({
													committeeId,
													divisionId: divisionDraft.id,
													name: trimmed,
												})
											: createDivision.mutateAsync({
													committeeId,
													name: trimmed,
												}),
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

			{/* Tambah anggota massal */}
			<Sheet
				open={memberOpen}
				onOpenChange={setMemberOpen}
				side="right"
				title="Tambah anggota"
				description={`Pilih sampai ${MAX_BULK} orang sekaligus; semuanya masuk divisi dan jabatan yang sama.`}
				footer={
					<>
						<Button variant="secondary" onClick={() => setMemberOpen(false)}>
							Batal
						</Button>
						<Button
							variant="primary"
							disabled={picked.length === 0}
							loading={addMembers.isPending}
							onClick={async () => {
								const ok = await run(
									() =>
										addMembers.mutateAsync({
											committeeId,
											divisionId: targetDivision,
											positionCode: position,
											userIds: picked,
										}),
									`${picked.length} anggota ditambahkan.`,
								);
								if (ok) setMemberOpen(false);
							}}
						>
							{picked.length > 0 ? `Tambah ${picked.length} orang` : "Tambah"}
						</Button>
					</>
				}
			>
				<div className="flex flex-col gap-4">
					<SelectField
						id="member-division"
						label="Divisi"
						value={targetDivision}
						onChange={(e) => setTargetDivision(e.target.value)}
						options={data.divisions.map((d) => ({
							value: d.id,
							label: d.name,
						}))}
					/>
					<SelectField
						id="member-position"
						label="Jabatan"
						value={position}
						onChange={(e) => setPosition(e.target.value)}
						options={positions.map((p) => ({ value: p.code, label: p.label }))}
					/>
					<SearchFilterBar
						id="member-search"
						ariaLabel="Cari nama atau NIM"
						placeholder="Cari nama atau NIM…"
						helper="Ketik minimal 2 huruf."
						value={search}
						onValueChange={setSearch}
					/>
					<div className="flex flex-wrap gap-2" data-testid="member-candidates">
						{(candidates.data ?? []).map((person) => {
							const on = picked.includes(person.userId);
							return (
								<Chip
									key={person.userId}
									selected={on}
									onSelectedChange={(next) =>
										setPicked((cur) =>
											next
												? cur.length >= MAX_BULK
													? cur
													: [...cur, person.userId]
												: cur.filter((id) => id !== person.userId),
										)
									}
								>
									{person.name}
									{person.actorType === "DT" ? " (DT)" : ""}
								</Chip>
							);
						})}
					</div>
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
					);
					setDivisionDelete(null);
				}}
			/>
		</div>
	);
}
