"use client";

import {
	ArrowsOut,
	Check,
	Copy,
	Pause,
	Play,
	QrCode,
	X,
} from "@phosphor-icons/react";
import { Button } from "@resora/ui/components/button";
import { Card } from "@resora/ui/components/card";
import { IconButton } from "@resora/ui/components/icon-button";
import { Segmented } from "@resora/ui/components/segmented";
import { Tooltip, TooltipGroup } from "@resora/ui/components/tooltip";
import { cn } from "@resora/ui/lib/utils";
import { useMutation, useQuery } from "@tanstack/react-query";
import * as React from "react";
import { createPortal } from "react-dom";
import { trpc } from "@/utils/trpc";

type Channel = "SR" | "DT";

const STATE_LABEL = {
	ACTIVE: { label: "Sesi aktif", tone: "success" },
	INACTIVE: { label: "Belum dimulai", tone: "neutral" },
	NONE: { label: "Belum dimulai", tone: "neutral" },
	REVOKED: { label: "QR dijeda", tone: "danger" },
	EXPIRED: { label: "Kedaluwarsa", tone: "warning" },
} as const;

const TONE_DOT = {
	success: "bg-[var(--rs-success-ink)]",
	neutral: "bg-[var(--rs-ink-muted)]",
	danger: "bg-[var(--rs-danger-ink)]",
	warning: "bg-[var(--rs-warning-ink)]",
} as const;

const GLASS_TILE =
	"rounded-rs-lg bg-[var(--rs-glass-card-bg)] shadow-[var(--rs-glass-highlight),var(--rs-shadow-1)] backdrop-blur-xl";

function formatCode(code: string) {
	return `${code.slice(0, 3)} ${code.slice(3)}`;
}

/** Cincin hitung mundur 60 detik, seperti aplikasi autentikator. */
function CountdownRing({
	seconds,
	total = 60,
	size = 56,
}: {
	seconds: number;
	total?: number;
	size?: number;
}) {
	const r = 22;
	const circumference = 2 * Math.PI * r;
	const progress = Math.max(0, Math.min(1, seconds / total));
	const urgent = seconds <= 10;
	return (
		<span
			className="relative grid shrink-0 place-items-center"
			style={{ width: size, height: size }}
		>
			<svg
				viewBox="0 0 50 50"
				className="absolute inset-0 -rotate-90"
				aria-hidden="true"
			>
				<circle
					cx="25"
					cy="25"
					r={r}
					fill="none"
					strokeWidth="4"
					className="stroke-[var(--rs-line)]"
				/>
				<circle
					cx="25"
					cy="25"
					r={r}
					fill="none"
					strokeWidth="4"
					strokeLinecap="round"
					strokeDasharray={circumference}
					strokeDashoffset={circumference * (1 - progress)}
					className={cn(
						"transition-[stroke-dashoffset] duration-1000 ease-linear",
						urgent
							? "stroke-[var(--rs-danger-ink)]"
							: "stroke-[var(--rs-accent)]",
					)}
				/>
			</svg>
			<span
				className={cn(
					"rs-text-action rs-tabular",
					urgent ? "text-[var(--rs-danger-ink)]" : "text-[var(--rs-ink)]",
				)}
			>
				{seconds}
			</span>
		</span>
	);
}

/**
 * Panel HCO/admin: kode kehadiran 6 digit yang berganti tiap 1 menit (B-8)
 * plus QR sesi. Ditampilkan realtime seperti kode 2FA; bisa dibuka layar penuh
 * untuk diproyeksikan ke peserta.
 */
