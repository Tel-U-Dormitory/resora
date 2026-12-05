"use client";

import { Input } from "@resora/ui/components/input";
import { Label } from "@resora/ui/components/label";
import { useQuery } from "@tanstack/react-query";
import {
	ChevronLeft,
	ChevronRight,
	Plus,
	Search,
	UsersRound,
} from "lucide-react";
import type { Route } from "next";
import { useEffect, useState } from "react";
import { EmptyState } from "@/components/empty-state";
import {
	ListGroup,
	ListRow,
	ListSkeleton,
	SectionLabel,
} from "@/components/native/list";
import { Fab, Page } from "@/components/native/page";
import { Button } from "@/components/ui/button";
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
		<Page
			title="Kelola kepanitiaan"
			subtitle="Divisi dinamis dan penugasan anggota Senior Resident"
			className="resora-committee resora-committee-list"
			fab={
				<Fab
					icon={<Plus aria-hidden="true" />}
					label="Tambah kepanitiaan"
					onClick={() => setCreating(true)}
				/>
			}
		>
			<div className="grid w-full min-w-0 grid-cols-[minmax(0,1fr)] gap-4">
				<div className="md:max-w-lg">
					<Label htmlFor="committee-search" className="sr-only">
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
							className="h-11 rounded-xl pl-9"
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
					<ListSkeleton rows={3} label="Memuat kepanitiaan…" />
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
							<SectionLabel>{data.total} kepanitiaan</SectionLabel>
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
								<ListGroup label="Daftar kepanitiaan">
									{data.committees.map((row) => (
										<ListRow
											key={row.id}
											href={`/committees/${row.id}` as Route}
											leading={<UsersRound />}
											tone="accent"
											title={row.name}
											supporting={`${row.divisionCount} divisi · ${row.memberCount} anggota`}
											chevron
										/>
									))}
								</ListGroup>
							)}
							{data.total > 20 && (
								<nav
									aria-label="Halaman kepanitiaan"
									className="flex flex-wrap items-center justify-between gap-3 border-border border-t pt-3"
								>
									<span className="font-normal text-caption text-muted-foreground tabular-nums">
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
			</div>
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
		</Page>
	);
}
