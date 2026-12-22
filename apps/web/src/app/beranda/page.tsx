"use client";

import {
	ArrowRight,
	CalendarCheck,
	CalendarDots,
	CaretRight,
	ClipboardText,
	ClockCountdown,
	Medal,
	Megaphone,
	NotePencil,
	QrCode,
	SquaresFour,
	Star,
	Sun,
} from "@phosphor-icons/react";
import { Button } from "@resora/ui/components/button";
import { CircularGauge, ProgressBar } from "@resora/ui/components/gauge";
import { ScheduleRow } from "@resora/ui/components/schedule-row";
import { cn } from "@resora/ui/lib/utils";
import { useQuery } from "@tanstack/react-query";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import * as React from "react";
import { useAccess } from "@/components/providers";
import { openAnnouncementsSheet } from "@/components/resora-shell";
import { RouteGuard } from "@/components/route-guard";
import { getHomeSections, hasPermission } from "@/lib/rbac";
import { trpc } from "@/utils/trpc";

/*
 * Beranda mengikuti grid Beranda EISD (`.bd-grid`), diukur dari lebar konten:
 *   < 720px   : 1 kolom  — hero · tugas · sorotan · agenda · pintasan · akses cepat · kehadiran · status
 *   720–1099  : 2 kolom  — hero | tugas+agenda | sorotan | pintasan | akses cepat | kehadiran+status
 *   ≥ 1100px  : 6 kolom  — hero(4)+tugas(2) | sorotan | pintasan | akses cepat | kehadiran(2)+status(2)+agenda(2)
 */

type TaskItem = {
	id: string;
	icon: React.ReactNode;
	title: string;
	/** Label status singkat (kata kerja tugasnya), tampil berwarna di baris kedua. */
	status: string;
	/** Keterangan singkat satu baris setelah status. */
	meta?: string;
	href: string;
	actionLabel: string;
};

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

