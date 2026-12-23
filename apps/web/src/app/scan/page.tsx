"use client";

import {
	ArrowClockwise,
	CheckCircle,
	ClockCounterClockwise,
	Copy,
	Image as ImageIcon,
	Info,
	Key,
	Lightning,
	LightningSlash,
	MapPin,
	QrCode,
	UserPlus,
	WarningCircle,
	X,
} from "@phosphor-icons/react";
import { Badge } from "@resora/ui/components/badge";
import { Button } from "@resora/ui/components/button";
import { CodeInput } from "@resora/ui/components/code-input";
import { TextField } from "@resora/ui/components/field";
import { Sheet } from "@resora/ui/components/sheet";
import { cn } from "@resora/ui/lib/utils";
import { useMutation } from "@tanstack/react-query";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import type QrScannerType from "qr-scanner";
import * as React from "react";
import { RouteGuard } from "@/components/route-guard";
import {
	describeScanError,
	formatTimingLabel,
	type ScanErrorPresentation,
} from "@/features/attendance/public";
import { trpc } from "@/utils/trpc";

/**
 * Scan kehadiran (ABS-01..04), layar penuh ala resora-v2:
 * kamera langsung menyala saat halaman dibuka; mode bisa ditukar di bawah.
 * - "event": anggota memindai QR kegiatan untuk dirinya sendiri.
 * - "manual": kode 6 digit yang berganti tiap menit (tampil di panel HCO), atau token QR penuh.
 * - "external": SR memindai QR personal peserta luar (backend B-1..B-3 belum ada).
 */
type ScanMode = "event" | "manual" | "external";
type CamState = "starting" | "live" | "paused" | "denied" | "unavailable";
type Phase = "scanning" | "locating" | "submitting" | "done" | "error";
type Credential = { qrToken: string } | { code: string };

interface CheckInSuccess {
	status: "CHECKED_IN" | "ALREADY_CHECKED_IN";
	eventName: string;
	attendanceAt: string | Date;
	timingClass: string;
	elapsedMs: number;
}

interface DiagnosticSnapshot {
	code: string;
	accuracyMeters: number | null;
	sampleAgeSeconds: number | null;
	timestamp: string;
}

interface Fix {
	latitude: number;
	longitude: number;
	accuracyMeters: number;
	sampledAt: number;
}

const MODES: { value: ScanMode; label: string }[] = [
	{ value: "event", label: "QR kegiatan" },
	{ value: "manual", label: "Kode manual" },
	{ value: "external", label: "Peserta luar" },
];

/** Lokasi dianggap segar selama 20 detik, jadi sampel pemanasan bisa langsung dipakai. */
const FIX_MAX_AGE_MS = 20_000;

function requestLocation(): Promise<Fix> {
	return new Promise((resolve, reject) => {
		if (typeof navigator === "undefined" || !navigator.geolocation) {
			reject(new Error("GPS_DENIED"));
			return;
		}
		navigator.geolocation.getCurrentPosition(
			(pos) =>
				resolve({
					latitude: pos.coords.latitude,
					longitude: pos.coords.longitude,
					accuracyMeters: pos.coords.accuracy,
					sampledAt: pos.timestamp || Date.now(),
				}),
			() => reject(new Error("GPS_DENIED")),
			{ enableHighAccuracy: true, timeout: 8000, maximumAge: 0 },
		);
	});
}

/** Gaya kaca Beranda: tanpa garis tepi; tepi dari pantulan cahaya + blur + bayangan. */
const GLASS_CHIP =
	"bg-[var(--rs-glass-bg-thick)] text-[var(--rs-ink)] shadow-[var(--rs-glass-highlight),var(--rs-shadow-1)] backdrop-blur-xl";
const GLASS_CARD =
	"rounded-rs-xl bg-[var(--rs-glass-card-bg)] text-[var(--rs-ink)] shadow-[var(--rs-glass-highlight),var(--rs-shadow-1)] backdrop-blur-xl";
const ROUND_BTN = `${GLASS_CHIP} inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-rs-full transition-transform duration-[var(--rs-dur-press)] active:scale-[0.94] disabled:cursor-default disabled:opacity-40`;
const PILL_BTN = `${GLASS_CHIP} rs-text-action inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-rs-full px-4 transition-transform duration-[var(--rs-dur-press)] active:scale-[0.96] disabled:cursor-default disabled:opacity-40`;

