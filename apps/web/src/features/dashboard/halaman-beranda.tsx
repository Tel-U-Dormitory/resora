"use client";

import {
	ArrowRight,
	CalendarCheck,
	CalendarDots,
	CaretRight,
	ClipboardText,
	ClockCountdown,
	Medal,
	NotePencil,
	QrCode,
	SquaresFour,
	Star,
} from "@phosphor-icons/react";
import { Button } from "@resora/ui/components/button";
import { CircularGauge, ProgressBar } from "@resora/ui/components/gauge";
import { ScheduleRow } from "@resora/ui/components/schedule-row";
import { cn } from "@resora/ui/lib/utils";
import { useQuery } from "@tanstack/react-query";
import * as React from "react";
import { useAccess } from "@/components/providers";
import { RouteGuard } from "@/components/route-guard";
import {
	Banner,
	type ChipBanner,
	RelBeranda,
	susunBanner,
} from "@/features/dashboard/banner";
import { type KartuTetap, Sorotan } from "@/features/dashboard/sorotan";
import type { TaskItem } from "@/features/dashboard/tugas";
import { useRouter } from "@/lib/navigasi";
import {
	getHomeSections,
	getServiceHubGroups,
	hasPermission,
} from "@/lib/rbac";
import { tanggalWib } from "@/lib/tanggal";
import { trpc } from "@/utils/trpc";

interface UbinCepat {
	id: string;
	title: string;
	status?: string;
	href: string;
	bg: string;
	art: string;
}

const CARD =
	"min-w-0 rounded-rs-xl bg-[var(--rs-glass-card-bg)] p-[var(--rs-card-pad)] shadow-[var(--rs-shadow-1)] backdrop-blur-xl [--rs-card-pad:1.125rem] @min-[600px]:[--rs-card-pad:1.375rem]";

/** Baris daftar di dalam kartu: hover melebar sampai tepi kiri-kanan kartu. */
const ROW_BLEED =
	"rs-row-bleed text-left transition-colors hover:bg-[var(--rs-surface-2)]/70";

const CARD_TITLE = "rs-text-card-title text-[var(--rs-ink)]";

const TEXT_LINK =
	"inline-flex min-h-8.5 cursor-pointer items-center gap-1 rounded-rs-full px-2.5 rs-text-action text-[var(--rs-brand-ink)] transition-colors hover:bg-[var(--rs-brand-tint)]";

const PILL_OPEN =
	"inline-flex min-h-8.5 shrink-0 cursor-pointer items-center rounded-rs-full bg-[var(--rs-glass-bg-thick)] px-3 rs-text-action text-[var(--rs-brand-ink)] shadow-[var(--rs-shadow-ctl)] backdrop-blur-xl transition-colors duration-[var(--rs-dur-fast)] hover:bg-[var(--rs-brand-tint)]";

const ROUND_ICON =
	"inline-flex size-9 shrink-0 items-center justify-center rounded-rs-full bg-[var(--rs-brand-tint)] text-[var(--rs-brand-ink)]";

function formatTime(date: Date) {
	return date
		.toLocaleTimeString("id-ID", {
			hour: "2-digit",
			minute: "2-digit",
			hour12: false,
		})
		.replace(":", ".");
}

function isSameDay(a: Date, b: Date) {
	return a.toDateString() === b.toDateString();
}

function relativeDay(date: Date, now: Date) {
	if (isSameDay(date, now)) return "Hari ini";
	const shift = (days: number) => {
		const d = new Date(now);
		d.setDate(now.getDate() + days);
		return d;
	};
	if (isSameDay(date, shift(1))) return "Besok";
	if (isSameDay(date, shift(-1))) return "Kemarin";
	return date.toLocaleDateString("id-ID", {
		weekday: "long",
		day: "numeric",
		month: "short",
	});
}

function SectionHeading({
	title,
	count,
	trailing,
}: {
	title: string;
	count?: number;
	trailing?: React.ReactNode;
}) {
	return (
		<div className="mb-3.5 flex min-h-8.5 items-center gap-2">
			<h2 className={CARD_TITLE}>{title}</h2>
			{count !== undefined && count > 0 && (
				<span className="rs-text-action rs-tabular inline-grid h-6 min-w-6 place-items-center rounded-rs-full bg-[var(--rs-brand-tint)] px-1.5 text-[var(--rs-brand-ink)]">
					{count}
				</span>
			)}
			{trailing && <div className="ml-auto">{trailing}</div>}
		</div>
	);
}

