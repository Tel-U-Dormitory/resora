"use client";

import type { AppRouter } from "@resora/api/routers/index";
import { Checkbox } from "@resora/ui/components/checkbox";
import { Input } from "@resora/ui/components/input";
import { Label } from "@resora/ui/components/label";
import { Select } from "@resora/ui/components/select";
import {
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from "@resora/ui/components/tooltip";
import { useQuery } from "@tanstack/react-query";
import type { inferRouterOutputs } from "@trpc/server";
import {
	Check,
	ChevronLeft,
	ChevronRight,
	Copy,
	KeyRound,
	Pencil,
	RefreshCw,
	Search,
	Trash2,
	UserCog,
} from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { EmptyState } from "@/components/empty-state";
import { FilterBar } from "@/components/native/filter";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { IconAction } from "@/components/ui/icon-action";
import { queryErrorMessage } from "@/utils/request-error";
import { queryClient, trpc, trpcClient } from "@/utils/trpc";
import { AccountModal } from "./account-modal";

type DtAdminAccountsOutput =
	inferRouterOutputs<AppRouter>["dt"]["adminListAccounts"];
type DtAdminAccount = DtAdminAccountsOutput["accounts"][number];
type DtBuildingRef = DtAdminAccountsOutput["buildings"][number];

const MEMBERSHIP_STATUS_TEXT: Record<string, string> = {
	CANDIDATE: "Calon",
	ACTIVE: "Aktif",
	EXPIRED: "Berakhir",
	ENDED: "Diakhiri",
	REJECTED: "Ditolak",
	ARCHIVED: "Diarsipkan",
};

export default function AccountDtPanel() {
	const [search, setSearch] = useState("");
	const [buildingId, setBuildingId] = useState("");
	const [status, setStatus] = useState<"" | "active" | "inactive">("");
	const [page, setPage] = useState(1);

	const query = useQuery({
		...trpc.dt.adminListAccounts.queryOptions(),
		staleTime: Number.POSITIVE_INFINITY,
		gcTime: Number.POSITIVE_INFINITY,
		refetchOnWindowFocus: false,
		refetchOnReconnect: false,
		retry: false,
		meta: { errorHandledLocally: true },
	});

	const buildings = query.data?.buildings ?? [];
	const filtered = (query.error ? [] : (query.data?.accounts ?? [])).filter(
		(item) => {
			const term = search.trim().toLowerCase();
			if (
				term &&
				!`${item.name} ${item.nim ?? ""} ${item.email}`
					.toLowerCase()
					.includes(term)
			) {
				return false;
			}
			if (buildingId && item.buildingId !== buildingId) {
				return false;
			}
			if (status === "active" && !item.isActive) return false;
			if (status === "inactive" && item.isActive) return false;
			return true;
		},
	);

	const total = filtered.length;
	const totalPages = Math.max(1, Math.ceil(total / 20));
	const currentPage = Math.min(page, totalPages);
	const visible = filtered.slice((currentPage - 1) * 20, currentPage * 20);

	return (
		<div className="space-y-5">
			<Card>
				<CardContent className="p-3.5 sm:p-4">
					<FilterBar
						title="Filter akun DT"
						activeCount={[buildingId, status].filter(Boolean).length}
						onClear={() => {
							setBuildingId("");
							setStatus("");
							setPage(1);
						}}
						search={
							<div className="relative">
								<Search
									size={15}
									aria-hidden="true"
									className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
								/>
								<Input
									id="dt-account-search"
									type="search"
									value={search}
									maxLength={100}
									className="h-11 rounded-xl pl-9"
									onChange={(event) => {
										setSearch(event.target.value);
										setPage(1);
									}}
									placeholder="Cari nama atau NIM…"
									aria-label="Cari akun DT berdasarkan nama atau NIM"
								/>
							</div>
						}
						fields={(prefix) => (
							<>
								<div className="space-y-1.5">
									<Label
										htmlFor={`${prefix}-dt-account-building`}
										className="font-normal text-caption"
									>
										Gedung
									</Label>
									<Select
										id={`${prefix}-dt-account-building`}
										value={buildingId}
										onChange={(event) => {
											setBuildingId(event.target.value);
											setPage(1);
										}}
										disabled={!query.data}
									>
										<option value="">Semua gedung</option>
										{buildings.map((row) => (
											<option key={row.id} value={row.id}>
												{row.name}
											</option>
										))}
									</Select>
								</div>
								<div className="space-y-1.5">
									<Label
										htmlFor={`${prefix}-dt-account-status`}
										className="font-normal text-caption"
									>
										Status akun
									</Label>
									<Select
										id={`${prefix}-dt-account-status`}
										value={status}
										onChange={(event) => {
											setStatus(
												event.target.value as "" | "active" | "inactive",
											);
											setPage(1);
										}}
									>
										<option value="">Semua status</option>
										<option value="active">Aktif</option>
										<option value="inactive">Nonaktif / Diarsipkan</option>
									</Select>
								</div>
							</>
						)}
						trailing={
							<IconAction
								label="Perbarui data akun DT"
								tooltip="Perbarui data"
								loading={query.isFetching}
								icon={<RefreshCw size={15} aria-hidden="true" />}
								onClick={() => void query.refetch()}
							/>
						}
					/>
				</CardContent>
			</Card>

			{query.isPending && (
				<p role="status" className="text-body text-muted-foreground">
					Memuat akun Dorm Team…
				</p>
			)}
			{query.error && (
				<Card>
					<CardContent className="space-y-4">
						<p role="alert" className="text-body text-destructive">
							{queryErrorMessage(query.error)}
						</p>
						<Button
							variant="outline"
							disabled={query.isFetching}
							loading={query.isFetching}
							onClick={() => void query.refetch()}
						>
							Coba kembali
						</Button>
					</CardContent>
				</Card>
			)}

			{!query.error && query.data && (
				<>
					<Card>
						<CardContent className="min-w-0">
							<section
								aria-label="Daftar akun DT"
								// biome-ignore lint/a11y/noNoninteractiveTabindex: Horizontal table overflow supports keyboard scrolling.
								tabIndex={0}
								className="focus-ring resora-admin-account-region overflow-x-auto rounded-xl"
							>
								{total === 0 ? (
									<EmptyState
										variant="folder"
										title="Tidak ada akun DT ditemukan"
										description="Tidak ada akun Dorm Team yang sesuai pencarian atau filter."
										action={
											search || buildingId || status ? (
												<Button
													variant="outline"
													onClick={() => {
														setSearch("");
														setBuildingId("");
														setStatus("");
														setPage(1);
													}}
												>
													Hapus filter
												</Button>
											) : (
												<Link
													href="/dt"
													className="focus-ring inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-caption text-primary-foreground hover:bg-primary-hover"
												>
													<UserCog size={15} aria-hidden="true" />
													Daftarkan di Kelola DT
												</Link>
											)
										}
									/>
								) : (
									<>
										<div className="space-y-2.5 md:hidden">
											{visible.map((account) => (
												<article
													key={account.userId}
													className="space-y-2.5 rounded-xl border border-border bg-surface p-3.5"
												>
													<div className="flex items-start justify-between gap-2">
														<div className="min-w-0 flex-1">
															<p className="truncate text-foreground text-subtitle">
																{account.name}
															</p>
															<p className="truncate font-normal text-caption text-muted-foreground tabular-nums">
																NIM: {account.nim ?? "—"}
															</p>
														</div>
														<span
															className={`shrink-0 whitespace-nowrap rounded-full px-2.5 py-0.5 text-caption ${account.isActive ? "bg-success/10 text-success" : "bg-muted text-muted-foreground"}`}
														>
															{account.isActive ? "Aktif" : "Diarsipkan"}
														</span>
													</div>
													<p className="truncate font-normal text-caption text-muted-foreground">
														{account.buildingName ?? "Belum ada gedung"} ·{" "}
														{account.periodName ?? "Belum ada periode"}
														{account.membershipStatus
															? ` (${MEMBERSHIP_STATUS_TEXT[account.membershipStatus] ?? account.membershipStatus})`
															: ""}
													</p>
													<div className="border-border border-t pt-2">
														<AccountDtActions
															account={account}
															buildings={buildings}
														/>
													</div>
												</article>
											))}
										</div>
										<table className="resora-account-table hidden w-full text-left text-body md:table">
											<caption className="sr-only">
												Daftar akun Dorm Team
											</caption>
											<thead>
												<tr className="border-border border-b">
													{[
														"NIM",
														"Nama / Email",
														"Gedung",
														"Periode DT",
														"Status Akun",
														"Tindakan",
													].map((heading) => (
														<th
															key={heading}
															scope="col"
															className="px-3 py-3 font-semibold"
														>
															{heading}
														</th>
													))}
												</tr>
											</thead>
											<tbody>
												{visible.map((account) => (
													<tr
														key={account.userId}
														className="border-border border-b last:border-0"
													>
														<td className="whitespace-nowrap px-3 py-4">
															{account.nim ?? "—"}
														</td>
														<td className="px-3 py-4">
															<p className="font-medium">
																{account.name}
																<span className="ml-2 rounded-full border border-border bg-surface-subtle px-2 py-0.5 text-caption text-muted-foreground">
																	DT
																</span>
															</p>
															<p className="text-muted-foreground">
																{account.email}
															</p>
														</td>
														<td className="whitespace-nowrap px-3 py-4">
															{account.buildingName ?? "—"}
														</td>
														<td className="px-3 py-4">
															{account.periodName ? (
																<>
																	<p>
																		{account.periodName} ·{" "}
																		{account.membershipStatus
																			? (MEMBERSHIP_STATUS_TEXT[
																					account.membershipStatus
																				] ?? account.membershipStatus)
																			: ""}
																	</p>
																	{account.startsOn && account.endsOn && (
																		<p className="font-normal text-caption text-muted-foreground">
																			{account.startsOn} – {account.endsOn}
																		</p>
																	)}
																</>
															) : (
																"Belum ditetapkan"
															)}
														</td>
														<td className="px-3 py-4">
															<span
																className={`whitespace-nowrap rounded-full px-2.5 py-1 text-caption ${account.isActive ? "bg-success/10 text-success" : "bg-muted text-muted-foreground"}`}
															>
																{account.isActive ? "Aktif" : "Diarsipkan"}
															</span>
														</td>
														<td className="px-3 py-4">
															<AccountDtActions
																account={account}
																buildings={buildings}
															/>
														</td>
													</tr>
												))}
											</tbody>
										</table>
									</>
								)}
							</section>
						</CardContent>
					</Card>

					<div className="flex flex-wrap items-center justify-between gap-3">
						<p className="font-normal text-caption text-muted-foreground tabular-nums">
							{total} akun DT · Halaman {currentPage} dari {totalPages}
						</p>
						<div className="flex items-center gap-1">
							<IconAction
								size="sm"
								label="Halaman sebelumnya"
								tooltip="Sebelumnya"
								disabled={currentPage === 1}
								icon={<ChevronLeft size={16} aria-hidden="true" />}
								onClick={() => setPage(currentPage - 1)}
							/>
							<IconAction
								size="sm"
								label="Halaman berikutnya"
								tooltip="Berikutnya"
								disabled={currentPage * 20 >= total}
								icon={<ChevronRight size={16} aria-hidden="true" />}
								onClick={() => setPage(currentPage + 1)}
							/>
						</div>
					</div>
				</>
			)}
		</div>
	);
}

function AccountDtActions({
	account,
	buildings,
}: {
	account: DtAdminAccount;
	buildings: DtBuildingRef[];
}) {
	const [action, setAction] = useState<"edit" | "archive" | "reset" | null>(
		null,
	);
	const [tempPassword, setTempPassword] = useState<string | null>(null);

	return (
		<>
			<div className="flex items-center gap-0.5">
				<Tooltip>
					<TooltipTrigger
						render={
							<Button
								variant="ghost"
								size="icon-sm"
								data-resora-icon-action=""
								className="resora-account-action text-muted-foreground hover:bg-surface-subtle hover:text-foreground"
								aria-label={`Edit akun DT ${account.name}`}
								onClick={() => {
									setAction("edit");
								}}
							/>
						}
					>
						<Pencil size={16} aria-hidden="true" />
					</TooltipTrigger>
					<TooltipContent>Edit data akun DT</TooltipContent>
				</Tooltip>
				<Tooltip>
					<TooltipTrigger
						render={
							<Button
								variant="ghost"
								size="icon-sm"
								data-resora-icon-action=""
								className="resora-account-action text-muted-foreground hover:bg-[var(--danger-tint)] hover:text-danger aria-disabled:opacity-50"
								aria-label={`Arsipkan akun DT ${account.name}`}
								aria-disabled={!account.isActive}
								onClick={() => {
									if (account.isActive) setAction("archive");
								}}
							/>
						}
					>
						<Trash2 size={16} aria-hidden="true" />
					</TooltipTrigger>
					<TooltipContent>
						{account.isActive
							? "Nonaktifkan dan arsipkan akun DT"
							: "Akun DT sudah diarsipkan"}
					</TooltipContent>
				</Tooltip>
				<Tooltip>
					<TooltipTrigger
						render={
							<Button
								variant="ghost"
								size="icon-sm"
								data-resora-icon-action=""
								className="resora-account-action text-muted-foreground hover:bg-surface-subtle hover:text-foreground"
								aria-label={`Reset password akun DT ${account.name}`}
								onClick={() => {
									setAction("reset");
								}}
							/>
						}
					>
						<KeyRound size={16} aria-hidden="true" />
					</TooltipTrigger>
					<TooltipContent>Reset password sementara</TooltipContent>
				</Tooltip>
			</div>
			{(action === "edit" || action === "archive") && (
				<DtAccountMaintenanceDialog
					key={action}
					account={account}
					buildings={buildings}
					archive={action === "archive"}
					onClose={() => setAction(null)}
					onSuccess={() => {
						toast.success(
							action === "archive"
								? "Akun DT dinonaktifkan."
								: "Data akun DT disimpan.",
						);
						setAction(null);
					}}
				/>
			)}
			{action === "reset" && (
				<DtPasswordResetDialog
					account={account}
					temporaryPassword={tempPassword}
					onIssued={setTempPassword}
					onClose={() => {
						setTempPassword(null);
						setAction(null);
					}}
				/>
			)}
		</>
	);
}

function DtAccountMaintenanceDialog({
	account,
	buildings,
	archive,
	onClose,
	onSuccess,
}: {
	account: DtAdminAccount;
	buildings: DtBuildingRef[];
	archive: boolean;
	onClose: () => void;
	onSuccess: () => void;
}) {
	const [expectedUpdatedAt] = useState(() =>
		new Date(account.updatedAt).toISOString(),
	);
	const [name, setName] = useState(account.name);
	const [email, setEmail] = useState(account.email);
	const [buildingId, setBuildingId] = useState(account.buildingId ?? "");
	const [isActive, setActive] = useState(account.isActive);
	const [pending, setPending] = useState(false);
	const submitting = useRef(false);
	const canEditBuilding =
		account.membershipStatus === "ACTIVE" ||
		account.membershipStatus === "CANDIDATE";

	return (
		<AccountModal
			title={archive ? "Nonaktifkan akun DT?" : "Edit data akun DT"}
			description={`${account.name} · ${account.nim ?? "Tanpa NIM"}`}
			busy={pending}
			onClose={onClose}
		>
			<form
				className="space-y-4"
				onSubmit={async (e) => {
					e.preventDefault();
					if (submitting.current) return;
					submitting.current = true;
					setPending(true);
					try {
						const version = {
							userId: account.userId,
							expectedUpdatedAt,
						};
						if (archive) {
							await trpcClient.dt.adminArchiveAccount.mutate(version);
						} else {
							await trpcClient.dt.adminUpdateAccount.mutate({
								...version,
								name: name.trim(),
								email: email.trim(),
								buildingId:
									canEditBuilding && buildingId ? buildingId : undefined,
								isActive,
							});
						}
						await Promise.all([
							queryClient.invalidateQueries({
								queryKey: trpc.dt.adminListAccounts.pathKey(),
							}),
							queryClient.invalidateQueries({
								queryKey: trpc.dt.pathKey(),
							}),
						]);
						onSuccess();
					} catch (failure) {
						toast.error(queryErrorMessage(failure));
					} finally {
						submitting.current = false;
						setPending(false);
					}
				}}
			>
				{archive ? (
					<div className="rounded-xl border border-border bg-muted/40 p-4 text-body">
						<p>
							Akun DT ini akan dinonaktifkan dan semua sesi aktif akan dicabut.
						</p>
						<p className="mt-2">
							Riwayat keanggotaan, gedung, kepanitiaan, dan absensi tetap
							tersimpan. Anda dapat mengaktifkannya kembali lewat Edit data akun
							DT.
						</p>
					</div>
				) : (
					<>
						<div className="space-y-2">
							<Label htmlFor="dt-edit-name">Nama lengkap</Label>
							<Input
								id="dt-edit-name"
								required
								maxLength={200}
								value={name}
								disabled={pending}
								onChange={(e) => setName(e.target.value)}
							/>
						</div>
						<div className="space-y-2">
							<Label htmlFor="dt-edit-email">Email</Label>
							<Input
								id="dt-edit-email"
								type="email"
								required
								value={email}
								disabled={pending}
								onChange={(e) => setEmail(e.target.value)}
							/>
						</div>
						{canEditBuilding && (
							<div className="space-y-2">
								<Label htmlFor="dt-edit-building">Gedung tugas</Label>
								<Select
									id="dt-edit-building"
									required
									disabled={pending}
									value={buildingId}
									onChange={(e) => setBuildingId(e.target.value)}
								>
									<option value="">Pilih gedung</option>
									{buildings.map((b) => (
										<option key={b.id} value={b.id}>
											{b.name}
										</option>
									))}
								</Select>
							</div>
						)}
						<div className="flex items-center gap-3">
							<Checkbox
								id="dt-edit-active"
								checked={isActive}
								disabled={pending}
								onCheckedChange={setActive}
							/>
							<Label htmlFor="dt-edit-active">Aktifkan akun</Label>
						</div>
					</>
				)}
				<Button
					type="submit"
					variant={archive ? "danger" : "primary"}
					loading={pending}
					disabled={pending}
					fullWidth
				>
					{archive ? "Nonaktifkan akun DT" : "Simpan perubahan"}
				</Button>
			</form>
		</AccountModal>
	);
}

function DtPasswordResetDialog({
	account,
	temporaryPassword,
	onIssued,
	onClose,
}: {
	account: DtAdminAccount;
	temporaryPassword: string | null;
	onIssued: (password: string) => void;
	onClose: () => void;
}) {
	const [pending, setPending] = useState(false);
	const [copied, setCopied] = useState(false);

	return (
		<AccountModal
			title="Reset password akun DT"
			description={`${account.name} · ${account.nim ?? "Tanpa NIM"}`}
			busy={pending}
			onClose={onClose}
		>
			{temporaryPassword ? (
				<div className="space-y-4">
					<p className="text-body text-muted-foreground">
						Bagikan password sementara ini secara privat kepada anggota DT.
						Password hanya tampil sekali.
					</p>
					<div className="flex items-center gap-2">
						<Input
							readOnly
							value={temporaryPassword}
							className="font-mono"
							autoComplete="off"
							spellCheck={false}
						/>
						<Button
							type="button"
							variant="outline"
							leftIcon={
								copied ? (
									<Check size={16} aria-hidden="true" />
								) : (
									<Copy size={16} aria-hidden="true" />
								)
							}
							onClick={async () => {
								try {
									await navigator.clipboard.writeText(temporaryPassword);
									setCopied(true);
								} catch {
									setCopied(false);
								}
							}}
						>
							{copied ? "Tersalin" : "Salin"}
						</Button>
					</div>
					<Button fullWidth onClick={onClose}>
						Selesai
					</Button>
				</div>
			) : (
				<div className="space-y-4">
					<p className="text-body text-muted-foreground">
						Reset password akan mengakhiri seluruh sesi login aktif akun DT ini
						dan mewajibkan ganti password saat login berikutnya.
					</p>
					<div className="flex justify-end gap-2">
						<Button
							type="button"
							variant="outline"
							disabled={pending}
							onClick={onClose}
						>
							Batal
						</Button>
						<Button
							type="button"
							loading={pending}
							onClick={async () => {
								setPending(true);
								try {
									const res = await trpcClient.dt.adminResetPassword.mutate({
										userId: account.userId,
									});
									await Promise.all([
										queryClient.invalidateQueries({
											queryKey: trpc.dt.adminListAccounts.pathKey(),
										}),
										queryClient.invalidateQueries({
											queryKey: trpc.dt.pathKey(),
										}),
									]);
									onIssued(res.temporaryPassword);
								} catch (failure) {
									toast.error(queryErrorMessage(failure));
								} finally {
									setPending(false);
								}
							}}
						>
							Reset password
						</Button>
					</div>
				</div>
			)}
		</AccountModal>
	);
}
