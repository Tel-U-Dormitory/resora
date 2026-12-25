"use client";

import type { Icon } from "@phosphor-icons/react";
import {
	CalendarDots,
	CaretLeft,
	CaretRight,
	CheckCircle,
	ClipboardText,
	ClockCounterClockwise,
	NotePencil,
	Plus,
	QrCode,
} from "@phosphor-icons/react";
import { Badge } from "@resora/ui/components/badge";
import { Button } from "@resora/ui/components/button";
import { Card, CardBody, CardHeader } from "@resora/ui/components/card";
import { Chip } from "@resora/ui/components/chip";
import { EmptyState } from "@resora/ui/components/empty-state";
import { HeroPanel } from "@resora/ui/components/hero-panel";
import { ListRow } from "@resora/ui/components/list-row";
import { ScheduleRow } from "@resora/ui/components/schedule-row";
import { SearchFilterBar } from "@resora/ui/components/search-filter-bar";
import { Sheet } from "@resora/ui/components/sheet";
import { SkeletonRow } from "@resora/ui/components/skeleton";
import { cn } from "@resora/ui/lib/utils";
import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import * as React from "react";
import { DuaPanel, usePilihan } from "@/components/pola/dua-panel";
import type { DaftarAksi } from "@/components/pola/geser-aksi";
import { GeserAksi } from "@/components/pola/geser-aksi";
import { HalamanLapor } from "@/components/pola/lapor";
import type { PilihanTab } from "@/components/pola/tab-ikon";
import { TabIkon, useArah } from "@/components/pola/tab-ikon";
import { useAccess } from "@/components/providers";
import {
	formatExcuseKindLabel,
	formatTimingLabel,
} from "@/features/attendance/public";
import { IsiKegiatan } from "@/features/events/event-isi";
import { useIngatan, useRouter } from "@/lib/navigasi";
import { hasPermission } from "@/lib/rbac";
import { trpc } from "@/utils/trpc";

type HistoryFilter = "ALL" | "ON_TIME" | "LATE";

interface HistoryDetailItem {
	id: string;
	eventTitle: string;
	attendanceAt: string | null;
	timingClass: string | null;
	source: string | null;
	presence: string;
}

interface AgendaEventItem {
	id: string;
	title: string;
	description?: string | null;
	status: string;
	startsAt: string | Date;
	endsAt?: string | Date | null;
}

function formatTimeDot(d: Date) {
	return d
		.toLocaleTimeString("id-ID", {
			hour: "2-digit",
			minute: "2-digit",
			hour12: false,
		})
		.replace(":", ".");
}

function formatScheduleMeta(
	startsInput: string | Date,
	endsInput?: string | Date | null,
) {
	const start = new Date(startsInput);
	const end = endsInput ? new Date(endsInput) : null;
	const day = start
		.toLocaleDateString("id-ID", { weekday: "short" })
		.replace(".", "")
		.slice(0, 3)
		.toUpperCase();
	const startTime = formatTimeDot(start);
	const endTime = end ? formatTimeDot(end) : null;
	const fullDate = start.toLocaleDateString("id-ID", {
		weekday: "long",
		day: "numeric",
		month: "short",
		year: "numeric",
	});
	const shortDate = start.toLocaleDateString("id-ID", {
		weekday: "long",
		day: "numeric",
		month: "short",
	});

	let durationLabel: string | null = null;
	if (end) {
		const diffMins = Math.round((end.getTime() - start.getTime()) / 60_000);
		if (diffMins > 0) {
			const hrs = Math.floor(diffMins / 60);
			const mins = diffMins % 60;
			if (hrs > 0 && mins > 0) durationLabel = `${hrs} jam ${mins} mnt`;
			else if (hrs > 0) durationLabel = `${hrs} jam`;
			else durationLabel = `${mins} mnt`;
		}
	}

	const now = new Date();
	const isSameDay =
		start.getFullYear() === now.getFullYear() &&
		start.getMonth() === now.getMonth() &&
		start.getDate() === now.getDate();
	const isOngoing =
		end !== null &&
		now.getTime() >= start.getTime() &&
		now.getTime() <= end.getTime();
	const relativeChip = isOngoing
		? "Berlangsung"
		: isSameDay
			? "Hari ini"
			: durationLabel;

	const dateShort = start.toLocaleDateString("id-ID", {
		day: "numeric",
		month: "short",
	});

	return {
		day,
		dateShort,
		timeRangeShort: endTime ? `${startTime}–${endTime}` : startTime,
		startTime,
		endTime,
		timeRange: endTime ? `${startTime}–${endTime} WIB` : `${startTime} WIB`,
		shortDate,
		fullDate,
		durationLabel,
		relativeChip,
		isOngoing,
	};
}

