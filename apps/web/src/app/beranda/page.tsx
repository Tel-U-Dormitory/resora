"use client";

import {
	ArrowRight,
	CalendarDots,
	CaretRight,
	ChartBar,
	ClipboardText,
	Megaphone,
	Notebook,
	QrCode,
} from "@phosphor-icons/react";
import { Badge } from "@resora/ui/components/badge";
import { Button } from "@resora/ui/components/button";
import { Card, CardBody } from "@resora/ui/components/card";
import { CircularGauge, ProgressBar } from "@resora/ui/components/gauge";
import { useQuery } from "@tanstack/react-query";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import { useAccess } from "@/components/providers";
import { RouteGuard } from "@/components/route-guard";
import { getHomeSections, hasPermission } from "@/lib/rbac";
import { trpc } from "@/utils/trpc";

export default function BerandaPage() {
	const router = useRouter();
	const { access } = useAccess();
	const sections = getHomeSections(access);
	const canScan = hasPermission(access, "attendance.scan");
	const canViewEvents = hasPermission(access, "events.view");
	const canViewPenilaian = hasPermission(access, "penilaian.view");
	const canReadBroadcast = hasPermission(access, "broadcast.read");
	const canAccessDailyLog = hasPermission(access, "daily_log.access");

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

	const upcomingEvents = eventsQuery.data?.events ?? [];
	const historyItems = historyQuery.data?.items ?? [];
	const attendedCount = historyItems.filter(
		(item) => item.presence === "PRESENT",
	).length;
	const totalTracked = Math.max(historyItems.length, upcomingEvents.length);
	const attendancePct =
		totalTracked > 0 ? Math.round((attendedCount / totalTracked) * 100) : 0;

	const nextEvent = upcomingEvents[0];
	const nextEventDate = nextEvent
		? new Date(nextEvent.startsAt)
		: null;
	const todayShort = new Date().toLocaleDateString("id-ID", {
		weekday: "long",
		day: "numeric",
		month: "short",
	});

	const primaryHref = canScan
		? "/scan"
		: (sections[0]?.href ?? "/kegiatan");
	const primaryCtaLabel = canScan
		? "Mulai scan"
		: (sections[0]?.actionLabel ?? "Buka kegiatan");

	const quickTiles = [
		canScan && {
			id: "tile-scan",
			title: "Scan QR kehadiran",
			subtitle: "Catat kehadiran kegiatan aktif",
			href: "/scan",
			bg: "var(--rs-tile-pink)",
			art: "/assets/tile-qr.svg",
		},
		canViewPenilaian && {
			id: "tile-penilaian",
			title: "Penilaian & formulir",
			subtitle: "Kelola nilai dan borang periode",
			href: "/penilaian",
			bg: "var(--rs-tile-blue)",
			art: "/assets/tile-penilaian.svg",
		},
		canViewEvents && {
			id: "tile-kegiatan",
			title: "Jadwal kegiatan",
			subtitle: "Agenda dan riwayat kehadiran",
			href: "/kegiatan",
			bg: "var(--rs-tile-mint)",
			art: "/assets/tile-kegiatan.svg",
		},
		canAccessDailyLog && {
			id: "tile-ba",
			title: "Berita acara",
			subtitle: "Catatan piket harian asrama",
			href: "/berita-acara",
			bg: "var(--rs-tile-blue)",
			art: "/assets/tile-dokumen.svg",
		},
		canReadBroadcast && {
			id: "tile-pengumuman",
			title: "Pengumuman resmi",
			subtitle: "Informasi terbaru lintas gedung",
			href: "/pengumuman",
			bg: "var(--rs-tile-mint)",
			art: "/assets/tile-spotlight.svg",
		},
	].filter(Boolean) as Array<{
		id: string;
		title: string;
		subtitle: string;
		href: string;
		bg: string;
		art: string;
	}>;

	return (
		<RouteGuard title="Beranda">
			<div className="flex flex-col gap-5">
				{/* Hero Banner with RESORA Mascot illustration & dual CTAs */}
				<section
					aria-label="Ringkasan sambutan"
					className="relative overflow-hidden rounded-rs-xl bg-[image:var(--rs-hero)] p-6 text-[var(--rs-on-hero)] shadow-[var(--rs-shadow-2)] md:min-h-82 md:p-8"
				>
					<img
						src="/assets/dashboard-resora-asset.jpeg"
						alt=""
						aria-hidden="true"
						className="pointer-events-none absolute -right-12 bottom-0 h-52 w-auto max-w-none select-none [mask-image:radial-gradient(ellipse_64%_58%_at_74%_60%,black_45%,transparent_100%)] sm:inset-y-0 sm:right-0 sm:h-full sm:[mask-image:linear-gradient(to_right,transparent_0%,black_42%)]"
					/>

					<div className="relative z-10 flex max-w-[66%] flex-col justify-between gap-4 sm:max-w-lg md:min-h-66">
						<div>
							<div className="mb-3 flex flex-wrap items-center gap-2">
								<span className="inline-flex items-center rounded-rs-full bg-[var(--rs-hero-chip-bg)] px-2.5 py-1 rs-text-caption font-bold tracking-wider uppercase">
									RESORA
								</span>
								<span className="rs-text-footnote font-semibold opacity-90">
									Periode 2026/2027
								</span>
							</div>

							<h1 className="rs-text-title-1 md:text-[2rem] md:leading-[2.35rem]">
								Semangat, {access.displayName || "Pengguna"}
								<span className="text-[var(--rs-accent)]" aria-hidden="true">
									!
								</span>
							</h1>
							<p className="rs-text-title-3 mt-1 font-bold opacity-95">
								{upcomingEvents.length > 0
									? `${upcomingEvents.length} kegiatan aktif siap dipantau.`
									: "Ruang kerja asrama kamu siap digunakan."}
							</p>

							<div className="mt-3.5 inline-flex items-center rounded-rs-full border border-[var(--rs-hero-chip-border)] bg-[var(--rs-hero-chip-bg)] px-3.5 py-1 rs-text-footnote font-bold">
								{access.accountBadge}
							</div>
						</div>

						<div className="mt-2 flex flex-wrap items-center gap-3">
							<Button
								variant="secondary"
								className="border-transparent bg-[var(--rs-hero-cta-bg)] text-[var(--rs-hero-cta-fg)] shadow-[var(--rs-shadow-logo)] hover:bg-[var(--rs-brand-tint)]"
								trailingIcon={<ArrowRight size={16} />}
								onClick={() => router.push(primaryHref as Route)}
							>
								{primaryCtaLabel}
							</Button>

							{canViewEvents && (
								<button
									type="button"
									onClick={() => router.push("/kegiatan" as Route)}
									className="rs-text-footnote inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-rs-full border border-[var(--rs-hero-chip-border)] bg-[var(--rs-scrim)] px-4 font-bold text-[var(--rs-on-hero)] backdrop-blur-md transition-[background-color,transform] duration-[var(--rs-dur-press)] hover:opacity-95 active:scale-[0.96] md:hidden"
								>
									<span>Kegiatan saya</span>
									<CaretRight size={14} weight="bold" aria-hidden="true" />
								</button>
							)}
						</div>
					</div>

					{canViewEvents && (
						<button
							type="button"
							onClick={() => router.push("/kegiatan" as Route)}
							className="rs-text-footnote hidden min-h-11 cursor-pointer items-center gap-1.5 rounded-rs-full border border-[var(--rs-hero-chip-border)] bg-[var(--rs-scrim)] px-4 font-bold text-[var(--rs-on-hero)] backdrop-blur-md transition-[background-color,transform] duration-[var(--rs-dur-press)] hover:opacity-95 active:scale-[0.96] md:absolute md:right-8 md:bottom-8 md:z-10 md:inline-flex"
						>
							<span>Kegiatan saya</span>
							<CaretRight size={14} weight="bold" aria-hidden="true" />
						</button>
					)}
				</section>

				{/* EISD Row 1: 2-column Tugas hari ini (amber wash) + Ruang kerja kamu (blue wash) */}
				<div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
					<Card wash="amber">
						<CardBody className="gap-3">
							<div className="flex items-center justify-between gap-2">
								<div className="flex items-center gap-2">
									<h2 className="rs-text-title-3 text-[var(--rs-ink)]">
										Tugas hari ini
									</h2>
									<Badge tone="info" showDot={false}>
										{sections.length}
									</Badge>
								</div>
								<span className="rs-text-footnote text-[var(--rs-ink-muted)]">
									{todayShort}
								</span>
							</div>

							<div className="flex flex-col divide-y divide-[var(--rs-line)]">
								{sections.slice(0, 3).map((section, idx) => (
									<div
										key={section.id}
										data-testid={`home-section-${section.id}`}
										className="flex items-center gap-3 py-3 first:pt-1 last:pb-0"
									>
										<span
											aria-hidden="true"
											className="inline-flex size-10 shrink-0 items-center justify-center rounded-rs-md bg-[var(--rs-brand-tint)] text-[var(--rs-brand-ink)]"
										>
											{idx === 0 ? (
												<ClipboardText size={18} weight="bold" />
											) : idx === 1 ? (
												<ChartBar size={18} weight="bold" />
											) : (
												<Notebook size={18} weight="bold" />
											)}
										</span>
										<div className="min-w-0 flex-1">
											<p className="rs-text-headline truncate text-[var(--rs-ink)]">
												{section.title}
											</p>
											<p className="rs-text-footnote truncate text-[var(--rs-ink-muted)]">
												{section.description}
											</p>
										</div>
										<button
											type="button"
											onClick={() => router.push(section.href as Route)}
											className="inline-flex min-h-8.5 shrink-0 cursor-pointer items-center gap-1 rounded-rs-full border border-[var(--rs-line)] bg-[var(--rs-surface)] pr-2.5 pl-3.5 rs-text-footnote font-bold text-[var(--rs-brand-ink)] transition-[background-color,border-color,transform] duration-[var(--rs-dur-press)] hover:border-[var(--rs-brand-tint-2)] hover:bg-[var(--rs-brand-tint)] active:scale-[0.96]"
										>
											<span>Buka</span>
											<CaretRight size={13} weight="bold" aria-hidden="true" />
										</button>
									</div>
								))}
							</div>
						</CardBody>
					</Card>

					<Card wash="blue">
						<CardBody className="gap-3">
							<div className="flex items-center justify-between gap-2">
								<h2 className="rs-text-title-3 text-[var(--rs-ink)]">
									Ruang kerja kamu
								</h2>
								<button
									type="button"
									onClick={() => router.push("/layanan" as Route)}
									className="inline-flex cursor-pointer items-center gap-1 rs-text-footnote font-bold text-[var(--rs-brand-ink)] hover:underline"
								>
									<span>Lihat semua</span>
									<ArrowRight size={13} weight="bold" aria-hidden="true" />
								</button>
							</div>

							<div className="flex flex-col divide-y divide-[var(--rs-line)]">
								{sections.slice(0, 3).map((section) => (
									<button
										key={`ws-${section.id}`}
										type="button"
										onClick={() => router.push(section.href as Route)}
										className="flex w-full cursor-pointer items-center gap-3 py-3 text-left transition-colors first:pt-1 last:pb-0 hover:opacity-90"
									>
										<span className="inline-flex size-10 shrink-0 items-center justify-center rounded-rs-md bg-[var(--rs-brand-tint)] rs-text-caption font-extrabold text-[var(--rs-brand-ink)]">
											{section.eyebrow.slice(0, 4)}
										</span>
										<div className="min-w-0 flex-1">
											<p className="rs-text-headline truncate text-[var(--rs-ink)]">
												{section.title}
											</p>
											<p className="rs-text-footnote truncate text-[var(--rs-ink-muted)]">
												{section.eyebrow}
											</p>
										</div>
										<Badge tone="neutral" showDot={false}>
											Aktif
										</Badge>
									</button>
								))}
							</div>
						</CardBody>
					</Card>
				</div>

				{/* EISD Row 2: Spotlight Card (`Hasil semestermu` -> `Ringkasan periode`) */}
				<Card wash="mint">
					<CardBody className="gap-3">
						<h2 className="rs-text-title-3 text-[var(--rs-ink)]">
							Ringkasan periode
						</h2>
						<div className="flex flex-col items-start justify-between gap-4 rounded-rs-lg bg-[var(--rs-accent-tint)] p-4 sm:flex-row sm:items-center">
							<div className="flex items-center gap-3.5">
								<img
									src="/assets/tile-spotlight.svg"
									alt=""
									aria-hidden="true"
									className="h-14 w-16 shrink-0 object-contain"
								/>
								<div>
									<p className="rs-text-headline text-[var(--rs-ink)]">
										Riwayat & evaluasi kegiatan
									</p>
									<p className="rs-text-footnote mt-0.5 text-[var(--rs-ink-muted)]">
										{historyItems.length > 0
											? `${attendedCount} dari ${historyItems.length} kehadiran terbaru sudah tercatat.`
											: "Pantau seluruh catatan kehadiran dan progres tugas periode berjalan."}
									</p>
								</div>
							</div>
							<Button
								variant="secondary"
								size="sm"
								className="shrink-0 bg-[var(--rs-surface)]"
								trailingIcon={<ArrowRight size={14} />}
								onClick={() =>
									router.push(
										(canViewEvents
											? "/kegiatan?segmen=riwayat"
											: "/layanan") as Route,
									)
								}
							>
								Lihat riwayat
							</Button>
						</div>
					</CardBody>
				</Card>

				{/* EISD Row 3: Next Activity Linear Progress Strip (`Kelas berikutnya`) */}
				{canViewEvents && (
					<Card wash="blue" className="p-4 md:p-5">
						<div className="grid grid-cols-1 items-center gap-4 md:grid-cols-[48px_minmax(0,1.15fr)_minmax(0,1fr)_48px]">
							<div className="flex items-center gap-3 md:contents">
								<span className="inline-flex size-12 shrink-0 flex-col items-center justify-center rounded-rs-full bg-[var(--rs-surface-2)] text-center leading-none">
									<span className="rs-text-caption font-bold uppercase text-[var(--rs-ink-muted)]">
										{nextEventDate
											? nextEventDate
													.toLocaleDateString("id-ID", { weekday: "short" })
													.slice(0, 3)
											: "AGT"}
									</span>
									<span className="rs-text-footnote rs-tabular mt-0.5 font-extrabold text-[var(--rs-ink)]">
										{nextEventDate
											? nextEventDate
													.toLocaleTimeString("id-ID", {
														hour: "2-digit",
														minute: "2-digit",
														hour12: false,
													})
													.replace(":", ".")
											: "--.--"}
									</span>
								</span>

								<div className="min-w-0 flex-1">
									<p className="rs-text-caption font-bold text-[var(--rs-brand-ink)]">
										Kegiatan berikutnya
									</p>
									<p className="rs-text-headline truncate text-[var(--rs-ink)]">
										{nextEvent
											? nextEvent.title
											: "Belum ada agenda terjadwal"}
									</p>
									<p className="rs-text-footnote truncate text-[var(--rs-ink-muted)]">
										{nextEventDate
											? nextEventDate.toLocaleDateString("id-ID", {
													weekday: "long",
													day: "numeric",
													month: "long",
												})
											: "Cek daftar kegiatan untuk jadwal terbaru"}
									</p>
								</div>
							</div>

							<div className="flex flex-col gap-1.5">
								<ProgressBar
									value={nextEvent ? 68 : attendancePct}
									ariaLabel="Progres menuju kegiatan berikutnya"
								/>
								<div className="flex items-center justify-between rs-text-caption text-[var(--rs-ink-muted)]">
									<span>Mulai</span>
									<span>{nextEvent ? "Terjadwal" : "Siaga"}</span>
								</div>
							</div>

							<button
								type="button"
								aria-label="Buka daftar kegiatan"
								onClick={() => router.push("/kegiatan" as Route)}
								className="hidden size-12 cursor-pointer items-center justify-center rounded-rs-full border border-[var(--rs-line)] bg-[var(--rs-surface)] text-[var(--rs-brand-ink)] transition-transform duration-[var(--rs-dur-press)] hover:bg-[var(--rs-brand-tint)] active:scale-[0.95] md:inline-flex"
							>
								<ArrowRight size={18} weight="bold" aria-hidden="true" />
							</button>
						</div>
					</Card>
				)}

				{/* EISD Row 4: `Akses cepat` Illustrated Pastel Tile Grid */}
				{quickTiles.length > 0 && (
					<Card wash="mint">
						<CardBody className="gap-4">
							<h2 className="rs-text-title-3 text-[var(--rs-ink)]">
								Akses cepat
							</h2>
							<div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
								{quickTiles.map((tile) => (
									<button
										key={tile.id}
										type="button"
										onClick={() => router.push(tile.href as Route)}
										style={{ backgroundImage: tile.bg }}
										className="group flex min-h-34 cursor-pointer items-center justify-between gap-3 rounded-rs-lg border border-[var(--rs-glass-edge)] p-4 text-left transition-[transform,box-shadow] duration-[var(--rs-dur-fast)] hover:-translate-y-0.5 hover:shadow-[var(--rs-shadow-2)] active:scale-[0.98]"
									>
										<div className="min-w-0 flex-1 self-start">
											<p className="rs-text-headline text-[var(--rs-ink)]">
												{tile.title}
											</p>
											<p className="rs-text-footnote mt-1 text-[var(--rs-ink-muted)]">
												{tile.subtitle}
											</p>
										</div>
										<img
											src={tile.art}
											alt=""
											aria-hidden="true"
											className="h-24 w-28 shrink-0 self-end object-contain transition-transform duration-[var(--rs-dur-fast)] group-hover:scale-105"
										/>
									</button>
								))}
							</div>
						</CardBody>
					</Card>
				)}

				{/* EISD Row 5: 2-Column SVG Chart Cards (`.bd-week` CircularGauge + `.bd-grade` Progress bars) */}
				<div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
					<Card wash="mint">
						<CardBody className="gap-4">
							<h2 className="rs-text-title-3 text-[var(--rs-ink)]">
								Kehadiran periode ini
							</h2>

							<div className="flex items-center justify-between gap-4">
								<div>
									<div className="rs-tabular flex items-baseline gap-1.5">
										<span className="text-[3rem] leading-none font-extrabold tracking-tight text-[var(--rs-ink)]">
											{attendedCount}
										</span>
										<span className="rs-text-title-3 font-semibold text-[var(--rs-ink-muted)]">
											/ {totalTracked}
										</span>
									</div>
									<p className="rs-text-footnote mt-2 text-[var(--rs-ink-muted)]">
										{totalTracked > 0
											? `${Math.max(0, totalTracked - attendedCount)} agenda tersisa pada periode ini.`
											: "Belum ada catatan kehadiran pada periode ini."}
									</p>
								</div>

								<CircularGauge
									value={attendancePct}
									ariaLabel="Persentase kehadiran periode ini"
								/>
							</div>

							<button
								type="button"
								onClick={() =>
									router.push((canScan ? "/scan" : "/kegiatan") as Route)
								}
								className="flex min-h-13 w-full cursor-pointer items-center justify-between gap-3 rounded-rs-md bg-[var(--rs-surface-2)] px-3.5 py-2.5 text-left transition-colors hover:bg-[var(--rs-brand-tint)]"
							>
								<div className="flex min-w-0 items-center gap-3">
									<span className="inline-flex size-9 shrink-0 items-center justify-center rounded-rs-sm bg-[var(--rs-brand-tint)] text-[var(--rs-brand-ink)]">
										{canScan ? (
											<QrCode size={18} weight="bold" aria-hidden="true" />
										) : (
											<CalendarDots
												size={18}
												weight="bold"
												aria-hidden="true"
											/>
										)}
									</span>
									<div className="min-w-0">
										<p className="rs-text-caption text-[var(--rs-ink-muted)]">
											Aksi cepat
										</p>
										<p className="rs-text-footnote truncate font-bold text-[var(--rs-ink)]">
											{canScan
												? "Pindai QR kehadiran kegiatan"
												: "Buka agenda kegiatan"}
										</p>
									</div>
								</div>
								<span className="inline-flex size-8 shrink-0 items-center justify-center rounded-rs-full bg-[var(--rs-surface)] text-[var(--rs-brand-ink)]">
									<ArrowRight size={14} weight="bold" aria-hidden="true" />
								</span>
							</button>
						</CardBody>
					</Card>

					<Card wash="brand">
						<CardBody className="gap-4">
							<div className="flex items-center justify-between gap-2">
								<h2 className="rs-text-title-3 text-[var(--rs-ink)]">
									Ringkasan modul aktif
								</h2>
								<button
									type="button"
									onClick={() =>
										router.push(
											(canViewPenilaian ? "/penilaian" : "/layanan") as Route,
										)
									}
									className="inline-flex cursor-pointer items-center gap-1 rs-text-footnote font-bold text-[var(--rs-brand-ink)] hover:underline"
								>
									<span>Buka</span>
									<ArrowRight size={13} weight="bold" aria-hidden="true" />
								</button>
							</div>

							<div className="flex items-center gap-2">
								<span className="rs-tabular text-[2.75rem] leading-none font-extrabold tracking-tight text-[var(--rs-ink)]">
									{sections.length}
								</span>
								<span className="rs-text-footnote text-[var(--rs-ink-muted)]">
									ruang modul tersedia untuk akun kamu
								</span>
								<span className="ml-auto rounded-rs-full bg-[var(--rs-accent-tint)] px-2.5 py-1 rs-text-footnote rs-tabular font-bold text-[var(--rs-accent-ink)]">
									{attendancePct}%
								</span>
							</div>

							<div className="flex flex-col gap-2.5">
								{sections.slice(0, 3).map((section, idx) => {
									const pct = idx === 0 ? attendancePct : 0;
									return (
										<button
											key={`bar-${section.id}`}
											type="button"
											onClick={() => router.push(section.href as Route)}
											className="flex min-h-10.5 w-full cursor-pointer items-center gap-3 rounded-rs-sm px-2.5 py-1.5 text-left transition-colors hover:bg-[var(--rs-surface-2)]"
										>
											<span className="w-28 shrink-0 truncate rs-text-footnote font-bold text-[var(--rs-ink)]">
												{section.eyebrow}
											</span>
											<ProgressBar
												value={pct}
												ariaLabel={`Progres ${section.title}`}
												className="flex-1"
											/>
											<span className="rs-text-footnote rs-tabular shrink-0 text-[var(--rs-ink-muted)]">
												{pct}%
											</span>
										</button>
									);
								})}
							</div>
						</CardBody>
					</Card>
				</div>

				{/* Compact announcement banner when permitted */}
				{canReadBroadcast && (
					<Card className="p-4">
						<button
							type="button"
							onClick={() => router.push("/pengumuman" as Route)}
							className="flex w-full cursor-pointer items-center justify-between gap-3 text-left"
						>
							<div className="flex items-center gap-3">
								<span className="inline-flex size-10 shrink-0 items-center justify-center rounded-rs-md bg-[var(--rs-brand-tint)] text-[var(--rs-brand-ink)]">
									<Megaphone size={18} weight="bold" aria-hidden="true" />
								</span>
								<div>
									<p className="rs-text-headline text-[var(--rs-ink)]">
										Pengumuman asrama
									</p>
									<p className="rs-text-footnote text-[var(--rs-ink-muted)]">
										Lihat informasi dan pemberitahuan terbaru
									</p>
								</div>
							</div>
							<span className="inline-flex items-center gap-1 rs-text-footnote font-bold text-[var(--rs-brand-ink)]">
								<span>Buka</span>
								<ArrowRight size={14} weight="bold" aria-hidden="true" />
							</span>
						</button>
					</Card>
				)}
			</div>
		</RouteGuard>
	);
}
