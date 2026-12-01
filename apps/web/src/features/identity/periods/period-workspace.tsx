"use client";

import { Checkbox } from "@resora/ui/components/checkbox";
import { Input } from "@resora/ui/components/input";
import { Label } from "@resora/ui/components/label";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ChevronLeft, ChevronRight, Search } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { IconAction } from "@/components/ui/icon-action";
import { queryErrorMessage } from "@/utils/request-error";
import { trpc } from "@/utils/trpc";
import AccountPeriodManager from "./account-period-manager";

export default function PeriodWorkspace() {
	const [periodId, setPeriodId] = useState("");
	const [selected, setSelected] = useState<string[]>([]);
	const [search, setSearch] = useState("");
	const [page, setPage] = useState(1);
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
	).filter((a) =>
		`${a.name} ${a.nim ?? ""}`
			.toLowerCase()
			.includes(search.trim().toLowerCase()),
	);
	const totalPages = Math.max(1, Math.ceil(filtered.length / 20));
	const currentPage = Math.min(page, totalPages);
	const visible = filtered.slice((currentPage - 1) * 20, currentPage * 20);
	return (
		<section className="resora-page resora-administration resora-admin-periods space-y-5">
			<header className="flex flex-wrap items-center justify-between gap-4">
				<div className="space-y-1">
					<h1 className="font-bold text-2xl tracking-tight">
						Periode menjabat
					</h1>
					<p className="hidden text-muted-foreground text-sm sm:block">
						Buat periode, pilih anggota, lalu tinjau penetapan sebelum
						menyimpan.
					</p>
				</div>
				<Link
					href="/admin/users"
					className="focus-ring inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 font-semibold text-foreground text-xs hover:border-border-control hover:bg-surface-subtle"
				>
					<ArrowLeft size={14} aria-hidden="true" />
					Kelola akun SR
				</Link>
			</header>
			<AccountPeriodManager
				selected={selected}
				onAssigned={() => setSelected([])}
				onPeriodChange={(id) => {
					setPeriodId(id);
					setSelected([]);
				}}
			>
				<Card>
					<CardContent className="space-y-4">
						<div className="flex flex-wrap items-end justify-between gap-3">
							<div className="w-full space-y-1.5 sm:max-w-sm">
								<Label htmlFor="period-member-search" className="text-xs">
									2. Pilih anggota periode
								</Label>
								<div className="relative">
									<Search
										size={15}
										aria-hidden="true"
										className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
									/>
									<Input
										id="period-member-search"
										placeholder="Cari nama atau NIM…"
										className="pl-9"
										value={search}
										onChange={(e) => {
											setSearch(e.target.value);
											setPage(1);
										}}
									/>
								</div>
							</div>
							<div className="flex flex-wrap gap-2">
								<Button
									variant="outline"
									disabled={
										!periodId || !visible.length || selected.length >= 200
									}
									onClick={() =>
										setSelected((current) =>
											[
												...new Set([
													...current,
													...visible
														.filter(
															(a) => !a.periods.some((p) => p.id === periodId),
														)
														.map((a) => a.userId),
												]),
											].slice(0, 200),
										)
									}
								>
									Pilih halaman ini
								</Button>
								<Button
									variant="ghost"
									disabled={!selected.length}
									onClick={() => setSelected([])}
								>
									Hapus pilihan ({selected.length})
								</Button>
							</div>
						</div>
						<p className="text-muted-foreground text-sm">
							Anggota yang melanjutkan SR tetap memakai akun yang sama. Riwayat
							periode sebelumnya tidak berubah. Maksimal 200 anggota per
							penetapan.
						</p>
						{accounts.isPending && <p role="status">Memuat anggota…</p>}
						{accounts.error && (
							<div role="alert">
								<p>{queryErrorMessage(accounts.error)}</p>
								<Button
									variant="outline"
									onClick={() => void accounts.refetch()}
								>
									Coba kembali
								</Button>
							</div>
						)}
						{!accounts.error && accounts.data && (
							<>
								{!filtered.length && (
									<p className="py-8 text-center text-muted-foreground">
										Tidak ada anggota yang sesuai pencarian.
									</p>
								)}
								<ul className="divide-y divide-border">
									{visible.map((a) => (
										<li key={a.userId} className="flex items-start gap-4 py-4">
											<Checkbox
												id={`member-${a.userId}`}
												className="mt-1 rounded"
												checked={selected.includes(a.userId)}
												disabled={
													!periodId ||
													a.periods.some((p) => p.id === periodId) ||
													(!selected.includes(a.userId) &&
														selected.length >= 200)
												}
												onCheckedChange={(checked) =>
													setSelected((current) =>
														checked
															? [...current, a.userId]
															: current.filter((id) => id !== a.userId),
													)
												}
											/>
											<label
												htmlFor={`member-${a.userId}`}
												className="flex flex-1 cursor-pointer flex-wrap justify-between gap-2 text-sm"
											>
												<span>
													<span className="block font-medium">{a.name}</span>
													<span className="text-muted-foreground">
														{a.nim} · {a.department ?? a.departmentCode}
														{!a.isActive && " · Diarsipkan manual"}
													</span>
												</span>
												<span className="text-muted-foreground">
													{a.periods.some((p) => p.id === periodId) && (
														<span className="block font-medium text-primary">
															Sudah ditetapkan
														</span>
													)}
													{a.periods.length
														? a.periods.map((p) => p.name).join(", ")
														: "Belum ada periode"}
												</span>
											</label>
										</li>
									))}
								</ul>
								<div className="flex items-center justify-between gap-3 border-border border-t pt-3 text-xs">
									<span className="text-muted-foreground tabular-nums">
										{filtered.length} anggota · Halaman {currentPage} dari{" "}
										{totalPages}
									</span>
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
											disabled={currentPage * 20 >= filtered.length}
											icon={<ChevronRight size={16} aria-hidden="true" />}
											onClick={() => setPage(currentPage + 1)}
										/>
									</div>
								</div>
							</>
						)}
					</CardContent>
				</Card>
			</AccountPeriodManager>
		</section>
	);
}
