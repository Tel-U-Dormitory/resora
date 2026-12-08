"use client";

import type { AppRouter } from "@resora/api/routers/index";
import { Checkbox } from "@resora/ui/components/checkbox";
import { Input } from "@resora/ui/components/input";
import { Label } from "@resora/ui/components/label";
import { Select } from "@resora/ui/components/select";
import { useQuery } from "@tanstack/react-query";
import type { inferRouterOutputs } from "@trpc/server";
import {
	ChevronLeft,
	ChevronRight,
	Layers,
	Pencil,
	Plus,
	Search,
	Trash2,
	UserMinus,
	UserPlus,
	UsersRound,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
	ListGroup,
	ListMessage,
	ListRow,
	ListSkeleton,
	Segmented,
} from "@/components/native/list";
import { AppBarMenu, Fab, Page } from "@/components/native/page";
import { Button } from "@/components/ui/button";
import { IconAction } from "@/components/ui/icon-action";
import { trpc, trpcClient } from "@/utils/trpc";
import { CommitteeDialog, CommitteeFields } from "./committee-dialog";
import { committeeError, committeePositionLabels } from "./committee-ui";

type Detail = inferRouterOutputs<AppRouter>["committee"]["detail"];
type Member = Detail["members"][number];
type Division = Detail["divisions"][number];
const initials = (name: string) =>
	name
		.split(/\s+/)
		.filter(Boolean)
		.slice(0, 2)
		.map((part) => part[0]?.toLocaleUpperCase("id"))
		.join("");

type Editor =
	| { kind: "committee" | "deleteCommittee" | "addDivision" | "addMember" }
	| { kind: "division" | "deleteDivision"; division: Division }
	| { kind: "member" | "removeMember"; member: Member };

function resolvePositionLabel(committee: Detail, code: string) {
	return (
		committee.positionCatalog?.find((item) => item.code === code)?.label ??
		committeePositionLabels[code] ??
		code
	);
}

function MemberFields({
	committee,
	member,
}: {
	committee: Detail;
	member?: Member;
}) {
	return (
		<>
			{member && (
				<p className="break-words font-semibold">
					{member.name} · {member.nim}
				</p>
			)}
			{member && <input type="hidden" name="userId" value={member.userId} />}
			<div className="space-y-2">
				<Label htmlFor="member-division">Divisi</Label>
				<Select
					id="member-division"
					name="divisionId"
					required
					defaultValue={member?.divisionId ?? ""}
				>
					<option value="">Pilih divisi</option>
					{committee.divisions.map((row) => (
						<option key={row.id} value={row.id}>
							{row.name}
						</option>
					))}
				</Select>
			</div>
			<div className="space-y-2">
				<Label htmlFor="member-position">Jabatan kepanitiaan</Label>
				<Select
					id="member-position"
					name="positionCode"
					required
					defaultValue={member?.positionCode ?? "ANGGOTA"}
				>
					{committee.positions.map((code) => (
						<option key={code} value={code}>
							{resolvePositionLabel(committee, code)}
						</option>
					))}
				</Select>
				<p className="text-body text-muted-foreground">
					Jabatan panitia tidak memberikan hak akses sistem.
				</p>
			</div>
		</>
	);
}

