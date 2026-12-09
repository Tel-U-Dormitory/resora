"use client";

import { BottomSheet } from "@resora/ui/components/bottom-sheet";
import { Input } from "@resora/ui/components/input";
import { Label } from "@resora/ui/components/label";
import { Select } from "@resora/ui/components/select";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import {
	Globe,
	Heart,
	Inbox,
	Lightbulb,
	MessageSquareWarning,
	RefreshCw,
	Search,
	ShieldAlert,
	SlidersHorizontal,
	TriangleAlert,
} from "lucide-react";
import type { Route } from "next";
import { type ReactNode, useState } from "react";
import {
	ListGroup,
	ListMessage,
	ListRow,
	ListSkeleton,
	LoadMore,
	SectionLabel,
	StatusDot,
} from "@/components/native/list";
import { AppBarAction, Page } from "@/components/native/page";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { trpc, trpcClient } from "@/utils/trpc";
import { useDebouncedValue } from "@/utils/use-debounced-value";
import {
	ASPIRATION_CATEGORIES,
	ASPIRATION_CATEGORY_LABELS,
	ASPIRATION_PUBLICATION_LABELS,
	ASPIRATION_PUBLICATION_STATUSES,
	ASPIRATION_STATUS_LABELS,
	ASPIRATION_STATUSES,
	type AspirationCategory,
	type AspirationPublicationStatus,
	type AspirationStatus,
	aspirationErrorMessage,
	categoryTone,
	formatShortDate,
	statusTone,
} from "./aspiration-ui";

const PAGE_SIZE = 20;

export const categoryIcon: Record<AspirationCategory, ReactNode> = {
	SARAN: <Lightbulb />,
	KRITIK: <MessageSquareWarning />,
	APRESIASI: <Heart />,
	KELUHAN: <TriangleAlert />,
};

type Filters = {
	category: AspirationCategory | "";
	target: string;
	publication: AspirationPublicationStatus | "";
	sensitive: "" | "YES" | "NO";
	from: string;
	to: string;
};
const emptyFilters: Filters = {
	category: "",
	target: "",
	publication: "",
	sensitive: "",
	from: "",
	to: "",
};

const timeFormatter = new Intl.DateTimeFormat("id-ID", {
	timeStyle: "short",
	timeZone: "Asia/Jakarta",
});