/** Senin pada pekan berisi hari `d`, digeser sekian pekan. */
const awalPekan = (geser: number) => {
	const d = new Date();
	d.setHours(12, 0, 0, 0);
	d.setDate(d.getDate() - ((d.getDay() + 6) % 7) + geser * 7);
	return d;
};

const kunciHari = (d: string | Date) =>
	new Date(d).toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });

/** HP: dua pekan dalam sekali geser. Layar lebar: satu pekan utuh dengan tombol pindah pekan. Titik menandai hari yang punya kegiatan; ketuk lagi untuk melepas. */
function PitaTanggal({
	events,
	value,
	onChange,
	lebar,
}: {
	events: readonly { startsAt: string }[];
	value: string | null;
	onChange: (tanggal: string | null) => void;
	lebar: boolean;
}) {
	const [pekan, setPekan] = React.useState(0);
	const hariIni = kunciHari(new Date());
	const berisi = React.useMemo(
		() => new Set(events.map((ev) => kunciHari(ev.startsAt))),
		[events],
	);
	const hari = React.useMemo(
		() =>
			lebar
				? Array.from(
						{ length: 7 },
						(_, i) => new Date(awalPekan(pekan).getTime() + i * 86_400_000),
					)
				: Array.from(
						{ length: 18 },
						(_, i) => new Date(Date.now() + (i - 3) * 86_400_000),
					),
		[lebar, pekan],
	);
	const ref = React.useRef<HTMLDivElement>(null);
	React.useEffect(() => {
		const kini = ref.current?.querySelector<HTMLElement>(
			'[data-hari-ini="true"]',
		);
		if (ref.current && kini) ref.current.scrollLeft = kini.offsetLeft - 16;
	}, []);
	const pita = (
		// biome-ignore lint/a11y/useSemanticElements: elemen bawaan membawa gaya dan perilaku lain; tampilan harus sama dengan desain
		<div ref={ref} className="k-pita" role="group" aria-label="Pilih tanggal">
			{hari.map((d) => {
				const kunci = kunciHari(d);
				const ada = berisi.has(kunci);
				return (
					<button
						key={kunci}
						type="button"
						className="k-kaca"
						aria-pressed={value === kunci}
						data-hari-ini={kunci === hariIni}
						aria-label={
							d.toLocaleDateString("id-ID", {
								weekday: "long",
								day: "numeric",
								month: "long",
							}) + (ada ? ", ada kegiatan" : "")
						}
						onClick={() => onChange(value === kunci ? null : kunci)}
					>
						<small>{d.toLocaleDateString("id-ID", { weekday: "short" })}</small>
						<b>{d.getDate()}</b>
						{ada && <i />}
					</button>
				);
			})}
		</div>
	);
	if (!lebar) return pita;
	const senin = awalPekan(pekan);
	const minggu = new Date(senin.getTime() + 6 * 86_400_000);
	const singkat = (d: Date, opsi: Intl.DateTimeFormatOptions) =>
		d.toLocaleDateString("id-ID", { day: "numeric", ...opsi });
	const geser = (n: number) => {
		setPekan(n);
		onChange(null);
	};
	return (
		<div className="k-pekan">
			<div className="k-pekan-kepala">
				<p className="rs-text-item rs-tabular" aria-live="polite">
					{`${singkat(senin, senin.getMonth() === minggu.getMonth() ? {} : { month: "short" })}–${singkat(minggu, { month: "short", year: "numeric" })}`}
				</p>
				{pekan !== 0 && (
					<button
						type="button"
						className="rs-text-action k-pekan-kini"
						onClick={() => geser(0)}
					>
						Pekan ini
					</button>
				)}
				<button
					type="button"
					aria-label="Pekan sebelumnya"
					onClick={() => geser(pekan - 1)}
				>
					<CaretLeft size={16} weight="bold" />
				</button>
				<button
					type="button"
					aria-label="Pekan berikutnya"
					onClick={() => geser(pekan + 1)}
				>
					<CaretRight size={16} weight="bold" />
				</button>
			</div>
			{pita}
		</div>
	);
}