function BulkMemberDialog({
	committee,
	onClose,
}: {
	committee: Detail;
	onClose: () => void;
}) {
	const [search, setSearch] = useState("");
	const [selected, setSelected] = useState<
		Pick<Member, "userId" | "name" | "nim">[]
	>([]);
	const candidates = useQuery({
		...trpc.committee.candidates.queryOptions({
			committeeId: committee.id,
			search: search.trim(),
		}),
		enabled: search.trim().length >= 2,
		meta: { errorHandledLocally: true },
	});
	const toggle = (
		candidate: Pick<Member, "userId" | "name" | "nim">,
		checked: boolean,
	) => {
		setSelected((current) => {
			if (!checked)
				return current.filter((row) => row.userId !== candidate.userId);
			if (
				current.length >= 30 ||
				current.some((row) => row.userId === candidate.userId)
			)
				return current;
			return [...current, candidate];
		});
	};
	return (
		<CommitteeDialog
			title="Tambah anggota"
			description={`Kepanitiaan: ${committee.name}. Satu divisi dan jabatan berlaku untuk seluruh pilihan.`}
			onClose={onClose}
			submitLabel={`Tambahkan ${selected.length} anggota`}
			onSubmit={(fields) => {
				const userIds = selected.map((row) => row.userId);
				if (
					!userIds.length ||
					userIds.length > 30 ||
					new Set(userIds).size !== userIds.length
				)
					throw Error("COMMITTEE_BULK_SELECTION_INVALID");
				const divisionId = String(fields.get("divisionId") ?? "");
				const positionCode = committee.positions.find(
					(code) => code === fields.get("positionCode"),
				);
				if (
					!committee.divisions.some((row) => row.id === divisionId) ||
					!positionCode
				)
					throw Error("COMMITTEE_BULK_ASSIGNMENT_INVALID");
				return trpcClient.committee.addMembers.mutate({
					committeeId: committee.id,
					divisionId,
					positionCode,
					userIds,
				});
			}}
		>
			{(busy) => (
				<>
					<div className="space-y-2">
						<Label htmlFor="candidate-search">
							Cari SR / DT aktif (nama / NIM)
						</Label>
						<Input
							id="candidate-search"
							type="search"
							value={search}
							maxLength={100}
							onChange={(event) => setSearch(event.target.value)}
							onKeyDown={(event) => {
								if (event.key === "Enter") event.preventDefault();
							}}
						/>
						<p className="text-body text-muted-foreground">
							Ketik minimal 2 karakter. Maksimal 20 hasil per pencarian, bukan
							seluruh kandidat. Perjelas kata kunci untuk mencari SR lainnya.
						</p>
					</div>
					{candidates.fetchStatus === "paused" && (
						<p role="status">
							Koneksi terputus. Pilihan kamu tetap tersimpan di formulir ini;
							sambungkan internet untuk mencari SR.
						</p>
					)}
					{search.trim().length >= 2 &&
						(candidates.isPending ? (
							<p role="status">Mencari SR…</p>
						) : candidates.isError ? (
							<div role="alert" className="space-y-2">
								<p>{committeeError(candidates.error)}</p>
								<Button
									type="button"
									variant="outline"
									onClick={() => void candidates.refetch()}
								>
									Coba kembali
								</Button>
							</div>
						) : !candidates.data?.length ? (
							<p role="status">
								Tidak ada SR atau DT yang sesuai atau semua hasil sudah menjadi
								anggota.
							</p>
						) : (
							<fieldset className="space-y-2">
								<legend className="text-subtitle">Hasil pencarian</legend>
								<ul className="max-h-60 space-y-2 overflow-y-auto">
									{candidates.data.map((row) => {
										const checked = selected.some(
											(item) => item.userId === row.userId,
										);
										return (
											<li
												key={row.userId}
												className="flex items-start gap-3 rounded-lg border border-border p-3"
											>
												<Checkbox
													id={`candidate-${row.userId}`}
													checked={checked}
													disabled={busy || (!checked && selected.length >= 30)}
													onCheckedChange={(value) => {
														if (!busy) toggle(row, value);
													}}
												/>
												<Label
													htmlFor={`candidate-${row.userId}`}
													className="min-w-0 break-words"
												>
													{row.name} · {row.nim}
													{row.actorType === "DT" && row.buildingName
														? ` · ${row.buildingName}`
														: ""}{" "}
													<span className="ml-1 rounded-md border border-border bg-surface-subtle px-1.5 py-0.5 text-caption text-muted-foreground">
														{row.actorType}
													</span>
												</Label>
											</li>
										);
									})}
								</ul>
							</fieldset>
						))}
					<div className="space-y-2">
						<p
							role="status"
							className="text-subtitle"
						>{`${selected.length} / 30 anggota dipilih`}</p>
						{selected.length > 0 && (
							<ul
								aria-label="SR terpilih"
								className="max-h-60 space-y-2 overflow-y-auto"
							>
								{selected.map((row) => (
									<li
										key={row.userId}
										className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border p-3"
									>
										<span className="min-w-0 break-words text-body">
											{row.name} · {row.nim}
										</span>
										<Button
											type="button"
											variant="outline"
											size="sm"
											aria-label={`Batalkan pilihan ${row.name} (${row.nim})`}
											onClick={() => toggle(row, false)}
										>
											Batalkan
										</Button>
									</li>
								))}
							</ul>
						)}
						{selected.length === 30 && (
							<p className="text-body text-muted-foreground">
								Batas 30 anggota tercapai. Batalkan pilihan sebelum memilih SR
								lain.
							</p>
						)}
					</div>
					<MemberFields committee={committee} />
				</>
			)}
		</CommitteeDialog>
	);
}

