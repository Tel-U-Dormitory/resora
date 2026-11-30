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
import { useDeferredValue, useState } from "react";
import { Segmented } from "@/components/native/list";
import { AppBarAction, Fab, Page } from "@/components/native/page";
import { Button } from "@/components/ui/button";
import { trpc } from "@/utils/trpc";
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
	const query = useDeferredValue(search.trim());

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
					<AppBarAction
						label={searchOpen ? "Tutup pencarian" : "Cari laporan"}
						icon={<Search aria-hidden="true" />}
						pressed={searchOpen}
						onClick={() => {
							if (searchOpen) setSearch("");
							setSearchOpen(!searchOpen);
						}}
					/>
					{canOversee ? (
						<AppBarAction
							label="Ringkasan & ekspor"
							icon={<ChartColumnBig aria-hidden="true" />}
							href="/berita-acara/ringkasan"
						/>
					) : (
						<AppBarAction
							label="Muat ulang"
							icon={<RefreshCw aria-hidden="true" />}
							onClick={() =>
								void queryClient.invalidateQueries({ queryKey: ["dailyLog"] })
							}
						/>
					)}
				</>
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
			<div className="grid gap-3">
				{searchOpen && (
					<div className="relative">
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

				<div className="n-chip-row" role="toolbar" aria-label="Filter aktif">
					<button
						type="button"
						className="n-chip"
						aria-pressed={chips.length > 0}
						aria-label={
							chips.length ? `Filter, ${chips.length} aktif` : "Buka filter"
						}
						onClick={() => {
							setDraft(filters);
							setSheetOpen(true);
						}}
					>
						<SlidersHorizontal size={14} aria-hidden="true" />
						Filter
					</button>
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
				<div className="grid gap-4">
					<Field label="Periode kepengurusan" id="filter-period">
						<Select
							id="filter-period"
							value={draft.periodId}
							onChange={(event) =>
								setDraft({ ...draft, periodId: event.target.value })
							}
						>
							<option value="">Semua periode</option>
							{options.data?.periods.map((period) => (
								<option key={period.periodId} value={period.periodId}>
									{period.name}
								</option>
							))}
						</Select>
					</Field>
					<div className="grid grid-cols-2 gap-3">
						<Field label="Dari tanggal" id="filter-from">
							<Input
								id="filter-from"
								type="date"
								value={draft.from}
								max={draft.to || undefined}
								onChange={(event) =>
									setDraft({ ...draft, from: event.target.value })
								}
							/>
						</Field>
						<Field label="Sampai tanggal" id="filter-to">
							<Input
								id="filter-to"
								type="date"
								value={draft.to}
								min={draft.from || undefined}
								onChange={(event) =>
									setDraft({ ...draft, to: event.target.value })
								}
							/>
						</Field>
					</div>
					<Field label="Konteks" id="filter-context">
						<Select
							id="filter-context"
							value={draft.contextType}
							onChange={(event) =>
								setDraft({
									...draft,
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
					{draft.contextType === "GEDUNG" && (
						<Field label="Gedung" id="filter-building">
							<Select
								id="filter-building"
								value={draft.buildingId}
								onChange={(event) =>
									setDraft({ ...draft, buildingId: event.target.value })
								}
							>
								<option value="">Semua gedung</option>
								{options.data?.buildings.map((building) => (
									<option key={building.id} value={building.id}>
										{building.name}
									</option>
								))}
							</Select>
						</Field>
					)}
					{draft.contextType === "DEPARTEMEN" && (
						<Field label="Departemen" id="filter-department">
							<Select
								id="filter-department"
								value={draft.departmentCode}
								onChange={(event) =>
									setDraft({ ...draft, departmentCode: event.target.value })
								}
							>
								<option value="">Semua departemen</option>
								{options.data?.departments.map((department) => (
									<option key={department.code} value={department.code}>
										{department.name}
									</option>
								))}
							</Select>
						</Field>
					)}
					{draft.contextType === "KEGIATAN" && (
						<Field label="Kegiatan" id="filter-event">
							<Select
								id="filter-event"
								value={draft.eventId}
								onChange={(event) =>
									setDraft({ ...draft, eventId: event.target.value })
								}
							>
								<option value="">Semua kegiatan</option>
								{options.data?.events.map((event) => (
									<option key={event.id} value={event.id}>
										{event.title}
									</option>
								))}
							</Select>
						</Field>
					)}
					<Field label="Jenis aktivitas" id="filter-type">
						<Select
							id="filter-type"
							value={draft.activityType}
							onChange={(event) =>
								setDraft({
									...draft,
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
					<Field label="Status review" id="filter-review">
						<Select
							id="filter-review"
							value={draft.reviewStatus}
							onChange={(event) =>
								setDraft({
									...draft,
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
					<p className="text-text-secondary text-xs leading-5">
						Ketuk nama penulis pada laporan untuk melihat laporan dari orang
						tersebut.
					</p>
				</div>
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
			<Label htmlFor={id}>{label}</Label>
			{children}
			{hint && <p className="text-text-secondary text-xs leading-5">{hint}</p>}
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
