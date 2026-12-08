"use client";

import {
	pointsCellValue,
	pointsEventDisplayHeadings,
	pointsSummaryLabels,
	pointsSummaryValues,
} from "@resora/api/modules/attendance/points.contracts";
import { BottomSheet } from "@resora/ui/components/bottom-sheet";
import { Checkbox } from "@resora/ui/components/checkbox";
import { Input } from "@resora/ui/components/input";
import { Select } from "@resora/ui/components/select";
import { useQuery } from "@tanstack/react-query";
import {
	ChevronLeft,
	ChevronRight,
	Download,
	RefreshCw,
	Search,
	X,
} from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { eventErrorMessage } from "@/components/event-feedback";
import { FilterButton } from "@/components/native/filter";
import { Button } from "@/components/ui/button";
import { IconAction } from "@/components/ui/icon-action";
import { InfoTip } from "@/components/ui/info-tip";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { participantPage } from "@/utils/participant-page";
import { trpc, trpcClient } from "@/utils/trpc";

const numbers = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 });
const identityColumns = [
	"NIM",
	"Nama",
	"Departemen (saat ini)",
	"Gedung (saat ini)",
];

export default function PointsRecap({
	onClose,
}: {
	onClose?: () => void;
} = {}) {
	const [periodId, setPeriodId] = useState("");
	const [search, setSearch] = useState("");
	const [appliedEventIds, setAppliedEventIds] = useState<string[] | undefined>(
		undefined,
	);
	// null means the server-defined default selection; [] deliberately selects nothing.
	const [draftEventIds, setDraftEventIds] = useState<string[] | null>(null);
	const [showArchived, setShowArchived] = useState(false);
	const [page, setPage] = useState(1);
	const [exporting, setExporting] = useState(false);
	const [eventSheetOpen, setEventSheetOpen] = useState(false);
	const [mobileView, setMobileView] = useState<"cards" | "matrix">("cards");
	const exportLock = useRef(false);
	const periods = useQuery({
		...trpc.attendance.pointsPeriods.queryOptions(),
		retry: false,
		meta: { errorHandledLocally: true },
	});
	const recap = useQuery({
		...trpc.attendance.pointsRecap.queryOptions({
			periodId,
			...(appliedEventIds === undefined
				? {}
				: { selectedEventIds: appliedEventIds }),
		}),
		enabled: Boolean(periodId),
		retry: false,
		meta: { errorHandledLocally: true },
	});
	const report =
		!recap.error &&
		recap.data?.period.id === periodId &&
		(appliedEventIds === undefined ||
			JSON.stringify([...appliedEventIds].sort()) ===
				JSON.stringify(recap.data.events.map((event) => event.eventId).sort()))
			? recap.data
			: undefined;
	const availableEvents =
		recap.data?.period.id === periodId ? recap.data.availableEvents : [];
	const filterHeadings = pointsEventDisplayHeadings(availableEvents);
	const matrixHeadings = pointsEventDisplayHeadings(report?.events ?? []);
	const draftIds =
		draftEventIds ??
		availableEvents
			.filter((event) => event.visibility !== "ARCHIVED")
			.map((event) => event.eventId);
	const selectedIds = new Set(draftIds);
	const appliedIds =
		report?.events.map((event) => event.eventId) ?? appliedEventIds ?? [];
	const unapplied =
		JSON.stringify([...draftIds].sort()) !==
		JSON.stringify([...appliedIds].sort());
	const visible = participantPage(
		(report?.participants ?? []).map((row) => ({ ...row, nim: row.nim ?? "" })),
		search,
		page,
	);
	const partial = report?.participants.some(
		(row) => row.scoringStatus === "PARTIAL",
	);
	async function exportCsv() {
		if (exportLock.current || !periodId || !report) return;
		exportLock.current = true;
		setExporting(true);
		let url: string | undefined;
		try {
			const csv = await trpcClient.attendance.exportPointsCsv.query({
				periodId,
				selectedEventIds: report.events.map((event) => event.eventId),
			});
			url = URL.createObjectURL(
				new Blob([csv.content], {
					type: "text/csv;charset=utf-8",
				}),
			);
			const link = document.createElement("a");
			link.href = url;
			link.download = csv.filename;
			document.body.appendChild(link);
			try {
				link.click();
			} finally {
				link.remove();
			}
			toast.success("CSV seluruh anggota periode disiapkan untuk diunduh.");
		} catch (cause) {
			toast.error(eventErrorMessage(cause));
		} finally {
			if (url) URL.revokeObjectURL(url);
			exportLock.current = false;
			setExporting(false);
		}
	}
	function applyEventFilter() {
		if (exportLock.current) return;
		const nextIds =
			draftEventIds === null ? undefined : [...draftEventIds].sort();
		if (JSON.stringify(nextIds) === JSON.stringify(appliedEventIds))
			void recap.refetch();
		setAppliedEventIds(nextIds);
		setPage(1);
	}
	return (
		<section
			aria-labelledby="points-recap-title"
			className="resora-events resora-points min-w-0 space-y-4"
		>
			<div className="flex flex-wrap items-center justify-between gap-3">
				<div className="flex min-w-0 items-center gap-1.5">
					<h2 id="points-recap-title" className="text-foreground text-subtitle">
						Matriks poin kehadiran per event
					</h2>
					<InfoTip label="Info matriks poin kehadiran">
						Akumulasi poin kehadiran berdasarkan kegiatan yang telah selesai.
						Departemen dan gedung adalah data saat ini, bukan riwayat penugasan
						pada periode ini; undangan dan penilaian memakai snapshot
						masing-masing event. CSV selalu mencakup seluruh anggota periode.
					</InfoTip>
				</div>
				{onClose && (
					<Button
						type="button"
						variant="outline"
						size="sm"
						leftIcon={<X className="size-4" aria-hidden="true" />}
						onClick={onClose}
					>
						Tutup Rincian
					</Button>
				)}
			</div>
			{periods.isPending && <p role="status">Memuat periode SR…</p>}
			{periods.error && (
				<div role="alert" className="space-y-3">
					<p>{eventErrorMessage(periods.error)}</p>
					<Button
						variant="outline"
						disabled={periods.isFetching}
						onClick={() => periods.refetch()}
					>
						Coba kembali
					</Button>
				</div>
			)}
			{!periods.isPending && !periods.error && periods.data?.length === 0 && (
				<p>Belum ada periode SR yang dikonfigurasi.</p>
			)}
			{!periods.error && Boolean(periods.data?.length) && (
				<>
					{/* Period stays visible; the event filter is a separate action
					    (filter button + sheet), like every list page. */}
					<div className="flex items-center gap-2">
						<div className="min-w-0 flex-1 sm:max-w-md">
							<Select
								id="points-period"
								aria-label="Periode SR"
								value={periodId}
								disabled={exporting}
								onChange={(event) => {
									if (exportLock.current) return;
									setPeriodId(event.target.value);
									setAppliedEventIds(undefined);
									setDraftEventIds(null);
									setShowArchived(false);
									setSearch("");
									setPage(1);
								}}
							>
								<option value="">Pilih periode SR</option>
								{periods.data?.map((period) => (
									<option key={period.periodId} value={period.periodId}>
										{period.name} ({period.startsOn} – {period.endsOn})
									</option>
								))}
							</Select>
						</div>
						<FilterButton
							label="Filter event"
							count={appliedEventIds === undefined ? 0 : 1}
							onClick={() => setEventSheetOpen(true)}
							className={
								periodId ? undefined : "pointer-events-none opacity-50"
							}
						/>
						<IconAction
							label="Perbarui rekap poin"
							tooltip="Perbarui rekap"
							loading={recap.isFetching}
							disabled={!periodId || recap.isFetching || exporting}
							icon={<RefreshCw size={15} aria-hidden="true" />}
							onClick={() => recap.refetch()}
						/>
						<IconAction
							label={exporting ? "Menyiapkan CSV…" : "Export CSV Semua SR"}
							tooltip="Export CSV Semua SR"
							loading={exporting}
							disabled={!report || recap.isFetching || exporting}
							icon={<Download size={15} aria-hidden="true" />}
							onClick={exportCsv}
						/>
					</div>
					<BottomSheet
						open={eventSheetOpen && Boolean(periodId)}
						onOpenChange={setEventSheetOpen}
						title="Filter event penilaian"
						footer={
							<div className="flex gap-2">
								<Button
									variant="outline"
									size="lg"
									className="flex-1"
									onClick={() => setDraftEventIds(null)}
									disabled={exporting}
								>
									Reset default
								</Button>
								<Button
									size="lg"
									className="flex-1"
									disabled={exporting || recap.isFetching}
									onClick={() => {
										applyEventFilter();
										setEventSheetOpen(false);
									}}
								>
									Terapkan filter
								</Button>
							</div>
						}
					>
						<fieldset className="min-w-0 space-y-3" disabled={exporting}>
							<legend className="sr-only">Event penilaian</legend>
							<label
								className="flex min-h-11 cursor-pointer items-center gap-3 text-body"
								htmlFor="points-show-archived"
							>
								<Checkbox
									id="points-show-archived"
									checked={showArchived}
									onCheckedChange={(checked) => setShowArchived(checked)}
								/>
								Tampilkan event yang diarsipkan
							</label>
							<div className="max-h-64 space-y-1 overflow-y-auto rounded-lg border border-border p-2">
								{availableEvents
									.filter(
										(event) => showArchived || event.visibility !== "ARCHIVED",
									)
									.map((event) => (
										<label
											key={event.eventId}
											htmlFor={`points-event-${event.eventId}`}
											className="flex min-h-11 cursor-pointer items-start gap-3 rounded-md p-2 text-body hover:bg-muted"
										>
											<Checkbox
												id={`points-event-${event.eventId}`}
												checked={selectedIds.has(event.eventId)}
												onCheckedChange={(checked) =>
													setDraftEventIds(
														checked
															? [...new Set([...draftIds, event.eventId])]
															: draftIds.filter((id) => id !== event.eventId),
													)
												}
											/>
											<span className="min-w-0 break-words">
												<span className="block">
													{filterHeadings.get(event.eventId)}
												</span>
												<span className="font-normal text-caption text-muted-foreground">
													{event.scoringMode === null
														? "Belum diklasifikasikan"
														: "Masukkan dalam penilaian"}
													{event.visibility === "ARCHIVED"
														? " - Diarsipkan"
														: ""}
												</span>
											</span>
										</label>
									))}
								{availableEvents.length === 0 && (
									<p className="p-2 text-body text-muted-foreground">
										{recap.isFetching
											? "Memuat pilihan event..."
											: recap.error
												? "Pilihan event belum dapat dimuat. Reset default lalu terapkan kembali."
												: "Tidak ada event yang memenuhi syarat pada periode ini."}
									</p>
								)}
							</div>
							<p role="status" className="text-body text-muted-foreground">
								{draftIds.length} event dipilih.{" "}
								{unapplied
									? "Pilihan belum diterapkan; matrix dan CSV masih memakai filter yang diterapkan."
									: "Pilihan sesuai dengan rekap."}
							</p>
							<Button
								variant="ghost"
								size="sm"
								onClick={() => setDraftEventIds([])}
								disabled={exporting}
							>
								Kosongkan
							</Button>
						</fieldset>
					</BottomSheet>
					{periodId && recap.isPending && (
						<p role="status">Memuat rekap poin…</p>
					)}
					{periodId && recap.error && (
						<div role="alert" className="space-y-3">
							<p>{eventErrorMessage(recap.error)}</p>
							<Button
								variant="outline"
								disabled={recap.isFetching}
								onClick={() => recap.refetch()}
							>
								Coba muat rekap kembali
							</Button>
						</div>
					)}
					{report && (
						<>
							<div className="flex flex-wrap items-center justify-between gap-2.5">
								<div className="flex flex-wrap items-center gap-2 font-normal text-caption text-text-secondary tabular-nums">
									<span>
										{visible.matching !== report.participants.length
											? `${visible.matching} dari ${report.participants.length} SR`
											: `${report.participants.length} SR`}
										{" · "}
										{
											report.events.filter(
												(event) => event.scoringMode === "INCLUDED",
											).length
										}{" "}
										dinilai ·{" "}
										{
											report.events.filter(
												(event) => event.scoringMode === null,
											).length
										}{" "}
										belum dinilai
									</span>
									{partial && (
										<span
											role="status"
											className="inline-flex items-center gap-1 rounded-full bg-[var(--warning-tint)] px-2.5 py-0.5 font-semibold text-caption text-warning"
										>
											Belum lengkap
											<InfoTip label="Info rekap belum lengkap">
												Rekap belum lengkap. Total poin hanya mencakup skor yang
												diketahui dan belum merupakan penilaian final.
											</InfoTip>
										</span>
									)}
								</div>

								<div className="flex flex-wrap items-center gap-2">
									{report.participants.length > 0 && (
										<div className="relative w-full sm:w-64">
											<Search
												aria-hidden="true"
												className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-text-secondary"
											/>
											<Input
												id="points-search"
												type="search"
												aria-label="Cari NIM atau nama"
												placeholder="Cari NIM atau nama…"
												className="pl-9"
												value={search}
												onChange={(event) => {
													setSearch(event.target.value);
													setPage(1);
												}}
											/>
										</div>
									)}
									{report.participants.length > 0 && (
										<Tabs
											value={mobileView}
											onValueChange={(value) =>
												setMobileView(value as "cards" | "matrix")
											}
											className="min-[1200px]:hidden"
										>
											<TabsList aria-label="Mode tampilan rekap">
												<TabsTrigger
													value="cards"
													className="font-normal text-caption"
												>
													Ringkasan Kartu
												</TabsTrigger>
												<TabsTrigger
													value="matrix"
													className="font-normal text-caption"
												>
													Tabel Matriks
												</TabsTrigger>
											</TabsList>
										</Tabs>
									)}
								</div>
							</div>
							{report.events.length === 0 && (
								<p className="font-normal text-caption text-text-secondary">
									{appliedEventIds?.length === 0
										? "Tidak ada event dipilih."
										: "Belum ada event CLOSED yang memenuhi filter pada periode ini."}{" "}
									Angka nol menunjukkan tidak ada event yang dihitung, bukan
									penilaian final.
								</p>
							)}
							{report.participants.length === 0 ? (
								<p>Belum ada anggota SR pada periode ini.</p>
							) : (
								<>
									<section
										aria-label="Ringkasan poin per SR"
										className={`resora-points-cards grid gap-2.5 ${mobileView === "matrix" ? "hidden" : ""}`}
									>
										{visible.rows.map((row) => (
											<PointsSummaryCard
												key={row.userId}
												name={row.name}
												meta={`${row.nim || "—"} · ${row.currentDepartmentCode}`}
												values={pointsSummaryValues(
													row,
													report.events.length > 0,
												)}
												partial={row.scoringStatus === "PARTIAL"}
												format={(value) => numbers.format(value)}
											/>
										))}
									</section>

									<section
										aria-label="Matriks poin kehadiran SR"
										// biome-ignore lint/a11y/noNoninteractiveTabindex: Keyboard access is required for horizontal scrolling.
										tabIndex={0}
										className={`focus-ring overflow-x-auto rounded-xl border border-border bg-surface ${mobileView === "cards" ? "hidden min-[1200px]:block" : ""}`}
									>
										<table className="w-max min-w-full border-separate border-spacing-0 text-left text-body [&_tbody_td]:border-border [&_tbody_td]:border-b [&_tbody_th]:border-border [&_tbody_th]:border-b [&_tbody_tr:last-child_td]:border-b-0 [&_tbody_tr:last-child_th]:border-b-0">
											<caption className="sr-only">
												Rekap {report.period.name}; — berarti tidak diundang, 0
												berarti tidak hadir pada event yang dinilai.
											</caption>
											<thead className="bg-muted">
												<tr>
													{identityColumns.map((column, index) => (
														<th
															key={column}
															scope="col"
															className={`whitespace-normal border-border border-b p-3 align-top leading-snug ${
																index === 0
																	? "sticky left-0 z-20 min-w-32 border-r bg-muted"
																	: index === 1
																		? "min-w-44"
																		: "min-w-28"
															}`}
														>
															{column}
														</th>
													))}
													{report.events.map((event) => (
														<th
															key={event.eventId}
															scope="col"
															className="w-52 min-w-52 max-w-52 whitespace-normal break-words border-border border-b p-3 align-top leading-snug"
														>
															{matrixHeadings.get(event.eventId)}
														</th>
													))}
													{pointsSummaryLabels.map((label) => (
														<th
															key={label}
															scope="col"
															className="min-w-28 whitespace-normal border-border border-b p-3 align-top leading-snug"
														>
															{label}
														</th>
													))}
												</tr>
											</thead>
											<tbody>
												{visible.rows.map((row) => (
													<tr key={row.userId} className="group">
														<th
															scope="row"
															className="sticky left-0 z-10 min-w-32 whitespace-nowrap border-r bg-surface p-3 font-medium group-hover:bg-surface-hover"
														>
															{row.nim || "—"}
														</th>
														<td className="min-w-44 p-3">{row.name}</td>
														<td className="min-w-28 whitespace-nowrap p-3">
															{row.currentDepartmentCode}
														</td>
														<td className="min-w-32 whitespace-nowrap p-3">
															{row.currentBuildingName ??
																row.currentBuildingCode ??
																"—"}
														</td>
														{row.events.map((cell) => {
															const value = pointsCellValue(cell);
															return (
																<td
																	key={cell.eventId}
																	className="w-52 min-w-52 max-w-52 p-3 tabular-nums"
																>
																	{typeof value === "number"
																		? numbers.format(value)
																		: value}
																</td>
															);
														})}
														{pointsSummaryValues(
															row,
															report.events.length > 0,
														).map((value, index) => (
															<td
																key={pointsSummaryLabels[index]}
																className={`p-3 tabular-nums ${row.scoringStatus === "PARTIAL" ? "text-warning" : ""}`}
															>
																{typeof value === "number"
																	? numbers.format(value)
																	: value}
															</td>
														))}
													</tr>
												))}
												{visible.matching === 0 && (
													<tr>
														<td
															colSpan={11 + report.events.length}
															className="p-6 text-center"
														>
															Tidak ada SR yang sesuai pencarian.
														</td>
													</tr>
												)}
											</tbody>
										</table>
									</section>
									<div className="flex flex-wrap items-center justify-between gap-3">
										<p className="font-normal text-caption text-muted-foreground tabular-nums">
											Halaman {visible.page} dari {visible.pages}
										</p>
										<div className="flex items-center gap-1">
											<IconAction
												size="sm"
												label="Halaman sebelumnya"
												tooltip="Sebelumnya"
												disabled={visible.page <= 1}
												icon={<ChevronLeft size={16} aria-hidden="true" />}
												onClick={() => setPage(visible.page - 1)}
											/>
											<IconAction
												size="sm"
												label="Halaman berikutnya"
												tooltip="Berikutnya"
												disabled={visible.page >= visible.pages}
												icon={<ChevronRight size={16} aria-hidden="true" />}
												onClick={() => setPage(visible.page + 1)}
											/>
										</div>
									</div>
								</>
							)}
						</>
					)}
				</>
			)}
		</section>
	);
}