export function AspirationManageList() {
	const [search, setSearch] = useState("");
	const [status, setStatus] = useState<AspirationStatus | "">("");
	const [filters, setFilters] = useState<Filters>(emptyFilters);
	const [draft, setDraft] = useState<Filters>(emptyFilters);
	const [sheetOpen, setSheetOpen] = useState(false);
	const query = useDebouncedValue(search.trim());

	const summary = useQuery({
		...trpc.aspiration.summary.queryOptions(),
		meta: { errorHandledLocally: true },
	});
	const input = {
		query: query.length ? query : undefined,
		status: status || undefined,
		category: filters.category || undefined,
		targetBuildingId: filters.target || undefined,
		publicationStatus: filters.publication || undefined,
		sensitive: filters.sensitive ? filters.sensitive === "YES" : undefined,
		from: filters.from || undefined,
		to: filters.to || undefined,
	};
	const list = useInfiniteQuery({
		queryKey: ["aspiration", "manage-list", input],
		initialPageParam: 0,
		queryFn: ({ pageParam }) =>
			trpcClient.aspiration.list.query({
				...input,
				limit: PAGE_SIZE,
				offset: pageParam,
			}),
		getNextPageParam: (last, pages) => {
			const loaded = pages.reduce((sum, page) => sum + page.items.length, 0);
			return loaded < last.total ? loaded : undefined;
		},
		meta: { errorHandledLocally: true },
	});

	const items = list.data?.pages.flatMap((page) => page.items) ?? [];
	const total = list.data?.pages[0]?.total ?? 0;
	const activeFilterCount = Object.values(filters).filter(Boolean).length;
	const hasAnyFilter = Boolean(search || status || activeFilterCount);
	const countByStatus = (code: AspirationStatus) =>
		summary.data?.cells
			.filter((cell) => cell.status === code)
			.reduce((sum, cell) => sum + cell.count, 0) ?? 0;
	const countByCategory = (code: AspirationCategory) =>
		summary.data?.cells
			.filter((cell) => cell.category === code)
			.reduce((sum, cell) => sum + cell.count, 0) ?? 0;

	return (
		<Page
			title="Kelola Aspirasi"
			subtitle="Aspirasi anonim dari SR dan DT"
			actions={
				<AppBarAction
					label="Perbarui daftar aspirasi"
					icon={<RefreshCw aria-hidden="true" />}
					onClick={() => {
						void summary.refetch();
						void list.refetch();
					}}
				/>
			}
		>
			<div className="grid w-full max-w-6xl gap-4 min-[1200px]:max-w-none min-[1200px]:grid-cols-[minmax(0,1fr)_20rem] min-[1200px]:items-start min-[1200px]:gap-6">
				<aside className="hidden gap-4 min-[1200px]:order-2 min-[1200px]:grid">
					<section
						aria-labelledby="aspiration-summary"
						className="hidden space-y-2 min-[1200px]:block"
					>
						<SectionLabel id="aspiration-summary">
							Ringkasan status
						</SectionLabel>
						<div className="grid grid-cols-2 gap-2 min-[1200px]:grid-cols-2 min-[360px]:grid-cols-4">
							{(
								["MASUK", "DITINJAU", "DITINDAKLANJUTI", "SELESAI"] as const
							).map((code) => (
								<button
									key={code}
									type="button"
									aria-pressed={status === code}
									aria-label={`${ASPIRATION_STATUS_LABELS[code]}: ${summary.data ? countByStatus(code) : "memuat"}`}
									onClick={() => setStatus(status === code ? "" : code)}
									className={cn(
										"focus-ring flex min-h-16 flex-col justify-between rounded-2xl border bg-surface p-2.5 text-left transition-colors",
										status === code
											? "border-primary bg-[var(--primary-tint)]"
											: "border-border active:bg-surface-subtle",
									)}
								>
									<span className="text-foreground text-title tabular-nums">
										{summary.isPending ? "–" : countByStatus(code)}
									</span>
									<span className="truncate font-normal text-caption text-text-secondary">
										{code === "DITINDAKLANJUTI"
											? "Tindak lanjut"
											: ASPIRATION_STATUS_LABELS[code]}
									</span>
								</button>
							))}
						</div>
						{summary.data && (
							<p className="font-normal text-caption text-text-secondary min-[1200px]:hidden">
								{ASPIRATION_CATEGORIES.map(
									(code) =>
										`${ASPIRATION_CATEGORY_LABELS[code]} ${countByCategory(code)}`,
								).join(" · ")}
								{" · "}
								<span className="font-semibold text-foreground">
									{summary.data.sensitive} sensitif
								</span>
								{" · "}
								{summary.data.published} terbit
							</p>
						)}
						{summary.data && (
							<ul
								className="hidden gap-2.5 rounded-2xl bg-surface p-3.5 shadow-[var(--elevation-card)] min-[1200px]:grid"
								aria-label="Jumlah per jenis"
							>
								{ASPIRATION_CATEGORIES.map((code) => {
									const value = countByCategory(code);
									const total = summary.data.cells.reduce(
										(sum, cell) => sum + cell.count,
										0,
									);
									return (
										<li key={code} className="grid gap-1">
											<span className="flex items-center justify-between text-body">
												<span className="text-foreground">
													{ASPIRATION_CATEGORY_LABELS[code]}
												</span>
												<span className="font-semibold text-foreground tabular-nums">
													{value}
												</span>
											</span>
											<span
												className="block h-1.5 overflow-hidden rounded-full bg-surface-subtle"
												aria-hidden="true"
											>
												<span
													className="block h-full rounded-full"
													style={{
														width: `${total ? Math.round((value / total) * 100) : 0}%`,
														background: `var(--${categoryTone[code] === "neutral" ? "text-secondary" : categoryTone[code]})`,
													}}
												/>
											</span>
										</li>
									);
								})}
								<li className="flex justify-between border-border border-t pt-2.5 text-body text-text-secondary">
									<span>Sensitif · terbit</span>
									<span className="font-semibold text-foreground tabular-nums">
										{summary.data.sensitive} · {summary.data.published}
									</span>
								</li>
							</ul>
						)}
					</section>
					<section
						aria-labelledby="aspiration-filter-panel"
						className="hidden gap-3 rounded-2xl bg-surface p-4 shadow-[var(--elevation-card)] min-[1200px]:grid"
					>
						<div className="flex items-center justify-between">
							<h2
								id="aspiration-filter-panel"
								className="text-foreground text-subtitle"
							>
								Filter
							</h2>
							{activeFilterCount > 0 && (
								<button
									type="button"
									className="n-text-action"
									onClick={() => setFilters(emptyFilters)}
								>
									Hapus
								</button>
							)}
						</div>
						<FilterFields
							idPrefix="asp-panel"
							value={filters}
							onChange={setFilters}
							buildings={summary.data?.buildings ?? []}
						/>
					</section>
				</aside>
				<div className="flex min-w-0 flex-col gap-3">
					<div className="flex items-center gap-2">
						<div className="relative min-w-0 flex-1">
							<Search
								size={16}
								aria-hidden="true"
								className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
							/>
							<Input
								type="search"
								aria-label="Cari isi atau kode aspirasi"
								placeholder="Cari isi atau kode…"
								maxLength={160}
								value={search}
								onChange={(event) => setSearch(event.target.value)}
								className="h-11 rounded-xl pl-9"
							/>
						</div>
						<div className="contents min-[1200px]:hidden">
							<button
								type="button"
								className="n-icon-btn relative size-11 rounded-xl border border-border bg-surface"
								aria-label={
									activeFilterCount
										? `Filter, ${activeFilterCount} aktif`
										: "Filter aspirasi"
								}
								onClick={() => {
									setDraft(filters);
									setSheetOpen(true);
								}}
							>
								<SlidersHorizontal aria-hidden="true" />
								{activeFilterCount > 0 && (
									<span
										aria-hidden="true"
										className="absolute -top-1 -right-1 flex size-5 items-center justify-center rounded-full bg-primary text-caption text-primary-foreground"
									>
										{activeFilterCount}
									</span>
								)}
							</button>
						</div>
					</div>

					<fieldset className="n-chip-row border-0 p-0">
						<legend className="sr-only">Filter status</legend>
						<button
							type="button"
							className="n-chip"
							aria-pressed={status === ""}
							onClick={() => setStatus("")}
						>
							Semua
						</button>
						{ASPIRATION_STATUSES.map((code) => (
							<button
								key={code}
								type="button"
								className="n-chip"
								aria-pressed={status === code}
								onClick={() => setStatus(code)}
							>
								{ASPIRATION_STATUS_LABELS[code]}
								{summary.data && (
									<span className="tabular-nums opacity-75">
										{countByStatus(code)}
									</span>
								)}
							</button>
						))}
					</fieldset>

					<section
						aria-labelledby="aspiration-list-label"
						className="space-y-2"
					>
						<SectionLabel
							id="aspiration-list-label"
							action={
								hasAnyFilter ? (
									<button
										type="button"
										className="n-text-action"
										onClick={() => {
											setSearch("");
											setStatus("");
											setFilters(emptyFilters);
										}}
									>
										Reset filter
									</button>
								) : undefined
							}
						>
							{list.isSuccess ? `${total} aspirasi` : "Aspirasi"}
						</SectionLabel>
						{list.isPending ? (
							<ListSkeleton rows={5} label="Memuat aspirasi…" />
						) : list.isError ? (
							<ListMessage
								alert
								tone="danger"
								icon={<TriangleAlert aria-hidden="true" />}
								title="Aspirasi tidak dapat dimuat"
								description={aspirationErrorMessage(list.error)}
								action={
									<Button variant="outline" onClick={() => void list.refetch()}>
										Coba lagi
									</Button>
								}
							/>
						) : !items.length ? (
							<ListMessage
								icon={<Inbox aria-hidden="true" />}
								title={
									hasAnyFilter
										? "Tidak ada aspirasi yang cocok"
										: "Belum ada aspirasi masuk"
								}
								description={
									hasAnyFilter
										? "Ubah kata kunci atau filter."
										: "Aspirasi anonim dari SR dan DT akan muncul di sini."
								}
							/>
						) : (
							<>
								<ListGroup label="Daftar aspirasi" busy={list.isFetching}>
									{items.map((item) => (
										<ListRow
											key={item.id}
											href={`/aspirasi/kelola/${item.id}` as Route}
											leading={categoryIcon[item.category]}
											tone={categoryTone[item.category]}
											overline={`${ASPIRATION_CATEGORY_LABELS[item.category]} · ${item.targetBuildingName ?? "Umum"}`}
											title={item.excerpt}
											supporting={
												<span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
													<span>
														{formatShortDate(item.submittedAt)} ·{" "}
														{timeFormatter.format(new Date(item.submittedAt))}
													</span>
													{item.isSensitive && (
														<span className="inline-flex items-center gap-1 font-semibold text-danger">
															<ShieldAlert size={12} aria-hidden="true" />
															Sensitif
														</span>
													)}
													{item.publicationStatus !== "NONE" && (
														<span className="inline-flex items-center gap-1 text-text-secondary">
															<Globe size={12} aria-hidden="true" />
															{
																ASPIRATION_PUBLICATION_LABELS[
																	item.publicationStatus
																]
															}
														</span>
													)}
												</span>
											}
											trailing={
												<StatusDot tone={statusTone[item.status]}>
													{ASPIRATION_STATUS_LABELS[item.status]}
												</StatusDot>
											}
										/>
									))}
								</ListGroup>
								{list.hasNextPage && (
									<LoadMore
										loading={list.isFetchingNextPage}
										onClick={() => void list.fetchNextPage()}
									/>
								)}
							</>
						)}
					</section>
				</div>
			</div>

			<BottomSheet
				open={sheetOpen}
				onOpenChange={setSheetOpen}
				title="Filter aspirasi"
				footer={
					<div className="flex gap-2">
						<Button
							variant="outline"
							size="lg"
							className="flex-1"
							onClick={() => setDraft(emptyFilters)}
						>
							Hapus
						</Button>
						<Button
							size="lg"
							className="flex-1"
							disabled={Boolean(
								draft.from && draft.to && draft.from > draft.to,
							)}
							onClick={() => {
								setFilters(draft);
								setSheetOpen(false);
							}}
						>
							Terapkan
						</Button>
					</div>
				}
			>
				<FilterFields
					idPrefix="asp-filter"
					value={draft}
					onChange={setDraft}
					buildings={summary.data?.buildings ?? []}
				/>
			</BottomSheet>
		</Page>
	);
}

