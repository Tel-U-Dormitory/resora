"use client";

import { BottomSheet } from "@resora/ui/components/bottom-sheet";
import { Input } from "@resora/ui/components/input";
import { Label } from "@resora/ui/components/label";
import { Select } from "@resora/ui/components/select";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import {
	ClipboardList,
	Plus,
	Search,
	SlidersHorizontal,
	Trash2,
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
import { Fab, Page } from "@/components/native/page";
import { Button } from "@/components/ui/button";
import { trpc, trpcClient } from "@/utils/trpc";
import { useDebouncedValue } from "@/utils/use-debounced-value";
import { ViolationsSectionNav } from "./violations-section-nav";
import {
	formatViolationDate,
	VIOLATION_TYPE_LABELS,
	VIOLATION_TYPES,
	type ViolationType,
	violationError,
	violationTypeLabel,
} from "./violations-ui";

const PAGE_SIZE = 20;

type Filters = { buildingId: string; dateFrom: string; dateTo: string };
const emptyFilters: Filters = { buildingId: "", dateFrom: "", dateTo: "" };

export function ViolationsList({
	view = "ACTIVE",
	canFilterBuilding = false,
	canCreate = false,
}: {
	view?: "ACTIVE" | "DELETED";
	canFilterBuilding?: boolean;
	canCreate?: boolean;
}) {
	const active = view === "ACTIVE";
	const [search, setSearch] = useState("");
	const [violationType, setViolationType] = useState<ViolationType | "">("");
	const [filters, setFilters] = useState<Filters>(emptyFilters);
	const [draft, setDraft] = useState<Filters>(emptyFilters);
	const [sheetOpen, setSheetOpen] = useState(false);
	const query = useDebouncedValue(search.trim());

	const buildings = useQuery({
		...trpc.violations.activeBuildings.queryOptions({}),
		enabled: active && canFilterBuilding,
		retry: false,
	});
	const input = {
		view,
		...(active && query ? { query } : {}),
		...(active && filters.buildingId ? { buildingId: filters.buildingId } : {}),
		...(active && violationType ? { violationType } : {}),
		...(active && filters.dateFrom ? { dateFrom: filters.dateFrom } : {}),
		...(active && filters.dateTo ? { dateTo: filters.dateTo } : {}),
	};
	const list = useInfiniteQuery({
		queryKey: ["violations", "list-feed", input],
		initialPageParam: 0,
		queryFn: ({ pageParam }) =>
			trpcClient.violations.list.query({
				...input,
				limit: PAGE_SIZE,
				offset: pageParam,
			}),
		getNextPageParam: (last, pages) => {
			const loaded = pages.reduce((sum, page) => sum + page.items.length, 0);
			return loaded < last.total ? loaded : undefined;
		},
		retry: false,
		meta: { errorHandledLocally: true },
	});

	const rows = list.data?.pages.flatMap((page) => page.items) ?? [];
	const total = list.data?.pages[0]?.total ?? 0;
	const activeFilterCount = Object.values(filters).filter(Boolean).length;
	const hasAnyFilter = Boolean(search || violationType || activeFilterCount);
	const buildingOptions = buildings.data ?? [];
	const resetAll = () => {
		setSearch("");
		setViolationType("");
		setFilters(emptyFilters);
	};

	return (
		<Page
			title={active ? "Laporan pelanggaran" : "Riwayat hapus laporan"}
			subtitle={
				active
					? "Cari dan pantau laporan lintas gedung asrama"
					: "Arsip laporan yang dihapus sesuai akses akun Anda"
			}
			toolbar={<ViolationsSectionNav current={active ? "active" : "deleted"} />}
			fab={
				active && canCreate ? (
					<Fab
						href="/violations/new"
						icon={<Plus aria-hidden="true" />}
						label="Buat laporan"
					/>
				) : undefined
			}
		>
			<div
				className={
					active
						? "grid w-full gap-4 min-[1200px]:grid-cols-[minmax(0,1fr)_18rem] min-[1200px]:items-start min-[1200px]:gap-6"
						: "grid w-full max-w-4xl gap-4"
				}
			>
				{active && (
					<aside
						aria-labelledby="violation-filter-panel"
						className="hidden gap-3 rounded-xl bg-surface p-4 shadow-[var(--elevation-card)] min-[1200px]:order-2 min-[1200px]:grid"
					>
						<div className="flex items-center justify-between">
							<h2
								id="violation-filter-panel"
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
							idPrefix="violation-panel"
							value={filters}
							onChange={setFilters}
							buildings={buildingOptions}
							canFilterBuilding={canFilterBuilding}
						/>
					</aside>
				)}

				<div className="flex min-w-0 flex-col gap-3">
					{active && (
						<>
							<div className="flex items-center gap-2">
								<div className="relative min-w-0 flex-1">
									<Search
										size={16}
										aria-hidden="true"
										className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
									/>
									<Input
										type="search"
										aria-label="Cari nama atau NIM mahasiswa"
										placeholder="Cari nama atau NIM…"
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
												: "Filter laporan"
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
								<legend className="sr-only">Jenis pelanggaran</legend>
								<button
									type="button"
									className="n-chip"
									aria-pressed={violationType === ""}
									onClick={() => setViolationType("")}
								>
									Semua jenis
								</button>
								{VIOLATION_TYPES.map((type) => (
									<button
										key={type}
										type="button"
										className="n-chip"
										aria-pressed={violationType === type}
										onClick={() => setViolationType(type)}
									>
										{VIOLATION_TYPE_LABELS[type]}
									</button>
								))}
							</fieldset>
						</>
					)}

					<section aria-labelledby="violation-list-label" className="space-y-2">
						<SectionLabel
							id="violation-list-label"
							action={
								hasAnyFilter ? (
									<button
										type="button"
										className="n-text-action"
										onClick={resetAll}
									>
										Reset filter
									</button>
								) : undefined
							}
						>
							{list.isSuccess ? `${total} laporan` : "Laporan"}
						</SectionLabel>
						{list.isPending ? (
							<ListSkeleton rows={5} label="Memuat laporan…" />
						) : list.isError ? (
							<ListMessage
								alert
								tone="danger"
								icon={<TriangleAlert aria-hidden="true" />}
								title="Laporan tidak dapat dimuat"
								description={violationError(list.error)}
								action={
									<Button variant="outline" onClick={() => void list.refetch()}>
										Coba lagi
									</Button>
								}
							/>
						) : rows.length === 0 ? (
							<ListMessage
								icon={
									active ? (
										<ClipboardList aria-hidden="true" />
									) : (
										<Trash2 aria-hidden="true" />
									)
								}
								title={
									!active
										? "Belum ada riwayat hapus"
										: hasAnyFilter
											? "Tidak ada laporan yang cocok"
											: "Belum ada laporan"
								}
								description={
									!active
										? "Laporan yang dihapus akan tercatat di sini."
										: hasAnyFilter
											? "Ubah kata kunci atau filter."
											: "Laporan pelanggaran yang dicatat SR akan muncul di sini."
								}
							/>
						) : (
							<>
								<ListGroup label="Daftar laporan" busy={list.isFetching}>
									{rows.map((row) => {
										const type = violationTypeLabel(row.violationType);
										const date = row.incidentDate
											? formatViolationDate(row.incidentDate)
											: "Tanggal disamarkan";
										return (
											<ListRow
												key={row.id}
												href={`/violations/${row.id}` as Route}
												leading={row.deletedAt ? <Trash2 /> : <ClipboardList />}
												tone={row.deletedAt ? "neutral" : "danger"}
												overline={[row.publicCode, type]
													.filter(Boolean)
													.join(" · ")}
												title={row.studentName ?? "Data laporan disamarkan"}
												supporting={
													<span className="grid gap-0.5">
														<span>
															{row.studentNim && (
																<span className="tabular-nums">
																	{row.studentNim} ·{" "}
																</span>
															)}
															{row.recordedBuildingName} ·{" "}
															<span className="whitespace-nowrap">{date}</span>
															{row.offenderCode &&
															(row.offenderReportCount ?? 1) > 1
																? ` · ${row.offenderReportCount}× tercatat`
																: ""}
														</span>
														{row.deletedAt ? (
															<span className="line-clamp-2">
																Dihapus oleh {row.deletedByName ?? "pelapor"}:{" "}
																{row.deleteReason ?? "-"}
															</span>
														) : (
															row.description && (
																<span className="line-clamp-1">
																	{row.description}
																</span>
															)
														)}
													</span>
												}
												trailing={
													<StatusDot
														tone={row.deletedAt ? "neutral" : "success"}
													>
														{row.deletedAt ? "Dihapus" : "Aktif"}
													</StatusDot>
												}
											/>
										);
									})}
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

			{active && (
				<BottomSheet
					open={sheetOpen}
					onOpenChange={setSheetOpen}
					title="Filter laporan"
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
									draft.dateFrom &&
										draft.dateTo &&
										draft.dateFrom > draft.dateTo,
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
						idPrefix="violation-sheet"
						value={draft}
						onChange={setDraft}
						buildings={buildingOptions}
						canFilterBuilding={canFilterBuilding}
					/>
				</BottomSheet>
			)}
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

/** Applied on "Terapkan" in the mobile sheet; live in the desktop panel. */
function FilterFields({
	idPrefix,
	value,
	onChange,
	buildings,
	canFilterBuilding,
}: {
	idPrefix: string;
	value: Filters;
	onChange: (next: Filters) => void;
	buildings: ReadonlyArray<{ id: string; name: string }>;
	canFilterBuilding: boolean;
}) {
	return (
		<div className="space-y-4">
			{canFilterBuilding && (
				<FilterField label="Gedung asrama" id={`${idPrefix}-building`}>
					<Select
						id={`${idPrefix}-building`}
						value={value.buildingId}
						onChange={(event) =>
							onChange({ ...value, buildingId: event.target.value })
						}
					>
						<option value="">Semua gedung</option>
						{buildings.map((building) => (
							<option key={building.id} value={building.id}>
								{building.name}
							</option>
						))}
					</Select>
				</FilterField>
			)}
			<div className="grid grid-cols-2 gap-3">
				<FilterField label="Dari tanggal" id={`${idPrefix}-from`}>
					<Input
						id={`${idPrefix}-from`}
						type="date"
						value={value.dateFrom}
						max={value.dateTo || undefined}
						onChange={(event) =>
							onChange({ ...value, dateFrom: event.target.value })
						}
						className="h-11"
					/>
				</FilterField>
				<FilterField label="Sampai tanggal" id={`${idPrefix}-to`}>
					<Input
						id={`${idPrefix}-to`}
						type="date"
						value={value.dateTo}
						min={value.dateFrom || undefined}
						onChange={(event) =>
							onChange({ ...value, dateTo: event.target.value })
						}
						className="h-11"
					/>
				</FilterField>
			</div>
		</div>
	);
}