function ScanScreen() {
	const router = useRouter();

	const [mode, setMode] = React.useState<ScanMode>("event");
	const [camState, setCamState] = React.useState<CamState>("starting");
	const [hasFlash, setHasFlash] = React.useState(false);
	const [flashOn, setFlashOn] = React.useState(false);
	const [phase, setPhase] = React.useState<Phase>("scanning");
	const [manualToken, setManualToken] = React.useState("");
	const [manualCode, setManualCode] = React.useState("");
	const [useFullToken, setUseFullToken] = React.useState(false);
	const [pending, setPending] = React.useState<Credential | null>(null);
	const [success, setSuccess] = React.useState<CheckInSuccess | null>(null);
	const [error, setError] = React.useState<ScanErrorPresentation | null>(null);
	const [externalToken, setExternalToken] = React.useState<string | null>(null);
	const [diagnostic, setDiagnostic] = React.useState<DiagnosticSnapshot | null>(
		null,
	);
	const [guideOpen, setGuideOpen] = React.useState(false);
	const [diagnosisOpen, setDiagnosisOpen] = React.useState(false);
	const [copied, setCopied] = React.useState(false);

	const videoRef = React.useRef<HTMLVideoElement>(null);
	const fileRef = React.useRef<HTMLInputElement>(null);
	const scannerRef = React.useRef<QrScannerType | null>(null);
	const generation = React.useRef(0);
	const startedAt = React.useRef(Date.now());
	const warmFix = React.useRef<Promise<Fix> | null>(null);
	const modeRef = React.useRef(mode);
	modeRef.current = mode;

	const checkIn = useMutation(trpc.attendance.checkIn.mutationOptions());

	// Layar penuh: kunci gulir halaman di belakang kamera.
	React.useEffect(() => {
		const { style } = document.documentElement;
		const previous = style.overflow;
		style.overflow = "hidden";
		return () => {
			style.overflow = previous;
		};
	}, []);

	/* ---------------- Lokasi ---------------- */

	const warmLocation = React.useCallback(() => {
		const task = requestLocation();
		task.catch(() => {});
		warmFix.current = task;
	}, []);

	const freshLocation = async (): Promise<Fix> => {
		const warm = warmFix.current;
		warmFix.current = null;
		if (warm) {
			try {
				const fix = await warm;
				if (Date.now() - fix.sampledAt <= FIX_MAX_AGE_MS) return fix;
			} catch {
				/* sampel pemanasan gagal: minta sampel baru di bawah */
			}
		}
		return requestLocation();
	};

	/* ---------------- Kamera ---------------- */

	const stopCamera = React.useCallback(() => {
		generation.current++;
		scannerRef.current?.stop();
		scannerRef.current?.destroy();
		scannerRef.current = null;
		setFlashOn(false);
	}, []);

	const decodedRef = React.useRef<(data: string) => void>(() => {});

	const startCamera = React.useCallback(async () => {
		stopCamera();
		const attempt = generation.current;
		setCamState("starting");
		if (
			typeof window === "undefined" ||
			!window.isSecureContext ||
			!navigator.mediaDevices?.getUserMedia
		) {
			setCamState("unavailable");
			return;
		}
		try {
			const { default: QrScanner } = await import("qr-scanner");
			if (attempt !== generation.current || !videoRef.current) return;
			const scanner = new QrScanner(
				videoRef.current,
				(result) => {
					if (attempt !== generation.current) return;
					decodedRef.current(result.data);
				},
				{
					preferredCamera: "environment",
					returnDetailedScanResult: true,
					maxScansPerSecond: 8,
				},
			);
			scannerRef.current = scanner;
			await scanner.start();
			if (attempt !== generation.current) {
				scanner.destroy();
				return;
			}
			setCamState("live");
			setHasFlash(await scanner.hasFlash().catch(() => false));
		} catch (cause) {
			if (attempt !== generation.current) return;
			const denied =
				(cause instanceof DOMException && cause.name === "NotAllowedError") ||
				String(cause).toLowerCase().includes("permission");
			setCamState(denied ? "denied" : "unavailable");
		}
	}, [stopCamera]);

	const pauseCamera = React.useCallback(() => {
		stopCamera();
		setCamState("paused");
	}, [stopCamera]);

	// Kamera langsung menyala saat halaman dibuka; lokasi dipanaskan bersamaan.
	React.useEffect(() => {
		void startCamera();
		warmLocation();
		return () => stopCamera();
	}, [startCamera, stopCamera, warmLocation]);

	/* ---------------- Pencatatan ---------------- */

	const submitToken = (raw: string) => submit({ qrToken: raw.trim() });

	const submit = async (credential: Credential) => {
		if (
			"qrToken" in credential
				? !credential.qrToken
				: !/^\d{6}$/.test(credential.code)
		) {
			setError(
				describeScanError(
					"qrToken" in credential ? "INVALID_QR" : "INVALID_CODE",
				),
			);
			setPhase("error");
			return;
		}
		startedAt.current = Date.now();
		setPending(credential);
		setSuccess(null);
		setError(null);
		setPhase("locating");
		try {
			navigator.vibrate?.(40);
		} catch {}

		let fix: Fix;
		try {
			fix = await freshLocation();
		} catch {
			const err = describeScanError("GPS_DENIED");
			setError(err);
			setDiagnostic({
				code: err.code,
				accuracyMeters: null,
				sampleAgeSeconds: null,
				timestamp: new Date().toISOString(),
			});
			setPhase("error");
			return;
		}
		const sampleAgeSeconds = Math.max(
			0,
			Math.round((Date.now() - fix.sampledAt) / 1000),
		);
		if (fix.accuracyMeters > 40) {
			const err = describeScanError("GPS_INACCURATE");
			setError(err);
			setDiagnostic({
				code: err.code,
				accuracyMeters: Math.round(fix.accuracyMeters),
				sampleAgeSeconds,
				timestamp: new Date().toISOString(),
			});
			setPhase("error");
			return;
		}

		setPhase("submitting");
		try {
			const data = await checkIn.mutateAsync({
				...credential,
				location: {
					latitude: fix.latitude,
					longitude: fix.longitude,
					accuracyMeters: fix.accuracyMeters,
				},
			});
			setSuccess({
				status: data.status,
				eventName: data.eventName,
				attendanceAt: data.attendanceAt,
				timingClass: data.timingClass,
				elapsedMs: Date.now() - startedAt.current,
			});
			setDiagnostic({
				code: data.status,
				accuracyMeters: Math.round(fix.accuracyMeters),
				sampleAgeSeconds,
				timestamp: new Date().toISOString(),
			});
			setPhase("done");
		} catch (rawError) {
			const err = describeScanError(
				rawError instanceof Error ? rawError.message : "UNKNOWN_ERROR",
			);
			setError(err);
			setDiagnostic({
				code: err.code,
				accuracyMeters: Math.round(fix.accuracyMeters),
				sampleAgeSeconds,
				timestamp: new Date().toISOString(),
			});
			setPhase("error");
		}
	};

	decodedRef.current = (data: string) => {
		pauseCamera();
		if (modeRef.current === "external") {
			try {
				navigator.vibrate?.(40);
			} catch {}
			setExternalToken(data);
			return;
		}
		void submitToken(data);
	};

	const rescan = () => {
		setPhase("scanning");
		setSuccess(null);
		setError(null);
		setExternalToken(null);
		setManualCode("");
		warmLocation();
		if (modeRef.current !== "manual") void startCamera();
	};

	const switchMode = (next: ScanMode) => {
		if (next === mode) return;
		setMode(next);
		setExternalToken(null);
		if (phase === "done" || phase === "error") {
			setPhase("scanning");
			setSuccess(null);
			setError(null);
		}
		if (next === "manual") pauseCamera();
		else if (camState !== "live") void startCamera();
	};

	const onGallery = async (event: React.ChangeEvent<HTMLInputElement>) => {
		const file = event.target.files?.[0];
		event.target.value = "";
		if (!file) return;
		pauseCamera();
		if (file.size > 10 * 1024 * 1024 || !file.type.startsWith("image/")) {
			setError(describeScanError("INVALID_QR"));
			setPhase("error");
			return;
		}
		try {
			const { default: QrScanner } = await import("qr-scanner");
			const result = await QrScanner.scanImage(file, {
				returnDetailedScanResult: true,
			});
			decodedRef.current(result.data);
		} catch {
			setError(describeScanError("INVALID_QR"));
			setPhase("error");
		}
	};

	const toggleFlash = async () => {
		const scanner = scannerRef.current;
		if (!scanner) return;
		try {
			await scanner.toggleFlash();
			setFlashOn(scanner.isFlashOn());
		} catch {
			setHasFlash(false);
		}
	};

	const copyDiagnosis = () => {
		if (!diagnostic || !navigator.clipboard) return;
		const text = [
			`Kode: ${diagnostic.code}`,
			`Akurasi GPS: ${diagnostic.accuracyMeters !== null ? `${diagnostic.accuracyMeters} m` : "—"}`,
			`Umur sampel: ${diagnostic.sampleAgeSeconds !== null ? `${diagnostic.sampleAgeSeconds} dtk` : "—"}`,
			`Waktu: ${diagnostic.timestamp}`,
		].join("\n");
		void navigator.clipboard.writeText(text).then(() => {
			setCopied(true);
			setTimeout(() => setCopied(false), 1500);
		});
	};

	/* ---------------- Tampilan ---------------- */

	const busy = phase === "locating" || phase === "submitting";
	const showResult =
		phase === "done" || phase === "error" || externalToken !== null;
	const camBlocked = camState === "denied" || camState === "unavailable";
	// Kamera hanya terlihat saat memindai; selebihnya latar Beranda + kartu kaca.
	const cameraVisible =
		mode !== "manual" &&
		!showResult &&
		(camState === "live" || camState === "starting");

	const statusText = busy
		? phase === "locating"
			? "QR terbaca · memeriksa lokasi…"
			: "Mencatat kehadiran…"
		: camState === "starting"
			? "Menyalakan kamera…"
			: mode === "external"
				? "Arahkan ke QR milik peserta luar"
				: "Arahkan ke QR kegiatan";

	return (
		<main
			className="fixed inset-0 z-0 overflow-hidden bg-[var(--rs-page)] text-[var(--rs-ink)] [background:var(--rs-band)]"
			data-testid="screen-ABS-01"
		>
			{/* Kamera layar penuh */}
			<video
				ref={videoRef}
				muted
				playsInline
				aria-label="Pratinjau kamera untuk memindai QR"
				className={cn(
					"absolute inset-0 size-full bg-black object-cover transition-opacity duration-300",
					cameraVisible ? "opacity-100" : "opacity-0",
				)}
			/>
			{cameraVisible && (
				<div
					aria-hidden="true"
					className="pointer-events-none absolute inset-0"
					style={{ backgroundImage: "var(--rs-scan-vignette)" }}
				/>
			)}

			{/* Bar atas */}
			<header className="absolute inset-x-0 top-0 z-10 flex items-center justify-between gap-3 px-4 pt-[max(env(safe-area-inset-top),1rem)]">
				<button
					type="button"
					aria-label="Tutup scan"
					onClick={() => {
						stopCamera();
						if (window.history.length > 1) router.back();
						else router.push("/beranda" as Route);
					}}
					className={ROUND_BTN}
				>
					<X size={20} weight="bold" />
				</button>
				<h1
					className={cn(
						GLASS_CHIP,
						"rs-text-title flex items-center gap-2 rounded-rs-full px-4 py-2.5",
					)}
				>
					<span
						aria-hidden="true"
						className={cn(
							"size-2 rounded-rs-full",
							camState === "live"
								? "bg-[var(--rs-success-ink)] shadow-[0_0_8px_var(--rs-success-ink)]"
								: "bg-[var(--rs-ink-subtle)]",
						)}
					/>
					{mode === "external" ? "Scan peserta luar" : "Scan kehadiran"}
				</h1>
				<div className="flex items-center gap-2">
					{hasFlash && camState === "live" && (
						<button
							type="button"
							aria-label={flashOn ? "Matikan senter" : "Nyalakan senter"}
							aria-pressed={flashOn}
							onClick={() => void toggleFlash()}
							className={cn(
								ROUND_BTN,
								flashOn &&
									"bg-[var(--rs-btn-primary-bg)] text-[var(--rs-btn-primary-fg)]",
							)}
						>
							{flashOn ? (
								<Lightning size={20} weight="fill" />
							) : (
								<LightningSlash size={20} weight="bold" />
							)}
						</button>
					)}
					<button
						type="button"
						aria-label="Panduan izin kamera dan lokasi"
						onClick={() => setGuideOpen(true)}
						className={ROUND_BTN}
					>
						<Info size={20} weight="bold" />
					</button>
				</div>
			</header>

			{/* Bingkai pindai / pesan kamera */}
			{mode !== "manual" && !showResult && (
				<div className="absolute inset-x-0 top-[44%] flex -translate-y-1/2 flex-col items-center gap-4 px-8">
					{camBlocked ? (
						<div
							className={cn(
								GLASS_CARD,
								"grid max-w-xs justify-items-center gap-3 p-5.5 text-center",
							)}
						>
							<span className="grid size-14 place-items-center rounded-rs-full bg-[var(--rs-brand-tint)] text-[var(--rs-brand-ink)]">
								<WarningCircle size={30} weight="fill" aria-hidden="true" />
							</span>
							<p className="rs-text-title">
								{camState === "denied"
									? "Izin kamera ditolak"
									: "Kamera tidak tersedia"}
							</p>
							<p className="rs-text-support text-[var(--rs-ink-muted)]">
								{camState === "denied"
									? "Izinkan kamera untuk situs ini di pengaturan browser, lalu coba lagi."
									: "Pakai gambar QR dari galeri atau masukkan kode manual."}
							</p>
							<div className="mt-1 flex flex-wrap justify-center gap-2">
								<Button
									size="sm"
									variant="secondary"
									onClick={() => void startCamera()}
								>
									Coba lagi
								</Button>
								<Button
									size="sm"
									variant="primary"
									onClick={() => switchMode("manual")}
								>
									Kode manual
								</Button>
							</div>
						</div>
					) : (
						<div
							aria-hidden="true"
							className={cn(
								"relative aspect-square w-[min(68vw,17rem)] rounded-[1.75rem] shadow-[0_0_0_100vmax_rgba(0,0,0,0.35)]",
								mode === "external"
									? "text-[var(--rs-spot-gold-edge)]"
									: "text-white",
							)}
						>
							{(["tl", "tr", "bl", "br"] as const).map((corner) => (
								<span
									key={corner}
									className={cn(
										"absolute size-10 border-current",
										corner === "tl" &&
											"top-0 left-0 rounded-tl-[1.75rem] border-t-4 border-l-4",
										corner === "tr" &&
											"top-0 right-0 rounded-tr-[1.75rem] border-t-4 border-r-4",
										corner === "bl" &&
											"bottom-0 left-0 rounded-bl-[1.75rem] border-b-4 border-l-4",
										corner === "br" &&
											"right-0 bottom-0 rounded-br-[1.75rem] border-r-4 border-b-4",
									)}
								/>
							))}
							{camState === "live" && !busy && (
								<span className="rs-scan-line" />
							)}
							{busy && (
								<span className="absolute inset-0 grid place-items-center">
									<span className="size-10 animate-spin rounded-rs-full border-4 border-white/30 border-t-white" />
								</span>
							)}
						</div>
					)}
					{!camBlocked && (
						<p
							role="status"
							className={cn(
								GLASS_CHIP,
								"rs-text-support rounded-rs-full px-4 py-2 text-center",
							)}
						>
							{statusText}
						</p>
					)}
				</div>
			)}

			{/* Panel bawah: hasil / kode manual / kontrol */}
			<div className="absolute inset-x-0 bottom-0 z-10 mx-auto flex w-full max-w-md flex-col gap-4 px-4 pb-[max(env(safe-area-inset-bottom),1.25rem)]">
				{showResult ? (
					<ResultPanel
						success={phase === "done" ? success : null}
						error={phase === "error" ? error : null}
						externalToken={externalToken}
						canRefreshGps={Boolean(pending)}
						onRefreshGps={() => pending && void submit(pending)}
						onRescan={rescan}
						onHistory={() => router.push("/kegiatan?segmen=riwayat" as Route)}
						onDetails={() => setDiagnosisOpen(true)}
						onDone={() => router.push("/beranda" as Route)}
					/>
				) : mode === "manual" ? (
					<form
						onSubmit={(e) => {
							e.preventDefault();
							void (useFullToken
								? submitToken(manualToken)
								: submit({ code: manualCode }));
						}}
						className={cn(GLASS_CARD, "grid gap-4 p-5")}
					>
						<div className="grid gap-1">
							<h2 className="rs-text-card-title">
								{useFullToken ? "Tempel token QR" : "Masukkan kode kehadiran"}
							</h2>
							<p className="rs-text-meta text-[var(--rs-ink-muted)]">
								{useFullToken
									? "Token lengkap dari panitia. Lokasi tetap diperiksa."
									: "6 angka di layar panitia, berganti tiap 1 menit."}
							</p>
						</div>
						{useFullToken ? (
							<TextField
								id="manual-qr-token"
								name="qrToken"
								label="Token QR"
								placeholder="resora:v1:…"
								leadingIcon={<Key size={18} />}
								value={manualToken}
								onChange={(e) => setManualToken(e.target.value)}
								autoComplete="off"
								required
							/>
						) : (
							<CodeInput
								id="manual-code"
								label="Kode kehadiran 6 angka"
								value={manualCode}
								onValueChange={setManualCode}
								onComplete={(code) => void submit({ code })}
								disabled={busy}
								autoFocus
							/>
						)}
						<Button
							type="submit"
							variant="primary"
							data-testid="btn-submit-manual-qr"
							disabled={!useFullToken && manualCode.length < 6}
							loading={busy}
							loadingLabel={
								phase === "locating" ? "Memeriksa lokasi…" : "Mencatat…"
							}
						>
							Catat hadir
						</Button>
						<button
							type="button"
							onClick={() => setUseFullToken((v) => !v)}
							className="rs-text-action w-fit cursor-pointer justify-self-center text-[var(--rs-brand-ink)]"
						>
							{useFullToken ? "Pakai kode 6 angka" : "Punya token QR lengkap?"}
						</button>
					</form>
				) : null}

				{/* Pilihan mode */}
				{!showResult && (
					<div
						role="radiogroup"
						aria-label="Mode pemindaian"
						className={cn(
							GLASS_CHIP,
							"grid grid-cols-3 gap-1 rounded-rs-full p-1.5",
						)}
					>
						{MODES.map((option) => (
							// biome-ignore lint/a11y/useSemanticElements: pilihan bergaya chip; status dibaca lewat aria-checked
							<button
								key={option.value}
								type="button"
								role="radio"
								aria-checked={mode === option.value}
								disabled={busy}
								onClick={() => switchMode(option.value)}
								className={cn(
									"rs-text-chip min-h-10 cursor-pointer rounded-rs-full px-2 transition-colors",
									mode === option.value
										? "rs-text-chip-current bg-[var(--rs-surface)] text-[var(--rs-nav-active-fg)] shadow-[var(--rs-shadow-nav-pill)]"
										: "text-[var(--rs-ink-muted)] hover:text-[var(--rs-ink)]",
								)}
							>
								{option.label}
							</button>
						))}
					</div>
				)}

				{/* Kontrol */}
				{!showResult && mode !== "manual" && (
					<div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
						<button
							type="button"
							onClick={() => fileRef.current?.click()}
							disabled={busy}
							className={cn(PILL_BTN, "justify-self-start")}
						>
							<ImageIcon size={18} weight="bold" aria-hidden="true" />
							Galeri
						</button>
						<span
							aria-hidden="true"
							className={cn(
								"grid size-18 place-items-center rounded-rs-full shadow-[var(--rs-glass-highlight),var(--rs-shadow-2)] ring-4 ring-[var(--rs-glass-bg-thick)]",
								mode === "external"
									? "bg-[var(--rs-spot-gold-cta-bg)] text-[var(--rs-spot-gold-cta-fg)]"
									: "bg-[var(--rs-btn-primary-bg)] text-[var(--rs-btn-primary-fg)]",
							)}
						>
							{mode === "external" ? (
								<UserPlus size={28} weight="bold" />
							) : (
								<QrCode size={28} weight="bold" />
							)}
						</span>
						<button
							type="button"
							onClick={() => router.push("/kegiatan?segmen=riwayat" as Route)}
							className={cn(PILL_BTN, "justify-self-end")}
						>
							<ClockCounterClockwise
								size={18}
								weight="bold"
								aria-hidden="true"
							/>
							Riwayat
						</button>
					</div>
				)}
				<input
					ref={fileRef}
					type="file"
					accept="image/*"
					className="sr-only"
					aria-label="Pilih gambar QR dari galeri"
					onChange={onGallery}
				/>
			</div>

			{/* ABS-13: Panduan izin kamera & lokasi */}
			<Sheet
				open={guideOpen}
				onOpenChange={setGuideOpen}
				side="bottom"
				title="Izin kamera dan lokasi"
				description="Kamera membaca QR. Lokasi Tepat memastikan kamu berada di area kegiatan (akurasi ≤ 40 m)."
				footer={
					<Button variant="primary" onClick={() => setGuideOpen(false)}>
						Mengerti
					</Button>
				}
			>
				<ul className="rs-text-support flex flex-col gap-3 text-[var(--rs-ink-muted)]">
					<li className="flex items-start gap-2.5">
						<MapPin
							size={20}
							className="mt-0.5 shrink-0 text-[var(--rs-brand-ink)]"
							aria-hidden="true"
						/>
						<span>
							iPhone: Pengaturan › Privasi › Layanan Lokasi › Browser, aktifkan{" "}
							<strong>Lokasi Tepat</strong>.
						</span>
					</li>
					<li>Gunakan QR aktif dari kegiatan yang sedang berlangsung.</li>
					<li>
						Peserta luar: SR memindai QR personal milik peserta, bukan
						sebaliknya.
					</li>
					<li>
						Koordinat mentah tidak pernah ditampilkan atau disimpan di layar.
					</li>
				</ul>
			</Sheet>

			{/* ABS-04: Detail teknis */}
			<Sheet
				open={diagnosisOpen}
				onOpenChange={setDiagnosisOpen}
				side="bottom"
				title="Detail teknis"
				description="Salin informasi ini bila kamu perlu bantuan panitia HCO."
				footer={
					<>
						<Button variant="secondary" onClick={() => setDiagnosisOpen(false)}>
							Tutup
						</Button>
						<Button
							variant="primary"
							leadingIcon={<Copy size={16} />}
							success={copied}
							successLabel="Tersalin"
							onClick={copyDiagnosis}
						>
							Salin diagnosis
						</Button>
					</>
				}
			>
				<dl className="rs-text-support grid grid-cols-2 gap-3">
					<dt className="text-[var(--rs-ink-muted)]">Kode status</dt>
					<dd className="rs-text-item rs-tabular text-[var(--rs-ink)]">
						{diagnostic?.code ?? "—"}
					</dd>
					<dt className="text-[var(--rs-ink-muted)]">Akurasi GPS</dt>
					<dd className="rs-text-item rs-tabular text-[var(--rs-ink)]">
						{diagnostic?.accuracyMeters != null
							? `±${diagnostic.accuracyMeters} m`
							: "—"}
					</dd>
					<dt className="text-[var(--rs-ink-muted)]">Umur sampel</dt>
					<dd className="rs-text-item rs-tabular text-[var(--rs-ink)]">
						{diagnostic?.sampleAgeSeconds != null
							? `${diagnostic.sampleAgeSeconds} dtk`
							: "—"}
					</dd>
				</dl>
			</Sheet>
		</main>
	);
}

