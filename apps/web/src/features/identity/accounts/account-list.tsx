"use client";

import { BottomSheet } from "@resora/ui/components/bottom-sheet";
import { Input } from "@resora/ui/components/input";
import { Label } from "@resora/ui/components/label";
import { Select } from "@resora/ui/components/select";
import { useQuery } from "@tanstack/react-query";
import {
	ChevronLeft,
	ChevronRight,
	Plus,
	RefreshCw,
	RotateCcw,
	Search,
	SlidersHorizontal,
	UserCog,
} from "lucide-react";
import Link from "next/link";
import { type ReactNode, useEffect, useState } from "react";
import { EmptyState } from "@/components/empty-state";
import { Segmented } from "@/components/native/list";
import { AppBarAction, Fab, Page } from "@/components/native/page";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { IconAction } from "@/components/ui/icon-action";
import { queryErrorMessage } from "@/utils/request-error";
import { queryClient, trpc } from "@/utils/trpc";
import AccountActions from "./account-actions";
import AccountDtPanel from "./account-dt-panel";

import {
	accountStatus,
	accountStatusLabels,
	jakartaToday,
} from "./account-status";

export default function AccountList({
	children,
}: {
	/** Extra admin sections rendered below the list (e.g. database backup). */
	children?: ReactNode;
} = {}) {
	const [accountTab, setAccountTab] = useState<"sr" | "dt">("sr");
	const [sheetOpen, setSheetOpen] = useState(false);
	const [search, setSearch] = useState("");
	const [departmentCode, setDepartmentCode] = useState("");
	const [status, setStatus] = useState("");
	const [page, setPage] = useState(1);
	const [today, setToday] = useState(jakartaToday);
	useEffect(() => {
		const timer = setInterval(() => setToday(jakartaToday()), 60_000);
		return () => clearInterval(timer);
	}, []);
	const references = useQuery({
		...trpc.identity.accountReferences.queryOptions(),
		staleTime: Number.POSITIVE_INFINITY,
		gcTime: Number.POSITIVE_INFINITY,
		refetchOnWindowFocus: false,
		refetchOnReconnect: false,
		retry: false,
		meta: { errorHandledLocally: true },
	});
	const accounts = useQuery({
		...trpc.identity.accountSnapshot.queryOptions(),
		staleTime: Number.POSITIVE_INFINITY,
		gcTime: Number.POSITIVE_INFINITY,
		refetchOnWindowFocus: false,
		refetchOnReconnect: false,
		retry: false,
		meta: { errorHandledLocally: true },
	});
	const filtered = (
		accounts.error ? [] : (accounts.data?.accounts ?? [])
	).filter(
		(account) =>
			(!search.trim() ||
				`${account.name} ${account.nim ?? ""}`
					.toLowerCase()
					.includes(search.trim().toLowerCase())) &&
			(!departmentCode || account.departmentCode === departmentCode) &&
			(!status || accountStatus(account, today) === status),
	);
	const total = filtered.length;
	const totalPages = Math.max(1, Math.ceil(total / 20));
	const currentPage = Math.min(page, totalPages);
	const visible = filtered.slice((currentPage - 1) * 20, currentPage * 20);
	const hasFilters = Boolean(search || departmentCode || status);

	const statusOptions = [
		["", "Semua"],
		["active", "Aktif"],
		["scheduled", "Belum mulai"],
		["unassigned", "Belum ada periode"],
		["inactive", "Diarsipkan manual"],
		["archived", "Diarsipkan / Purna"],
	] as const;
	const resetFilters = () => {
		setSearch("");
		setDepartmentCode("");
		setStatus("");
		setPage(1);
	};

	return (
		<Page
			title="Kelola akun"
			subtitle="Identitas, akses, dan keamanan akun Senior Resident dan Dorm Team"
			actions={
				accountTab === "sr" ? (
					<AppBarAction
						label="Perbarui data akun SR"
						icon={<RefreshCw aria-hidden="true" />}
						onClick={() => {
							void accounts.refetch();
							void references.refetch();
							void queryClient.invalidateQueries({
								queryKey: trpc.identity.listPeriods.pathKey(),
							});
						}}
					/>
				) : undefined
			}
			toolbar={
				<Segmented
					label="Kategori akun dikelola"
					value={accountTab}
					onChange={setAccountTab}
					options={[
						{ value: "sr", label: "Akun SR" },
						{ value: "dt", label: "Akun DT" },
					]}
				/>
			}
			fab={
				accountTab === "sr" ? (
					<Fab
						href="/admin/users/new"
						icon={<Plus aria-hidden="true" />}
						label="Tambah akun"
					/>
				) : (
					<Fab
						href="/dt"
						icon={<UserCog aria-hidden="true" />}
						label="Kelola keanggotaan DT"
					/>
				)
			}
		>
			{accountTab === "dt" ? (
				<AccountDtPanel />
			) : (
				<>
					<form
						method="get"
						className="flex flex-col gap-3"
						onSubmit={(event) => {
							event.preventDefault();
							setPage(1);
						}}
					>
						<div className="flex items-center gap-2">
							<div className="relative min-w-0 flex-1">
								<Search
									size={16}
									aria-hidden="true"
									className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
								/>
								<Input
									id="account-search"
									type="search"
									aria-label="Cari nama atau NIM akun SR"
									value={search}
									maxLength={100}
									className="h-11 rounded-xl pl-9"
									onChange={(event) => {
										setSearch(event.target.value);
										setPage(1);
									}}
									placeholder="Cari nama atau NIM…"
								/>
							</div>
							<button
								type="button"
								className="n-icon-btn relative size-11 rounded-xl border border-border bg-surface"
								aria-label={
									departmentCode
										? "Filter departemen, 1 aktif"
										: "Filter departemen"
								}
								onClick={() => setSheetOpen(true)}
							>
								<SlidersHorizontal aria-hidden="true" />
								{departmentCode && (
									<span
										aria-hidden="true"
										className="absolute -top-1 -right-1 flex size-5 items-center justify-center rounded-full bg-primary text-caption text-primary-foreground"
									>
										1
									</span>
								)}
							</button>
						</div>
						<fieldset className="n-chip-row border-0 p-0">
							<legend className="sr-only">Status akun</legend>
							{statusOptions.map(([value, label]) => (
								<button
									key={value || "all"}
									type="button"
									className="n-chip"
									aria-pressed={status === value}
									onClick={() => {
										setStatus(value);
										setPage(1);
									}}
								>
									{label}
								</button>
							))}
						</fieldset>
						{references.error && (
							<p role="alert" className="text-body text-destructive">
								Filter departemen belum tersedia.{" "}
								<button
									type="button"
									className="focus-ring rounded-md underline"
									onClick={() => references.refetch()}
								>
									Coba kembali
								</button>
							</p>
						)}
					</form>
					<BottomSheet
						open={sheetOpen}
						onOpenChange={setSheetOpen}
						title="Filter akun SR"
						footer={
							<div className="flex gap-2">
								{hasFilters && (
									<Button
										variant="outline"
										size="lg"
										className="flex-1"
										leftIcon={<RotateCcw className="size-4" />}
										onClick={() => {
											resetFilters();
											setSheetOpen(false);
										}}
									>
										Reset
									</Button>
								)}
								<Button
									size="lg"
									className="flex-1"
									onClick={() => setSheetOpen(false)}
								>
									Terapkan
								</Button>
							</div>
						}
					>
						<div className="space-y-1.5">
							<Label htmlFor="account-department">Departemen</Label>
							<Select
								id="account-department"
								value={departmentCode}
								onChange={(event) => {
									setDepartmentCode(event.target.value);
									setPage(1);
								}}
								disabled={!references.data}
							>
								<option value="">Semua departemen</option>
								{references.data?.departments.map((row) => (
									<option key={row.code} value={row.code}>
										{row.name}
									</option>
								))}
							</Select>
						</div>
					</BottomSheet>
					{accounts.fetchStatus === "paused" && (
						<p role="status">
							Koneksi terputus. Data akun yang sudah dimuat bisa belum terbaru.
						</p>
					)}
					{accounts.isPending && (
						<p role="status" className="text-body text-muted-foreground">
							Memuat akun SR…
						</p>
					)}
					{accounts.error && (
						<Card>
							<CardContent className="space-y-4">
								<p role="alert" className="text-body text-destructive">
									{queryErrorMessage(accounts.error)}
								</p>
								<Button
									variant="outline"
									disabled={accounts.isFetching}
									loading={accounts.isFetching}
									onClick={() => accounts.refetch()}
								>
									Coba kembali
								</Button>
							</CardContent>
						</Card>
					)}
					{!accounts.error && accounts.data && (
						<>
							<div className="min-w-0 md:rounded-2xl md:border md:border-border md:bg-surface md:p-4 md:shadow-[var(--elevation-card)]">
								<div className="min-w-0">
									<section
										aria-label="Daftar akun SR"
										// biome-ignore lint/a11y/noNoninteractiveTabindex: The desktop account table supports keyboard horizontal scrolling.
										tabIndex={0}
										className="focus-ring resora-admin-account-region overflow-x-auto rounded-xl"
									>
										{total === 0 ? (
											<EmptyState
												variant="folder"
												title="Tidak ada akun ditemukan"
												description="Tidak ada akun Senior Resident yang sesuai pencarian atau filter."
												action={
													search || departmentCode || status ? (
														<Button
															variant="outline"
															onClick={() => {
																setSearch("");
																setDepartmentCode("");
																setStatus("");
																setPage(1);
															}}
														>
															Hapus filter
														</Button>
													) : (
														<Link
															href="/admin/users/new"
															className="focus-ring inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-caption text-primary-foreground hover:bg-primary-hover"
														>
															<Plus size={15} aria-hidden="true" />
															Tambah akun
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
															className="space-y-2.5 rounded-2xl border border-border/80 bg-surface p-4 shadow-[var(--elevation-card)]"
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
																	className="n-status shrink-0"
																	data-tone={
																		accountStatus(account, today) === "active"
																			? "success"
																			: "neutral"
																	}
																>
																	<span
																		className="n-status-dot"
																		aria-hidden="true"
																	/>
																	{
																		accountStatusLabels[
																			accountStatus(account, today)
																		]
																	}
																</span>
															</div>
															<p className="truncate font-normal text-caption text-muted-foreground">
																{account.department ?? account.departmentCode} ·{" "}
																{account.building ??
																	account.buildingCode ??
																	"—"}{" "}
																·{" "}
																{account.periods?.length
																	? account.periods
																			.map((p) => p.name)
																			.join(", ")
																	: "Belum ditetapkan"}
															</p>
															<details className="group border-border border-t pt-2 font-normal text-caption">
																<summary className="focus-ring flex w-full cursor-pointer list-none items-center justify-between rounded-md py-1 font-medium text-primary">
																	<span>Detail akun</span>
																	<ChevronLeft
																		size={15}
																		aria-hidden="true"
																		className="shrink-0 transition-transform duration-150 group-open:-rotate-90"
																	/>
																</summary>
																<dl className="mt-2 grid grid-cols-2 gap-2 font-normal text-caption">
																	<div>
																		<dt className="text-muted-foreground">
																			Email
																		</dt>
																		<dd className="truncate font-medium">
																			{account.email}
																		</dd>
																	</div>
																	<div>
																		<dt className="text-muted-foreground">
																			Jabatan
																		</dt>
																		<dd className="truncate font-medium">
																			{account.position ?? account.positionCode}
																		</dd>
																	</div>
																</dl>
															</details>
															<div className="border-border border-t pt-2">
																<AccountActions account={account} />
															</div>
														</article>
													))}
												</div>
												<table className="resora-account-table hidden w-full text-left text-body md:table">
													<caption className="sr-only">
														Daftar akun Senior Resident
													</caption>
													<thead>
														<tr className="border-border border-b">
															{[
																"NIM",
																"Nama / Email",
																"Departemen",
																"Jabatan",
																"Gedung",
																"Periode",
																"Status",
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
																<td
																	data-label="NIM"
																	className="whitespace-nowrap px-3 py-4"
																>
																	{account.nim ?? "—"}
																</td>
																<td data-label="Nama" className="px-3 py-4">
																	<p className="font-medium">
																		{account.name}
																		{account.isSuperadmin && (
																			<span className="ml-2 rounded-full bg-primary-soft px-2 py-1 text-caption text-primary-soft-foreground">
																				SUPERADMIN
																			</span>
																		)}
																	</p>
																	<p className="hidden text-muted-foreground sm:block">
																		{account.email}
																	</p>
																	<details className="mt-1 sm:hidden">
																		<summary className="focus-ring w-fit cursor-pointer rounded-lg py-2 text-primary">
																			Detail akun
																		</summary>
																		<dl className="space-y-2 py-2 text-body">
																			{[
																				["Email", account.email],
																				[
																					"Departemen",
																					account.department ??
																						account.departmentCode,
																				],
																				[
																					"Jabatan",
																					account.position ??
																						account.positionCode,
																				],
																				[
																					"Gedung",
																					account.building ??
																						account.buildingCode ??
																						"—",
																				],
																			].map(([label, value]) => (
																				<div key={label}>
																					<dt className="font-normal text-caption text-muted-foreground">
																						{label}
																					</dt>
																					<dd>{value}</dd>
																				</div>
																			))}
																		</dl>
																	</details>
																</td>
																<td
																	data-label="Departemen"
																	className="px-3 py-4"
																>
																	{account.department ?? account.departmentCode}
																</td>
																<td data-label="Jabatan" className="px-3 py-4">
																	{account.position ?? account.positionCode}
																</td>
																<td
																	data-label="Gedung"
																	className="whitespace-nowrap px-3 py-4"
																>
																	{account.building ??
																		account.buildingCode ??
																		"—"}
																</td>
																<td data-label="Periode" className="px-3 py-4">
																	{account.periods?.length
																		? account.periods.map((period) => (
																				<p key={period.id}>
																					{period.name}
																					<span className="block font-normal text-caption text-muted-foreground">
																						{period.startsOn} – {period.endsOn}
																					</span>
																				</p>
																			))
																		: "Belum ditetapkan"}
																</td>
																<td data-label="Status" className="px-3 py-4">
																	<span
																		className="n-status shrink-0"
																		data-tone={
																			accountStatus(account, today) === "active"
																				? "success"
																				: "neutral"
																		}
																	>
																		<span
																			className="n-status-dot"
																			aria-hidden="true"
																		/>
																		{
																			accountStatusLabels[
																				accountStatus(account, today)
																			]
																		}
																	</span>
																</td>
																<td data-label="Tindakan" className="px-3 py-4">
																	<AccountActions account={account} />
																</td>
															</tr>
														))}
													</tbody>
												</table>
											</>
										)}
									</section>
								</div>
							</div>
							<div className="flex flex-wrap items-center justify-between gap-3">
								<p className="font-normal text-caption text-muted-foreground tabular-nums">
									{total} akun · Halaman {currentPage} dari {totalPages}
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
				</>
			)}
			{children}
		</Page>
	);
}