export default function CommitteeDetail({
	committeeId,
}: {
	committeeId: string;
}) {
	const router = useRouter();
	const [editor, setEditor] = useState<Editor | null>(null);
	const [search, setSearch] = useState("");
	const [page, setPage] = useState(0);
	const [divisionFilter, setDivisionFilter] = useState("");
	const [view, setView] = useState<"members" | "divisions">("members");
	const query = useQuery({
		...trpc.committee.detail.queryOptions({ committeeId }),
		meta: { errorHandledLocally: true },
	});
	const data = query.data;
	if (query.isPending)
		return (
			<Page title="Kepanitiaan" back="/committees">
				<ListSkeleton rows={4} label="Memuat kepanitiaan…" />
				{query.fetchStatus === "paused" && (
					<p
						role="status"
						className="mt-3 font-normal text-caption text-muted-foreground"
					>
						Koneksi terputus. Sambungkan internet untuk memuat kepanitiaan.
					</p>
				)}
			</Page>
		);
	if (query.isError || !data)
		return (
			<Page title="Kepanitiaan" back="/committees">
				<ListMessage
					alert
					tone="danger"
					title="Kepanitiaan gagal dimuat"
					description={committeeError(query.error)}
					action={
						<Button variant="outline" onClick={() => void query.refetch()}>
							Coba kembali
						</Button>
					}
				/>
			</Page>
		);
	const activeDivision = data.divisions.some((row) => row.id === divisionFilter)
		? divisionFilter
		: "";
	const members = data.members.filter(
		(row) =>
			(!activeDivision || row.divisionId === activeDivision) &&
			`${row.name} ${row.nim}`
				.toLocaleLowerCase("id")
				.includes(search.trim().toLocaleLowerCase("id")),
	);
	const memberCount = (divisionId: string) =>
		data.members.filter((row) => row.divisionId === divisionId).length;
	const currentPage = Math.min(
		page,
		Math.max(0, Math.ceil(members.length / 15) - 1),
	);
	const divisionName = (id: string) =>
		data.divisions.find((row) => row.id === id)?.name ??
		"Divisi tidak tersedia";
	return (
		<Page
			title={data.name}
			subtitle={`${data.divisions.length} divisi · ${data.members.length} anggota`}
			back="/committees"
			className="resora-committee resora-committee-detail"
			menu={[
				{
					label: "Edit kepanitiaan",
					icon: <Pencil aria-hidden="true" />,
					onClick: () => setEditor({ kind: "committee" }),
				},
				{
					label: "Tambah divisi",
					icon: <Plus aria-hidden="true" />,
					onClick: () => setEditor({ kind: "addDivision" }),
				},
				{
					label: "Hapus kepanitiaan",
					icon: <Trash2 aria-hidden="true" />,
					danger: true,
					disabled: !!data.divisions.length || !!data.members.length,
					onClick: () => setEditor({ kind: "deleteCommittee" }),
				},
			]}
			toolbar={
				<div className="resora-subnav-tabs">
					<Segmented
						label="Bagian kepanitiaan"
						value={view}
						onChange={setView}
						options={[
							{ value: "members", label: `Anggota (${data.members.length})` },
							{
								value: "divisions",
								label: `Divisi (${data.divisions.length})`,
							},
						]}
					/>
				</div>
			}
			fab={
				view === "members" && data.divisions.length ? (
					<Fab
						icon={<UserPlus aria-hidden="true" />}
						label="Tambah anggota"
						onClick={() => setEditor({ kind: "addMember" })}
					/>
				) : (
					<Fab
						icon={<Plus aria-hidden="true" />}
						label="Tambah divisi"
						onClick={() => setEditor({ kind: "addDivision" })}
					/>
				)
			}
		>
			<div className="grid w-full min-w-0 grid-cols-[minmax(0,1fr)] gap-4">
				{query.fetchStatus === "paused" && (
					<p
						role="status"
						className="font-normal text-caption text-muted-foreground"
					>
						Koneksi terputus. Informasi yang sudah dimuat bisa belum terbaru.
					</p>
				)}
				{data.description && (
					<p className="whitespace-pre-wrap break-words px-1 text-body text-muted-foreground">
						{data.description}
					</p>
				)}

				{view === "divisions" && (
					<section aria-label="Divisi" className="grid gap-2">
						{data.divisions.length === 0 ? (
							<ListMessage
								icon={<Layers />}
								title="Belum ada divisi"
								description="Tambahkan divisi sebelum memilih anggota."
							/>
						) : (
							<ListGroup label="Daftar divisi">
								{data.divisions.map((division) => {
									const count = memberCount(division.id);
									return (
										<ListRow
											key={division.id}
											leading={<Layers />}
											tone="accent"
											title={division.name}
											supporting={`${count} anggota`}
											trailing={
												<AppBarMenu
													label={`Aksi divisi ${division.name}`}
													items={[
														{
															label: "Ubah nama divisi",
															icon: <Pencil aria-hidden="true" />,
															onClick: () =>
																setEditor({ kind: "division", division }),
														},
														{
															label:
																count > 0
																	? "Hapus divisi (masih ada anggota)"
																	: "Hapus divisi",
															icon: <Trash2 aria-hidden="true" />,
															danger: true,
															disabled: count > 0,
															onClick: () =>
																setEditor({ kind: "deleteDivision", division }),
														},
													]}
												/>
											}
										/>
									);
								})}
							</ListGroup>
						)}
					</section>
				)}

				{view === "members" && (
					<section aria-label="Anggota" className="grid gap-3">
						<div className="relative md:max-w-lg">
							<Label htmlFor="member-search" className="sr-only">
								Cari anggota (nama / NIM)
							</Label>
							<Search
								size={16}
								aria-hidden="true"
								className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
							/>
							<Input
								id="member-search"
								type="search"
								maxLength={100}
								placeholder="Cari nama atau NIM…"
								className="h-11 rounded-xl pl-9"
								value={search}
								onChange={(event) => {
									setSearch(event.target.value);
									setPage(0);
								}}
							/>
						</div>
						{data.divisions.length > 1 && (
							<fieldset className="n-chip-row border-0 p-0">
								<legend className="sr-only">Saring anggota per divisi</legend>
								{[{ id: "", name: "Semua divisi" }, ...data.divisions].map(
									(division) => (
										<button
											key={division.id || "all"}
											type="button"
											className="n-chip"
											aria-pressed={activeDivision === division.id}
											onClick={() => {
												setDivisionFilter(division.id);
												setPage(0);
											}}
										>
											{division.name}
											{division.id ? ` · ${memberCount(division.id)}` : ""}
										</button>
									),
								)}
							</fieldset>
						)}
						{!members.length ? (
							<ListMessage
								icon={<UsersRound />}
								title={
									data.members.length
										? "Tidak ada anggota yang sesuai"
										: "Belum ada anggota"
								}
							/>
						) : (
							<ListGroup label="Daftar anggota">
								{members
									.slice(currentPage * 15, (currentPage + 1) * 15)
									.map((member) => (
										<ListRow
											key={member.userId}
											leading={
												<span className="text-subtitle">
													{initials(member.name)}
												</span>
											}
											tone={member.actorType === "DT" ? "accent" : "primary"}
											overline={`${member.actorType} · ${divisionName(member.divisionId)}`}
											title={member.name}
											supporting={
												!member.eligible
													? "Tidak memenuhi syarat penugasan baru"
													: `${resolvePositionLabel(data, member.positionCode)} · NIM ${member.nim}${member.actorType === "DT" && member.buildingName ? ` · ${member.buildingName}` : ""}`
											}
											trailing={
												<AppBarMenu
													label={`Aksi untuk ${member.name}`}
													items={[
														{
															label: "Edit penugasan",
															icon: <Pencil aria-hidden="true" />,
															disabled: !member.eligible,
															onClick: () =>
																setEditor({ kind: "member", member }),
														},
														{
															label: "Keluarkan dari kepanitiaan",
															icon: <UserMinus aria-hidden="true" />,
															danger: true,
															onClick: () =>
																setEditor({ kind: "removeMember", member }),
														},
													]}
												/>
											}
										/>
									))}
							</ListGroup>
						)}
						{members.length > 15 && (
							<nav
								aria-label="Halaman anggota"
								className="flex flex-wrap items-center justify-between gap-3"
							>
								<span className="font-normal text-caption text-muted-foreground tabular-nums">
									{members.length} anggota · Halaman {currentPage + 1} dari{" "}
									{Math.max(1, Math.ceil(members.length / 15))}
								</span>
								<div className="flex items-center gap-1">
									<IconAction
										size="sm"
										label="Halaman sebelumnya"
										tooltip="Sebelumnya"
										disabled={currentPage === 0}
										icon={<ChevronLeft size={16} aria-hidden="true" />}
										onClick={() => setPage(currentPage - 1)}
									/>
									<IconAction
										size="sm"
										label="Halaman berikutnya"
										tooltip="Berikutnya"
										disabled={(currentPage + 1) * 15 >= members.length}
										icon={<ChevronRight size={16} aria-hidden="true" />}
										onClick={() => setPage(currentPage + 1)}
									/>
								</div>
							</nav>
						)}
					</section>
				)}
				{editor && (
					<CommitteeEditor
						editor={editor}
						data={data}
						onClose={() => setEditor(null)}
						onDeleted={() => router.replace("/committees")}
					/>
				)}
			</div>
		</Page>
	);
}