function ResultPanel({
	success,
	error,
	externalToken,
	canRefreshGps,
	onRefreshGps,
	onRescan,
	onHistory,
	onDetails,
	onDone,
}: {
	success: CheckInSuccess | null;
	error: ScanErrorPresentation | null;
	externalToken: string | null;
	canRefreshGps: boolean;
	onRefreshGps: () => void;
	onRescan: () => void;
	onHistory: () => void;
	onDetails: () => void;
	onDone: () => void;
}) {
	const shell = cn(GLASS_CARD, "grid gap-4 p-5");

	if (success) {
		const timing = formatTimingLabel(success.timingClass);
		return (
			<section
				className={shell}
				data-testid="scan-result-success"
				aria-live="polite"
			>
				<div className="flex items-start gap-3">
					<span className="grid size-12 shrink-0 place-items-center rounded-rs-full bg-[var(--rs-success-bg)] text-[var(--rs-success-ink)]">
						<CheckCircle size={28} weight="fill" aria-hidden="true" />
					</span>
					<div className="grid min-w-0 gap-1">
						<h2 className="rs-text-card-title">
							{success.status === "ALREADY_CHECKED_IN"
								? "Sudah tercatat sebelumnya"
								: "Kehadiran tercatat"}
						</h2>
						<p className="rs-text-item line-clamp-2">{success.eventName}</p>
						<div className="rs-text-meta flex flex-wrap items-center gap-2 text-[var(--rs-ink-muted)]">
							<Badge tone={timing.tone}>{timing.label}</Badge>
							<span className="rs-tabular">
								{new Date(success.attendanceAt).toLocaleTimeString("id-ID", {
									hour: "2-digit",
									minute: "2-digit",
								})}{" "}
								WIB
							</span>
						</div>
					</div>
				</div>
				<div className="grid grid-cols-2 gap-2">
					<Button variant="secondary" onClick={onHistory}>
						Lihat riwayat
					</Button>
					<Button variant="primary" onClick={onDone}>
						Selesai
					</Button>
				</div>
			</section>
		);
	}

	if (externalToken) {
		return (
			<section className={shell} data-testid="scan-result-external">
				<div className="flex items-start gap-3">
					<span className="grid size-12 shrink-0 place-items-center rounded-rs-full bg-[var(--rs-warning-bg)] text-[var(--rs-warning-ink)]">
						<UserPlus size={26} weight="bold" aria-hidden="true" />
					</span>
					<div className="grid min-w-0 gap-1">
						<h2 className="rs-text-card-title">QR peserta luar terbaca</h2>
						<p className="rs-text-support text-[var(--rs-ink-muted)]">
							Kehadiran peserta belum dicatat: pencatatan peserta luar belum
							tersedia di server (backlog B-1–B-3).
						</p>
					</div>
				</div>
				<Button variant="primary" onClick={onRescan}>
					Pindai peserta berikutnya
				</Button>
			</section>
		);
	}

	if (error) {
		return (
			<section
				className={shell}
				data-testid="scan-result-error"
				aria-live="assertive"
			>
				<div className="flex items-start gap-3">
					<span className="grid size-12 shrink-0 place-items-center rounded-rs-full bg-[var(--rs-warning-bg)] text-[var(--rs-warning-ink)]">
						<WarningCircle size={28} weight="fill" aria-hidden="true" />
					</span>
					<div className="grid min-w-0 gap-1">
						<h2 className="rs-text-card-title">{error.title}</h2>
						<p className="rs-text-support text-[var(--rs-ink-muted)]">
							{error.detail}
						</p>
						<button
							type="button"
							onClick={onDetails}
							className="rs-text-action w-fit cursor-pointer text-[var(--rs-brand-ink)]"
						>
							Detail teknis
						</button>
					</div>
				</div>
				<div className="grid grid-cols-2 gap-2">
					<Button variant="secondary" onClick={onRescan}>
						Pindai ulang
					</Button>
					{error.recovery === "refresh_gps" && canRefreshGps ? (
						<Button
							variant="primary"
							data-testid="btn-refresh-gps"
							leadingIcon={<ArrowClockwise size={16} />}
							onClick={onRefreshGps}
						>
							{error.recoveryLabel}
						</Button>
					) : error.recovery === "open_history" ? (
						<Button variant="primary" onClick={onHistory}>
							{error.recoveryLabel}
						</Button>
					) : (
						<Button variant="primary" onClick={onRescan}>
							{error.recoveryLabel}
						</Button>
					)}
				</div>
			</section>
		);
	}

	return null;
}

export default function ScanPage() {
	return (
		<RouteGuard title="Scan" immersive>
			<ScanScreen />
		</RouteGuard>
	);
}
