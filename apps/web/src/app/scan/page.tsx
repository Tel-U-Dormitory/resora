"use client";

import {
	ArrowClockwise,
	Camera,
	CheckCircle,
	ClockCounterClockwise,
	Copy,
	Image as ImageIcon,
	Info,
	Key,
	MapPin,
	QrCode,
	WarningCircle,
} from "@phosphor-icons/react";
import { Badge } from "@resora/ui/components/badge";
import { Button } from "@resora/ui/components/button";
import {
	Card,
	CardBody,
	CardFooter,
	CardHeader,
} from "@resora/ui/components/card";
import { EmptyState } from "@resora/ui/components/empty-state";
import { TextField } from "@resora/ui/components/field";
import { ListRow } from "@resora/ui/components/list-row";
import { Segmented } from "@resora/ui/components/segmented";
import { Sheet } from "@resora/ui/components/sheet";
import { SkeletonRow } from "@resora/ui/components/skeleton";
import { Stepper, type StepStatus } from "@resora/ui/components/stepper";
import { useMutation, useQuery } from "@tanstack/react-query";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import * as React from "react";
import { useAccess } from "@/components/providers";
import { RouteGuard } from "@/components/route-guard";
import {
	describeScanError,
	formatTimingLabel,
	type ScanErrorPresentation,
} from "@/features/attendance/public";
import { trpc } from "@/utils/trpc";

type ScanTab = "camera" | "manual" | "external";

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

function requestCurrentLocation(): Promise<{
	latitude: number;
	longitude: number;
	accuracyMeters: number;
	sampledAt: number;
}> {
	return new Promise((resolve, reject) => {
		if (typeof navigator === "undefined" || !navigator.geolocation) {
			reject(new Error("GPS_DENIED"));
			return;
		}
		navigator.geolocation.getCurrentPosition(
			(pos) => {
				resolve({
					latitude: pos.coords.latitude,
					longitude: pos.coords.longitude,
					accuracyMeters: pos.coords.accuracy,
					sampledAt: pos.timestamp || Date.now(),
				});
			},
			() => reject(new Error("GPS_DENIED")),
			{ enableHighAccuracy: true, timeout: 8000, maximumAge: 0 },
		);
	});
}

