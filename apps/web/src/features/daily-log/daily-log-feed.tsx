"use client";

import { BottomSheet } from "@resora/ui/components/bottom-sheet";
import { Input } from "@resora/ui/components/input";
import { Label } from "@resora/ui/components/label";
import { Select } from "@resora/ui/components/select";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
	ChartColumnBig,
	PenSquare,
	RefreshCw,
	Search,
	SlidersHorizontal,
	X,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Segmented, StatusDot } from "@/components/native/list";
import { AppBarAction, Fab, Page } from "@/components/native/page";
import { Button } from "@/components/ui/button";
import { trpc } from "@/utils/trpc";
import { useDebouncedValue } from "@/utils/use-debounced-value";
import type { DailyLogItem } from "./daily-log-post";
import { DailyLogTimeline } from "./daily-log-timeline";
import {
	DAILY_LOG_ACTIVITY_LABELS,
	DAILY_LOG_ACTIVITY_TYPES,
	DAILY_LOG_CONTEXT_LABELS,
	DAILY_LOG_CONTEXT_TYPES,
	DAILY_LOG_REVIEW_LABELS,
	DAILY_LOG_REVIEW_STATUSES,
	type DailyLogActivityType,
	type DailyLogContextType,
	type DailyLogFeedScope,
	type DailyLogReviewStatus,
	reviewTone,
} from "./daily-log-ui";

type Filters = {
	contextType: DailyLogContextType | "";
	buildingId: string;
	departmentCode: string;
	eventId: string;
	activityType: DailyLogActivityType | "";
	reviewStatus: DailyLogReviewStatus | "";
	periodId: string;
	from: string;
	to: string;
};
const emptyFilters: Filters = {
	contextType: "",
	buildingId: "",
	departmentCode: "",
	eventId: "",
	activityType: "",
	reviewStatus: "",
	periodId: "",
	from: "",
	to: "",
};

