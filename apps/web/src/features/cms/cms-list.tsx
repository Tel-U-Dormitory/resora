"use client";

import { BottomSheet } from "@resora/ui/components/bottom-sheet";
import { Input } from "@resora/ui/components/input";
import { Label } from "@resora/ui/components/label";
import { Select } from "@resora/ui/components/select";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
	ChevronLeft,
	ChevronRight,
	FileText,
	Plus,
	RefreshCw,
	RotateCcw,
	Search,
	SlidersHorizontal,
	TriangleAlert,
	Trophy,
} from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import {
	ListGroup,
	ListMessage,
	ListRow,
	ListSkeleton,
	SectionLabel,
	StatusDot,
	type Tone,
} from "@/components/native/list";
import { AppBarAction, Fab, Page } from "@/components/native/page";
import { Button } from "@/components/ui/button";
import { IconAction } from "@/components/ui/icon-action";
import { trpc, trpcClient } from "@/utils/trpc";
import { useDebouncedValue } from "@/utils/use-debounced-value";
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

// "Jenis" folds section + category into one filter: PRESTASI or an article category.
type TypeFilter = "" | "PRESTASI" | CmsCategory;

export function StatusPill({ status }: { status: CmsStatus }) {
	return (
		<span
			className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-caption ${statusBadgeClass[status]}`}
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
	const [sheetOpen, setSheetOpen] = useState(false);
	const query = useDebouncedValue(search.trim());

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

	const statusTone: Record<CmsStatus, Tone> = {
		DRAFT: "neutral",
		PUBLISHED: "success",
		UNPUBLISHED: "warning",
	};
	const resetFilters = () => {
		setSearch("");
		setType("");
		setStatus("");
		setPage(0);
	};

	return (
		<Page
			title="CMS Website"
			subtitle="Berita, pengumuman, dokumentasi, dan prestasi untuk website asrama"
			actions={
				<AppBarAction
					label="Perbarui daftar konten"
					icon={<RefreshCw aria-hidden="true" />}
					onClick={() =>
						void queryClient.invalidateQueries({
							queryKey: trpc.cms.pathKey(),
						})
					}
				/>
			}
			fab={
				<Fab
					href="/cms/new"
					icon={<Plus aria-hidden="true" />}
					label="Tulis konten"
				/>
			}
		>
			<nav
				aria-label="Bagian CMS"
				className="mb-4 flex flex-wrap items-center gap-2"
			>
				<Link
					href="/cms/buildings"
					className="inline-flex items-center rounded-full border border-border bg-surface-subtle px-3 py-1 text-caption text-foreground hover:bg-muted"
				>
					Metadata Gedung
				</Link>
				<Link
					href="/cms/senior-residents"
					className="inline-flex items-center rounded-full border border-border bg-surface-subtle px-3 py-1 text-caption text-foreground hover:bg-muted"
				>
					Pratinjau SR Publik
				</Link>
				<Link
					href="/cms/photo-tour"
					className="inline-flex items-center rounded-full border border-border bg-surface-subtle px-3 py-1 text-caption text-foreground hover:bg-muted"
				>
					Tur Foto
				</Link>
				<Link
					href="/cms/pages"
					className="inline-flex items-center rounded-full border border-border bg-surface-subtle px-3 py-1 text-caption text-foreground hover:bg-muted"
				>
					Informasi Terstruktur
				</Link>
				<Link
					href={"/cms/events" as Route}
					className="inline-flex items-center rounded-full border border-border bg-surface-subtle px-3 py-1 text-caption text-foreground hover:bg-muted"
				>
					Kegiatan
				</Link>
			</nav>
			{data && data.pendingMediaSync > 0 && (
				<div
					role="status"
					className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[var(--warning-tint)] px-4 py-3 text-body"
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

			<div className="flex flex-col gap-3">
				<div className="flex items-center gap-2">
					<div className="relative min-w-0 flex-1">
						<Search
							size={16}
							aria-hidden="true"
							className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
						/>
						<Input
							id="cms-search"
							type="search"
							aria-label="Cari judul atau ringkasan konten"
							maxLength={160}
							placeholder="Cari judul atau ringkasan…"
							value={search}
							className="h-11 rounded-xl pl-9"
							onChange={(event) => {
								setSearch(event.target.value);
								setPage(0);
							}}
						/>
					</div>
					<button
						type="button"
						className="n-icon-btn relative size-11 rounded-xl border border-border bg-surface"
						aria-label={type ? "Filter jenis, 1 aktif" : "Filter jenis konten"}
						onClick={() => setSheetOpen(true)}
					>
						<SlidersHorizontal aria-hidden="true" />
						{type && (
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
					<legend className="sr-only">Status konten</legend>
					{(["", ...CMS_STATUSES] as const).map((code) => (
						<button
							key={code || "all"}
							type="button"
							className="n-chip"
							aria-pressed={status === code}
							onClick={() => {
								setStatus(code);
								setPage(0);
							}}
						>
							{code ? statusLabel(code) : "Semua"}
						</button>
					))}
				</fieldset>
			</div>

			<BottomSheet
				open={sheetOpen}
				onOpenChange={setSheetOpen}
				title="Filter konten"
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
					<Label htmlFor="cms-filter-type">Jenis</Label>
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
			</BottomSheet>

			{listQuery.isPending ? (
				<ListSkeleton rows={5} label="Memuat konten…" />
			) : listQuery.isError ? (
				<ListMessage
					alert
					title="Konten belum bisa dimuat"
					description={cmsErrorMessage(listQuery.error)}
					action={
						<Button variant="outline" onClick={() => void listQuery.refetch()}>
							Coba lagi
						</Button>
					}
				/>
			) : !data?.items.length ? (
				<ListMessage
					icon={<FileText />}
					title={
						hasFilters ? "Tidak ada konten yang cocok" : "Belum ada konten"
					}
					description={
						hasFilters
							? "Ubah kata kunci atau filter untuk melihat konten lain."
							: "Tulis berita, pengumuman, atau publikasi prestasi pertama untuk website asrama."
					}
					action={
						hasFilters ? (
							<Button variant="tonal" size="sm" onClick={resetFilters}>
								Hapus filter
							</Button>
						) : undefined
					}
				/>
			) : (
				<section aria-labelledby="cms-list-label" className="space-y-2">
					<SectionLabel id="cms-list-label">{data.total} konten</SectionLabel>
					<ListGroup label="Daftar konten">
						{data.items.map((item) => (
							<ListRow
								key={item.id}
								href={`/cms/${item.id}` as Route}
								leading={
									item.section === "PRESTASI" ? <Trophy /> : <FileText />
								}
								tone={item.section === "PRESTASI" ? "accent" : "primary"}
								overline={contentTypeLabel(item.section, item.category)}
								title={item.title}
								supporting={
									item.status === "PUBLISHED"
										? `Terbit ${formatWib(item.publishedAt)}`
										: `Diubah ${formatWib(item.updatedAt)}${item.updatedByName ? ` oleh ${item.updatedByName}` : ""}`
								}
								trailing={
									<StatusDot tone={statusTone[item.status]}>
										{statusLabel(item.status)}
									</StatusDot>
								}
								chevron
							/>
						))}
					</ListGroup>
				</section>
			)}

			{data && data.total > PAGE_SIZE && (
				<nav
					aria-label="Halaman daftar konten"
					className="flex items-center justify-between gap-3 text-body"
				>
					<span className="text-muted-foreground tabular-nums">
						Halaman {page + 1} dari {totalPages}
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
		</Page>
	);
}
