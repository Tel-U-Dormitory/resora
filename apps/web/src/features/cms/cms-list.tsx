"use client";

import { Input } from "@resora/ui/components/input";
import { Label } from "@resora/ui/components/label";
import { Select } from "@resora/ui/components/select";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
	ChevronLeft,
	ChevronRight,
	Plus,
	RefreshCw,
	RotateCcw,
	Search,
	TriangleAlert,
} from "lucide-react";
import Link from "next/link";
import { useDeferredValue, useState } from "react";
import { toast } from "sonner";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { IconAction } from "@/components/ui/icon-action";
import { trpc, trpcClient } from "@/utils/trpc";
import {
	CMS_CATEGORIES,
	CMS_CATEGORY_LABELS,
	CMS_STATUSES,
	type CmsCategory,
	type CmsStatus,
	cmsErrorMessage,
	contentTypeLabel,
	formatWib,
	statusBadgeClass,
	statusLabel,
} from "./cms-ui";

const PAGE_SIZE = 20;
const primaryLink =
	"focus-ring inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2 font-semibold text-sm text-white hover:bg-primary-hover hover:text-white";

// "Jenis" folds section + category into one filter: PRESTASI or an article category.
type TypeFilter = "" | "PRESTASI" | CmsCategory;

export function StatusPill({ status }: { status: CmsStatus }) {
	return (
		<span
			className={`inline-flex items-center rounded-full border px-2.5 py-0.5 font-semibold text-xs ${statusBadgeClass[status]}`}
		>
			{statusLabel(status)}
		</span>
	);
}