export function HalamanBeranda() {
	const router = useRouter();
	const { access } = useAccess();
	const _sections = getHomeSections(access);
	const canScan = hasPermission(access, "attendance.scan");
	const canViewEvents = hasPermission(access, "events.view");
	const canManageEvents = hasPermission(access, "events.manage");
	const canSubmitExcuse = hasPermission(access, "excuse.submit");
	const canReadPoints = hasPermission(access, "penilaian.points_read");
	const canViewPenilaian = hasPermission(access, "penilaian.view");
	const canOpenHub = hasPermission(access, "hub.layanan");
	// Banner ikut jam: susunannya dihitung ulang tiap menit.
	const [, setMenit] = React.useState(0);
	React.useEffect(() => {
		const pewaktu = setInterval(() => setMenit((n) => n + 1), 60_000);
		return () => clearInterval(pewaktu);
	}, []);
	const eventsQuery = useQuery({
		...trpc.attendance.list.queryOptions({}),
		enabled: access.authenticated && canViewEvents,
		retry: false,
	});
	const historyQuery = useQuery({
		...trpc.attendance.ownHistory.queryOptions({ limit: 10, offset: 0 }),
		enabled: access.authenticated && canScan,
		retry: false,
	});
	const summaryQuery = useQuery({
		...trpc.attendance.ownDashboardSummary.queryOptions(),
		enabled: access.authenticated && canScan,
		retry: false,
	});
	const excusesQuery = useQuery({
		...trpc.attendance.listMyExcuseRequests.queryOptions(),
		enabled: access.authenticated && canSubmitExcuse,
		retry: false,
	});
	// Same query key as the shell badge, so it is served from cache.
	const aspirasiQuery = useQuery({
		...trpc.aspiration.managed.queryOptions(),
		enabled: hasPermission(access, "aspiration.manage"),
	});
	const [semuaTugas, setSemuaTugas] = React.useState(false);
	const kamarQuery = useQuery({
		...trpc.cleanDorm.task.queryOptions(),
		enabled: hasPermission(access, "rooms.view"),
	});
	const dtQuery = useQuery({
		...trpc.dt.list.queryOptions(),
		enabled: hasPermission(access, "dt.manage"),
	});
	const evalCapsQuery = useQuery({
		...trpc.penilaian.myCapabilities.queryOptions(),
		enabled: access.authenticated && canViewPenilaian,
		staleTime: 60_000,
		retry: false,
	});
	const evalPeriodsQuery = useQuery({
		...trpc.penilaian.listPeriods.queryOptions(),
		enabled:
			access.authenticated &&
			canViewPenilaian &&
			Boolean(evalCapsQuery.data?.isSr),
		staleTime: 60_000,
		retry: false,
	});
	const activeEvalPeriodId =
		(evalPeriodsQuery.data ?? []).find((period) => period.isActive)?.id ??
		evalPeriodsQuery.data?.[0]?.id ??
		"";
	const evalEventTasksQuery = useQuery({
		...trpc.penilaian.myEventTasks.queryOptions({
			evaluationPeriodId: activeEvalPeriodId,
		}),
		enabled: Boolean(activeEvalPeriodId && evalCapsQuery.data?.isSr),
		staleTime: 60_000,
		retry: false,
	});
	const evalDeptTasksQuery = useQuery({
		...trpc.penilaian.myDepartmentTasks.queryOptions({
			evaluationPeriodId: activeEvalPeriodId,
		}),
		enabled: Boolean(
			activeEvalPeriodId && evalCapsQuery.data?.canEvaluateDepartment,
		),
		staleTime: 60_000,
		retry: false,
	});
	const now = new Date();
	const events = eventsQuery.data?.events ?? [];
	const attendedEventIds = new Set(
		(historyQuery.data?.items ?? [])
			.filter((item) => item.presence === "PRESENT")
			.map((item) => item.event.id),
	);
	const published = events.filter((ev) => ev.status === "PUBLISHED");
	const ongoing = published.filter(
		(ev) => new Date(ev.startsAt) <= now && now <= new Date(ev.endsAt),
	);
	const upcoming = published
		.filter((ev) => new Date(ev.startsAt) > now)
		.sort(
			(a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime(),
		);
	const laterToday = upcoming.filter((ev) =>
		isSameDay(new Date(ev.startsAt), now),
	);
	const overdue = canManageEvents
		? published.filter((ev) => new Date(ev.endsAt) < now)
		: [];
	const drafts = events.filter((ev) => ev.status === "DRAFT");
	const closed = events.filter((ev) => ev.status === "CLOSED");
	const pendingExcuses = (excusesQuery.data ?? []).filter(
		(ex) => ex.status === "PENDING",
	);
	const summary = summaryQuery.data;
	const summaryReady = summary?.state === "ready" ? summary : null;
	const attendancePct =
		summaryReady && summaryReady.eventCount > 0
			? Math.round((summaryReady.attendedCount / summaryReady.eventCount) * 100)
			: 0;
	// "Tugas belum selesai": hanya hal nyata yang bisa dikerjakan, dari data langsung.
	// Judul = nama objek; kata kerja jadi label status supaya baris tetap ringkas.
	const shortDate = (d: Date) =>
		isSameDay(d, now)
			? "hari ini"
			: d.toLocaleDateString("id-ID", { day: "numeric", month: "short" });
	const tasks: TaskItem[] = [];
	if (canScan) {
		for (const ev of ongoing) {
			if (attendedEventIds.has(ev.id)) continue;
			tasks.push({
				id: `scan-${ev.id}`,
				icon: <QrCode size={18} weight="bold" />,
				title: ev.title,
				status: "Belum scan",
				meta: `sampai ${formatTime(new Date(ev.endsAt))}`,
				href: "/scan",
				actionLabel: "Scan",
			});
		}
	}
	for (const ev of laterToday) {
		tasks.push({
			id: `today-${ev.id}`,
			icon: <CalendarDots size={18} weight="bold" />,
			title: ev.title,
			status: "Hari ini",
			meta: `mulai ${formatTime(new Date(ev.startsAt))}`,
			href: `/kegiatan/${ev.id}`,
			actionLabel: "Buka",
		});
	}
	for (const ev of overdue.slice(0, 2)) {
		tasks.push({
			id: `close-${ev.id}`,
			icon: <ClockCountdown size={18} weight="bold" />,
			title: ev.title,
			status: "Belum ditutup",
			meta: `berakhir ${shortDate(new Date(ev.endsAt))}`,
			href: `/kegiatan/${ev.id}`,
			actionLabel: "Tutup",
		});
	}
	const unclassifiedEvents = hasPermission(access, "events.scoring")
		? events.filter(
				(ev) =>
					ev.status !== "DRAFT" &&
					"attendanceScoringMode" in ev &&
					ev.attendanceScoringMode === null,
			)
		: [];
	if (unclassifiedEvents.length > 0) {
		const [first] = unclassifiedEvents;
		tasks.push({
			id: "unclassified",
			icon: <ClipboardText size={18} weight="bold" />,
			title:
				unclassifiedEvents.length === 1
					? (first?.title ?? "Kegiatan")
					: `${unclassifiedEvents.length} kegiatan`,
			status: "Belum diklasifikasi",
			meta: "poin belum dihitung",
			href: first ? `/kegiatan/${first.id}` : "/kegiatan",
			actionLabel: "Klasifikasi",
		});
	}
	if (drafts.length > 0) {
		tasks.push({
			id: "drafts",
			icon: <NotePencil size={18} weight="bold" />,
			title:
				drafts.length === 1
					? (drafts[0]?.title ?? "Draf kegiatan")
					: `${drafts.length} draf kegiatan`,
			status: "Belum terbit",
			href: "/kegiatan",
			actionLabel: "Terbitkan",
		});
	}
	if (pendingExcuses.length > 0) {
		tasks.push({
			id: "excuses",
			icon: <CalendarCheck size={18} weight="bold" />,
			title:
				pendingExcuses.length === 1
					? (pendingExcuses[0]?.eventTitle ?? "Izin kehadiran")
					: `${pendingExcuses.length} izin kehadiran`,
			status: "Menunggu keputusan",
			href: "/kegiatan?segmen=riwayat",
			actionLabel: "Lihat",
		});
	}
	const aspirasiBaru = (aspirasiQuery.data ?? []).filter(
		(a) => a.status === "MASUK",
	).length;
	if (aspirasiBaru > 0) {
		tasks.push({
			id: "aspirasi",
			icon: <ClipboardText size={18} weight="bold" />,
			title: `${aspirasiBaru} aspirasi baru`,
			status: "Belum ditinjau",
			href: "/aspirasi",
			actionLabel: "Tinjau",
		});
	}
	const kamar = kamarQuery.data;
	if (kamar && kamar.sisa > 0) {
		tasks.push({
			id: "kebersihan",
			icon: <ClipboardText size={18} weight="bold" />,
			title: kamar.nama,
			status: `${kamar.sisa} kamar belum`,
			meta: `sampai ${shortDate(new Date(`${kamar.selesai}T00:00:00`))}`,
			href: "/kebersihan",
			actionLabel: "Periksa",
		});
	}
	const calonDt = (dtQuery.data ?? []).filter(
		(a) => a.keadaan === "CALON",
	).length;
	if (calonDt > 0) {
		tasks.push({
			id: "calon-dt",
			icon: <ClipboardText size={18} weight="bold" />,
			title: `${calonDt} calon Dorm Team`,
			status: "Belum diputuskan",
			href: "/dt",
			actionLabel: "Tinjau",
		});
	}
	const pendingEvalEvents = (evalEventTasksQuery.data ?? [])
		.map((task) => ({
			...task,
			pendingCount: task.targets.filter((target) => !target.submission).length,
		}))
		.filter((task) => task.canSubmit && task.pendingCount > 0);
	for (const task of pendingEvalEvents.slice(0, 2)) {
		tasks.push({
			id: `eval-event-${task.periodEventId}`,
			icon: <Star size={18} weight="bold" />,
			title: task.title,
			status: "Belum dinilai",
			meta: `${task.pendingCount} rekan menunggu`,
			href: `/penilaian?tab=tugas&eventId=${encodeURIComponent(task.eventId)}`,
			actionLabel: "Nilai",
		});
	}
	const pendingDeptTargets = (evalDeptTasksQuery.data?.targets ?? []).filter(
		(target) => !target.submission && !target.filledByOther,
	);
	if (evalDeptTasksQuery.data?.canSubmit && pendingDeptTargets.length > 0) {
		tasks.push({
			id: "eval-department",
			icon: <Star size={18} weight="bold" />,
			title: `Penilaian departemen TW ${evalDeptTasksQuery.data.quarterNumber}`,
			status: "Belum dinilai",
			meta: `${pendingDeptTargets.length} anggota menunggu`,
			href: "/penilaian?tab=tugas&fokus=departemen",
			actionLabel: "Nilai",
		});
	}
	// Empat baris teratas; tugas klasifikasi selalu dapat satu slot agar tak
	// tenggelam oleh banyak kegiatan berjalan.
	const visibleTasks = tasks.slice(0, semuaTugas ? tasks.length : 4);
	const classifyTask = tasks.find((task) => task.id === "unclassified");
	if (classifyTask && !visibleTasks.includes(classifyTask))
		visibleTasks[visibleTasks.length - 1] = classifyTask;
	const evalTask = tasks.find((task) => task.id.startsWith("eval-"));
	if (evalTask && !visibleTasks.includes(evalTask)) {
		const replaceIdx = visibleTasks.findLastIndex(
			(task) => task.id !== "unclassified",
		);
		if (replaceIdx >= 0) visibleTasks[replaceIdx] = evalTask;
	}
	const tasksLoading =
		eventsQuery.isLoading || historyQuery.isLoading || excusesQuery.isLoading;
	// Hero carousel: one slide about today, one about what comes next.
	const firstName = (access.displayName || "Pengguna").split(" ")[0] ?? "";
	const unscanned = canScan
		? ongoing.filter((ev) => !attendedEventIds.has(ev.id))
		: [];
	const nextEvent = upcoming[0];
	const periodLabel = summary?.periodName
		? `Periode ${summary.periodName}`
		: "Periode 2026/2027";
	const calonChip: (ChipBanner | false | null)[] = [
		upcoming.length > 0 && {
			key: "agenda",
			icon: <CalendarDots size={14} weight="bold" aria-hidden="true" />,
			label: `${upcoming.length} agenda`,
		},
		upcoming.length === 0 &&
			summaryReady &&
			summaryReady.eventCount > 0 && {
				key: "hadir",
				icon: <CalendarCheck size={14} weight="bold" aria-hidden="true" />,
				label: `${attendancePct}% hadir`,
			},
		summaryReady && {
			key: "poin",
			icon: <Medal size={14} weight="fill" aria-hidden="true" />,
			label: `${summaryReady.totalPoints} poin`,
		},
	];
	const heroChips = calonChip.filter((chip) => !!chip);
	const nilaiTertunda = tasks.filter((task) => task.id.startsWith("eval-"));
	// Tenggat terdekat: batas per kegiatan bila ada, selain itu akhir periode penilaian.
	const akhirPeriode = (evalPeriodsQuery.data ?? []).find(
		(period) => period.id === activeEvalPeriodId,
	)?.endsOn;
	const tenggatNilai = [
		akhirPeriode,
		...pendingEvalEvents.map(
			(task) =>
				task.evaluationClosesAt &&
				tanggalWib(new Date(task.evaluationClosesAt)),
		),
	]
		.filter((t) => typeof t === "string")
		.filter((t) => t >= tanggalWib(now))
		.sort()[0];
	const layanan = getServiceHubGroups(access);
	const heroSlides = susunBanner({
		kini: now,
		nama: firstName,
		bolehScan: canScan,
		belumScan: unscanned,
		tugas: tasks,
		nilai: nilaiTertunda[0] && {
			tenggat: tenggatNilai,
			jumlah: nilaiTertunda.length,
			judul: nilaiTertunda[0].title,
			href: nilaiTertunda[0].href,
		},
		kamar,
		berikut: nextEvent,
		jam: (waktu: string) => formatTime(new Date(waktu)),
		hari: (waktu: string) => relativeDay(new Date(waktu), now),
		chips: heroChips.slice(0, 2),
		periode: periodLabel,
	});
	// Pengisi Sorotan saat tidak ada kabar penting.
	const calonSorotan: (KartuTetap | false | null)[] = [
		canReadPoints &&
			summaryReady && {
				id: "poin",
				nada: "gold",
				angka: summaryReady.totalPoints,
				judul: "Poin kehadiran",
				isi: `${summaryReady.attendedCount} dari ${summaryReady.eventCount} kegiatan dihadiri di ${summaryReady.periodName}.`,
				aksi: "Lihat nilai saya",
				href: "/penilaian?tab=saya",
			},
		canSubmitExcuse && {
			id: "riwayat",
			nada: "mint",
			gambar: "/assets/tile-dokumen.svg",
			judul: "Riwayat & izin",
			isi:
				pendingExcuses.length > 0
					? `${pendingExcuses.length} izin masih menunggu keputusan.`
					: undefined,
			aksi: "Lihat riwayat",
			href: "/kegiatan?segmen=riwayat",
		},
	];
	const sorotanTetap = calonSorotan.filter((kartu) => !!kartu);
	const calonUbin: (UbinCepat | false)[] = [
		canScan && {
			id: "tile-scan",
			title: "Scan kehadiran",
			status:
				ongoing.length > 0
					? `${ongoing.length} kegiatan berlangsung`
					: "Lagi nggak ada yang berlangsung",
			href: "/scan",
			bg: "var(--rs-tile-pink)",
			art: "/assets/tile-qr.svg",
		},
		canViewEvents && {
			id: "tile-kegiatan",
			title: "Kegiatan",
			status: `${upcoming.length} agenda mendatang`,
			href: "/kegiatan",
			bg: "var(--rs-tile-mint)",
			art: "/assets/tile-kegiatan.svg",
		},
		canSubmitExcuse && {
			id: "tile-riwayat",
			title: "Riwayat kehadiran",
			status: summaryReady
				? `${summaryReady.attendedCount} kali hadir`
				: "Catatan scan kamu",
			href: "/kegiatan?segmen=riwayat",
			bg: "var(--rs-tile-blue)",
			art: "/assets/tile-dokumen.svg",
		},
		canReadPoints && {
			id: "tile-poin",
			title: "Poin kehadiran",
			status: summaryReady
				? `${summaryReady.totalPoints} poin periode ini`
				: "Rekap per periode",
			href: "/penilaian?tab=saya",
			bg: "var(--rs-tile-blue)",
			art: "/assets/tile-penilaian.svg",
		},
		canOpenHub && {
			id: "tile-layanan",
			title: "Layanan",
			href: "/layanan",
			bg: "var(--rs-tile-mint)",
			art: "/assets/tile-spotlight.svg",
		},
	];
	const quickTiles = calonUbin.filter((ubin) => !!ubin);
	// Di HP, layanan dibuka dengan mengusap banner.
	const tilesHp = quickTiles.filter((tile) => tile.id !== "tile-layanan");
	const statusRows = [
		{ id: "aktif", label: "Aktif", count: published.length },
		{ id: "draf", label: "Draf", count: drafts.length },
		{ id: "selesai", label: "Selesai", count: closed.length },
	];
	return (
		<RouteGuard title="Beranda">
			<div className="@container">
				<div className="grid @min-[1100px]:grid-cols-6 @min-[720px]:grid-cols-2 grid-cols-1 @min-[720px]:gap-6 gap-4">
					<RelBeranda layanan={layanan}>
						<Banner
							slides={heroSlides}
							adaLayanan={layanan.length > 0}
							aksiLain={
								canViewEvents && {
									label: "Kegiatan",
									href: "/kegiatan",
									icon: <CalendarDots size={16} weight="bold" />,
								}
							}
						/>
					</RelBeranda>
					{access.session?.mustChangePassword && (
						<section
							aria-label="Ganti password"
							className={cn(
								CARD,
								"order-1 @min-[1100px]:col-span-6 @min-[720px]:col-span-2 flex flex-col gap-3",
							)}
						>
							<div>
								<h2 className={CARD_TITLE}>Ganti password dulu</h2>
								<p className="rs-text-support mt-1 text-[var(--rs-ink-muted)]">
									Password-mu masih yang sementara. Bikin yang baru, semua menu
									langsung terbuka.
								</p>
							</div>
							<Button
								variant="primary"
								className="self-start"
								onClick={() => router.push("/saya?aksi=password")}
							>
								Ganti password
							</Button>
						</section>
					)}
					<section
						aria-label="Tugas belum selesai"
						className={cn(
							CARD,
							"@container/tasks order-2 @min-[1100px]:col-span-2 flex flex-col",
						)}
					>
						<SectionHeading title="Tugas belum selesai" count={tasks.length} />
						{tasksLoading ? (
							<p className="rs-text-meta my-auto py-3 text-[var(--rs-ink-muted)]">
								Memuat tugas…
							</p>
						) : visibleTasks.length === 0 ? (
							<div
								data-testid="home-tasks-empty"
								className="my-auto grid justify-items-center gap-1.5 px-2 pt-5 pb-7 text-center"
							>
								<img
									src="/assets/galih-setuju.webp"
									alt=""
									aria-hidden="true"
									className="h-28 w-auto object-contain"
								/>
								<strong className={CARD_TITLE}>Semua beres</strong>
								<span className="rs-text-support text-[var(--rs-ink-muted)]">
									Nggak ada tugas nyangkut. Silakan rebahan dengan tenang.
								</span>
							</div>
						) : (
							<ol className="flex flex-1 flex-col justify-start">
								{visibleTasks.map((task) => (
									<li
										key={task.id}
										data-testid={`home-task-${task.id}`}
										className={cn(
											"flex [&+&]:border-[var(--rs-line)] [&+&]:border-t",
											visibleTasks.length > 2 && "flex-1",
										)}
									>
										<button
											type="button"
											onClick={() => router.push(task.href)}
											className={cn(
												"group grid w-full cursor-pointer grid-cols-[2.25rem_minmax(0,1fr)_auto] items-center gap-3 py-2.5",
												ROW_BLEED,
											)}
										>
											<span aria-hidden="true" className={ROUND_ICON}>
												{task.icon}
											</span>
											<span className="grid min-w-0 gap-0.5">
												<strong className="rs-text-item line-clamp-2 text-[var(--rs-ink)]">
													{task.title}
												</strong>
												<small className="rs-text-meta truncate text-[var(--rs-ink-muted)]">
													<strong className="text-[var(--rs-brand-ink)]">
														{task.status}
													</strong>
													{task.meta ? ` · ${task.meta}` : ""}
												</small>
											</span>
											<span aria-hidden="true" className="flex items-center">
												<span
													className={cn(
														PILL_OPEN,
														"@min-[340px]/tasks:inline-flex hidden",
													)}
												>
													{task.actionLabel}
												</span>
												<CaretRight
													size={16}
													weight="bold"
													className="@min-[340px]/tasks:hidden text-[var(--rs-ink-subtle)] transition-transform group-hover:translate-x-0.5"
												/>
											</span>
										</button>
									</li>
								))}
							</ol>
						)}
						{tasks.length > 4 && !tasksLoading && (
							<button
								type="button"
								className="k-tautan-baris rs-text-action self-start text-[var(--rs-brand-ink)]"
								aria-expanded={semuaTugas}
								onClick={() => setSemuaTugas((s) => !s)}
							>
								{semuaTugas
									? "Tampilkan lebih sedikit"
									: `Lihat ${tasks.length - visibleTasks.length} tugas lain`}
							</button>
						)}
					</section>
					<Sorotan
						userId={access.session?.userId}
						tetap={sorotanTetap}
						kepala={<SectionHeading title="Sorotan" />}
						className={cn(
							CARD,
							"@min-[1100px]:order-3 @min-[720px]:order-4 order-3 @min-[1100px]:col-span-6 @min-[720px]:col-span-2 bg-[image:var(--rs-spot-section-bg)]",
						)}
					/>
					{quickTiles.length > 0 && (
						<section
							aria-label="Akses cepat"
							className={cn(
								CARD,
								!tilesHp.length && "k-hanya-lebar",
								"@min-[1100px]:order-5 order-6 @min-[1100px]:col-span-6 @min-[720px]:col-span-2",
							)}
						>
							<SectionHeading title="Akses cepat" />
							<div className="grid @min-[720px]:auto-rows-fr @min-[1100px]:grid-cols-5 @min-[720px]:grid-cols-6 grid-cols-2 gap-3">
								{quickTiles.map((tile, idx) => (
									<button
										key={tile.id}
										type="button"
										onClick={() => router.push(tile.href)}
										style={{ backgroundImage: tile.bg }}
										className={cn(
											tile.id === "tile-layanan" && "k-hanya-lebar",
											"group relative flex min-h-38 min-w-0 cursor-pointer flex-col justify-between gap-1.5 overflow-hidden rounded-rs-lg px-3.5 pt-3.5 text-left shadow-[var(--rs-shadow-1)] transition-shadow duration-[var(--rs-dur-fast)] hover:shadow-[var(--rs-shadow-2)]",
											"@min-[1100px]:col-span-1 @min-[720px]:col-span-2",
											idx >= 3 && "@min-[720px]:col-span-3",
											idx % 2 === 0 &&
												idx >= tilesHp.length - 1 &&
												"col-span-2 @min-[720px]:min-h-38 min-h-0 flex-row @min-[720px]:flex-col items-center @min-[720px]:items-stretch @min-[720px]:pb-0 pb-3.5 @min-[720px]:[&>img]:h-24 [&>img]:h-16",
										)}
									>
										<span className="grid min-w-0 gap-0.5">
											<strong className="rs-text-title text-[var(--rs-ink)]">
												{tile.title}
											</strong>
											{tile.status && (
												<small className="rs-text-meta text-[var(--rs-ink-muted)]">
													{tile.status}
												</small>
											)}
										</span>
										<img
											src={tile.art}
											alt=""
											aria-hidden="true"
											className="h-24 w-auto self-center object-contain transition-transform duration-[var(--rs-dur-fast)] group-hover:-translate-y-0.5"
										/>
									</button>
								))}
							</div>
						</section>
					)}
					{summaryReady && (
						<section
							aria-label="Kehadiran periode ini"
							className={cn(
								CARD,
								"@min-[1100px]:order-6 order-7 @min-[1100px]:col-span-2 flex flex-col gap-2.5 bg-[image:var(--rs-tile-mint)]",
							)}
						>
							<SectionHeading title={`Kehadiran ${summaryReady.periodName}`} />
							<div className="flex items-center justify-between gap-2">
								<div className="rs-tabular flex items-baseline gap-1.5">
									<span className="rs-text-stat text-[var(--rs-ink)]">
										{summaryReady.attendedCount}
									</span>
									<span className="rs-text-card-title text-[var(--rs-ink-muted)]">
										{"/ "}
										{summaryReady.eventCount}
									</span>
								</div>
								<CircularGauge
									value={attendancePct}
									ariaLabel="Persentase kehadiran periode ini"
								/>
							</div>
							<p className="rs-text-support text-[var(--rs-ink-muted)]">
								{summaryReady.absentCount > 0
									? `${summaryReady.absentCount} kegiatan terlewat. Lain kali berhalangan, ajukan izin dulu, ya.`
									: summaryReady.eventCount > 0
										? "Nggak pernah bolos di periode ini. Legend!"
										: "Belum ada kegiatan di periode ini. Santai dulu."}
							</p>
							<button
								type="button"
								onClick={() =>
									router.push(
										nextEvent ? `/kegiatan/${nextEvent.id}` : "/kegiatan",
									)
								}
								className="mt-auto grid w-full cursor-pointer grid-cols-[1.75rem_minmax(0,1fr)_2.5rem] items-center gap-3 rounded-rs-lg bg-[var(--rs-surface)] py-2.5 pr-2.5 pl-3.5 text-left shadow-[var(--rs-shadow-1)]"
							>
								<CalendarDots
									size={24}
									weight="fill"
									aria-hidden="true"
									className="text-[var(--rs-brand)]"
								/>
								<span className="grid min-w-0 gap-0.5">
									<small className="rs-text-caption text-[var(--rs-ink-muted)]">
										Kegiatan berikutnya
									</small>
									<strong className="rs-text-item truncate text-[var(--rs-ink)]">
										{nextEvent ? nextEvent.title : "Belum ada agenda"}
									</strong>
								</span>
								<span className="grid size-10 place-items-center rounded-rs-full bg-[var(--rs-brand)] text-[var(--rs-on-brand)]">
									<ArrowRight size={16} weight="bold" aria-hidden="true" />
								</span>
							</button>
						</section>
					)}
					{canViewEvents && events.length > 0 && (
						<section
							aria-label="Status kegiatan"
							className={cn(
								CARD,
								"@min-[1100px]:order-7 order-8 @min-[1100px]:col-span-2 flex flex-col",
							)}
						>
							<SectionHeading
								title="Status kegiatan"
								trailing={
									<button
										type="button"
										onClick={() => router.push("/kegiatan")}
										className={TEXT_LINK}
									>
										Buka{" "}
										<CaretRight size={13} weight="bold" aria-hidden="true" />
									</button>
								}
							/>
							<div className="mb-4.5 flex flex-wrap items-baseline gap-x-2 gap-y-1.5">
								<strong className="rs-text-stat text-[var(--rs-ink)]">
									{closed.length}
								</strong>
								<span className="rs-text-support text-[var(--rs-ink-muted)]">
									{"dari "}
									{events.length}
									{" kegiatan selesai"}
								</span>
								<span className="rs-text-action rs-tabular ml-auto rounded-rs-full bg-[var(--rs-surface-2)] px-2.5 py-1 text-[var(--rs-ink)]">
									{Math.round((closed.length / events.length) * 100)}%
								</span>
							</div>
							<div className="grid gap-0.5">
								{statusRows.map((row) => (
									<div
										key={row.id}
										className="grid grid-cols-[4.5rem_minmax(0,1fr)_2.5rem] items-center gap-3 py-2"
									>
										<span className="rs-text-item text-[var(--rs-ink)]">
											{row.label}
										</span>
										<ProgressBar
											value={Math.round((row.count / events.length) * 100)}
											ariaLabel={`Kegiatan ${row.label.toLowerCase()}`}
										/>
										<span className="rs-text-action rs-tabular text-right text-[var(--rs-ink-muted)]">
											{row.count}
										</span>
									</div>
								))}
							</div>
						</section>
					)}
					{canViewEvents && (
						<section
							aria-label="Agenda mendatang"
							className={cn(
								CARD,
								"@min-[1100px]:order-8 @min-[720px]:order-3 order-4 @min-[1100px]:col-span-2 flex flex-col",
							)}
						>
							<SectionHeading
								title="Agenda mendatang"
								trailing={
									<button
										type="button"
										onClick={() => router.push("/kegiatan")}
										className={TEXT_LINK}
									>
										Lihat semua{" "}
										<CaretRight size={13} weight="bold" aria-hidden="true" />
									</button>
								}
							/>
							{upcoming.length === 0 ? (
								<p className="rs-text-meta my-auto py-3 text-[var(--rs-ink-muted)]">
									{eventsQuery.isLoading
										? "Memuat agenda…"
										: "Belum ada agenda. Bebas tugas dulu!"}
								</p>
							) : (
								<div className="flex flex-col">
									{upcoming.slice(0, 3).map((ev) => {
										const start = new Date(ev.startsAt);
										return (
											<ScheduleRow
												key={ev.id}
												size="sm"
												date={start}
												title={ev.title}
												meta={`${formatTime(start)} · ${relativeDay(start, now)}`}
												onOpen={() => router.push(`/kegiatan/${ev.id}`)}
											/>
										);
									})}
								</div>
							)}
						</section>
					)}
					{!canViewEvents && canOpenHub && quickTiles.length === 0 && (
						<button
							type="button"
							onClick={() => router.push("/layanan")}
							className={cn(CARD, "order-9 flex items-center gap-3 text-left")}
						>
							<span aria-hidden="true" className={ROUND_ICON}>
								<SquaresFour size={18} weight="bold" />
							</span>
							<strong className="rs-text-item flex-1 text-[var(--rs-ink)]">
								Buka semua layanan
							</strong>
							<CaretRight size={16} weight="bold" aria-hidden="true" />
						</button>
					)}
				</div>
			</div>
		</RouteGuard>
	);
}