function CommitteeEditor({
	editor,
	data,
	onClose,
	onDeleted,
}: {
	editor: Editor;
	data: Detail;
	onClose: () => void;
	onDeleted: () => void;
}) {
	const committeeId = data.id;
	const context = `Kepanitiaan: ${data.name}.`;
	if (editor.kind === "committee")
		return (
			<CommitteeDialog
				title="Edit kepanitiaan"
				description={context}
				onClose={onClose}
				onSubmit={(fields) =>
					trpcClient.committee.update.mutate({
						committeeId,
						name: String(fields.get("name") ?? "").trim(),
						description: String(fields.get("description") ?? "").trim(),
					})
				}
			>
				<CommitteeFields name={data.name} description={data.description} />
			</CommitteeDialog>
		);
	if (editor.kind === "deleteCommittee")
		return (
			<CommitteeDialog
				title="Hapus kepanitiaan?"
				description={`${context} Penghapusan permanen hanya diizinkan untuk kepanitiaan kosong.`}
				submitLabel="Ya, hapus kepanitiaan"
				onClose={onClose}
				onSuccess={onDeleted}
				onSubmit={() => trpcClient.committee.delete.mutate({ committeeId })}
			/>
		);
	if (editor.kind === "deleteDivision")
		return (
			<CommitteeDialog
				title="Hapus divisi?"
				description={`${context} Divisi ${editor.division.name} akan dihapus jika tidak memiliki anggota.`}
				submitLabel="Ya, hapus divisi"
				onClose={onClose}
				onSubmit={() =>
					trpcClient.committee.deleteDivision.mutate({
						committeeId,
						divisionId: editor.division.id,
					})
				}
			/>
		);
	if (editor.kind === "removeMember")
		return (
			<CommitteeDialog
				title="Keluarkan anggota?"
				description={`${context} Keluarkan ${editor.member.name} (${editor.member.nim}) dari divisi ${data.divisions.find((row) => row.id === editor.member.divisionId)?.name}? Profil struktural SR tetap utuh.`}
				submitLabel="Ya, keluarkan anggota"
				onClose={onClose}
				onSubmit={() =>
					trpcClient.committee.removeMember.mutate({
						committeeId,
						userId: editor.member.userId,
					})
				}
			/>
		);
	if (editor.kind === "division" || editor.kind === "addDivision")
		return (
			<CommitteeDialog
				title={
					editor.kind === "division" ? "Ubah nama divisi" : "Tambah divisi"
				}
				description={context}
				onClose={onClose}
				onSubmit={(fields) => {
					const name = String(fields.get("name") ?? "").trim();
					return editor.kind === "division"
						? trpcClient.committee.updateDivision.mutate({
								committeeId,
								divisionId: editor.division.id,
								name,
							})
						: trpcClient.committee.createDivision.mutate({ committeeId, name });
				}}
			>
				<div className="space-y-2">
					<Label htmlFor="division-name">Nama divisi</Label>
					<Input
						id="division-name"
						name="name"
						defaultValue={
							editor.kind === "division" ? editor.division.name : ""
						}
						required
						maxLength={150}
						pattern=".*\S.*"
					/>
				</div>
			</CommitteeDialog>
		);
	if (editor.kind === "addMember")
		return (
			<BulkMemberDialog key={committeeId} committee={data} onClose={onClose} />
		);
	if (editor.kind !== "member") return null;
	return (
		<CommitteeDialog
			title="Edit penugasan anggota"
			description={context}
			onClose={onClose}
			onSubmit={(fields) => {
				const input = {
					committeeId,
					userId: String(fields.get("userId") ?? ""),
					divisionId: String(fields.get("divisionId") ?? ""),
					positionCode: String(
						fields.get("positionCode"),
					) as Detail["positions"][number],
				};
				return trpcClient.committee.updateMember.mutate(input);
			}}
		>
			<MemberFields committee={data} member={editor.member} />
		</CommitteeDialog>
	);
}
