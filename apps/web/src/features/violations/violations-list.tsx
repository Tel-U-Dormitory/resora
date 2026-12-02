"use client";

import { Input } from "@resora/ui/components/input";
import { Label } from "@resora/ui/components/label";
import { Select } from "@resora/ui/components/select";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Plus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { trpc } from "@/utils/trpc";
import {
	formatViolationDate,
	VIOLATION_TYPE_LABELS,
	VIOLATION_TYPES,
	type ViolationType,
	violationError,
	violationTypeLabel,
} from "./violations-ui";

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
	const [violationType, setViolationType] = useState<ViolationType | "">("");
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
			...(view === "ACTIVE" && violationType ? { violationType } : {}),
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
						className="focus-ring inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-4 font-semibold text-sm text-white hover:bg-primary-hover hover:text-white sm:min-h-9 sm:rounded-lg"
					>
						<Plus size={16} aria-hidden="true" />
						Buat laporan
					</Link>
				)}
			</header>

			<nav
				aria-label="Bagian pelanggaran"
				className="grid w-full grid-cols-3 gap-1 rounded-xl bg-surface-subtle p-1 sm:inline-flex sm:w-auto"
			>
				<Link
					className={`focus-ring inline-flex min-h-10 items-center justify-center rounded-lg px-2.5 text-center font-semibold text-xs transition-colors sm:min-h-9 sm:px-4 sm:text-sm ${view === "ACTIVE" ? "bg-surface text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground"}`}
					href="/violations"
				>
					Laporan aktif
				</Link>
				<Link
					className={`focus-ring inline-flex min-h-10 items-center justify-center rounded-lg px-2.5 text-center font-semibold text-xs transition-colors sm:min-h-9 sm:px-4 sm:text-sm ${view === "DELETED" ? "bg-surface text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground"}`}
					href="/violations/history"
				>
					Riwayat hapus
				</Link>
				<Link
					className="focus-ring inline-flex min-h-10 items-center justify-center rounded-lg px-2.5 text-center font-semibold text-muted-foreground text-xs transition-colors hover:text-foreground sm:min-h-9 sm:px-4 sm:text-sm"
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
							<div className="space-y-2">
								<Label htmlFor="violation-type-filter">Jenis pelanggaran</Label>
								<Select
									id="violation-type-filter"
									value={violationType}
									onChange={(event) => {
										setViolationType(event.target.value as ViolationType | "");
										setOffset(0);
									}}
								>
									<option value="">Semua jenis</option>
									{VIOLATION_TYPES.map((type) => (
										<option key={type} value={type}>
											{VIOLATION_TYPE_LABELS[type]}
										</option>
									))}
								</Select>
							</div>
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
						<div className="divide-y divide-border">
							{rows.map((row) => (
								<article
									key={row.id}
									className="grid gap-3 py-4 first:pt-0 last:pb-0 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"
								>
									<div className="min-w-0 space-y-1.5">
										<div className="flex flex-wrap items-center gap-2">
											<span className="font-bold text-link">
												{row.publicCode}
											</span>
											<span
												className={`inline-flex items-center rounded-md px-2.5 py-0.5 font-semibold text-xs ${row.deletedAt ? "bg-surface-subtle text-muted-foreground" : "bg-success-tint text-success"}`}
											>
												{row.deletedAt ? "Dihapus" : "Aktif"}
											</span>
										</div>
										<p className="break-words font-semibold text-foreground">
											{row.studentName ?? "Data laporan disamarkan"}
											{row.studentNim ? (
												<span className="ml-2 font-normal text-muted-foreground">
													· {row.studentNim}
												</span>
											) : null}
										</p>
										{row.violationType && (
											<p className="flex flex-wrap items-center gap-2 text-sm">
												<span className="rounded-md bg-surface-subtle px-2 py-0.5 font-semibold text-foreground text-xs">
													{violationTypeLabel(row.violationType)}
												</span>
												{row.offenderCode && (
													<span className="text-muted-foreground text-xs">
														{row.offenderCode} · {row.offenderReportCount ?? 1}{" "}
														kali tercatat
													</span>
												)}
											</p>
										)}
										<p className="text-muted-foreground text-sm">
											{row.recordedBuildingName} ·{" "}
											{row.incidentDate
												? formatViolationDate(row.incidentDate)
												: "Tanggal disamarkan"}
										</p>
										{row.deletedAt ? (
											<p className="rounded-lg bg-surface-subtle px-3 py-2 text-muted-foreground text-sm">
												Laporan {row.publicCode} dihapus oleh{" "}
												{row.deletedByName ?? "pelapor"} karena{" "}
												{row.deleteReason ?? "-"}.
											</p>
										) : (
											row.description && (
												<p className="line-clamp-2 whitespace-pre-wrap text-muted-foreground text-sm">
													{row.description}
												</p>
											)
										)}
									</div>
									<Link
										href={`/violations/${row.id}`}
										className="focus-ring inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-border bg-surface px-4 font-semibold text-foreground text-xs transition-colors hover:border-border-control hover:bg-surface-subtle sm:min-h-9 sm:rounded-lg"
									>
										Lihat detail
										<ArrowRight size={14} aria-hidden="true" />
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
