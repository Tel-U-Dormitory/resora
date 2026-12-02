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
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ListMessage, ListSkeleton } from "@/components/native/list";
import { AppBarAction, Fab, Page } from "@/components/native/page";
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
							{committeePositionLabels[code]}
						</option>
					))}
				</Select>
				<p className="text-muted-foreground text-sm">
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
						<p className="text-muted-foreground text-sm">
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
								<legend className="font-semibold text-sm">
									Hasil pencarian
								</legend>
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
													<span className="ml-1 rounded-md border border-border bg-surface-subtle px-1.5 py-0.5 font-semibold text-[11px] text-muted-foreground">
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
							className="font-semibold text-sm"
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
										<span className="min-w-0 break-words text-sm">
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
							<p className="text-muted-foreground text-sm">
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
					<p role="status" className="mt-3 text-muted-foreground text-xs">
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
			actions={
				<AppBarAction
					label={`Edit kepanitiaan ${data.name}`}
					icon={<Pencil aria-hidden="true" />}
					onClick={() => setEditor({ kind: "committee" })}
				/>
			}
			fab={
				data.divisions.length ? (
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
					<p role="status" className="text-muted-foreground text-xs">
						Koneksi terputus. Informasi yang sudah dimuat bisa belum terbaru.
					</p>
				)}
				<section
					aria-label="Ringkasan kepanitiaan"
					className="flex items-start justify-between gap-3 rounded-xl bg-surface p-4 shadow-[var(--elevation-card)] sm:p-5"
				>
					<p className="min-w-0 whitespace-pre-wrap break-words text-muted-foreground text-sm leading-relaxed">
						{data.description || "Belum ada deskripsi."}
					</p>
					<IconAction
						tone="danger"
						label={`Hapus kepanitiaan ${data.name}`}
						tooltip="Hapus kepanitiaan"
						disabled={!!data.divisions.length || !!data.members.length}
						disabledReason="Keluarkan seluruh anggota dan divisi terlebih dahulu"
						icon={<Trash2 size={16} aria-hidden="true" />}
						onClick={() => setEditor({ kind: "deleteCommittee" })}
					/>
				</section>
				<section
					aria-labelledby="committee-divisions-heading"
					className="space-y-3 rounded-xl bg-surface p-4 shadow-[var(--elevation-card)] sm:p-5"
				>
					<div className="flex items-center justify-between gap-3">
						<h2
							id="committee-divisions-heading"
							className="font-semibold text-foreground text-lg"
						>
							Divisi ({data.divisions.length})
						</h2>
						<Button
							variant="outline"
							size="sm"
							leftIcon={<Plus size={15} aria-hidden="true" />}
							onClick={() => setEditor({ kind: "addDivision" })}
						>
							Tambah divisi
						</Button>
					</div>
					{data.divisions.length === 0 ? (
						<p className="text-muted-foreground text-sm">
							Belum ada divisi. Tambahkan divisi sebelum memilih anggota.
						</p>
					) : (
						<ul
							data-keep-cols=""
							className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3"
						>
							{data.divisions.map((division) => {
								const count = memberCount(division.id);
								return (
									<li
										key={division.id}
										className="flex min-w-0 items-center gap-3 rounded-xl bg-surface-subtle py-2 pr-1.5 pl-3"
									>
										<span
											className="n-row-leading"
											data-tone="accent"
											aria-hidden="true"
										>
											<Layers />
										</span>
										<div className="min-w-0 flex-1">
											<p className="truncate font-semibold text-foreground text-sm">
												{division.name}
											</p>
											<p className="text-muted-foreground text-xs tabular-nums">
												{count} anggota
											</p>
										</div>
										<div className="flex shrink-0 items-center">
											<IconAction
												size="sm"
												label={`Ubah nama divisi ${division.name}`}
												tooltip="Ubah nama divisi"
												icon={<Pencil size={15} aria-hidden="true" />}
												onClick={() =>
													setEditor({ kind: "division", division })
												}
											/>
											<IconAction
												size="sm"
												tone="danger"
												label={`Hapus divisi ${division.name}`}
												tooltip="Hapus divisi"
												disabled={count > 0}
												disabledReason="Divisi masih memiliki anggota"
												icon={<Trash2 size={15} aria-hidden="true" />}
												onClick={() =>
													setEditor({ kind: "deleteDivision", division })
												}
											/>
										</div>
									</li>
								);
							})}
						</ul>
					)}
				</section>
				<section
					aria-labelledby="committee-members-heading"
					className="space-y-3 rounded-xl bg-surface p-4 shadow-[var(--elevation-card)] sm:p-5"
				>
					<h2
						id="committee-members-heading"
						className="font-semibold text-foreground text-lg"
					>
						Anggota ({data.members.length})
					</h2>
					<div className="relative max-w-lg">
						<Label htmlFor="member-search" className="sr-only">
							Cari anggota (nama / NIM)
						</Label>
						<Search
							size={15}
							aria-hidden="true"
							className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
						/>
						<Input
							id="member-search"
							type="search"
							maxLength={100}
							placeholder="Cari nama atau NIM…"
							className="pl-9"
							value={search}
							onChange={(event) => {
								setSearch(event.target.value);
								setPage(0);
							}}
						/>
					</div>
					{data.divisions.length > 1 && (
						<fieldset
							className="n-chip-row border-0 p-0"
							style={{ marginInline: 0, paddingInline: 0 }}
						>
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
						<p className="py-2 text-muted-foreground text-sm">
							Belum ada anggota yang sesuai.
						</p>
					) : (
						<ul className="divide-y divide-border">
							{members
								.slice(currentPage * 15, (currentPage + 1) * 15)
								.map((member) => (
									<li
										key={member.userId}
										className="flex min-w-0 items-start gap-3 py-3 first:pt-1"
									>
										<span
											className="n-row-leading font-semibold text-sm"
											data-tone={
												member.actorType === "DT" ? "accent" : "primary"
											}
											aria-hidden="true"
										>
											{initials(member.name)}
										</span>
										<div className="min-w-0 flex-1 space-y-0.5">
											<h3 className="flex min-w-0 items-center gap-1.5 font-semibold text-foreground text-sm">
												<span className="truncate">{member.name}</span>
												<span className="shrink-0 rounded-md bg-surface-subtle px-1.5 py-0.5 font-semibold text-[11px] text-muted-foreground">
													{member.actorType}
												</span>
											</h3>
											<p className="text-muted-foreground text-xs">
												{committeePositionLabels[member.positionCode]} ·{" "}
												{divisionName(member.divisionId)}
											</p>
											<p className="text-muted-foreground text-xs tabular-nums">
												NIM {member.nim}
												{member.actorType === "DT" && member.buildingName
													? ` · ${member.buildingName}`
													: ""}
											</p>
											{!member.eligible && (
												<p className="text-warning text-xs">
													Tidak memenuhi syarat untuk penugasan baru.
													Keanggotaan tetap dapat dikeluarkan.
												</p>
											)}
										</div>
										<div className="flex shrink-0 items-center">
											<IconAction
												size="sm"
												label={`Edit penugasan ${member.name}`}
												tooltip="Edit penugasan"
												disabled={!member.eligible}
												disabledReason="Akun tidak memenuhi syarat penugasan baru"
												icon={<Pencil size={15} aria-hidden="true" />}
												onClick={() => setEditor({ kind: "member", member })}
											/>
											<IconAction
												size="sm"
												tone="danger"
												label={`Keluarkan ${member.name}`}
												tooltip="Keluarkan dari kepanitiaan"
												icon={<UserMinus size={15} aria-hidden="true" />}
												onClick={() =>
													setEditor({ kind: "removeMember", member })
												}
											/>
										</div>
									</li>
								))}
						</ul>
					)}
					{members.length > 15 && (
						<nav
							aria-label="Halaman anggota"
							className="flex flex-wrap items-center justify-between gap-3 border-border border-t pt-3"
						>
							<span className="text-muted-foreground text-xs tabular-nums">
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