export default function ScanPage() {
	const router = useRouter();
	const { access } = useAccess();
	const [tab, setTab] = React.useState<ScanTab>("camera");
	const [manualToken, setManualToken] = React.useState("");
	const [pendingToken, setPendingToken] = React.useState<string | null>(null);
	const [cameraActive, setCameraActive] = React.useState(false);
	const [cameraMessage, setCameraMessage] = React.useState<string | null>(null);
	const [permissionSheetOpen, setPermissionSheetOpen] = React.useState(false);
	const [diagnosisOpen, setDiagnosisOpen] = React.useState(false);
	const [copiedDiagnosis, setCopiedDiagnosis] = React.useState(false);
	const [phase, setPhase] = React.useState<
		"idle" | "locating" | "submitting" | "done" | "error"
	>("idle");
	const [successResult, setSuccessResult] =
		React.useState<CheckInSuccess | null>(null);
	const [errorResult, setErrorResult] =
		React.useState<ScanErrorPresentation | null>(null);
	const [diagnostic, setDiagnostic] = React.useState<DiagnosticSnapshot | null>(
		null,
	);

	const videoRef = React.useRef<HTMLVideoElement>(null);
	const fileInputRef = React.useRef<HTMLInputElement>(null);
	const startedAtRef = React.useRef<number>(Date.now());
	const scannerRef = React.useRef<{ stop: () => void; destroy: () => void } | null>(
		null,
	);

	const checkInMutation = useMutation(trpc.attendance.checkIn.mutationOptions());
	const recentHistoryQuery = useQuery({
		...trpc.attendance.ownHistory.queryOptions({ limit: 3, offset: 0 }),
		enabled: access.authenticated,
		retry: false,
	});

	const submitToken = React.useCallback(
		async (token: string) => {
			const cleaned = token.trim();
			if (!cleaned) {
				setErrorResult(describeScanError("INVALID_QR"));
				setPhase("error");
				return;
			}
			startedAtRef.current = Date.now();
			setPendingToken(cleaned);
			setSuccessResult(null);
			setErrorResult(null);
			setPhase("locating");

			let location: {
				latitude: number;
				longitude: number;
				accuracyMeters: number;
				sampledAt: number;
			};
			try {
				location = await requestCurrentLocation();
			} catch {
				const err = describeScanError("GPS_DENIED");
				setErrorResult(err);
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
				Math.round((Date.now() - location.sampledAt) / 1000),
			);

			if (location.accuracyMeters > 40) {
				const err = describeScanError("GPS_INACCURATE");
				setErrorResult(err);
				setDiagnostic({
					code: err.code,
					accuracyMeters: Math.round(location.accuracyMeters),
					sampleAgeSeconds,
					timestamp: new Date().toISOString(),
				});
				setPhase("error");
				return;
			}

			setPhase("submitting");
			try {
				const data = await checkInMutation.mutateAsync({
					qrToken: cleaned,
					location: {
						latitude: location.latitude,
						longitude: location.longitude,
						accuracyMeters: location.accuracyMeters,
					},
				});
				setSuccessResult({
					status: data.status,
					eventName: data.eventName,
					attendanceAt: data.attendanceAt,
					timingClass: data.timingClass,
					elapsedMs: Date.now() - startedAtRef.current,
				});
				setDiagnostic({
					code: data.status,
					accuracyMeters: Math.round(location.accuracyMeters),
					sampleAgeSeconds,
					timestamp: new Date().toISOString(),
				});
				setPhase("done");
				void recentHistoryQuery.refetch();
			} catch (rawError) {
				const code =
					rawError instanceof Error ? rawError.message : "UNKNOWN_ERROR";
				const err = describeScanError(code);
				setErrorResult(err);
				setDiagnostic({
					code: err.code,
					accuracyMeters: Math.round(location.accuracyMeters),
					sampleAgeSeconds,
					timestamp: new Date().toISOString(),
				});
				setPhase("error");
			}
		},
		[checkInMutation, recentHistoryQuery.refetch],
	);

	const stopCamera = React.useCallback(() => {
		scannerRef.current?.stop();
		scannerRef.current?.destroy();
		scannerRef.current = null;
		setCameraActive(false);
	}, []);

	React.useEffect(() => () => stopCamera(), [stopCamera]);

	async function startCamera() {
		setCameraMessage(null);
		if (!videoRef.current) return;
		try {
			const { default: QrScanner } = await import("qr-scanner");
			const scanner = new QrScanner(
				videoRef.current,
				(result) => {
					stopCamera();
					void submitToken(result.data);
				},
				{ preferredCamera: "environment", highlightScanRegion: true },
			);
			scannerRef.current = scanner;
			await scanner.start();
			setCameraActive(true);
		} catch {
			setCameraMessage(
				"Kamera belum dapat dibuka di perangkat ini. Gunakan unggah gambar QR atau tab Kode manual.",
			);
			setCameraActive(false);
		}
	}

	async function handleGalleryUpload(
		event: React.ChangeEvent<HTMLInputElement>,
	) {
		const file = event.target.files?.[0];
		event.target.value = "";
		if (!file) return;
		if (file.size > 10 * 1024 * 1024) {
			setCameraMessage("Ukuran gambar QR melebihi batas 10 MB.");
			return;
		}
		try {
			const { default: QrScanner } = await import("qr-scanner");
			const result = await QrScanner.scanImage(file, {
				returnDetailedScanResult: true,
			});
			await submitToken(result.data);
		} catch {
			setErrorResult(describeScanError("INVALID_QR"));
			setPhase("error");
		}
	}

	function handleCopyDiagnosis() {
		if (!diagnostic || typeof navigator === "undefined" || !navigator.clipboard)
			return;
		const text = [
			`Kode: ${diagnostic.code}`,
			`Akurasi GPS: ${diagnostic.accuracyMeters !== null ? `${diagnostic.accuracyMeters} m` : "—"}`,
			`Umur sampel: ${diagnostic.sampleAgeSeconds !== null ? `${diagnostic.sampleAgeSeconds} dtk` : "—"}`,
			`Waktu: ${diagnostic.timestamp}`,
		].join("\n");
		void navigator.clipboard.writeText(text).then(() => {
			setCopiedDiagnosis(true);
			setTimeout(() => setCopiedDiagnosis(false), 1500);
		});
	}

	const stepStatuses: readonly StepStatus[] = [
		phase === "idle" ? "active" : "done",
		phase === "locating"
			? "active"
			: phase === "submitting" || phase === "done"
				? "done"
				: "idle",
		phase === "submitting" ? "active" : phase === "done" ? "done" : "idle",
		phase === "done" ? "done" : "idle",
	];

	return (
		<RouteGuard title="Scan">
			<div
				className="flex flex-col gap-5"
				data-testid="screen-ABS-01"
			>
				<div className="flex flex-wrap items-center justify-between gap-3">
					<h1 className="rs-text-display text-[var(--rs-ink)]">
						Scan
						<span className="text-[var(--rs-accent)]" aria-hidden="true">
							.
						</span>
					</h1>
					<Button
						variant="secondary"
						size="sm"
						leadingIcon={<Info size={16} />}
						onClick={() => setPermissionSheetOpen(true)}
					>
						Panduan izin
					</Button>
				</div>

				<div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.9fr)] lg:items-start">
					<div className="flex min-w-0 flex-col gap-5">
						<Card padding="default" wash="brand">
							<CardBody>
								<Stepper
									ariaLabel="Tahap pencatatan kehadiran"
									steps={[
										{ id: "qr", label: "QR", status: stepStatuses[0] ?? "idle" },
										{
											id: "gps",
											label: "Lokasi",
											status: stepStatuses[1] ?? "idle",
										},
										{
											id: "verify",
											label: "Periksa",
											status: stepStatuses[2] ?? "idle",
										},
										{
											id: "done",
											label: "Hadir",
											status: stepStatuses[3] ?? "idle",
										},
									]}
								/>
							</CardBody>
						</Card>

						<Segmented
							ariaLabel="Mode pemindaian"
							value={tab}
							onValueChange={(next) => {
								stopCamera();
								setTab(next);
							}}
							options={[
								{ value: "camera", label: "Kamera" },
								{ value: "manual", label: "Kode manual" },
								{ value: "external", label: "Peserta luar" },
							]}
						/>

				{/* ABS-02: Hasil hadir (berhasil / sudah tercatat) */}
				{phase === "done" && successResult && (
					<Card data-testid="scan-result-success">
						<CardHeader
							eyebrow="ABSENSI TERCATAT"
							title={
								successResult.status === "ALREADY_CHECKED_IN"
									? "Kehadiran kamu sudah tercatat sebelumnya"
									: "Kehadiran kamu tercatat"
							}
							action={
								<Badge
									tone={formatTimingLabel(successResult.timingClass).tone}
								>
									{formatTimingLabel(successResult.timingClass).label}
								</Badge>
							}
						/>
						<CardBody>
							<div className="flex items-start gap-3">
								<CheckCircle
									size={28}
									weight="fill"
									className="shrink-0 text-[var(--rs-success-ink)]"
									aria-hidden="true"
								/>
								<div className="flex flex-col gap-1">
									<p className="rs-text-headline text-[var(--rs-ink)]">
										{successResult.eventName}
									</p>
									<p className="rs-text-footnote rs-tabular text-[var(--rs-ink-muted)]">
										Tercatat pada{" "}
										{new Date(successResult.attendanceAt).toLocaleString(
											"id-ID",
										)}{" "}
										· {(successResult.elapsedMs / 1000).toFixed(1)} dtk
									</p>
								</div>
							</div>
						</CardBody>
						<CardFooter>
							<Button
								variant="secondary"
								onClick={() => {
									setPhase("idle");
									setSuccessResult(null);
								}}
							>
								Pindai lagi
							</Button>
							<Button
								variant="primary"
								onClick={() =>
									router.push("/kegiatan?segmen=riwayat" as Route)
								}
							>
								Lihat riwayat
							</Button>
						</CardFooter>
					</Card>
				)}

				{/* ABS-03: Hasil belum berhasil */}
				{phase === "error" && errorResult && (
					<Card data-testid="scan-result-error">
						<CardHeader
							eyebrow="PERLU TINDAKAN"
							title={errorResult.title}
							action={<Badge tone="warning">{errorResult.code}</Badge>}
						/>
						<CardBody>
							<div className="flex items-start gap-3">
								<WarningCircle
									size={28}
									weight="fill"
									className="shrink-0 text-[var(--rs-warning-ink)]"
									aria-hidden="true"
								/>
								<p className="rs-text-callout text-[var(--rs-ink-muted)]">
									{errorResult.detail}
								</p>
							</div>
						</CardBody>
						<CardFooter>
							<Button
								variant="ghost"
								size="sm"
								onClick={() => setDiagnosisOpen(true)}
							>
								Detail teknis
							</Button>
							{errorResult.recovery === "refresh_gps" && pendingToken ? (
								<Button
									variant="primary"
									data-testid="btn-refresh-gps"
									leadingIcon={<ArrowClockwise size={16} />}
									onClick={() => void submitToken(pendingToken)}
								>
									{errorResult.recoveryLabel}
								</Button>
							) : errorResult.recovery === "open_history" ? (
								<Button
									variant="primary"
									onClick={() =>
										router.push("/kegiatan?segmen=riwayat" as Route)
									}
								>
									{errorResult.recoveryLabel}
								</Button>
							) : (
								<Button
									variant="primary"
									onClick={() => {
										setPhase("idle");
										setErrorResult(null);
									}}
								>
									{errorResult.recoveryLabel}
								</Button>
							)}
						</CardFooter>
					</Card>
				)}

				{/* ABS-01: Kamera QR */}
				{tab === "camera" && (
					<Card>
						<CardHeader
							eyebrow="PEMINDAI QR"
							title="Arahkan kamera ke QR kegiatan"
						/>
						<CardBody>
							<div className="relative overflow-hidden rounded-rs-lg border border-[var(--rs-line)] bg-[var(--rs-surface-2)]">
								<video
									ref={videoRef}
									muted
									playsInline
									className="aspect-video w-full object-cover"
								/>
								{!cameraActive && (
									<div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-4 text-center">
										<QrCode
											size={44}
											weight="duotone"
											className="text-[var(--rs-brand-ink)]"
											aria-hidden="true"
										/>
										<p className="rs-text-callout max-w-sm text-[var(--rs-ink-muted)]">
											{cameraMessage ??
												"Tekan Buka kamera untuk memindai QR sesi kegiatan, atau pilih gambar QR dari galeri."}
										</p>
									</div>
								)}
							</div>
							<input
								ref={fileInputRef}
								type="file"
								accept="image/*"
								className="sr-only"
								aria-label="Pilih gambar QR dari galeri"
								onChange={handleGalleryUpload}
							/>
						</CardBody>
						<CardFooter>
							<Button
								variant="secondary"
								leadingIcon={<ImageIcon size={18} />}
								onClick={() => fileInputRef.current?.click()}
							>
								Dari galeri
							</Button>
							{cameraActive ? (
								<Button variant="tonal" onClick={stopCamera}>
									Tutup kamera
								</Button>
							) : (
								<Button
									variant="primary"
									leadingIcon={<Camera size={18} />}
									onClick={() => void startCamera()}
								>
									Buka kamera
								</Button>
							)}
						</CardFooter>
					</Card>
				)}

				{/* ABS-01: Kode manual (token penuh ke backend + catatan jujur B-8) */}
				{tab === "manual" && (
					<Card>
						<CardHeader
							eyebrow="KODE MANUAL"
							title="Tempel token QR kegiatan"
						/>
						<CardBody>
							<form
								onSubmit={(e) => {
									e.preventDefault();
									void submitToken(manualToken);
								}}
								className="flex flex-col gap-4"
							>
								<TextField
									id="manual-qr-token"
									name="qrToken"
									label="Token QR"
									placeholder="Tempel token QR dari panitia"
									helper="Kode cadangan 5 karakter berputar belum tersedia di backend (backlog B-8). Gunakan token QR penuh."
									leadingIcon={<Key size={18} />}
									value={manualToken}
									onChange={(e) => setManualToken(e.target.value)}
									required
								/>
								<div className="flex justify-end">
									<Button
										type="submit"
										variant="primary"
										data-testid="btn-submit-manual-qr"
										loading={phase === "locating" || phase === "submitting"}
										loadingLabel="Mencatat…"
									>
										Catat hadir
									</Button>
								</div>
							</form>
						</CardBody>
					</Card>
				)}

				{/* Peserta luar (B-1..B-3 belum ada di backend) */}
				{tab === "external" && (
					<EmptyState
						illustration={<QrCode size={44} weight="duotone" />}
						title="Pindai QR peserta luar belum tersedia"
						description="Endpoint pendaftaran publik dan pemindaian QR personal peserta eksternal belum tersedia di backend (dicatat di docs-impl/backlog.md: B-1, B-2, B-3)."
					/>
				)}
					</div>

					<aside className="flex min-w-0 flex-col gap-5">
						<Card wash="mint">
							<CardHeader
								eyebrow="RIWAYAT TERBARU"
								title="Kehadiran terakhir"
								action={
									<Button
										variant="ghost"
										size="sm"
										onClick={() =>
											router.push("/kegiatan?segmen=riwayat" as Route)
										}
									>
										Lihat semua
									</Button>
								}
							/>
							<CardBody>
								{recentHistoryQuery.isLoading ? (
									<div className="flex flex-col gap-2">
										<SkeletonRow />
										<SkeletonRow />
									</div>
								) : (recentHistoryQuery.data?.items?.length ?? 0) === 0 ? (
									<p className="rs-text-callout text-[var(--rs-ink-muted)]">
										Belum ada catatan kehadiran terbaru. Hasil pindai akan muncul di sini.
									</p>
								) : (
									<div className="flex flex-col gap-1">
										{recentHistoryQuery.data?.items?.map((item) => {
											const timing = formatTimingLabel(
												item.timingClass ?? item.presence,
											);
											const rowKey = item.attendanceId ?? item.event.id;
											return (
												<ListRow
													key={rowKey}
													leading={<ClockCounterClockwise size={18} />}
													title={item.event.title}
													meta={
														item.attendanceAt
															? new Date(item.attendanceAt).toLocaleString(
																	"id-ID",
																)
															: new Date(item.event.startsAt).toLocaleString(
																	"id-ID",
																)
													}
													trailing={
														<Badge tone={timing.tone}>{timing.label}</Badge>
													}
													onPress={() =>
														router.push("/kegiatan?segmen=riwayat" as Route)
													}
												/>
											);
										})}
									</div>
								)}
							</CardBody>
						</Card>

						<Card wash="blue">
							<CardHeader
								eyebrow="SYARAT HADIR"
								title="Verifikasi lokasi dan QR"
							/>
							<CardBody>
								<ul className="rs-text-footnote m-0 flex list-disc flex-col gap-2 pl-4 text-[var(--rs-ink-muted)]">
									<li>Aktifkan Lokasi Tepat (akurasi GPS ≤ 40 meter).</li>
									<li>Gunakan QR aktif dari panitia kegiatan yang sedang berlangsung.</li>
									<li>Jika sinyal lemah, tekan Perbarui lokasi lalu ulangi sekali klik.</li>
								</ul>
							</CardBody>
						</Card>
					</aside>
				</div>

				{/* ABS-13: Pra-izin kamera & lokasi */}
				<Sheet
					open={permissionSheetOpen}
					onOpenChange={setPermissionSheetOpen}
					side="bottom"
					title="Izin kamera dan lokasi"
					description="Kamera dipakai membaca QR kegiatan, sedangkan Lokasi Tepat memastikan kamu berada di area kegiatan (akurasi ≤ 40 m)."
					footer={
						<Button
							variant="primary"
							onClick={() => setPermissionSheetOpen(false)}
						>
							Mengerti
						</Button>
					}
				>
					<div className="flex flex-col gap-3 rs-text-callout text-[var(--rs-ink-muted)]">
						<div className="flex items-start gap-2.5">
							<MapPin
								size={20}
								className="mt-0.5 shrink-0 text-[var(--rs-brand-ink)]"
								aria-hidden="true"
							/>
							<p>
								Di iPhone: buka Pengaturan › Privasi › Layanan Lokasi › Browser,
								lalu aktifkan <strong>Lokasi Tepat</strong>.
							</p>
						</div>
						<p>
							Koordinat mentah tidak pernah ditampilkan di layar diagnosis dan
							hanya dipakai untuk validasi kehadiran sesi ini.
						</p>
					</div>
				</Sheet>

				{/* ABS-04: Detail teknis / diagnosis */}
				<Sheet
					open={diagnosisOpen}
					onOpenChange={setDiagnosisOpen}
					side="bottom"
					title="Detail teknis"
					description="Salin informasi ini bila kamu perlu bantuan panitia HCO."
					footer={
						<>
							<Button
								variant="secondary"
								onClick={() => setDiagnosisOpen(false)}
							>
								Tutup
							</Button>
							<Button
								variant="primary"
								leadingIcon={<Copy size={16} />}
								success={copiedDiagnosis}
								successLabel="Tersalin"
								onClick={handleCopyDiagnosis}
							>
								Salin diagnosis
							</Button>
						</>
					}
				>
					<dl className="grid grid-cols-2 gap-3 rs-text-callout">
						<dt className="text-[var(--rs-ink-muted)]">Kode status</dt>
						<dd className="rs-tabular font-bold text-[var(--rs-ink)]">
							{diagnostic?.code ?? "—"}
						</dd>
						<dt className="text-[var(--rs-ink-muted)]">Akurasi GPS</dt>
						<dd className="rs-tabular font-bold text-[var(--rs-ink)]">
							{diagnostic?.accuracyMeters !== null &&
							diagnostic?.accuracyMeters !== undefined
								? `±${diagnostic.accuracyMeters} m`
								: "—"}
						</dd>
						<dt className="text-[var(--rs-ink-muted)]">Umur sampel</dt>
						<dd className="rs-tabular font-bold text-[var(--rs-ink)]">
							{diagnostic?.sampleAgeSeconds !== null &&
							diagnostic?.sampleAgeSeconds !== undefined
								? `${diagnostic.sampleAgeSeconds} dtk`
								: "—"}
						</dd>
					</dl>
				</Sheet>
			</div>
		</RouteGuard>
	);
}