const terdekat = (a: { startsAt: string }, b: { startsAt: string }) =>
	Date.parse(a.startsAt) - Date.parse(b.startsAt);

const DASAR = "/kegiatan";

type Segmen = "agenda" | "riwayat";

const TAB: PilihanTab<Segmen>[] = [
	{ id: "agenda", label: "Agenda", Ikon: CalendarDots },
	{ id: "riwayat", label: "Riwayat saya", Ikon: ClockCounterClockwise },
];

function KegiatanContent({ onNama }: { onNama?: (nama: string) => void }) {
	const pilihan = usePilihan(DASAR);
	const router = useRouter();
	const searchParams = useSearchParams();
	const { access } = useAccess();
	const segment =
		!pilihan.id && searchParams.get("segmen") === "riwayat"
			? "riwayat"
			: "agenda";
	const arah = useArah(TAB, segment);
	const [searchQuery, setSearchQuery] = useIngatan("cari-kegiatan", "");
	const [tanggal, setTanggal] = React.useState<string | null>(null);
	const [historyFilter, setHistoryFilter] =
		React.useState<HistoryFilter>("ALL");
	const [limit, setLimit] = React.useState(25);
	const [selectedHistory, setSelectedHistory] =
		React.useState<HistoryDetailItem | null>(null);
	const canScan = hasPermission(access, "attendance.scan");
	const canSubmitExcuse = hasPermission(access, "excuse.submit");
	const canCreateInternal = hasPermission(access, "events.manage_internal");
	const canCreateEvent =
		canCreateInternal || hasPermission(access, "dt.manage");
	const eventsQuery = useQuery({
		...trpc.attendance.list.queryOptions({}),
		enabled: access.authenticated,
		retry: false,
	});
	const historyQuery = useQuery({
		...trpc.attendance.ownHistory.queryOptions({ limit, offset: 0 }),
		enabled: access.authenticated && segment === "riwayat",
		retry: false,
	});
	const excusesQuery = useQuery({
		...trpc.attendance.listMyExcuseRequests.queryOptions(),
		enabled: access.authenticated && segment === "riwayat" && canSubmitExcuse,
		retry: false,
	});
	const normalizedQuery = searchQuery.trim().toLowerCase();
	const semuaKegiatan = eventsQuery.data?.events ?? [];
	const allEvents = semuaKegiatan.filter(
		(ev) =>
			(!tanggal || kunciHari(ev.startsAt) === tanggal) &&
			(normalizedQuery
				? ev.title.toLowerCase().includes(normalizedQuery) ||
					(ev.description ?? "").toLowerCase().includes(normalizedQuery)
				: true),
	);
	const saatIni = new Date();
	const terbit = semuaKegiatan.filter((ev) => ev.status === "PUBLISHED");
	const berlangsung = terbit.filter(
		(ev) => new Date(ev.startsAt) <= saatIni && saatIni <= new Date(ev.endsAt),
	);
	const mendatang = terbit
		.filter((ev) => new Date(ev.startsAt) > saatIni)
		.sort(terdekat);
	const jumlahDraf = semuaKegiatan.filter((ev) => ev.status === "DRAFT").length;
	const jumlahSelesai = semuaKegiatan.filter(
		(ev) => ev.status === "CLOSED",
	).length;
	const catatanPanel = eventsQuery.isLoading
		? "Memuat agenda…"
		: berlangsung[0]
			? `${berlangsung[0].title}, sampai ${formatTimeDot(new Date(berlangsung[0].endsAt))} WIB`
			: mendatang[0]
				? `Berikutnya ${mendatang[0].title}, ${formatScheduleMeta(mendatang[0].startsAt).shortDate} ${formatTimeDot(new Date(mendatang[0].startsAt))} WIB`
				: "Jadwalnya masih kosong. Nikmati dulu.";
	// EISD exact grouping: Published (upcoming/active) -> Draft -> Sudah selesai
	const publishedEvents = allEvents
		.filter((ev) => ev.status === "PUBLISHED")
		.sort(terdekat);
	const draftEvents = allEvents.filter((ev) => ev.status === "DRAFT");
	const completedEvents = allEvents.filter((ev) => ev.status === "CLOSED");
	const featuredEventId = publishedEvents[0]?.id ?? null;
	// Di layar lebar, kegiatan terdekat langsung terbuka supaya panel kanan tidak kosong.
	const terpilih =
		segment === "agenda"
			? (pilihan.id ??
				((pilihan.lebar &&
					(featuredEventId ?? draftEvents[0]?.id ?? completedEvents[0]?.id)) ||
					null))
			: null;
	const historyItems = (historyQuery.data?.items ?? []).filter((item) => {
		const matchesFilter =
			historyFilter === "ALL" || item.timingClass === historyFilter;
		const matchesSearch = normalizedQuery
			? item.event.title.toLowerCase().includes(normalizedQuery)
			: true;
		return matchesFilter && matchesSearch;
	});
	const renderAgendaRow = (
		ev: AgendaEventItem,
		kind: "published" | "draft" | "completed",
	) => {
		const meta = formatScheduleMeta(ev.startsAt, ev.endsAt);
		const ikon = (Ikon: Icon) => <Ikon size={20} weight="bold" />;
		const aksi: DaftarAksi = [
			kind === "published" &&
				canScan && {
					label: "Scan hadir",
					pendek: "Scan",
					icon: ikon(QrCode),
					tone: "utama",
					onSelect: () => router.push("/scan"),
				},
			kind === "published" &&
				canSubmitExcuse && {
					label: "Ajukan izin",
					pendek: "Izin",
					icon: ikon(ClipboardText),
					onSelect: () => router.push(`/kegiatan/${ev.id}/izin`),
				},
			kind === "draft" &&
				canCreateEvent && {
					label: "Ubah draf",
					pendek: "Ubah",
					icon: ikon(NotePencil),
					tone: "utama",
					onSelect: () => router.push(`/kegiatan/${ev.id}/ubah`),
				},
		];
		return (
			<GeserAksi
				key={ev.id}
				items={aksi}
				nama={ev.title}
				className="k-sapu-rapat"
			>
				<ScheduleRow
					data-testid={`agenda-item-${ev.id}`}
					date={ev.startsAt}
					title={ev.title}
					tone={
						kind === "published"
							? "active"
							: kind === "draft"
								? "draft"
								: "done"
					}
					meta={`${meta.timeRangeShort} WIB`}
					muted={kind === "completed"}
					className={cn("k-jadwal", ev.id === terpilih && "k-jadwal-terpilih")}
					onOpen={() => pilihan.buka(ev.id)}
				/>
			</GeserAksi>
		);
	};
	/** Grup agenda: kepala berwarna status + garis tebal sampai tepi isi kartu. */
	const renderGroup = (
		label: string,
		icon: React.ReactNode,
		toneClass: string,
		events: AgendaEventItem[],
		kind: "published" | "draft" | "completed",
	) =>
		events.length > 0 && (
			<section
				aria-label={`${label} (${events.length})`}
				className="flex flex-col"
			>
				<h3 className={cn("flex items-center gap-2 pb-1.5", toneClass)}>
					{icon}
					<span className="rs-text-eyebrow">{label}</span>
					<span className="rs-tabular rs-text-label">{events.length}</span>
					<span
						aria-hidden="true"
						className="ml-1 h-1 flex-1 rounded-rs-full bg-current opacity-30"
					/>
				</h3>
				{events.map((ev) => renderAgendaRow(ev, kind))}
			</section>
		);
	// Di layar lebar tombol Scan sudah ada di kegiatan yang terbuka, jadi tidak diulang di kepala.
	const scanDiKepala =
		canScan && !(pilihan.lebar && terbit.some((ev) => ev.id === terpilih));
	const kepala = (
		<div className="flex min-w-0 flex-col gap-4">
			<TabIkon
				label="Bagian kegiatan"
				pilihan={TAB}
				nilai={segment}
				ubah={(next) =>
					router.replace(
						next === "riwayat" ? `${DASAR}?segmen=riwayat` : DASAR,
						{ scroll: false },
					)
				}
			/>
			<HeroPanel
				live={berlangsung.length > 0}
				eyebrow={
					berlangsung.length > 0 ? "Sedang berlangsung" : "Agenda asrama"
				}
				title="Kegiatan"
				note={catatanPanel}
				art="/assets/tile-kegiatan.svg"
				stats={[
					{ label: "Mendatang", value: mendatang.length },
					canCreateEvent
						? { label: "Draf", value: jumlahDraf }
						: { label: "Berlangsung", value: berlangsung.length },
					{ label: "Selesai", value: jumlahSelesai },
				]}
				actions={
					(scanDiKepala || canCreateEvent) && (
						<>
							{scanDiKepala && (
								<Button
									variant="secondary"
									leadingIcon={<QrCode size={18} weight="bold" />}
									onClick={() => router.push("/scan")}
								>
									Scan hadir
								</Button>
							)}
							{canCreateEvent && (
								<Button
									data-testid="kegiatan-buat"
									variant="secondary"
									className={scanDiKepala ? "k-gelap" : undefined}
									leadingIcon={<Plus size={18} weight="bold" />}
									onClick={() =>
										router.push(
											canCreateInternal
												? "/kegiatan/baru"
												: "/kegiatan/baru?cakupan=dt",
										)
									}
								>
									Buat kegiatan
								</Button>
							)}
						</>
					)
				}
			/>
		</div>
	);
	const saringan = (
		<div className="flex min-w-0 flex-col gap-3">
			{segment === "agenda" && (
				<PitaTanggal
					events={semuaKegiatan}
					value={tanggal}
					onChange={setTanggal}
					lebar={pilihan.lebar}
				/>
			)}
			<SearchFilterBar
				ariaLabel="Cari kegiatan"
				placeholder="Cari nama kegiatan…"
				value={searchQuery}
				onValueChange={setSearchQuery}
				className="w-full"
				filter={
					segment === "riwayat"
						? {
								title: "Filter riwayat",

								activeCount: historyFilter === "ALL" ? 0 : 1,
								onReset: () => setHistoryFilter("ALL"),
								content: (
									<div className="flex flex-col gap-2">
										<span className="rs-text-label text-[var(--rs-ink-muted)]">
											Status ketepatan
										</span>
										<div className="flex flex-wrap gap-2">
											<Chip
												selected={historyFilter === "ALL"}
												onSelectedChange={() => setHistoryFilter("ALL")}
											>
												Semua
											</Chip>
											<Chip
												selected={historyFilter === "ON_TIME"}
												onSelectedChange={() => setHistoryFilter("ON_TIME")}
											>
												Tepat waktu
											</Chip>
											<Chip
												selected={historyFilter === "LATE"}
												onSelectedChange={() => setHistoryFilter("LATE")}
											>
												Terlambat
											</Chip>
										</div>
									</div>
								),
							}
						: undefined
				}
			/>
		</div>
	);
	const daftar = segment === "agenda" && (
		<div className="k-daftar">
			{saringan}
			<Card>
				<div className="mb-4 flex items-center justify-between gap-2">
					<div className="flex items-center gap-2">
						<h2 className="rs-text-card-title text-[var(--rs-ink)]">
							Agenda kegiatan
						</h2>
						<span className="rs-tabular rs-text-action inline-flex h-6.25 min-w-6.25 items-center justify-center rounded-rs-full bg-[var(--rs-brand-tint)] px-2 text-[var(--rs-brand-ink)]">
							{allEvents.length}
						</span>
					</div>
				</div>
				{eventsQuery.isLoading ? (
					<div className="flex flex-col gap-2">
						<SkeletonRow />
						<SkeletonRow />
						<SkeletonRow />
					</div>
				) : allEvents.length === 0 ? (
					<EmptyState
						art="/assets/tile-jadwal.svg"
						className="bg-transparent"
						action={
							tanggal && (
								<Button
									variant="secondary"
									size="sm"
									onClick={() => setTanggal(null)}
								>
									Lihat semua tanggal
								</Button>
							)
						}
						title={
							normalizedQuery
								? "Kegiatannya nggak ketemu"
								: tanggal
									? "Kosong. Hari bebas!"
									: "Belum ada jadwal, santai dulu"
						}
						description={
							normalizedQuery
								? "Coba kata kunci lain, ya."
								: tanggal
									? "Tanggal yang ada titiknya berarti ada kegiatan. Coba ketuk itu."
									: "Kalau kamu diundang atau mengelola kegiatan, munculnya di sini."
						}
					/>
				) : (
					<div className="flex flex-col gap-7">
						{renderGroup(
							"Aktif",
							<CalendarDots size={16} weight="fill" aria-hidden="true" />,
							"text-[var(--k-sejuk)]",
							publishedEvents,
							"published",
						)}
						{renderGroup(
							"Draf kegiatan",
							<NotePencil size={15} weight="fill" aria-hidden="true" />,
							"text-[var(--rs-warning-ink)]",
							draftEvents,
							"draft",
						)}
						{renderGroup(
							"Sudah selesai",
							<CheckCircle size={16} weight="fill" aria-hidden="true" />,
							"text-[var(--rs-success-ink)]",
							completedEvents,
							"completed",
						)}
					</div>
				)}
			</Card>
		</div>
	);
	const penuh = segment === "riwayat" && (
		<div key={segment} className="k-dua-penuh" data-arah={arah}>
			<div
				className={canSubmitExcuse ? "k-situs-meja" : "k-daftar"}
				data-testid="screen-ABS-06"
			>
				<div className="k-daftar">
					{saringan}
					<Card>
						<div className="mb-4 flex items-center justify-between gap-2">
							<div className="flex items-center gap-2">
								<h2 className="rs-text-card-title text-[var(--rs-ink)]">
									Catatan kehadiran
								</h2>
								<span className="rs-tabular rs-text-action inline-flex h-6.25 min-w-6.25 items-center justify-center rounded-rs-full bg-[var(--rs-brand-tint)] px-2 text-[var(--rs-brand-ink)]">
									{historyItems.length}
								</span>
							</div>
						</div>
						{historyQuery.isLoading ? (
							<div className="flex flex-col gap-2">
								<SkeletonRow />
								<SkeletonRow />
							</div>
						) : historyItems.length === 0 ? (
							<EmptyState
								illustration={
									<ClockCounterClockwise size={44} weight="duotone" />
								}
								title="Riwayatnya masih kosong"
								description="Scan QR pertamamu, nanti jejaknya muncul di sini."
							/>
						) : (
							<div className="flex flex-col">
								{historyItems.map((item) => {
									const timing = formatTimingLabel(
										item.timingClass ?? item.presence,
									);
									const rowKey = item.attendanceId ?? item.event.id;
									const eventDate = item.attendanceAt ?? item.event.startsAt;
									const meta = formatScheduleMeta(eventDate);
									const methodLabel =
										item.source === "QR"
											? "Scan QR"
											: item.source === "MANUAL"
												? "Manual"
												: null;
									const tileTone =
										timing.tone === "success"
											? "active"
											: timing.tone === "warning"
												? "draft"
												: "done";
									return (
										<ScheduleRow
											key={rowKey}
											date={eventDate}
											tone={tileTone}
											muted={tileTone === "done"}
											title={item.event.title}
											status={<Badge tone={timing.tone}>{timing.label}</Badge>}
											meta={
												methodLabel
													? `${meta.startTime} WIB · ${methodLabel}`
													: `${meta.startTime} WIB`
											}
											openLabel="Detail"
											onOpen={() =>
												setSelectedHistory({
													id: rowKey,
													eventTitle: item.event.title,
													attendanceAt: item.attendanceAt,
													timingClass: item.timingClass,
													source: item.source,
													presence: item.presence,
												})
											}
										/>
									);
								})}
								{historyQuery.data?.nextOffset !== null &&
									historyQuery.data?.nextOffset !== undefined && (
										<div className="flex justify-center pt-3">
											<Button
												variant="secondary"
												size="sm"
												onClick={() => setLimit((prev) => prev + 25)}
											>
												Muat lagi
											</Button>
										</div>
									)}
							</div>
						)}
					</Card>
				</div>
				{canSubmitExcuse && (
					<Card className="k-situs-samping">
						<CardHeader eyebrow="IZIN SAYA" title="Pengajuan izin kehadiran" />
						<CardBody>
							{excusesQuery.isLoading ? (
								<SkeletonRow />
							) : (excusesQuery.data?.length ?? 0) === 0 ? (
								<p className="rs-text-support text-[var(--rs-ink-muted)]">
									Kamu belum pernah izin. Rajin!
								</p>
							) : (
								excusesQuery.data?.map((ex) => (
									<ListRow
										key={ex.id}
										title={ex.eventTitle}
										meta={`${formatExcuseKindLabel(ex.excuseKind)} · ${ex.reason}`}
										trailing={
											<Badge
												tone={
													ex.status === "APPROVED"
														? "success"
														: ex.status === "REJECTED"
															? "danger"
															: "warning"
												}
											>
												{ex.status === "APPROVED"
													? "Disetujui"
													: ex.status === "REJECTED"
														? "Ditolak"
														: "Menunggu"}
											</Badge>
										}
									/>
								))
							)}
						</CardBody>
					</Card>
				)}
			</div>
		</div>
	);
	return (
		<>
			<DuaPanel
				testId="screen-KGT-01"
				kepala={kepala}
				daftar={daftar}
				penuh={penuh}
				terpilih={terpilih}
				kunci={segment}
				arah={arah}
				art="/assets/tile-kegiatan.svg"
				isi={
					terpilih && (
						<IsiKegiatan
							key={terpilih}
							eventId={terpilih}
							onNama={onNama}
							tutup={pilihan.tutup}
						/>
					)
				}
				ajakan={{
					title: "Pilih kegiatan",
					description: "Pilih kegiatannya, nanti detailnya muncul di sini.",
				}}
			/>
			<Sheet
				open={selectedHistory !== null}
				onOpenChange={(open) => {
					if (!open) setSelectedHistory(null);
				}}
				side="compact"
				title={selectedHistory?.eventTitle ?? "Detail kehadiran"}
				footer={
					<Button variant="primary" onClick={() => setSelectedHistory(null)}>
						Tutup
					</Button>
				}
			>
				{selectedHistory && (
					<dl className="rs-text-support grid grid-cols-2 gap-3">
						<dt className="text-[var(--rs-ink-muted)]">Status ketepatan</dt>
						<dd className="rs-text-item text-[var(--rs-ink)]">
							{
								formatTimingLabel(
									selectedHistory.timingClass ?? selectedHistory.presence,
								).label
							}
						</dd>
						<dt className="text-[var(--rs-ink-muted)]">Waktu hadir</dt>
						<dd className="rs-text-item rs-tabular text-[var(--rs-ink)]">
							{selectedHistory.attendanceAt
								? new Date(selectedHistory.attendanceAt).toLocaleString("id-ID")
								: "—"}
						</dd>
						<dt className="text-[var(--rs-ink-muted)]">Metode pencatatan</dt>
						<dd className="rs-text-item text-[var(--rs-ink)]">
							{selectedHistory.source === "QR"
								? "Scan QR"
								: selectedHistory.source === "MANUAL"
									? "Manual"
									: "—"}
						</dd>
					</dl>
				)}
			</Sheet>
		</>
	);
}

export function HalamanKegiatan() {
	const [nama, setNama] = React.useState<string>();
	return (
		<HalamanLapor title="Kegiatan" nama={nama}>
			<KegiatanContent onNama={setNama} />
		</HalamanLapor>
	);
}