export default function BerandaPage() {
	const router = useRouter();
	const { access } = useAccess();
	const sections = getHomeSections(access);
	const canScan = hasPermission(access, "attendance.scan");
	const canViewEvents = hasPermission(access, "events.view");
	const canManageEvents = hasPermission(access, "events.manage");
	const canSubmitExcuse = hasPermission(access, "excuse.submit");
	const canReadBroadcast = hasPermission(access, "broadcast.read");
	const canReadPoints = hasPermission(access, "penilaian.points_read");
	const canViewPenilaian = hasPermission(access, "penilaian.view");
	const canOpenHub = hasPermission(access, "hub.layanan");
	const [slide, setSlide] = React.useState(0);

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
	const broadcastsQuery = useQuery({
		...trpc.broadcast.list.queryOptions({
			view: "ACTIVE",
			limit: 20,
			offset: 0,
		}),
		enabled: access.authenticated && canReadBroadcast,
		staleTime: 60_000,
		retry: false,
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
	const broadcasts = broadcastsQuery.data?.items ?? [];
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
	const visibleTasks = tasks.slice(0, 4);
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
	const firstName = (access.displayName || "Pengguna").split(" ")[0];
	const unscanned = canScan
		? ongoing.filter((ev) => !attendedEventIds.has(ev.id))
		: [];
	const nextEvent = upcoming[0];
	const primaryHref = canScan ? "/scan" : (sections[0]?.href ?? "/kegiatan");
	const primaryLabel = canScan
		? unscanned.length > 0
			? "Scan hadir"
			: "Scan QR"
		: (sections[0]?.actionLabel ?? "Buka kegiatan");
	const periodLabel = summary?.periodName
		? `Periode ${summary.periodName}`
		: "Periode 2026/2027";
	const topTask = tasks[0];
	const heroChips = [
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
	].filter(Boolean) as Array<{
		key: string;
		icon: React.ReactNode;
		label: string;
	}>;
	const heroSlides = [
		{
			id: "today",
			live: unscanned.length > 0,
			eyebrow: unscanned.length > 0 ? "Sedang berlangsung" : periodLabel,
			title:
				unscanned.length > 0
					? `Hai, ${firstName}.\nSaatnya scan hadir.`
					: tasks.length > 0
						? `Hai, ${firstName}.\n${tasks.length} tugas belum selesai.`
						: `Hai, ${firstName}.\nSemua beres.`,
			note:
				unscanned.length > 0
					? `${unscanned[0]?.title} · sampai ${formatTime(new Date(unscanned[0]?.endsAt ?? now))} WIB`
					: topTask
						? `Prioritas: ${topTask.title}`
						: nextEvent
							? `Berikutnya: ${nextEvent.title} · ${relativeDay(new Date(nextEvent.startsAt), now)}, ${formatTime(new Date(nextEvent.startsAt))} WIB`
							: "Tidak ada kegiatan atau izin yang tertunda.",
			chips: heroChips.slice(0, 2),
			action: {
				label: primaryLabel,
				href: primaryHref,
				showScanIcon: canScan,
			},
		},
		nextEvent && {
			id: "next",
			live: false,
			eyebrow: "Kegiatan berikutnya",
			title: nextEvent.title,
			note: `${relativeDay(new Date(nextEvent.startsAt), now)}, ${formatTime(new Date(nextEvent.startsAt))}–${formatTime(new Date(nextEvent.endsAt))} WIB.`,
			chips: [] as Array<{
				key: string;
				icon: React.ReactNode;
				label: string;
			}>,
			action: {
				label: "Lihat detail",
				href: `/kegiatan/${nextEvent.id}`,
				showScanIcon: false,
			},
		},
	].filter(Boolean) as Array<{
		id: string;
		live: boolean;
		eyebrow: string;
		title: string;
		note: string;
		chips: Array<{ key: string; icon: React.ReactNode; label: string }>;
		action: { label: string; href: string; showScanIcon: boolean };
	}>;
	const activeSlide = heroSlides[Math.min(slide, heroSlides.length - 1)];

	// "Sorotan" (EISD `Hasil semestermu`): up to three highlight cards.
	const latestBroadcast = broadcasts[0];
	const spotCards = [
		canReadBroadcast &&
			latestBroadcast && {
				id: "spot-pengumuman",
				tone: "dark" as const,
				art: "/assets/tile-spotlight.svg",
				title: "Pengumuman terbaru",
				body: latestBroadcast.title,
				cta: "Baca pengumuman",
				onClick: openAnnouncementsSheet,
			},
		canReadPoints &&
			summaryReady && {
				id: "spot-poin",
				tone: "gold" as const,
				badge: String(summaryReady.totalPoints),
				title: "Poin kehadiran",
				body: `${summaryReady.attendedCount} dari ${summaryReady.eventCount} kegiatan dihadiri di ${summaryReady.periodName}.`,
				cta: "Lihat nilai saya",
				onClick: () => router.push("/penilaian?tab=saya" as Route),
			},
		canSubmitExcuse && {
			id: "spot-riwayat",
			tone: "mint" as const,
			art: "/assets/tile-dokumen.svg",
			title: "Riwayat & izin",
			body:
				pendingExcuses.length > 0
					? `${pendingExcuses.length} izin masih menunggu keputusan.`
					: "Cek catatan kehadiran dan status izinmu.",
			cta: "Lihat riwayat",
			onClick: () => router.push("/kegiatan?segmen=riwayat" as Route),
		},
	].filter(Boolean) as Array<{
		id: string;
		tone: "dark" | "gold" | "mint";
		art?: string;
		badge?: string;
		title: string;
		body: string;
		cta: string;
		onClick: () => void;
	}>;

	const quickTiles = [
		canScan && {
			id: "tile-scan",
			title: "Scan kehadiran",
			status:
				ongoing.length > 0
					? `${ongoing.length} kegiatan berlangsung`
					: "Tidak ada yang berlangsung",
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
			status: "Asrama, kelola, administrasi",
			href: "/layanan",
			bg: "var(--rs-tile-mint)",
			art: "/assets/tile-spotlight.svg",
		},
	].filter(Boolean) as Array<{
		id: string;
		title: string;
		status: string;
		href: string;
		bg: string;
		art: string;
	}>;

	const statusRows = [
		{ id: "aktif", label: "Aktif", count: published.length },
		{ id: "draf", label: "Draf", count: drafts.length },
		{ id: "selesai", label: "Selesai", count: closed.length },
	];

	return (
		<RouteGuard title="Beranda">
			<div className="@container">
				<div className="grid @min-[1100px]:grid-cols-6 @min-[720px]:grid-cols-2 grid-cols-1 @min-[720px]:gap-6 gap-4">
					{/* HERO — EISD `.bd-hero` */}
					<section
						aria-label="Sambutan"
						aria-roledescription="carousel"
						className="relative isolate order-1 @min-[1100px]:col-span-4 @min-[720px]:col-span-2 flex @min-[720px]:min-h-80 min-w-0 overflow-hidden rounded-rs-xl bg-[image:var(--rs-hero)] text-[var(--rs-on-hero)] shadow-[var(--rs-shadow-2)]"
					>
						<img
							src="/assets/dashboard-resora-asset.jpeg"
							alt=""
							aria-hidden="true"
							className="pointer-events-none absolute -top-1 @min-[560px]:top-0 -right-4 @min-[560px]:right-0 -z-10 @min-[560px]:h-full h-[62%] w-auto max-w-none select-none @min-[560px]:opacity-100 opacity-80 @min-[560px]:[mask-image:linear-gradient(to_right,transparent_0%,black_32%)] [mask-composite:intersect] [mask-image:linear-gradient(to_bottom,black_55%,transparent_96%),linear-gradient(to_right,transparent_0%,transparent_18%,black_58%)]"
						/>
						<div className="flex w-full min-w-0 @min-[560px]:max-w-[min(58cqi,34rem)] max-w-full flex-col gap-3.5 @min-[560px]:px-6.5 px-5 @min-[560px]:py-6.5 py-5">
							{activeSlide && (
								<div
									key={activeSlide.id}
									className="grid flex-1 grid-rows-[auto_1fr_auto] gap-3 motion-safe:animate-[rs-motion-rise_var(--rs-dur-base)_var(--rs-ease-out)]"
								>
									<div className="space-y-2">
										<p className="@min-[560px]:max-w-none max-w-[60%]">
											<span className="rs-text-eyebrow inline-flex items-center gap-1.5 rounded-rs-full bg-[var(--rs-hero-chip-bg)] px-2.5 py-1 backdrop-blur-md">
												{activeSlide.live && (
													<span
														aria-hidden="true"
														className="size-1.5 rounded-rs-full bg-[var(--rs-on-hero)] motion-safe:animate-pulse"
													/>
												)}
												{activeSlide.eyebrow}
											</span>
										</p>
										<h1 className="rs-text-hero @min-[560px]:max-w-none max-w-[60%] whitespace-pre-line">
											{activeSlide.title}
										</h1>
										<p className="rs-text-support line-clamp-2 @min-[560px]:max-w-[38ch] max-w-[60%] opacity-90">
											{activeSlide.note}
										</p>
									</div>
									<div className="flex items-start">
										{activeSlide.chips.length > 0 && (
											<div className="flex flex-wrap gap-2">
												{activeSlide.chips.map((chip) => (
													<span
														key={chip.key}
														className="rs-text-chip rs-tabular inline-flex items-center gap-1.5 rounded-rs-full bg-[var(--rs-hero-chip-bg)] px-3 py-1 backdrop-blur-md"
													>
														{chip.icon}
														{chip.label}
													</span>
												))}
											</div>
										)}
									</div>
									<div className="flex @min-[560px]:flex-row flex-col @min-[560px]:items-center @min-[560px]:gap-2.5 gap-2 pt-1">
										<div className="grid auto-cols-fr grid-flow-col gap-2.5">
											<Button
												variant="secondary"
												block
												leadingIcon={
													activeSlide.action.showScanIcon ? (
														<QrCode size={16} weight="bold" />
													) : undefined
												}
												onClick={() =>
													router.push(activeSlide.action.href as Route)
												}
											>
												{activeSlide.action.label}
											</Button>
											{canViewEvents && (
												<Button
													variant="secondary"
													block
													className="@min-[560px]:hidden bg-[var(--rs-scrim)] text-[var(--rs-on-hero)] hover:bg-[var(--rs-scrim)]"
													leadingIcon={<CalendarDots size={16} weight="bold" />}
													onClick={() => router.push("/kegiatan" as Route)}
												>
													Kegiatan
												</Button>
											)}
										</div>
										{heroSlides.length > 1 && (
											<div className="@min-[560px]:ml-1 flex items-center justify-center">
												{heroSlides.map((s, idx) => (
													<button
														key={s.id}
														type="button"
														aria-label={`Slide ${idx + 1}`}
														aria-pressed={s.id === activeSlide.id}
														onClick={() => setSlide(idx)}
														className="grid h-11 w-7 cursor-pointer place-items-center rounded-rs-sm"
													>
														<span
															className={cn(
																"h-1.5 rounded-rs-full bg-[var(--rs-on-hero)] transition-[width,opacity] duration-[var(--rs-dur-base)]",
																s.id === activeSlide.id
																	? "w-4.5 opacity-100"
																	: "w-1.5 opacity-45",
															)}
														/>
													</button>
												))}
											</div>
										)}
									</div>
								</div>
							)}
						</div>
						{canViewEvents && (
							<button
								type="button"
								onClick={() => router.push("/kegiatan" as Route)}
								className="rs-text-button absolute right-4 bottom-4 @min-[560px]:inline-flex hidden min-h-11 cursor-pointer items-center gap-2 rounded-rs-full bg-[var(--rs-scrim)] px-4.5 text-[var(--rs-on-hero)] backdrop-blur-md transition-transform duration-[var(--rs-dur-press)] active:scale-[0.96]"
							>
								<CalendarDots size={16} weight="bold" aria-hidden="true" />
								Kegiatan saya
							</button>
						)}
					</section>

					{/* TUGAS BELUM SELESAI — EISD `.bd-tasks` */}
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
								<span className="mb-1.5 grid size-14 place-items-center rounded-rs-full bg-[var(--rs-accent-tint)] text-[var(--rs-accent-ink)]">
									<Sun size={28} weight="fill" aria-hidden="true" />
								</span>
								<strong className={CARD_TITLE}>Semua beres</strong>
								<span className="rs-text-support text-[var(--rs-ink-muted)]">
									Tidak ada tugas yang tertunda.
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
											onClick={() => router.push(task.href as Route)}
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
					</section>

					{/* SOROTAN — EISD `.bd-spot` (Hasil semestermu) */}
					{spotCards.length > 0 && (
						<section
							aria-label="Sorotan"
							className={cn(
								CARD,
								"@min-[1100px]:order-3 @min-[720px]:order-4 order-3 @min-[1100px]:col-span-6 @min-[720px]:col-span-2 bg-[image:var(--rs-spot-section-bg)]",
							)}
						>
							<SectionHeading title="Sorotan" />
							<ul
								className={cn(
									"grid grid-cols-1 gap-3",
									spotCards.length > 1 && "@min-[720px]:grid-cols-2",
									spotCards.length > 2 && "@min-[1100px]:grid-cols-3",
								)}
							>
								{spotCards.map((card) => (
									<li
										key={card.id}
										className={cn(
											"flex min-w-0 flex-col gap-3.5 rounded-rs-lg p-4 shadow-[var(--rs-shadow-1)] backdrop-blur-md",
											card.tone === "dark" &&
												"bg-[var(--rs-spot-dark-bg)] text-[var(--rs-spot-dark-ink)]",
											card.tone === "gold" &&
												"bg-[var(--rs-spot-gold-bg)] text-[var(--rs-ink)]",
											card.tone === "mint" &&
												"bg-[var(--rs-glass-card-bg)] text-[var(--rs-ink)]",
										)}
									>
										<div className="flex items-start gap-3.5">
											{card.badge ? (
												<span className="rs-text-card-title rs-tabular grid size-14 shrink-0 place-items-center rounded-rs-full border-4 border-[var(--rs-spot-gold-edge)] bg-[var(--rs-spot-gold-cta-bg)] text-[var(--rs-spot-gold-cta-fg)]">
													{card.badge}
												</span>
											) : (
												<span
													className={cn(
														"grid h-14 w-16 shrink-0 place-items-center rounded-rs-md",
														card.tone === "dark"
															? "bg-[var(--rs-spot-dark-art-bg)]"
															: "bg-[var(--rs-surface)]",
													)}
												>
													<img
														src={card.art}
														alt=""
														aria-hidden="true"
														className="h-11 w-13 object-contain"
													/>
												</span>
											)}
											<div className="min-w-0">
												<p className="rs-text-title">{card.title}</p>
												<p
													className={cn(
														"rs-text-support mt-0.5 line-clamp-2",
														card.tone === "dark"
															? "text-[var(--rs-spot-dark-muted)]"
															: "text-[var(--rs-ink-muted)]",
													)}
												>
													{card.body}
												</p>
											</div>
										</div>
										<Button
											variant="secondary"
											block
											className="mt-auto"
											onClick={card.onClick}
										>
											{card.cta}
										</Button>
									</li>
								))}
							</ul>
						</section>
					)}

					{/* PINTASAN PENGUMUMAN — EISD `.bd-feedback` bar */}
					{canReadBroadcast && (
						<button
							type="button"
							onClick={openAnnouncementsSheet}
							className={cn(
								CARD,
								"@min-[1100px]:order-4 order-5 @min-[1100px]:col-span-6 @min-[720px]:col-span-2 flex cursor-pointer items-center gap-3 @min-[600px]:py-3.5 py-3.5 text-left transition-shadow hover:shadow-[var(--rs-shadow-2)]",
							)}
						>
							<span aria-hidden="true" className={ROUND_ICON}>
								<Megaphone size={18} weight="bold" />
							</span>
							<span className="grid min-w-0 flex-1">
								<strong className="rs-text-item text-[var(--rs-ink)]">
									Pengumuman
								</strong>
								<small className="rs-text-meta truncate text-[var(--rs-ink-muted)]">
									<strong className="text-[var(--rs-ink)]">
										{broadcasts.length}
									</strong>{" "}
									aktif
									{latestBroadcast?.title ? ` · ${latestBroadcast.title}` : ""}
								</small>
							</span>
							<span className="rs-text-action inline-flex items-center gap-1 text-[var(--rs-brand-ink)]">
								Buka <CaretRight size={14} weight="bold" aria-hidden="true" />
							</span>
						</button>
					)}

					{/* AKSES CEPAT — EISD `.bd-tiles` */}
					{quickTiles.length > 0 && (
						<section
							aria-label="Akses cepat"
							className={cn(
								CARD,
								"@min-[1100px]:order-5 order-6 @min-[1100px]:col-span-6 @min-[720px]:col-span-2",
							)}
						>
							<SectionHeading title="Akses cepat" />
							<div className="grid @min-[720px]:auto-rows-fr @min-[1100px]:grid-cols-5 @min-[720px]:grid-cols-6 grid-cols-2 gap-3">
								{quickTiles.map((tile, idx) => (
									<button
										key={tile.id}
										type="button"
										onClick={() => router.push(tile.href as Route)}
										style={{ backgroundImage: tile.bg }}
										className={cn(
											"group relative flex min-h-38 min-w-0 cursor-pointer flex-col justify-between gap-1.5 overflow-hidden rounded-rs-lg px-3.5 pt-3.5 text-left shadow-[var(--rs-shadow-1)] transition-shadow duration-[var(--rs-dur-fast)] hover:shadow-[var(--rs-shadow-2)]",
											"@min-[1100px]:col-span-1 @min-[720px]:col-span-2",
											idx >= 3 && "@min-[720px]:col-span-3",
											quickTiles.length % 2 === 1 &&
												idx === quickTiles.length - 1 &&
												"col-span-2 @min-[720px]:min-h-38 min-h-0 flex-row @min-[720px]:flex-col items-center @min-[720px]:items-stretch @min-[720px]:pb-0 pb-3.5 @min-[720px]:[&>img]:h-24 [&>img]:h-16",
										)}
									>
										<span className="grid min-w-0 gap-0.5">
											<strong className="rs-text-title text-[var(--rs-ink)]">
												{tile.title}
											</strong>
											<small className="rs-text-meta text-[var(--rs-ink-muted)]">
												{tile.status}
											</small>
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

					{/* KEHADIRAN — EISD `.bd-week` */}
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
										/ {summaryReady.eventCount}
									</span>
								</div>
								<CircularGauge
									value={attendancePct}
									ariaLabel="Persentase kehadiran periode ini"
								/>
							</div>
							<p className="rs-text-support text-[var(--rs-ink-muted)]">
								{summaryReady.absentCount > 0
									? `${summaryReady.absentCount} kegiatan terlewat. Ajukan izin bila berhalangan.`
									: "Kamu hadir di semua kegiatan periode ini."}
							</p>
							<button
								type="button"
								onClick={() =>
									router.push(
										(nextEvent
											? `/kegiatan/${nextEvent.id}`
											: "/kegiatan") as Route,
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

					{/* STATUS KEGIATAN — EISD `.bd-grade` */}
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
										onClick={() => router.push("/kegiatan" as Route)}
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
									dari {events.length} kegiatan selesai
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

					{/* AGENDA — EISD `.bd-plot` (Plottingan saya) */}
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
										onClick={() => router.push("/kegiatan" as Route)}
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
										: "Belum ada agenda mendatang."}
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
												onOpen={() =>
													router.push(`/kegiatan/${ev.id}` as Route)
												}
											/>
										);
									})}
								</div>
							)}
						</section>
					)}

					{/* Admin without personal modules: link to the service hub */}
					{!canViewEvents && canOpenHub && quickTiles.length === 0 && (
						<button
							type="button"
							onClick={() => router.push("/layanan" as Route)}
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
