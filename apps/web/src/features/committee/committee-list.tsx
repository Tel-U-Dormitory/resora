"use client";

import { Input } from "@resora/ui/components/input";
import { Label } from "@resora/ui/components/label";
import { useQuery } from "@tanstack/react-query";
import {
	ArrowUpRight,
	ChevronLeft,
	ChevronRight,
	Plus,
	Search,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { IconAction } from "@/components/ui/icon-action";
import { trpc, trpcClient } from "@/utils/trpc";
import { CommitteeDialog, CommitteeFields } from "./committee-dialog";
import { committeeError } from "./committee-ui";

export default function CommitteeList() {
	const [search, setSearch] = useState("");
	const [page, setPage] = useState(0);
	const [creating, setCreating] = useState(false);
	const query = useQuery({
		...trpc.committee.list.queryOptions({
			search,
			limit: 20,
			offset: page * 20,
		}),
		meta: { errorHandledLocally: true },
	});
	const data = query.data;
	useEffect(() => {
		if (data && page > Math.max(0, Math.ceil(data.total / 20) - 1)) {
			setPage(Math.max(0, Math.ceil(data.total / 20) - 1));
		}
	}, [data, page]);
	return (
		<section className="resora-page resora-committee resora-committee-list space-y-5">
			<div className="flex flex-wrap items-start justify-between gap-4">
				<div className="space-y-1">
					<h1 className="font-bold text-2xl tracking-tight">
						Kelola kepanitiaan
					</h1>
					<p className="hidden text-muted-foreground text-sm sm:block">
						Kelola divisi dinamis dan penugasan anggota Senior Resident.
					</p>
				</div>
				<Button
					leftIcon={<Plus size={16} aria-hidden="true" />}
					onClick={() => setCreating(true)}
				>
					Tambah kepanitiaan
				</Button>
			</div>
			<Card>
				<CardContent className="space-y-4">
					<div className="max-w-lg space-y-1.5">
						<Label htmlFor="committee-search" className="text-xs">
							Cari nama kepanitiaan
						</Label>
						<div className="relative">
							<Search
								size={15}
								aria-hidden="true"
								className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
							/>
							<Input
								id="committee-search"
								type="search"
								maxLength={150}
								placeholder="Cari kepanitiaan…"
								className="pl-9"
								value={search}
								onChange={(event) => {
									setSearch(event.target.value);
									setPage(0);
								}}
							/>
						</div>
					</div>
					{query.fetchStatus === "paused" && (
						<p role="status">
							Koneksi terputus. Sambungkan internet untuk memperbarui daftar
							kepanitiaan.
						</p>
					)}
					{query.isPending ? (
						<p role="status">Memuat kepanitiaan…</p>
					) : query.isError ? (
						<div role="alert" className="space-y-3">
							<p>{committeeError(query.error)}</p>
							<Button variant="outline" onClick={() => void query.refetch()}>
								Coba kembali
							</Button>
						</div>
					) : (
						data && (
							<>
								<p className="text-muted-foreground text-xs tabular-nums">
									{data.total} kepanitiaan ditemukan.
								</p>
								{!data.committees.length ? (
									<EmptyState
										variant="folder"
										title="Belum ada kepanitiaan yang sesuai."
										description={
											search
												? "Ubah kata pencarian atau hapus pencarian untuk melihat semua kepanitiaan."
												: "Mulai buat kepanitiaan untuk mengatur divisi dan anggota Senior Resident."
										}
										action={
											search ? (
												<Button variant="outline" onClick={() => setSearch("")}>
													Hapus pencarian
												</Button>
											) : (
												<Button
													leftIcon={<Plus size={16} aria-hidden="true" />}
													onClick={() => setCreating(true)}
												>
													Tambah kepanitiaan
												</Button>
											)
										}
									/>
								) : (
									<ul className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
										{data.committees.map((row) => (
											<li
												key={row.id}
												className="flex min-w-0 flex-col justify-between gap-3 rounded-xl border border-border bg-surface p-4 transition-colors hover:border-border-control"
											>
												<div className="space-y-1.5">
													<div className="flex items-start justify-between gap-2">
														<h2 className="min-w-0 truncate font-semibold text-base">
															<Link
																href={`/committees/${row.id}`}
																className="focus-ring rounded-md hover:text-primary"
															>
																{row.name}
															</Link>
														</h2>
														<IconAction
															size="sm"
															href={`/committees/${row.id}`}
															label={`Lihat dan kelola ${row.name}`}
															tooltip="Kelola kepanitiaan"
															icon={
																<ArrowUpRight size={16} aria-hidden="true" />
															}
														/>
													</div>
													<p className="line-clamp-2 whitespace-pre-wrap break-words text-muted-foreground text-xs leading-relaxed">
														{row.description || "Belum ada deskripsi."}
													</p>
												</div>
												<p className="border-border border-t pt-2.5 text-muted-foreground text-xs tabular-nums">
													{row.divisionCount} divisi · {row.memberCount} anggota
												</p>
											</li>
										))}
									</ul>
								)}
								{data.total > 20 && (
									<nav
										aria-label="Halaman kepanitiaan"
										className="flex flex-wrap items-center justify-between gap-3 border-border border-t pt-3"
									>
										<span className="text-muted-foreground text-xs tabular-nums">
											Halaman {page + 1} dari{" "}
											{Math.max(1, Math.ceil(data.total / 20))}
										</span>
										<div className="flex items-center gap-1">
											<IconAction
												size="sm"
												label="Halaman sebelumnya"
												tooltip="Sebelumnya"
												disabled={page === 0 || query.isFetching}
												icon={<ChevronLeft size={16} aria-hidden="true" />}
												onClick={() => setPage(page - 1)}
											/>
											<IconAction
												size="sm"
												label="Halaman berikutnya"
												tooltip="Berikutnya"
												disabled={
													(page + 1) * 20 >= data.total || query.isFetching
												}
												icon={<ChevronRight size={16} aria-hidden="true" />}
												onClick={() => setPage(page + 1)}
											/>
										</div>
									</nav>
								)}
							</>
						)
					)}
				</CardContent>
			</Card>
			{creating && (
				<CommitteeDialog
					title="Tambah kepanitiaan"
					description="Buat kepanitiaan, lalu tambahkan divisi dan anggota."
					onClose={() => setCreating(false)}
					onSubmit={(fields) =>
						trpcClient.committee.create.mutate({
							name: String(fields.get("name") ?? "").trim(),
							description: String(fields.get("description") ?? "").trim(),
						})
					}
				>
					<CommitteeFields />
				</CommitteeDialog>
			)}
		</section>
	);
}