export function CmsContentList() {
	const queryClient = useQueryClient();
	const [search, setSearch] = useState("");
	const [type, setType] = useState<TypeFilter>("");
	const [status, setStatus] = useState<CmsStatus | "">("");
	const [page, setPage] = useState(0);
	const query = useDeferredValue(search.trim());

	const listQuery = useQuery({
		...trpc.cms.list.queryOptions({
			query: query.length ? query : undefined,
			section: type === "PRESTASI" ? "PRESTASI" : type ? "ARTIKEL" : undefined,
			category: type && type !== "PRESTASI" ? type : undefined,
			status: status || undefined,
			limit: PAGE_SIZE,
			offset: page * PAGE_SIZE,
		}),
		meta: { errorHandledLocally: true },
	});
	const syncMutation = useMutation({
		mutationFn: () => trpcClient.cms.retryMediaSync.mutate(),
		onSuccess: async (result) => {
			if (result.pendingPublish === 0 && result.pendingWithdrawal === 0)
				toast.success("Gambar website sudah sinkron.");
			else toast.warning("Sebagian gambar belum sinkron. Coba lagi nanti.");
			await queryClient.invalidateQueries({ queryKey: trpc.cms.pathKey() });
		},
		onError: (error) => toast.error(cmsErrorMessage(error)),
	});

	const data = listQuery.data;
	const totalPages = Math.max(1, Math.ceil((data?.total ?? 0) / PAGE_SIZE));
	const hasFilters = Boolean(search || type || status);

	return (
		<section className="resora-page space-y-5">
			<header className="flex flex-wrap items-start justify-between gap-3">
				<div className="space-y-1">
					<h1 className="font-extrabold text-foreground text-xl sm:text-2xl">
						CMS Website
					</h1>
					<p className="text-muted-foreground text-xs sm:text-sm">
						Kelola berita, pengumuman, dokumentasi, dan publikasi prestasi untuk
						website asrama. Hanya konten berstatus Published yang tampil ke
						publik.
					</p>
				</div>
				<div className="flex w-full items-center justify-end gap-2 sm:w-auto">
					<IconAction
						label="Perbarui daftar konten"
						tooltip="Perbarui"
						loading={listQuery.isFetching}
						icon={<RefreshCw size={16} aria-hidden="true" />}
						onClick={() =>
							void queryClient.invalidateQueries({
								queryKey: trpc.cms.pathKey(),
							})
						}
					/>
					<Link
						href="/cms/new"
						className={`${primaryLink} flex-1 sm:flex-initial`}
					>
						<Plus size={16} aria-hidden="true" /> Tulis konten
					</Link>
				</div>
			</header>

			{data && data.pendingMediaSync > 0 && (
				<div
					role="status"
					className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-[var(--warning-tint)] px-4 py-3 text-sm"
				>
					<p className="flex items-start gap-2 text-foreground">
						<TriangleAlert
							size={18}
							aria-hidden="true"
							className="mt-0.5 shrink-0 text-warning"
						/>
						<span>
							{data.pendingMediaSync} gambar website belum selesai diterbitkan
							atau ditarik. Konten tetap mengikuti statusnya; gambar yang
							ditarik masih bisa diakses lewat tautan langsung sampai sinkron.
						</span>
					</p>
					<Button
						variant="outline"
						size="sm"
						loading={syncMutation.isPending}
						onClick={() => syncMutation.mutate()}
					>
						Sinkronkan ulang
					</Button>
				</div>
			)}

			<Card>
				<CardContent className="p-3.5 sm:p-4">
					<div className="flex flex-wrap items-end gap-3">
						<div className="min-w-52 flex-1 space-y-1.5">
							<Label htmlFor="cms-search" className="text-xs">
								Cari judul atau ringkasan
							</Label>
							<div className="relative">
								<Search
									size={15}
									aria-hidden="true"
									className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
								/>
								<Input
									id="cms-search"
									type="search"
									maxLength={160}
									placeholder="Cari konten…"
									value={search}
									className="pl-9"
									onChange={(event) => {
										setSearch(event.target.value);
										setPage(0);
									}}
								/>
							</div>
						</div>
						<div className="w-full space-y-1.5 sm:w-52">
							<Label htmlFor="cms-filter-type" className="text-xs">
								Jenis
							</Label>
							<Select
								id="cms-filter-type"
								value={type}
								onChange={(event) => {
									setType(event.target.value as TypeFilter);
									setPage(0);
								}}
							>
								<option value="">Semua jenis</option>
								{CMS_CATEGORIES.map((code) => (
									<option key={code} value={code}>
										{CMS_CATEGORY_LABELS[code]}
									</option>
								))}
								<option value="PRESTASI">Prestasi</option>
							</Select>
						</div>
						<div className="w-full space-y-1.5 sm:w-40">
							<Label htmlFor="cms-filter-status" className="text-xs">
								Status
							</Label>
							<Select
								id="cms-filter-status"
								value={status}
								onChange={(event) => {
									setStatus(event.target.value as CmsStatus | "");
									setPage(0);
								}}
							>
								<option value="">Semua status</option>
								{CMS_STATUSES.map((code) => (
									<option key={code} value={code}>
										{statusLabel(code)}
									</option>
								))}
							</Select>
						</div>
						{hasFilters && (
							<IconAction
								label="Reset filter konten"
								tooltip="Reset filter"
								icon={<RotateCcw size={15} aria-hidden="true" />}
								onClick={() => {
									setSearch("");
									setType("");
									setStatus("");
									setPage(0);
								}}
							/>
						)}
					</div>
				</CardContent>
			</Card>

			{listQuery.isPending ? (
				<p role="status" className="text-muted-foreground text-sm">
					Memuat konten…
				</p>
			) : listQuery.isError ? (
				<Card>
					<CardContent role="alert" className="space-y-3 p-4">
						<p className="text-danger text-sm">
							{cmsErrorMessage(listQuery.error)}
						</p>
						<Button variant="outline" onClick={() => void listQuery.refetch()}>
							Coba lagi
						</Button>
					</CardContent>
				</Card>
			) : !data?.items.length ? (
				<EmptyState
					variant="folder"
					title={
						hasFilters ? "Tidak ada konten yang cocok" : "Belum ada konten"
					}
					description={
						hasFilters
							? "Ubah kata kunci atau filter untuk melihat konten lain."
							: "Tulis berita, pengumuman, atau publikasi prestasi pertama untuk website asrama."
					}
					action={
						hasFilters ? undefined : (
							<Link href="/cms/new" className={primaryLink}>
								<Plus size={16} aria-hidden="true" /> Tulis konten
							</Link>
						)
					}
				/>
			) : (
				<Card>
					<CardContent className="p-0">
						<ul className="divide-y divide-border">
							{data.items.map((item) => (
								<li key={item.id}>
									<Link
										href={`/cms/${item.id}`}
										className="focus-ring flex flex-col gap-2 px-4 py-3.5 hover:bg-surface-subtle/60 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
									>
										<div className="min-w-0 space-y-1">
											<p className="truncate font-semibold text-foreground text-sm sm:text-base">
												{item.title}
											</p>
											<p className="text-muted-foreground text-xs">
												{contentTypeLabel(item.section, item.category)} · Diubah{" "}
												{formatWib(item.updatedAt)}
												{item.updatedByName
													? ` oleh ${item.updatedByName}`
													: ""}
											</p>
										</div>
										<div className="flex shrink-0 items-center gap-3 text-xs">
											{item.status === "PUBLISHED" && (
												<span className="text-muted-foreground">
													Terbit {formatWib(item.publishedAt)}
												</span>
											)}
											<StatusPill status={item.status} />
										</div>
									</Link>
								</li>
							))}
						</ul>
					</CardContent>
				</Card>
			)}

			{data && data.total > PAGE_SIZE && (
				<nav
					aria-label="Halaman daftar konten"
					className="flex items-center justify-between gap-3 text-sm"
				>
					<span className="text-muted-foreground tabular-nums">
						Halaman {page + 1} dari {totalPages} · {data.total} konten
					</span>
					<div className="flex gap-2">
						<IconAction
							label="Halaman sebelumnya"
							tooltip="Sebelumnya"
							disabled={page === 0}
							icon={<ChevronLeft size={16} aria-hidden="true" />}
							onClick={() => setPage((value) => Math.max(0, value - 1))}
						/>
						<IconAction
							label="Halaman berikutnya"
							tooltip="Berikutnya"
							disabled={page + 1 >= totalPages}
							icon={<ChevronRight size={16} aria-hidden="true" />}
							onClick={() => setPage((value) => value + 1)}
						/>
					</div>
				</nav>
			)}
		</section>
	);
}