/** Compact phone card. Values follow `pointsSummaryLabels` order:
 * hadir, tidak hadir, event, total, maksimal, belum dinilai, status. */
function PointsSummaryCard({
	name,
	meta,
	values,
	partial,
	format,
}: {
	name: string;
	meta: string;
	values: ReadonlyArray<number | string>;
	partial: boolean;
	format: (value: number) => string;
}) {
	const [present, absent, eventCount, total, max, unscored, status] = values;
	const show = (value: number | string | undefined) =>
		typeof value === "number" ? format(value) : (value ?? "—");
	const pct =
		typeof total === "number" && typeof max === "number" && max > 0
			? Math.min(100, Math.round((total / max) * 100))
			: 0;
	return (
		<article className="rounded-2xl border border-border bg-surface p-3.5">
			<div className="flex items-start justify-between gap-3">
				<div className="min-w-0">
					<h2 className="truncate text-subtitle">{name}</h2>
					<p className="truncate font-normal text-caption text-muted-foreground">
						{meta}
					</p>
				</div>
				<p className="shrink-0 text-right tabular-nums">
					<span className="text-title">{show(total)}</span>
					<span className="font-normal text-caption text-muted-foreground">
						{" "}
						/ {show(max)}
					</span>
				</p>
			</div>
			<div
				aria-hidden="true"
				className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--chart-track)]"
			>
				<div
					className={`h-full rounded-full ${partial ? "bg-[var(--warning-fill)]" : "bg-primary"}`}
					style={{ width: `${pct}%` }}
				/>
			</div>
			<dl className="mt-2 flex flex-wrap gap-x-3 gap-y-1 font-normal text-caption text-muted-foreground tabular-nums">
				<div className="flex gap-1">
					<dt>Hadir</dt>
					<dd className="font-semibold text-foreground">{show(present)}</dd>
				</div>
				<div className="flex gap-1">
					<dt>Tidak hadir</dt>
					<dd className="font-semibold text-foreground">{show(absent)}</dd>
				</div>
				<div className="flex gap-1">
					<dt>Event</dt>
					<dd className="font-semibold text-foreground">{show(eventCount)}</dd>
				</div>
				{typeof unscored === "number" && unscored > 0 && (
					<div className="flex gap-1">
						<dt>Belum dinilai</dt>
						<dd className="font-semibold text-warning">{show(unscored)}</dd>
					</div>
				)}
				<div className="flex gap-1">
					<dt className="sr-only">Status rekap</dt>
					<dd className={partial ? "font-semibold text-warning" : ""}>
						{show(status)}
					</dd>
				</div>
			</dl>
		</article>
	);
}