export function SessionCodePanel({ eventId }: { eventId: string }) {
	const [channel, setChannel] = React.useState<Channel>("SR");
	const [now, setNow] = React.useState(() => Date.now());
	const [presenting, setPresenting] = React.useState(false);
	const [copied, setCopied] = React.useState(false);

	const qrQuery = useQuery({
		...trpc.attendance.qr.queryOptions({ eventId }),
		retry: false,
		// Ambil kode baru tepat saat jendela 60 detik berganti.
		refetchInterval: (query) => {
			const expires = query.state.data?.codeExpiresAt;
			if (!expires) return 30_000;
			return Math.min(
				60_000,
				Math.max(1_000, new Date(expires).getTime() - Date.now() + 300),
			);
		},
	});
	const reissue = useMutation(trpc.attendance.reissueQr.mutationOptions());
	const revoke = useMutation(trpc.attendance.revokeQr.mutationOptions());

	React.useEffect(() => {
		const timer = setInterval(() => setNow(Date.now()), 1000);
		return () => clearInterval(timer);
	}, []);

	// Layar peserta: minta layar penuh browser (proyektor); Esc / keluar
	// layar penuh menutupnya. Gulir halaman dikunci selama tampil.
	React.useEffect(() => {
		if (!presenting) return;
		const root = document.documentElement;
		const previousOverflow = root.style.overflow;
		root.style.overflow = "hidden";
		void root.requestFullscreen?.().catch(() => {});
		const onKey = (event: KeyboardEvent) => {
			if (event.key === "Escape") setPresenting(false);
		};
		const onFullscreen = () => {
			if (!document.fullscreenElement) setPresenting(false);
		};
		window.addEventListener("keydown", onKey);
		document.addEventListener("fullscreenchange", onFullscreen);
		return () => {
			root.style.overflow = previousOverflow;
			window.removeEventListener("keydown", onKey);
			document.removeEventListener("fullscreenchange", onFullscreen);
			if (document.fullscreenElement)
				void document.exitFullscreen().catch(() => {});
		};
	}, [presenting]);

	const data = qrQuery.data;
	if (qrQuery.isError) return null;

	const hasSr = Boolean(data?.srCode);
	const hasDt = Boolean(data?.dtCode);
	const active: Channel = hasSr && hasDt ? channel : hasSr ? "SR" : "DT";
	const code = active === "SR" ? data?.srCode : data?.dtCode;
	const image = active === "SR" ? data?.srImage : data?.dtImage;
	const secondsLeft = data?.codeExpiresAt
		? Math.max(
				0,
				Math.ceil((new Date(data.codeExpiresAt).getTime() - now) / 1000),
			)
		: 0;
	const state = data
		? (STATE_LABEL[data.state as keyof typeof STATE_LABEL] ?? null)
		: null;

	const copy = () => {
		if (!code || !navigator.clipboard) return;
		void navigator.clipboard.writeText(code).then(() => {
			setCopied(true);
			setTimeout(() => setCopied(false), 1500);
		});
	};

	const control = async (action: "reissue" | "revoke") => {
		const mutation = action === "reissue" ? reissue : revoke;
		await mutation.mutateAsync({ eventId }).catch(() => {});
		void qrQuery.refetch();
	};

	const isActive = Boolean(code) && data?.state === "ACTIVE";
	const isStopped = data?.state === "REVOKED" || data?.state === "EXPIRED";
	const canControl = Boolean(data?.canControlSession);

	// Toolbar ikon di pojok kanan atas kartu, urut dari aksi utama ke berisiko.
	const toolbar = (
		<TooltipGroup>
			<div className="flex items-center gap-2">
				{isActive && (
					<IconButton
						label="Tampilkan ke peserta"
						icon={<ArrowsOut size={18} weight="bold" />}
						tone="brand"
						onClick={() => setPresenting(true)}
					/>
				)}
				{canControl && isActive && (
					<IconButton
						label="Jeda QR"
						icon={<Pause size={18} weight="fill" />}
						busy={revoke.isPending}
						onClick={() => void control("revoke")}
					/>
				)}
			</div>
		</TooltipGroup>
	);

	return (
		<Card as="section" aria-label="Kode kehadiran" className="@container">
			{/* Kepala ala daftar iOS: ikon · judul + status · aksi ikon. */}
			<div className="mb-4 flex items-center gap-3">
				<span className="grid size-10 shrink-0 place-items-center rounded-rs-md bg-[var(--rs-brand-tint)] text-[var(--rs-brand-ink)]">
					<QrCode size={20} weight="bold" aria-hidden="true" />
				</span>
				<div className="grid min-w-0 flex-1">
					<h2 className="rs-text-card-title truncate text-[var(--rs-ink)]">
						Kode kehadiran
					</h2>
					{state && (
						<span className="rs-text-meta inline-flex items-center gap-1.5 text-[var(--rs-ink-muted)]">
							<span
								aria-hidden="true"
								className={cn(
									"size-1.5 rounded-full",
									TONE_DOT[state.tone],
									data?.state === "ACTIVE" && "animate-pulse",
								)}
							/>
							{state.label}
						</span>
					)}
				</div>
				{toolbar}
			</div>
			{hasSr && hasDt && (
				<div className="mb-4">
					<Segmented
						ariaLabel="Kanal kode"
						value={channel}
						onValueChange={setChannel}
						options={[
							{ value: "SR", label: "SR" },
							{ value: "DT", label: "Dorm Team" },
						]}
					/>
				</div>
			)}

			{qrQuery.isLoading ? (
				<p className="rs-text-meta text-[var(--rs-ink-muted)]">Memuat kode…</p>
			) : isActive && code ? (
				<div className="grid @min-[560px]:grid-cols-[minmax(0,1fr)_auto] @min-[560px]:items-center gap-4">
					<div
						className={cn(
							GLASS_TILE,
							"relative flex items-center gap-4 p-4 pr-14",
						)}
					>
						<CountdownRing seconds={secondsLeft} />
						<div className="grid min-w-0 gap-0.5">
							<span className="rs-text-eyebrow text-[var(--rs-ink-muted)]">
								Kode manual
							</span>
							<output
								aria-live="polite"
								className="rs-text-stat rs-tabular whitespace-nowrap text-[var(--rs-ink)]"
							>
								{formatCode(code)}
							</output>
							<span className="rs-text-meta text-[var(--rs-ink-muted)]">
								Berganti dalam {secondsLeft} detik
							</span>
						</div>
						<Tooltip label={copied ? "Tersalin" : "Salin kode"}>
							<button
								type="button"
								aria-label={copied ? "Kode tersalin" : "Salin kode"}
								onClick={copy}
								className={cn(
									"absolute top-2.5 right-2.5 inline-flex size-9 cursor-pointer items-center justify-center rounded-rs-full transition-colors hover:bg-[var(--rs-surface-2)]",
									copied
										? "text-[var(--rs-success-ink)]"
										: "text-[var(--rs-ink-muted)] hover:text-[var(--rs-ink)]",
								)}
							>
								{copied ? (
									<Check size={18} weight="bold" />
								) : (
									<Copy size={18} />
								)}
							</button>
						</Tooltip>
					</div>
					{image && (
						<div className={cn(GLASS_TILE, "justify-self-center p-3")}>
							<img
								src={image}
								alt="QR kehadiran sesi ini"
								className="size-40 rounded-rs-md bg-white"
							/>
						</div>
					)}
				</div>
			) : (
				<div
					className={cn(
						GLASS_TILE,
						"grid justify-items-center gap-2 px-5 py-6 text-center",
					)}
				>
					<span className="grid size-14 place-items-center rounded-rs-full bg-[var(--rs-surface-2)] text-[var(--rs-ink-muted)]">
						<QrCode size={28} aria-hidden="true" />
					</span>
					<p className="rs-text-item text-[var(--rs-ink)]">
						{data?.state === "REVOKED"
							? "Pemindaian sedang dijeda"
							: data?.state === "EXPIRED"
								? "Masa berlaku QR habis"
								: "Sesi belum dimulai"}
					</p>
					<p className="rs-text-support max-w-xs text-[var(--rs-ink-muted)]">
						{data?.state === "REVOKED"
							? "Peserta belum bisa scan atau memakai kode. Lanjutkan untuk menerbitkan QR baru."
							: data?.state === "EXPIRED"
								? "Peserta belum bisa absen dengan QR ini. Terbitkan QR baru agar absensi bisa dilanjutkan."
								: "Sesi dimulai otomatis saat kegiatan dimulai, dan QR tampil di sini. Sesi ditutup otomatis 24 jam setelah kegiatan selesai."}
					</p>
					{canControl && isStopped && (
						<Button
							variant="primary"
							className="mt-2"
							leadingIcon={<Play size={16} weight="fill" />}
							loading={reissue.isPending}
							onClick={() => void control("reissue")}
						>
							{data?.state === "REVOKED" ? "Lanjutkan" : "Terbitkan QR baru"}
						</Button>
					)}
				</div>
			)}

			{/* Mode tampil ke peserta (proyektor / layar HP panitia).
			    Portal ke <body>: kartu kaca memakai backdrop-filter yang
			    membuat `fixed` terkurung di dalam kartu. */}
			{presenting &&
				code &&
				createPortal(
					<div
						role="dialog"
						aria-modal="true"
						aria-label="Kode kehadiran layar penuh"
						className="fixed inset-0 z-[100] grid place-items-center overflow-auto bg-[var(--rs-page)] px-6 pt-20 pb-8 text-[var(--rs-ink)] [background:var(--rs-band)] md:p-10"
					>
						<button
							type="button"
							aria-label="Tutup layar penuh"
							onClick={() => setPresenting(false)}
							className="absolute top-[max(env(safe-area-inset-top),1.25rem)] right-5 z-10 inline-flex size-12 cursor-pointer items-center justify-center rounded-rs-full bg-[var(--rs-glass-bg-thick)] text-[var(--rs-ink)] shadow-[var(--rs-glass-highlight),var(--rs-shadow-1)] backdrop-blur-xl"
						>
							<X size={22} weight="bold" />
						</button>
						<div className="grid w-full max-w-6xl items-center justify-items-center gap-6 md:grid-cols-2 md:gap-10">
							{image && (
								<div className={cn(GLASS_TILE, "p-5")}>
									<img
										src={image}
										alt="QR kehadiran sesi ini"
										className="aspect-square w-[min(78vw,62vh)] rounded-rs-md bg-white md:w-[min(40vw,70vh)]"
									/>
								</div>
							)}
							<div className="grid w-full justify-items-center gap-5 text-center">
								<span className="rs-text-eyebrow text-[var(--rs-ink-muted)]">
									Pindai QR atau ketik kode
								</span>
								<div
									className={cn(
										GLASS_TILE,
										"grid w-full justify-items-center gap-4 p-6",
									)}
								>
									<output
										className="rs-text-stat rs-tabular whitespace-nowrap text-[var(--rs-ink)]"
										// type-exception: kode untuk proyektor perlu terbaca dari belakang ruangan.
										style={{ fontSize: "clamp(3rem, 9vw, 8rem)" }}
									>
										{formatCode(code)}
									</output>
									<div className="flex items-center gap-3">
										<CountdownRing seconds={secondsLeft} size={64} />
										<span className="rs-text-support text-[var(--rs-ink-muted)]">
											Kode berganti dalam {secondsLeft} detik
										</span>
									</div>
								</div>
								<span className="rs-text-meta text-[var(--rs-ink-muted)]">
									Buka RESORA › Scan › Kode manual
								</span>
							</div>
						</div>
					</div>,
					document.body,
				)}
		</Card>
	);
}
