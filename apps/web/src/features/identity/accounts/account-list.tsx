"use client";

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
	UserCog,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { IconAction } from "@/components/ui/icon-action";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { queryErrorMessage } from "@/utils/request-error";
import { queryClient, trpc } from "@/utils/trpc";
import AccountActions from "./account-actions";
import AccountDtPanel from "./account-dt-panel";

import {
	accountStatus,
	accountStatusLabels,
	jakartaToday,
} from "./account-status";

export default function AccountList() {
	const [accountTab, setAccountTab] = useState<"sr" | "dt">("sr");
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

	return (
		<section className="resora-page resora-admin-accounts space-y-5">
			<div className="flex flex-wrap items-start justify-between gap-4">
				<div className="space-y-1">
					<h1 className="font-bold text-2xl tracking-tight">Kelola akun</h1>
					<p className="hidden text-muted-foreground text-sm sm:block">
						Kelola identitas, akses, dan keamanan akun Senior Resident dan Dorm
						Team.
					</p>
				</div>
				{accountTab === "sr" ? (
					<Link
						href="/admin/users/new"
						className="focus-ring inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 font-semibold text-sm text-white hover:bg-primary-hover hover:text-white sm:h-9 sm:w-auto sm:rounded-lg"
					>
						<Plus size={16} aria-hidden="true" /> Tambah akun
					</Link>
				) : (
					<Link
						href="/dt"
						className="focus-ring inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-border bg-surface px-4 font-semibold text-foreground text-sm hover:border-border-control hover:bg-surface-subtle sm:h-9 sm:w-auto sm:rounded-lg"
					>
						<UserCog size={16} aria-hidden="true" /> Kelola keanggotaan DT
					</Link>
				)}
			</div>

			<Tabs
				value={accountTab}
				onValueChange={(next) => setAccountTab(next as "sr" | "dt")}
			>
				<TabsList aria-label="Kategori akun dikelola">
					<TabsTrigger value="sr">Akun SR</TabsTrigger>
					<TabsTrigger value="dt">Akun DT</TabsTrigger>
				</TabsList>
			</Tabs>

			{accountTab === "dt" ? (
				<AccountDtPanel />
			) : (
				<>
					<Card>
						<CardContent className="p-3.5 sm:p-4">
							<form
								method="get"
								className="flex flex-wrap items-end gap-3"
								onSubmit={(event) => {
									event.preventDefault();
									setPage(1);
								}}
							>
								<div className="min-w-52 flex-1 space-y-1.5">
									<Label htmlFor="account-search" className="text-xs">
										Nama atau NIM
									</Label>
									<div className="relative">
										<Search
											size={15}
											aria-hidden="true"
											className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
										/>
										<Input
											id="account-search"
											type="search"
											value={search}
											maxLength={100}
											className="pl-9"
											onChange={(event) => {
												setSearch(event.target.value);
												setPage(1);
											}}
											placeholder="Cari akun SR…"
										/>
									</div>
								</div>
								<div className="w-full space-y-1.5 sm:w-44">
									<Label htmlFor="account-department" className="text-xs">
										Departemen
									</Label>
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
								<div className="w-full space-y-1.5 sm:w-44">
									<Label htmlFor="account-status" className="text-xs">
										Status
									</Label>
									<Select
										id="account-status"
										value={status}
										onChange={(event) => {
											setStatus(event.target.value);
											setPage(1);
										}}
									>
										<option value="">Semua status</option>
										<option value="active">Aktif</option>
										<option value="inactive">Diarsipkan manual</option>
										<option value="archived">Diarsipkan / Purna</option>
										<option value="scheduled">Belum mulai</option>
										<option value="unassigned">Belum ada periode</option>
									</Select>
								</div>
								<div className="flex items-center gap-1">
									{hasFilters && (
										<IconAction
											label="Hapus filter akun SR"
											tooltip="Reset filter"
											icon={<RotateCcw size={15} aria-hidden="true" />}
											onClick={() => {
												setSearch("");
												setDepartmentCode("");
												setStatus("");
												setPage(1);
											}}
										/>
									)}
									<IconAction
										label="Perbarui data akun SR"
										tooltip="Perbarui data"
										loading={accounts.isFetching}
										icon={<RefreshCw size={15} aria-hidden="true" />}
										onClick={() => {
											void accounts.refetch();
											void references.refetch();
											void queryClient.invalidateQueries({
												queryKey: trpc.identity.listPeriods.pathKey(),
											});
										}}
									/>
								</div>
							</form>
							{references.error && (
								<p role="alert" className="mt-3 text-destructive text-sm">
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
						</CardContent>
					</Card>
					{accounts.fetchStatus === "paused" && (
						<p role="status">
							Koneksi terputus. Data akun yang sudah dimuat bisa belum terbaru.
						</p>
					)}
					{accounts.isPending && (
						<p role="status" className="text-muted-foreground text-sm">
							Memuat akun SR…
						</p>
					)}
					{accounts.error && (
						<Card>
							<CardContent className="space-y-4">
								<p role="alert" className="text-destructive text-sm">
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
							<Card>
								<CardContent className="min-w-0">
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
															className="focus-ring inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-primary px-4 py-2 font-semibold text-primary-foreground text-xs hover:bg-primary-hover"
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
															className="space-y-2.5 rounded-xl border border-border bg-surface p-3.5"
														>
															<div className="flex items-start justify-between gap-2">
																<div className="min-w-0 flex-1">
																	<p className="truncate font-bold text-foreground text-sm">
																		{account.name}
																	</p>
																	<p className="truncate text-muted-foreground text-xs tabular-nums">
																		NIM: {account.nim ?? "—"}
																	</p>
																</div>
																<span
																	className={`shrink-0 whitespace-nowrap rounded-full px-2.5 py-0.5 font-semibold text-xs ${accountStatus(account, today) === "active" ? "bg-success/10 text-success" : "bg-muted text-muted-foreground"}`}
																>
																	{
																		accountStatusLabels[
																			accountStatus(account, today)
																		]
																	}
																</span>
															</div>
															<p className="truncate text-muted-foreground text-xs">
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
															<details className="group border-border border-t pt-2 text-xs">
																<summary className="focus-ring flex w-full cursor-pointer list-none items-center justify-between rounded-md py-1 font-medium text-primary">
																	<span>Detail akun</span>
																	<ChevronLeft
																		size={15}
																		aria-hidden="true"
																		className="shrink-0 transition-transform duration-150 group-open:-rotate-90"
																	/>
																</summary>
																<dl className="mt-2 grid grid-cols-2 gap-2 text-xs">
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
												<table className="resora-account-table hidden w-full text-left text-sm md:table">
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
																			<span className="ml-2 rounded-full bg-primary-soft px-2 py-1 font-semibold text-primary-soft-foreground text-xs">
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
																		<dl className="space-y-2 py-2 text-sm">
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
																					<dt className="text-muted-foreground text-xs">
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
																					<span className="block text-muted-foreground text-xs">
																						{period.startsOn} – {period.endsOn}
																					</span>
																				</p>
																			))
																		: "Belum ditetapkan"}
																</td>
																<td data-label="Status" className="px-3 py-4">
																	<span
																		className={`whitespace-nowrap rounded-full px-2.5 py-1 font-semibold text-xs ${accountStatus(account, today) === "active" ? "bg-success/10 text-success" : "bg-muted text-muted-foreground"}`}
																	>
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
								</CardContent>
							</Card>
							<div className="flex flex-wrap items-center justify-between gap-3">
								<p className="text-muted-foreground text-xs tabular-nums">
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
		</section>
	);
}