export function DailyLogFeed({
	canWrite,
	canOversee,
}: {
	canWrite: boolean;
	canOversee: boolean;
}) {
	const queryClient = useQueryClient();
	const [scope, setScope] = useState<DailyLogFeedScope>("ALL");
	const [searchOpen, setSearchOpen] = useState(false);
	const [search, setSearch] = useState("");
	const [filters, setFilters] = useState<Filters>(emptyFilters);
	const [draft, setDraft] = useState<Filters>(emptyFilters);
	const [sheetOpen, setSheetOpen] = useState(false);
	const [author, setAuthor] = useState<DailyLogItem["author"] | null>(null);
	const query = useDebouncedValue(search.trim());
	const wide = useMediaQuery("(min-width: 1200px)");

	const options = useQuery({
		...trpc.dailyLog.filterOptions.queryOptions(),
		staleTime: 5 * 60_000,
		meta: { errorHandledLocally: true },
	});

	const input = {
		scope,
		query: query.length ? query : undefined,
		contextType: filters.contextType || undefined,
		buildingId: filters.buildingId || undefined,
		departmentCode: filters.departmentCode || undefined,
		eventId: filters.eventId || undefined,
		activityType: filters.activityType || undefined,
		reviewStatus: filters.reviewStatus || undefined,
		periodId: filters.periodId || undefined,
		from: filters.from || undefined,
		to: filters.to || undefined,
		authorUserId: author?.userId,
	};

	const chips = activeChips(filters, options.data, author);
	const scopes = [
		{ value: "ALL" as const, label: "Beranda" },
		...(canWrite ? [{ value: "MINE" as const, label: "Milik saya" }] : []),
		...(canOversee
			? [{ value: "REVIEW" as const, label: "Perlu review" }]
			: []),
	];

	return (
		<Page
			title="Berita Acara"
			subtitle="Aktivitas harian Senior Resident"
			actions={
				<>
					<span className="contents min-[1200px]:hidden">
						<AppBarAction
							label={searchOpen ? "Tutup pencarian" : "Cari laporan"}
							icon={<Search aria-hidden="true" />}
							pressed={searchOpen}
							onClick={() => {
								if (searchOpen) setSearch("");
								setSearchOpen(!searchOpen);
							}}
						/>
					</span>
				</>
			}
			menu={
				canOversee
					? [
							{
								label: "Ringkasan & ekspor",
								icon: <ChartColumnBig aria-hidden="true" />,
								href: "/berita-acara/ringkasan",
							},
						]
					: [
							{
								label: "Muat ulang",
								icon: <RefreshCw aria-hidden="true" />,
								onClick: () =>
									void queryClient.invalidateQueries({
										queryKey: ["dailyLog"],
									}),
							},
						]
			}
			toolbar={
				scopes.length > 1 ? (
					<Segmented
						label="Tampilan berita acara"
						value={scope}
						onChange={setScope}
						options={scopes}
					/>
				) : undefined
			}
			fab={
				canWrite ? (
					<Fab
						icon={<PenSquare aria-hidden="true" />}
						label="Tulis"
						href="/berita-acara/tulis"
					/>
				) : undefined
			}
		>
			<div className="grid w-full max-w-[44rem] gap-4 min-[1200px]:max-w-none min-[1200px]:grid-cols-[minmax(0,1fr)_20rem] min-[1200px]:items-start min-[1200px]:gap-8">
				<div className="flex min-w-0 flex-col gap-3">
					{searchOpen && (
						<div className="relative min-[1200px]:hidden">
							<Search
								size={16}
								aria-hidden="true"
								className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
							/>
							<Input
								type="search"
								autoFocus
								aria-label="Cari ringkasan, uraian, lokasi, atau kegiatan"
								placeholder="Cari ringkasan, lokasi, kegiatan…"
								maxLength={120}
								value={search}
								onChange={(event) => setSearch(event.target.value)}
								className="h-11 rounded-xl pl-9"
							/>
						</div>
					)}

					{(chips.length > 0 || !wide) && (
						<div
							className="n-chip-row"
							role="toolbar"
							aria-label="Filter aktif"
						>
							<span className="contents min-[1200px]:hidden">
								<button
									type="button"
									className="n-chip"
									aria-pressed={chips.length > 0}
									aria-label={
										chips.length
											? `Filter, ${chips.length} aktif`
											: "Buka filter"
									}
									onClick={() => {
										setDraft(filters);
										setSheetOpen(true);
									}}
								>
									<SlidersHorizontal size={14} aria-hidden="true" />
									Filter
								</button>
							</span>
							{chips.map((chip) => (
								<button
									key={chip.key}
									type="button"
									className="n-chip"
									aria-pressed="true"
									aria-label={`Hapus filter ${chip.label}`}
									onClick={() => {
										if (chip.key === "author") setAuthor(null);
										else setFilters({ ...filters, ...chip.clear });
									}}
								>
									{chip.label}
									<X size={14} aria-hidden="true" />
								</button>
							))}
						</div>
					)}

					<DailyLogTimeline
						label="Linimasa berita acara"
						input={input}
						onAuthor={(next) => setAuthor(next)}
						empty={
							chips.length || query
								? {
										title: "Tidak ada laporan yang cocok",
										description: "Ubah kata kunci atau hapus filter.",
									}
								: scope === "MINE"
									? {
											title: "Kamu belum menulis berita acara",
											description:
												"Catat pendampingan, kegiatan gedung, atau kejadian penting hari ini.",
										}
									: scope === "REVIEW"
										? {
												title: "Tidak ada laporan yang menunggu",
												description:
													"Laporan baru dan yang perlu tindak lanjut muncul di sini.",
											}
										: {
												title: "Belum ada berita acara",
												description:
													"Laporan dari gedung, departemen, dan kegiatanmu akan muncul di sini.",
											}
						}
					/>
				</div>

				<aside
					className="hidden gap-4 min-[1200px]:grid"
					aria-label="Pencarian dan filter berita acara"
				>
					{canOversee && <OversightCard />}
					<div className="relative">
						<Search
							size={16}
							aria-hidden="true"
							className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
						/>
						<Input
							type="search"
							aria-label="Cari ringkasan, uraian, lokasi, atau kegiatan"
							placeholder="Cari laporan…"
							maxLength={120}
							value={search}
							onChange={(event) => setSearch(event.target.value)}
							className="h-11 rounded-full bg-surface pl-9"
						/>
					</div>
					<section
						aria-labelledby="daily-log-filter-panel"
						className="grid gap-3 rounded-2xl bg-surface p-4 shadow-[var(--elevation-card)]"
					>
						<div className="flex items-center justify-between">
							<h2
								id="daily-log-filter-panel"
								className="text-foreground text-subtitle"
							>
								Filter
							</h2>
							{chips.length > 0 && (
								<button
									type="button"
									className="n-text-action"
									onClick={() => {
										setFilters(emptyFilters);
										setAuthor(null);
									}}
								>
									Hapus semua
								</button>
							)}
						</div>
						<FilterFields
							idPrefix="panel"
							value={filters}
							onChange={setFilters}
							options={options.data}
						/>
					</section>
				</aside>
			</div>

			<BottomSheet
				open={sheetOpen}
				onOpenChange={setSheetOpen}
				title="Filter berita acara"
				footer={
					<div className="grid grid-cols-2 gap-2">
						<Button
							variant="outline"
							className="h-12"
							onClick={() => setDraft(emptyFilters)}
						>
							Reset
						</Button>
						<Button
							className="h-12"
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
					idPrefix="filter"
					value={draft}
					onChange={setDraft}
					options={options.data}
				/>
			</BottomSheet>
		</Page>
	);
}

export function Field({
	label,
	id,
	children,
	hint,
}: {
	label: string;
	id: string;
	children: React.ReactNode;
	hint?: React.ReactNode;
}) {
	return (
		<div className="grid gap-1.5">
			<Label htmlFor={id} className="text-foreground">
				{label}
			</Label>
			{children}
			{hint && (
				<p className="font-normal text-caption text-text-secondary">{hint}</p>
			)}
		</div>
	);
}

type Options = {
	periods: { periodId: string; name: string }[];
	buildings: { id: string; name: string }[];
	departments: { code: string; name: string }[];
	events: { id: string; title: string }[];
};

function activeChips(
	filters: Filters,
	options: Options | undefined,
	author: DailyLogItem["author"] | null,
) {
	const chips: { key: string; label: string; clear: Partial<Filters> }[] = [];
	if (author)
		chips.push({ key: "author", label: `Oleh ${author.name}`, clear: {} });
	if (filters.periodId)
		chips.push({
			key: "period",
			label:
				options?.periods.find((p) => p.periodId === filters.periodId)?.name ??
				"Periode",
			clear: { periodId: "" },
		});
	if (filters.from || filters.to)
		chips.push({
			key: "date",
			label: `${filters.from || "…"} – ${filters.to || "…"}`,
			clear: { from: "", to: "" },
		});
	if (
		filters.contextType &&
		!filters.buildingId &&
		!filters.departmentCode &&
		!filters.eventId
	)
		chips.push({
			key: "context",
			label: DAILY_LOG_CONTEXT_LABELS[filters.contextType],
			clear: { contextType: "" },
		});
	if (filters.buildingId)
		chips.push({
			key: "building",
			label:
				options?.buildings.find((b) => b.id === filters.buildingId)?.name ??
				"Gedung",
			clear: { buildingId: "", contextType: "" },
		});
	if (filters.departmentCode)
		chips.push({
			key: "department",
			label: `Dept. ${options?.departments.find((d) => d.code === filters.departmentCode)?.name ?? filters.departmentCode}`,
			clear: { departmentCode: "", contextType: "" },
		});
	if (filters.eventId)
		chips.push({
			key: "event",
			label:
				options?.events.find((e) => e.id === filters.eventId)?.title ??
				"Kegiatan",
			clear: { eventId: "", contextType: "" },
		});
	if (filters.activityType)
		chips.push({
			key: "type",
			label: DAILY_LOG_ACTIVITY_LABELS[filters.activityType],
			clear: { activityType: "" },
		});
	if (filters.reviewStatus)
		chips.push({
			key: "review",
			label: DAILY_LOG_REVIEW_LABELS[filters.reviewStatus],
			clear: { reviewStatus: "" },
		});
	return chips;
}

/** Filter fields: applied on "Terapkan" in the mobile sheet, live in the desktop panel. */
function FilterFields({
	idPrefix,
	value,
	onChange,
	options,
}: {
	idPrefix: string;
	value: Filters;
	onChange: (next: Filters) => void;
	options: Options | undefined;
}) {
	return (
		<div className="grid gap-4">
			<Field label="Periode kepengurusan" id={`${idPrefix}-period`}>
				<Select
					id={`${idPrefix}-period`}
					value={value.periodId}
					onChange={(event) =>
						onChange({ ...value, periodId: event.target.value })
					}
				>
					<option value="">Semua periode</option>
					{options?.periods.map((period) => (
						<option key={period.periodId} value={period.periodId}>
							{period.name}
						</option>
					))}
				</Select>
			</Field>
			<div className="grid grid-cols-2 gap-3">
				<Field label="Dari tanggal" id={`${idPrefix}-from`}>
					<Input
						id={`${idPrefix}-from`}
						type="date"
						value={value.from}
						max={value.to || undefined}
						onChange={(event) =>
							onChange({ ...value, from: event.target.value })
						}
					/>
				</Field>
				<Field label="Sampai tanggal" id={`${idPrefix}-to`}>
					<Input
						id={`${idPrefix}-to`}
						type="date"
						value={value.to}
						min={value.from || undefined}
						onChange={(event) => onChange({ ...value, to: event.target.value })}
					/>
				</Field>
			</div>
			<Field label="Konteks" id={`${idPrefix}-context`}>
				<Select
					id={`${idPrefix}-context`}
					value={value.contextType}
					onChange={(event) =>
						onChange({
							...value,
							contextType: event.target.value as Filters["contextType"],
							buildingId: "",
							departmentCode: "",
							eventId: "",
						})
					}
				>
					<option value="">Semua konteks</option>
					{DAILY_LOG_CONTEXT_TYPES.map((code) => (
						<option key={code} value={code}>
							{DAILY_LOG_CONTEXT_LABELS[code]}
						</option>
					))}
				</Select>
			</Field>
			{value.contextType === "GEDUNG" && (
				<Field label="Gedung" id={`${idPrefix}-building`}>
					<Select
						id={`${idPrefix}-building`}
						value={value.buildingId}
						onChange={(event) =>
							onChange({ ...value, buildingId: event.target.value })
						}
					>
						<option value="">Semua gedung</option>
						{options?.buildings.map((building) => (
							<option key={building.id} value={building.id}>
								{building.name}
							</option>
						))}
					</Select>
				</Field>
			)}
			{value.contextType === "DEPARTEMEN" && (
				<Field label="Departemen" id={`${idPrefix}-department`}>
					<Select
						id={`${idPrefix}-department`}
						value={value.departmentCode}
						onChange={(event) =>
							onChange({ ...value, departmentCode: event.target.value })
						}
					>
						<option value="">Semua departemen</option>
						{options?.departments.map((department) => (
							<option key={department.code} value={department.code}>
								{department.name}
							</option>
						))}
					</Select>
				</Field>
			)}
			{value.contextType === "KEGIATAN" && (
				<Field label="Kegiatan" id={`${idPrefix}-event`}>
					<Select
						id={`${idPrefix}-event`}
						value={value.eventId}
						onChange={(event) =>
							onChange({ ...value, eventId: event.target.value })
						}
					>
						<option value="">Semua kegiatan</option>
						{options?.events.map((event) => (
							<option key={event.id} value={event.id}>
								{event.title}
							</option>
						))}
					</Select>
				</Field>
			)}
			<Field label="Jenis aktivitas" id={`${idPrefix}-type`}>
				<Select
					id={`${idPrefix}-type`}
					value={value.activityType}
					onChange={(event) =>
						onChange({
							...value,
							activityType: event.target.value as Filters["activityType"],
						})
					}
				>
					<option value="">Semua jenis</option>
					{DAILY_LOG_ACTIVITY_TYPES.map((code) => (
						<option key={code} value={code}>
							{DAILY_LOG_ACTIVITY_LABELS[code]}
						</option>
					))}
				</Select>
			</Field>
			<Field label="Status review" id={`${idPrefix}-review`}>
				<Select
					id={`${idPrefix}-review`}
					value={value.reviewStatus}
					onChange={(event) =>
						onChange({
							...value,
							reviewStatus: event.target.value as Filters["reviewStatus"],
						})
					}
				>
					<option value="">Semua status</option>
					{DAILY_LOG_REVIEW_STATUSES.map((code) => (
						<option key={code} value={code}>
							{DAILY_LOG_REVIEW_LABELS[code]}
						</option>
					))}
				</Select>
			</Field>
			<p className="font-normal text-caption text-text-secondary">
				Ketuk nama penulis pada laporan untuk melihat laporan dari orang
				tersebut.
			</p>
		</div>
	);
}

/** Matches a media query on the client; false during SSR and first paint. */
function useMediaQuery(query: string) {
	const [matches, setMatches] = useState(false);
	useEffect(() => {
		const media = window.matchMedia(query);
		const update = () => setMatches(media.matches);
		update();
		media.addEventListener("change", update);
		return () => media.removeEventListener("change", update);
	}, [query]);
	return matches;
}

/** Supervisor snapshot in the desktop sidebar; the full recap lives on /ringkasan. */
function OversightCard() {
	const summary = useQuery({
		...trpc.dailyLog.summary.queryOptions({}),
		staleTime: 60_000,
		meta: { errorHandledLocally: true },
	});
	const count = (code: DailyLogReviewStatus) =>
		summary.data?.byReviewStatus.find((row) => row.reviewStatus === code)
			?.total ?? 0;
	return (
		<section
			aria-labelledby="daily-log-oversight"
			className="grid gap-3 rounded-2xl bg-surface p-4 shadow-[var(--elevation-card)]"
		>
			<div className="flex items-baseline justify-between">
				<h2 id="daily-log-oversight" className="text-foreground text-subtitle">
					Pengawasan
				</h2>
				<span className="font-normal text-caption text-text-secondary tabular-nums">
					{summary.data ? `${summary.data.total} laporan` : "Memuat…"}
				</span>
			</div>
			<ul className="grid grid-cols-2 gap-2">
				{DAILY_LOG_REVIEW_STATUSES.map((code) => (
					<li
						key={code}
						className="grid gap-1 rounded-xl bg-surface-subtle px-3 py-2.5"
					>
						<span className="text-foreground text-title tabular-nums">
							{summary.isPending ? "–" : count(code)}
						</span>
						<StatusDot tone={reviewTone[code]}>
							{DAILY_LOG_REVIEW_LABELS[code]}
						</StatusDot>
					</li>
				))}
			</ul>
			<Link
				href="/berita-acara/ringkasan"
				className="n-text-action inline-flex items-center gap-1.5 justify-self-start"
			>
				<ChartColumnBig size={14} aria-hidden="true" />
				Ringkasan per gedung & ekspor
			</Link>
		</section>
	);
}