function FilterField({
	label,
	id,
	children,
}: {
	label: string;
	id: string;
	children: ReactNode;
}) {
	return (
		<div className="space-y-1.5">
			<Label htmlFor={id} className="font-normal text-caption">
				{label}
			</Label>
			{children}
		</div>
	);
}

/** Shared filter fields: applied on "Terapkan" in the mobile sheet, live in the desktop panel. */
function FilterFields({
	idPrefix,
	value,
	onChange,
	buildings,
}: {
	idPrefix: string;
	value: Filters;
	onChange: (next: Filters) => void;
	buildings: ReadonlyArray<{ id: string; name: string }>;
}) {
	return (
		<div className="space-y-4">
			<FilterField label="Jenis" id={`${idPrefix}-category`}>
				<Select
					id={`${idPrefix}-category`}
					value={value.category}
					onChange={(event) =>
						onChange({
							...value,
							category: event.target.value as Filters["category"],
						})
					}
				>
					<option value="">Semua jenis</option>
					{ASPIRATION_CATEGORIES.map((code) => (
						<option key={code} value={code}>
							{ASPIRATION_CATEGORY_LABELS[code]}
						</option>
					))}
				</Select>
			</FilterField>
			<FilterField label="Tujuan" id={`${idPrefix}-target`}>
				<Select
					id={`${idPrefix}-target`}
					value={value.target}
					onChange={(event) =>
						onChange({ ...value, target: event.target.value })
					}
				>
					<option value="">Semua tujuan</option>
					<option value="GENERAL">Seluruh asrama (umum)</option>
					{buildings.map((building) => (
						<option key={building.id} value={building.id}>
							{building.name}
						</option>
					))}
				</Select>
			</FilterField>
			<div className="grid grid-cols-2 gap-3">
				<FilterField label="Dari tanggal" id={`${idPrefix}-from`}>
					<Input
						id={`${idPrefix}-from`}
						type="date"
						value={value.from}
						max={value.to || undefined}
						onChange={(event) =>
							onChange({ ...value, from: event.target.value })
						}
						className="h-11"
					/>
				</FilterField>
				<FilterField label="Sampai tanggal" id={`${idPrefix}-to`}>
					<Input
						id={`${idPrefix}-to`}
						type="date"
						value={value.to}
						min={value.from || undefined}
						onChange={(event) => onChange({ ...value, to: event.target.value })}
						className="h-11"
					/>
				</FilterField>
			</div>
			<FilterField label="Publikasi" id={`${idPrefix}-publication`}>
				<Select
					id={`${idPrefix}-publication`}
					value={value.publication}
					onChange={(event) =>
						onChange({
							...value,
							publication: event.target.value as Filters["publication"],
						})
					}
				>
					<option value="">Semua</option>
					{ASPIRATION_PUBLICATION_STATUSES.map((code) => (
						<option key={code} value={code}>
							{ASPIRATION_PUBLICATION_LABELS[code]}
						</option>
					))}
				</Select>
			</FilterField>
			<FilterField label="Penanda sensitif" id={`${idPrefix}-sensitive`}>
				<Select
					id={`${idPrefix}-sensitive`}
					value={value.sensitive}
					onChange={(event) =>
						onChange({
							...value,
							sensitive: event.target.value as Filters["sensitive"],
						})
					}
				>
					<option value="">Semua</option>
					<option value="YES">Hanya sensitif</option>
					<option value="NO">Tidak sensitif</option>
				</Select>
			</FilterField>
		</div>
	);
}
