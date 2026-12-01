"use client";

import { Input } from "@resora/ui/components/input";
import { Label } from "@resora/ui/components/label";
import { Select } from "@resora/ui/components/select";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { trpc } from "@/utils/trpc";
import { formatViolationDate, violationError } from "./violations-ui";

export function ViolationsList({
	view = "ACTIVE",
	canFilterBuilding = false,
	canCreate = false,
}: {
	view?: "ACTIVE" | "DELETED";
	canFilterBuilding?: boolean;
	canCreate?: boolean;
}) {
	const [query, setQuery] = useState("");
	const [buildingId, setBuildingId] = useState("");
	const [dateFrom, setDateFrom] = useState("");
	const [dateTo, setDateTo] = useState("");
	const [offset, setOffset] = useState(0);
	const buildings = useQuery({
		...trpc.violations.activeBuildings.queryOptions({}),
		enabled: canFilterBuilding,
		retry: false,
	});
	const list = useQuery({
		...trpc.violations.list.queryOptions({
			view,
			limit: 20,
			offset,
			...(view === "ACTIVE" && query.trim() ? { query: query.trim() } : {}),
			...(view === "ACTIVE" && buildingId ? { buildingId } : {}),
			...(view === "ACTIVE" && dateFrom ? { dateFrom } : {}),
			...(view === "ACTIVE" && dateTo ? { dateTo } : {}),
		}),
		retry: false,
		meta: { errorHandledLocally: true },
	});
	const rows = list.data?.items ?? [];

	return (
		<section className="resora-page space-y-6">
			<header className="flex flex-wrap items-start justify-between gap-4">
				<div className="space-y-2">
					<p className="font-semibold text-primary text-xs uppercase tracking-[0.14em]">
						Asrama · Senior Resident
					</p>
					<h1 className="font-bold text-2xl tracking-tight">
						{view === "DELETED"
							? "Riwayat hapus laporan"
							: "Data laporan pelanggaran"}
					</h1>
					<p className="max-w-2xl text-muted-foreground text-sm">
						{view === "DELETED"
							? "Arsip laporan yang dihapus sesuai akses akun Anda."
							: "Cari dan pantau laporan pelanggaran lintas gedung asrama."}
					</p>
				</div>
				{view === "ACTIVE" && canCreate && (
					<Link
						href="/violations/new"
						className="inline-flex min-h-11 items-center rounded-lg bg-primary px-4 font-semibold text-primary-foreground text-sm hover:bg-primary-hover"
					>
						Buat laporan
					</Link>
				)}
			</header>

			<nav aria-label="Bagian pelanggaran" className="flex flex-wrap gap-2">
				<Link
					className={`inline-flex min-h-10 items-center rounded-lg border px-4 font-semibold text-sm ${view === "ACTIVE" ? "border-primary bg-primary-soft text-primary" : "border-border bg-surface text-muted-foreground hover:text-foreground"}`}
					href="/violations"
				>
					Laporan aktif
				</Link>
				<Link
					className={`inline-flex min-h-10 items-center rounded-lg border px-4 font-semibold text-sm ${view === "DELETED" ? "border-primary bg-primary-soft text-primary" : "border-border bg-surface text-muted-foreground hover:text-foreground"}`}
					href="/violations/history"
				>
					Riwayat hapus
				</Link>
				<Link
					className="inline-flex min-h-10 items-center rounded-lg border border-border bg-surface px-4 font-semibold text-muted-foreground text-sm hover:text-foreground"
					href="/violations/dashboard"
				>
					Dashboard rekap
				</Link>
			</nav>

			<Card className="resora-panel">
				<CardContent className="space-y-5 p-4 sm:p-6">
					{view === "ACTIVE" && (
						<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
							<div className="space-y-2 sm:col-span-2">
								<Label htmlFor="violation-search">
									Cari nama atau NIM mahasiswa
								</Label>
								<Input
									id="violation-search"
									type="search"
									maxLength={160}
									value={query}
									onChange={(event) => {
										setQuery(event.target.value);
										setOffset(0);
									}}
									placeholder="Masukkan nama atau NIM"
								/>
							</div>
							{canFilterBuilding && (
								<div className="space-y-2">
									<Label htmlFor="violation-building">Gedung asrama</Label>
									<Select
										id="violation-building"
										value={buildingId}
										onChange={(event) => {
											setBuildingId(event.target.value);
											setOffset(0);
										}}
									>
										<option value="">Semua gedung</option>
										{buildings.data?.map((building) => (
											<option key={building.id} value={building.id}>
												{building.name}
											</option>
										))}
									</Select>
								</div>
							)}
							<div className="grid grid-cols-2 gap-3">
								<div className="space-y-2">
									<Label htmlFor="violation-from">Dari tanggal</Label>
									<Input
										id="violation-from"
										type="date"
										value={dateFrom}
										onChange={(event) => {
											setDateFrom(event.target.value);
											setOffset(0);
										}}
									/>
								</div>
								<div className="space-y-2">
									<Label htmlFor="violation-to">Sampai tanggal</Label>
									<Input
										id="violation-to"
										type="date"
										value={dateTo}
										onChange={(event) => {
											setDateTo(event.target.value);
											setOffset(0);
										}}
									/>
								</div>
							</div>
						</div>
					)}

					<div className="flex flex-wrap items-center justify-between gap-3 border-border border-b pb-3">
						<p className="text-muted-foreground text-sm">
							{list.data
								? `${list.data.total} laporan ditemukan`
								: "Daftar laporan"}
						</p>
						{view === "ACTIVE" && (
							<Button
								variant="outline"
								size="sm"
								onClick={() => {
									setQuery("");
									setBuildingId("");
									setDateFrom("");
									setDateTo("");
									setOffset(0);
								}}
							>
								Reset filter
							</Button>
						)}
					</div>

					{list.isPending ? (
						<p role="status" className="py-8 text-center text-muted-foreground">
							Memuat laporan…
						</p>
					) : list.isError ? (
						<div role="alert" className="space-y-3 py-5">
							<p>{violationError(list.error)}</p>
							<Button variant="outline" onClick={() => void list.refetch()}>
								Coba lagi
							</Button>
						</div>
					) : rows.length === 0 ? (
						<div className="rounded-xl border border-border border-dashed px-5 py-12 text-center">
							<p className="font-semibold">
								{view === "DELETED"
									? "Belum ada riwayat hapus."
									: "Belum ada laporan yang sesuai."}
							</p>
							<p className="mt-1 text-muted-foreground text-sm">
								Coba ubah filter atau buat laporan baru.
							</p>
						</div>
					) : (
						<div className="grid gap-3">
							{rows.map((row) => (
								<article
									key={row.id}
									className="grid gap-3 rounded-xl border border-border bg-background p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"
								>
									<div className="min-w-0 space-y-1.5">
										<div className="flex flex-wrap items-center gap-2">
											<span className="font-bold text-primary">
												{row.publicCode}
											</span>
											<span
												className={`rounded-full px-2.5 py-1 font-semibold text-xs ${row.deletedAt ? "bg-muted text-muted-foreground" : "bg-success/10 text-success"}`}
											>
												{row.deletedAt ? "Dihapus" : "Aktif"}
											</span>
										</div>
										<p className="break-words font-semibold">
											{row.studentName ?? "Data laporan disamarkan"}
											{row.studentNim ? (
												<span className="ml-2 font-normal text-muted-foreground">
													· {row.studentNim}
												</span>
											) : null}
										</p>
										<p className="text-muted-foreground text-sm">
											{row.recordedBuildingName} ·{" "}
											{row.incidentDate
												? formatViolationDate(row.incidentDate)
												: "Tanggal disamarkan"}
										</p>
										{row.description && (
											<p className="line-clamp-2 whitespace-pre-wrap text-muted-foreground text-sm">
												{row.description}
											</p>
										)}
									</div>
									<Link
										href={`/violations/${row.id}`}
										className="inline-flex min-h-10 items-center justify-center rounded-lg border border-border px-4 font-semibold text-sm hover:bg-muted"
									>
										Lihat detail
									</Link>
								</article>
							))}
						</div>
					)}

					{list.data && list.data.total > list.data.limit && (
						<nav
							aria-label="Halaman laporan"
							className="flex items-center justify-between gap-3 border-border border-t pt-4"
						>
							<Button
								variant="outline"
								disabled={offset === 0 || list.isFetching}
								onClick={() =>
									setOffset(Math.max(0, offset - (list.data?.limit ?? 20)))
								}
							>
								Sebelumnya
							</Button>
							<span className="text-muted-foreground text-sm">
								{Math.floor(offset / list.data.limit) + 1} /{" "}
								{Math.max(1, Math.ceil(list.data.total / list.data.limit))}
							</span>
							<Button
								variant="outline"
								disabled={
									offset + list.data.limit >= list.data.total || list.isFetching
								}
								onClick={() => setOffset(offset + (list.data?.limit ?? 20))}
							>
								Berikutnya
							</Button>
						</nav>
					)}
				</CardContent>
			</Card>
		</section>
	);
}
