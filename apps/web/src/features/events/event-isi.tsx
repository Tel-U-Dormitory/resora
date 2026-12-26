"use client";

import type { Icon } from "@phosphor-icons/react";
import {
	Check,
	ClipboardText,
	Clock,
	ClockCounterClockwise,
	DownloadSimple,
	PencilSimpleLine,
	QrCode,
	X,
} from "@phosphor-icons/react";
import { ActionMenu } from "@resora/ui/components/action-menu";
import { Badge } from "@resora/ui/components/badge";
import { Button } from "@resora/ui/components/button";
import { Card } from "@resora/ui/components/card";
import { TimeField } from "@resora/ui/components/date-time-field";
import { EmptyState } from "@resora/ui/components/empty-state";
import { TextAreaField, TextField } from "@resora/ui/components/field";
import { ProgressBar } from "@resora/ui/components/gauge";
import { ListRow } from "@resora/ui/components/list-row";
import { Segmented } from "@resora/ui/components/segmented";
import { Sheet } from "@resora/ui/components/sheet";
import { SkeletonRow } from "@resora/ui/components/skeleton";
import type { StatusDotProps } from "@resora/ui/components/status-dot";
import { StatusDot } from "@resora/ui/components/status-dot";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@resora/ui/components/table";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as React from "react";
import type { AksiGeser } from "@/components/pola/geser-aksi";
import { GeserAksi } from "@/components/pola/geser-aksi";
import { IsiModul } from "@/components/pola/isi-modul";
import { IsiCadangan } from "@/components/pola/lapor";
import { useAccess } from "@/components/providers";
import type { ManualCategory } from "@/features/attendance/public";
import {
	CATEGORY_5K_OPTIONS,
	formatExcuseKindLabel,
	isAbsence,
	ManualCategoryPicker,
	manualErrorMessage,
	needsTime,
	ScoringCard,
	SessionCodePanel,
} from "@/features/attendance/public";
import { KartuPoinDt } from "@/features/dt/public";
import { EventEvaluationCard } from "@/features/penilaian/public";
import { downloadCsv } from "@/lib/download";
import { useRouter } from "@/lib/navigasi";
import { notify } from "@/lib/notify";
import { hasPermission } from "@/lib/rbac";
import type { Keluaran } from "@/lib/tipe-api";
import { trpc } from "@/utils/trpc";

type PesertaKegiatan = Keluaran["attendance"]["recap"]["participants"][number];

interface Koreksi {
	attendanceId: string;
	name: string;
	/** Jam WIB, "HH:mm". */
	time: string;
}

const AUDIT_LABEL = {
	MANUAL_CREATED: "Dicatat manual",
	ATTENDANCE_CORRECTED: "Jam hadir dikoreksi",
};

/** Isi satu kegiatan: ringkasan, kode sesi, penilaian, kehadiran, dan izin sesuai hak akunnya. */
export function IsiKegiatan({
	eventId,
	onNama,
	tutup,
}: {
	eventId: string;
	onNama?: (nama: string) => void;
	tutup: () => void;
}) {
	const router = useRouter();
	const { access } = useAccess();
	const canSubmitExcuse = hasPermission(access, "excuse.submit");
	const [tab, setTab] = React.useState("kehadiran");
	const [manualOpen, setManualOpen] = React.useState(false);
	const [manualUserId, setManualUserId] = React.useState("");
	const [manualName, setManualName] = React.useState<string | null>(null);
	const [manualCategory, setManualCategory] =
		React.useState<ManualCategory>("PRESENT");
	const [manualTime, setManualTime] = React.useState("");
	const [manual5k, setManual5k] = React.useState<string>(
		CATEGORY_5K_OPTIONS[0],
	);
	const [manualError, setManualError] = React.useState<string | null>(null);
	const [manualReason, setManualReason] = React.useState("");
	const queryClient = useQueryClient();
	const [exporting, setExporting] = React.useState(false);
	const [correct, setCorrect] = React.useState<Koreksi | null>(null);
	const [correctReason, setCorrectReason] = React.useState("");
	const [correctError, setCorrectError] = React.useState<string | null>(null);
	const correctMutation = useMutation(
		trpc.attendance.manualCorrect.mutationOptions(),
	);
	const [auditUserId, setAuditUserId] = React.useState<string | null>(null);
	const [selectedExcuseId, setSelectedExcuseId] = React.useState<string | null>(
		null,
	);
	const [reviewNote, setReviewNote] = React.useState("");
	const detailQuery = useQuery({
		...trpc.attendance.detail.queryOptions({ eventId }),
		enabled: Boolean(eventId) && access.authenticated,
		retry: false,
	});
	// Pengelola DT membuka rekap kegiatan campuran juga, tetapi server hanya mengirim peserta DT.
	const bisaRekap = Boolean(
		detailQuery.data?.canManage || detailQuery.data?.qrAccess.dt,
	);
	// Izin DT ditinjau pengelola DT; server hanya mengirim izin peserta yang menjadi urusannya.
	const canReviewExcuses =
		hasPermission(access, "excuse.review") ||
		Boolean(detailQuery.data?.qrAccess.dt);
	const recapQuery = useQuery({
		...trpc.attendance.recap.queryOptions({ eventId }),
		enabled: Boolean(eventId) && access.authenticated && bisaRekap,
		retry: false,
	});
	const adaAksiPeserta = Boolean(
		recapQuery.data?.participants.some((p) => p.canManual),
	);
	const excusesQuery = useQuery({
		...trpc.attendance.listEventExcuseRequests.queryOptions({ eventId }),
		enabled: Boolean(eventId) && access.authenticated && canReviewExcuses,
		retry: false,
	});
	const menungguIzin = (excusesQuery.data ?? []).filter(
		(ex) => ex.status === "PENDING",
	).length;
	const excuseDetailQuery = useQuery({
		...trpc.attendance.excuseDetail.queryOptions({
			excuseId: selectedExcuseId ?? "",
		}),
		enabled: Boolean(selectedExcuseId),
		retry: false,
	});
	const auditQuery = useQuery({
		...trpc.attendance.auditHistory.queryOptions({
			eventId,
			userId: auditUserId ?? "",
			limit: 50,
			offset: 0,
		}),
		enabled: Boolean(eventId) && Boolean(auditUserId),
		retry: false,
	});
	const manualInsertMutation = useMutation(
		trpc.attendance.manualInsert.mutationOptions(),
	);
	const manualExcuseMutation = useMutation(
		trpc.attendance.manualExcuse.mutationOptions(),
	);
	const reviewExcuseMutation = useMutation(
		trpc.attendance.reviewExcuseRequest.mutationOptions(),
	);
	function resetManual() {
		setManualOpen(false);
		setManualName(null);
		setManualUserId("");
		setManualReason("");
		setManualCategory("PRESENT");
		setManualTime("");
		setManual5k(CATEGORY_5K_OPTIONS[0]);
		setManualError(null);
	}
	async function handleManualSubmit(e: React.FormEvent) {
		e.preventDefault();
		setManualError(null);
		if (!manualUserId.trim() || manualReason.trim().length < 3) {
			setManualError("Isi alasan minimal 3 karakter.");
			return;
		}
		if (needsTime(manualCategory) && !manualTime) {
			setManualError("Isi jam hadir untuk kategori terlambat.");
			return;
		}
		// Jam hadir (WIB) digabung dengan tanggal kegiatan.
		const eventDate = eventStart
			? eventStart.toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" })
			: null;
		const attendanceAt =
			manualTime && eventDate
				? `${eventDate}T${manualTime}:00+07:00`
				: undefined;
		const payload = {
			eventId,
			userId: manualUserId.trim(),
			reason: manualReason.trim(),
			category: manualCategory,
			...(isAbsence(manualCategory) ? {} : { attendanceAt }),
			...(manualCategory === "ABSENT_5K" ? { category5k: manual5k } : {}),
		};
		try {
			if (isAbsence(manualCategory))
				await manualExcuseMutation.mutateAsync(payload);
			else await manualInsertMutation.mutateAsync(payload);
		} catch (error) {
			setManualError(
				manualErrorMessage(error instanceof Error ? error.message : undefined),
			);
			return;
		}
		resetManual();
		void recapQuery.refetch();
		void excusesQuery.refetch();
	}
	async function handleExport() {
		setExporting(true);
		try {
			const file = await queryClient.fetchQuery({
				...trpc.attendance.exportCsv.queryOptions({ eventId }),
				staleTime: 0,
			});
			downloadCsv(file.filename, file.content);
		} catch {
			notify.error("Ekspornya tersandung. Cek koneksimu, lalu coba lagi.");
		} finally {
			setExporting(false);
		}
	}
	async function handleCorrectSubmit(e: React.FormEvent) {
		e.preventDefault();
		if (!correct) return;
		setCorrectError(null);
		if (!correct.time || correctReason.trim().length < 3) {
			setCorrectError("Isi jam hadir baru dan alasan minimal 3 karakter.");
			return;
		}
		const eventDate = eventStart
			? eventStart.toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" })
			: null;
		if (!eventDate) return;
		try {
			await correctMutation.mutateAsync({
				attendanceId: correct.attendanceId,
				attendanceAt: `${eventDate}T${correct.time}:00+07:00`,
				reason: correctReason.trim(),
			});
		} catch (error) {
			setCorrectError(
				manualErrorMessage(error instanceof Error ? error.message : undefined),
			);
			return;
		}
		notify.success("Jam hadir dikoreksi dan tercatat di audit.");
		setCorrect(null);
		setCorrectReason("");
		void recapQuery.refetch();
		void queryClient.invalidateQueries({ queryKey: [["attendance"]] });
	}
	async function handleReviewDecision(decision: "APPROVED" | "REJECTED") {
		if (!selectedExcuseId) return;
		try {
			await reviewExcuseMutation.mutateAsync({
				excuseId: selectedExcuseId,
				decision,
				reviewNote: reviewNote.trim() || null,
			});
		} catch (error) {
			notify.error(
				manualErrorMessage(error instanceof Error ? error.message : undefined),
			);
			return;
		}
		setSelectedExcuseId(null);
		setReviewNote("");
		void excusesQuery.refetch();
	}
	const eventData = detailQuery.data?.event;
	React.useEffect(() => {
		if (eventData) onNama?.(eventData.title);
	}, [eventData?.title]);
	const eventStart = eventData ? new Date(eventData.startsAt) : null;
	const eventEnd = eventData?.endsAt ? new Date(eventData.endsAt) : null;
	const timeStr = eventStart
		? eventStart
				.toLocaleTimeString("id-ID", {
					hour: "2-digit",
					minute: "2-digit",
					hour12: false,
				})
				.replace(":", ".")
		: "";
	const endStr = eventEnd
		? eventEnd
				.toLocaleTimeString("id-ID", {
					hour: "2-digit",
					minute: "2-digit",
					hour12: false,
				})
				.replace(":", ".")
		: "";
	const berlangsung =
		eventData?.status === "PUBLISHED" &&
		eventStart !== null &&
		eventStart <= new Date() &&
		new Date() <= (eventEnd ?? eventStart);
	const bisaUbah = Boolean(
		eventData &&
			detailQuery.data?.canManage &&
			(eventData.status === "DRAFT" || eventData.status === "PUBLISHED"),
	);
	const bisaScan =
		eventData?.status === "PUBLISHED" &&
		hasPermission(access, "attendance.scan");
	const bukaUbah = () => router.push(`/kegiatan/${eventId}/ubah`);
	const ikon = (Ikon: Icon) => <Ikon size={18} weight="bold" />;
	const aksi = [
		bisaScan && {
			label: "Scan hadir",
			icon: ikon(QrCode),
			utama: true,
			onClick: () => router.push("/scan"),
		},
		canSubmitExcuse && {
			label: "Ajukan izin",
			testId: "kegiatan-izin",
			icon: ikon(ClipboardText),
			utama: !bisaScan && !bisaUbah && eventData?.status !== "CLOSED",
			onClick: () => router.push(`/kegiatan/${eventId}/izin`),
		},
		bisaUbah && {
			label: "Ubah",
			icon: ikon(PencilSimpleLine),
			utama: !bisaScan,
			onClick: bukaUbah,
		},
		bisaRekap && {
			label: "Ekspor CSV",
			icon: ikon(DownloadSimple),
			disabled: exporting,
			diMenu: true,
			onClick: () => void handleExport(),
		},
	];
	const status: Pick<StatusDotProps, "tone" | "label"> | null = !eventData
		? null
		: eventData.status === "CLOSED"
			? { tone: "neutral", label: "Selesai" }
			: eventData.status === "DRAFT"
				? { tone: "warning", label: "Draf" }
				: berlangsung
					? { tone: "success", label: "Sedang berlangsung" }
					: { tone: "info", label: "Aktif" };
	// Aksi per peserta untuk menu ⋯ (HP & desktop).
	const participantActions = ({
		attendanceId,
		...participant
	}: PesertaKegiatan): AksiGeser[] => [
		...(attendanceId
			? [
					{
						label: "Koreksi jam hadir",
						pendek: "Koreksi",
						icon: <Clock size={18} />,
						onSelect: () => {
							const at = participant.attendanceAt
								? new Date(participant.attendanceAt)
								: null;
							setCorrect({
								attendanceId,
								name: participant.name,
								time: at
									? at.toLocaleTimeString("en-GB", {
											timeZone: "Asia/Jakarta",
											hour: "2-digit",
											minute: "2-digit",
										})
									: "",
							});
						},
					},
				]
			: []),
		{
			label: "Lihat audit",
			pendek: "Audit",
			icon: <ClockCounterClockwise size={18} />,
			onSelect: () => setAuditUserId(participant.userId),
		},
		{
			label: "Input manual",
			pendek: "Manual",
			icon: <PencilSimpleLine size={18} />,
			onSelect: () => {
				setManualUserId(participant.userId);
				setManualName(participant.name);
				setManualOpen(true);
			},
		},
	];
	if (!eventData || !eventStart || !status)
		return (
			<IsiCadangan
				query={detailQuery}
				art="/assets/tile-kegiatan.svg"
				tutup={tutup}
				judul="Kegiatan"
			/>
		);
	return (
		<div className="flex flex-col gap-4" data-testid="screen-ABS-08">
			<IsiModul
				status={<StatusDot {...status} />}
				judul={eventData.title}
				meta={`${eventStart.toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}, ${endStr ? `${timeStr}–${endStr}` : timeStr} WIB`}
				aksi={aksi}
			>
				{eventData.description && (
					<p className="rs-text-support k-isi-teks">{eventData.description}</p>
				)}
			</IsiModul>
			{(detailQuery.data?.qrAccess.sr || detailQuery.data?.qrAccess.dt) &&
				eventData.status === "PUBLISHED" && (
					<SessionCodePanel eventId={eventId} />
				)}
			{hasPermission(access, "penilaian.view") && (
				<EventEvaluationCard eventId={eventId} enabled={access.authenticated} />
			)}
			{detailQuery.data?.canManageScoringMode && (
				<ScoringCard
					key={`${eventData.attendanceScoringMode}-${eventData.activityClassification}`}
					eventId={eventId}
					scoringMode={eventData.attendanceScoringMode ?? null}
					classification={eventData.activityClassification ?? null}
				/>
			)}
			{detailQuery.data?.qrAccess.dt && (
				<KartuPoinDt
					key={`${eventData.dtAsas}-${eventData.dtPoints}`}
					eventId={eventId}
					asas={eventData.dtAsas ?? null}
					poin={eventData.dtPoints ?? null}
				/>
			)}
			{canReviewExcuses && (
				<Segmented
					ariaLabel="Tab detail kegiatan"
					value={tab}
					onValueChange={setTab}
					options={[
						{ value: "kehadiran", label: "Peserta & kehadiran" },
						{ value: "izin", label: "Izin", badge: menungguIzin || undefined },
					]}
				/>
			)}
			{tab === "kehadiran" &&
				(bisaRekap ? (
					recapQuery.isLoading ? (
						<Card padding="none" className="p-2">
							<SkeletonRow />
							<SkeletonRow />
						</Card>
					) : (recapQuery.data?.participants.length ?? 0) === 0 ? (
						<EmptyState
							illustration={<ClipboardText size={44} weight="duotone" />}
							title="Belum ada data peserta"
							description="Daftar kehadiran peserta pada kegiatan ini akan tampil setelah sesi berjalan."
						/>
					) : (
						<>
							<Card
								as="section"
								aria-label="Rekap kehadiran peserta"
								data-testid="kegiatan-rekap"
								className="md:hidden"
							>
								<div className="grid gap-2 pb-3">
									<div className="flex items-baseline justify-between gap-2">
										<span className="rs-text-card-title text-[var(--rs-ink)]">
											Kehadiran
										</span>
										<span className="rs-text-meta rs-tabular text-[var(--rs-ink-muted)]">
											<strong className="text-[var(--rs-ink)]">
												{recapQuery.data?.counts.present ?? 0}
											</strong>{" "}
											{"/ "}
											{recapQuery.data?.counts.invited ?? 0}
											{" hadir"}
										</span>
									</div>
									<ProgressBar
										ariaLabel="Persentase hadir"
										value={
											recapQuery.data?.counts.invited
												? (100 * recapQuery.data.counts.present) /
													recapQuery.data.counts.invited
												: 0
										}
									/>
								</div>
								<ul>
									{recapQuery.data?.participants.map((p) => {
										const present = p.presence === "PRESENT";
										const initials = p.name
											.split(/\s+/)
											.filter(Boolean)
											.slice(0, 2)
											.map((w) => w[0]?.toUpperCase())
											.join("");
										return (
											<li key={p.userId}>
												<GeserAksi
													items={p.canManual ? participantActions(p) : []}
													nama={p.name}
													className="k-sapu-rapat"
												>
													<div className="rs-row-bleed flex min-h-14 items-center gap-3 border-[var(--rs-line)] border-t py-2">
														<span
															aria-hidden="true"
															className={
																present
																	? "rs-text-label grid size-9 shrink-0 place-items-center rounded-rs-full bg-[var(--rs-success-bg)] text-[var(--rs-success-ink)]"
																	: "rs-text-label grid size-9 shrink-0 place-items-center rounded-rs-full bg-[var(--rs-surface-2)] text-[var(--rs-ink-muted)]"
															}
														>
															{initials}
														</span>
														<div className="grid min-w-0 flex-1">
															<span className="rs-text-item truncate text-[var(--rs-ink)]">
																{p.name}
															</span>
															<span className="rs-text-meta truncate text-[var(--rs-ink-muted)]">
																{present ? (
																	<strong className="text-[var(--rs-success-ink)]">
																		Hadir
																	</strong>
																) : (
																	"Belum hadir"
																)}
																{p.source ? ` · ${p.source}` : ""}
															</span>
														</div>
														{p.canManual && (
															<ActionMenu
																label={`Aksi untuk ${p.name}`}
																items={participantActions(p)}
															/>
														)}
													</div>
												</GeserAksi>
											</li>
										);
									})}
								</ul>
							</Card>
							<div className="hidden md:block" data-testid="kegiatan-rekap">
								<Table
									caption="Rekap kehadiran peserta kegiatan"
									toolbar={
										<span className="rs-text-item rs-tabular text-[var(--rs-ink)]">
											{"Hadir "}
											{recapQuery.data?.counts.present ?? 0}
											{" dari"} {recapQuery.data?.counts.invited ?? 0}
											{" peserta"}
										</span>
									}
								>
									<TableHeader>
										<TableRow>
											<TableHead>Nama</TableHead>
											<TableHead>Status</TableHead>
											<TableHead>Metode</TableHead>
											{adaAksiPeserta && (
												<TableHead className="w-14">
													<span className="sr-only">Aksi</span>
												</TableHead>
											)}
										</TableRow>
									</TableHeader>
									<TableBody>
										{recapQuery.data?.participants.map((p) => (
											<TableRow key={p.userId}>
												<TableCell>{p.name}</TableCell>
												<TableCell>
													<Badge
														tone={
															p.presence === "PRESENT" ? "success" : "neutral"
														}
													>
														{p.presence === "PRESENT" ? "Hadir" : "Belum hadir"}
													</Badge>
												</TableCell>
												<TableCell>{p.source ?? "—"}</TableCell>
												{adaAksiPeserta && (
													<TableCell className="text-right">
														{p.canManual && (
															<ActionMenu
																label={`Aksi untuk ${p.name}`}
																items={participantActions(p)}
															/>
														)}
													</TableCell>
												)}
											</TableRow>
										))}
									</TableBody>
								</Table>
							</div>
						</>
					)
				) : null)}
			{tab === "izin" && canReviewExcuses && (
				<Card padding="none" className="p-2">
					{excusesQuery.isLoading ? (
						<SkeletonRow />
					) : (excusesQuery.data?.length ?? 0) === 0 ? (
						<EmptyState
							illustration={<ClipboardText size={44} weight="duotone" />}
							title="Belum ada yang izin"
							description="Kalau ada peserta yang izin, pengajuannya muncul di sini."
						/>
					) : (
						excusesQuery.data?.map((ex) => (
							<ListRow
								key={ex.id}
								title={ex.userName}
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
								showChevron
								onPress={() => setSelectedExcuseId(ex.id)}
							/>
						))
					)}
				</Card>
			)}
			<Sheet
				open={manualOpen}
				onOpenChange={(open) => {
					if (open) setManualOpen(true);
					else resetManual();
				}}
				side="right"
				title="Input kehadiran manual"
				footer={
					<>
						<Button variant="secondary" onClick={() => setManualOpen(false)}>
							Batal
						</Button>
						<Button
							type="submit"
							form="manual-attendance-form"
							variant="primary"
							loading={
								manualInsertMutation.isPending || manualExcuseMutation.isPending
							}
							loadingLabel="Menyimpan…"
						>
							Simpan
						</Button>
					</>
				}
			>
				<form
					id="manual-attendance-form"
					onSubmit={handleManualSubmit}
					className="flex flex-col gap-5"
				>
					{manualName ? (
						<div className="grid rounded-rs-lg bg-[var(--rs-glass-card-bg)] p-3 shadow-[var(--rs-glass-highlight),var(--rs-shadow-1)]">
							<span className="rs-text-meta text-[var(--rs-ink-muted)]">
								Peserta
							</span>
							<span className="rs-text-item truncate text-[var(--rs-ink)]">
								{manualName}
							</span>
						</div>
					) : (
						<TextField
							id="manual-user-id"
							label="ID peserta"
							placeholder="Masukkan ID pengguna peserta"
							value={manualUserId}
							onChange={(e) => setManualUserId(e.target.value)}
							required
						/>
					)}
					<fieldset className="grid gap-2">
						<legend className="rs-text-eyebrow mb-2 text-[var(--rs-ink-muted)]">
							Kategori kehadiran
						</legend>
						<ManualCategoryPicker
							value={manualCategory}
							onValueChange={(next) => {
								setManualCategory(next);
								setManualError(null);
							}}
						/>
					</fieldset>
					{needsTime(manualCategory) && (
						<TimeField
							label="Jam hadir (WIB)"
							value={manualTime}
							onValueChange={setManualTime}
							required
						/>
					)}
					{manualCategory === "ABSENT_5K" && (
						<fieldset className="grid gap-2">
							<legend className="rs-text-eyebrow mb-2 text-[var(--rs-ink-muted)]">
								Kategori 5K
							</legend>
							<div className="flex flex-wrap gap-2">
								{CATEGORY_5K_OPTIONS.map((option) => (
									<button
										key={option}
										type="button"
										aria-pressed={manual5k === option}
										onClick={() => setManual5k(option)}
										className={
											manual5k === option
												? "rs-text-chip rs-text-chip-current min-h-9 cursor-pointer rounded-rs-full bg-[var(--rs-glass-bg-thick)] px-3.5 text-[var(--rs-nav-active-fg)] shadow-[var(--rs-glass-highlight),var(--rs-shadow-1)]"
												: "rs-text-chip min-h-9 cursor-pointer rounded-rs-full bg-[var(--rs-glass-card-bg)] px-3.5 text-[var(--rs-ink-muted)] shadow-[var(--rs-glass-highlight)] hover:text-[var(--rs-ink)]"
										}
									>
										{option}
									</button>
								))}
							</div>
						</fieldset>
					)}
					<TextAreaField
						id="manual-reason"
						label="Alasan pencatatan manual"
						placeholder="Contoh: Kamera perangkat bermasalah saat sesi aktif"
						value={manualReason}
						onChange={(e) => setManualReason(e.target.value)}
						required
					/>
					{manualError && (
						<p
							role="alert"
							className="rs-text-support rounded-rs-md bg-[var(--rs-danger-bg)] px-3 py-2.5 text-[var(--rs-danger-ink)]"
						>
							{manualError}
						</p>
					)}
				</form>
			</Sheet>
			<Sheet
				open={correct !== null}
				onOpenChange={(open) => {
					if (!open) {
						setCorrect(null);
						setCorrectError(null);
					}
				}}
				side="right"
				title="Koreksi jam hadir"
				description={`${correct?.name ?? ""} · alasan wajib dan tercatat di audit.`}
				footer={
					<>
						<Button variant="secondary" onClick={() => setCorrect(null)}>
							Batal
						</Button>
						<Button
							type="submit"
							form="manual-correct-form"
							variant="primary"
							loading={correctMutation.isPending}
							loadingLabel="Menyimpan…"
						>
							Simpan koreksi
						</Button>
					</>
				}
			>
				<form
					id="manual-correct-form"
					onSubmit={handleCorrectSubmit}
					className="flex flex-col gap-5"
				>
					<TimeField
						label="Jam hadir baru (WIB)"
						value={correct?.time ?? ""}
						onValueChange={(time) =>
							setCorrect((cur) => (cur ? { ...cur, time } : cur))
						}
					/>
					<TextAreaField
						id="correct-reason"
						label="Alasan koreksi"
						value={correctReason}
						onChange={(e) => setCorrectReason(e.target.value)}
					/>
					{correctError && (
						<p
							role="alert"
							className="rs-text-meta rounded-rs-md bg-[var(--rs-danger-bg)] px-3.5 py-2.5 text-[var(--rs-danger-ink)]"
						>
							{correctError}
						</p>
					)}
				</form>
			</Sheet>
			<Sheet
				open={auditUserId !== null}
				onOpenChange={(open) => {
					if (!open) setAuditUserId(null);
				}}
				side="right"
				title="Audit kehadiran peserta"
			>
				{auditQuery.isLoading ? (
					<SkeletonRow />
				) : (auditQuery.data?.items.length ?? 0) === 0 ? (
					<p className="rs-text-support text-[var(--rs-ink-muted)]">
						Belum ada catatan audit manual untuk peserta ini.
					</p>
				) : (
					auditQuery.data?.items.map((entry) => (
						<ListRow
							key={entry.id}
							title={AUDIT_LABEL[entry.action] ?? entry.action}
							meta={`${entry.reason} · ${new Date(entry.createdAt).toLocaleString("id-ID")}`}
						/>
					))
				)}
			</Sheet>
			<Sheet
				open={selectedExcuseId !== null}
				onOpenChange={(open) => {
					if (!open) setSelectedExcuseId(null);
				}}
				side="right"
				title="Tinjau pengajuan izin"
				footer={
					<>
						<Button
							variant="danger"
							leadingIcon={<X size={16} />}
							loading={reviewExcuseMutation.isPending}
							onClick={() => void handleReviewDecision("REJECTED")}
						>
							Tolak
						</Button>
						<Button
							variant="primary"
							leadingIcon={<Check size={16} />}
							loading={reviewExcuseMutation.isPending}
							onClick={() => void handleReviewDecision("APPROVED")}
						>
							Setujui
						</Button>
					</>
				}
			>
				{excuseDetailQuery.isLoading ? (
					<SkeletonRow />
				) : (
					<div className="flex flex-col gap-4">
						<p className="rs-text-support text-[var(--rs-ink)]">
							{excuseDetailQuery.data?.reason ?? "—"}
						</p>
						{(excuseDetailQuery.data?.media?.length ?? 0) > 0 && (
							<div className="grid gap-2">
								<span className="rs-text-label text-[var(--rs-ink)]">
									Bukti
								</span>
								<div className="grid grid-cols-2 gap-2">
									{excuseDetailQuery.data?.media.map((m, i) => (
										<a
											key={m.id}
											href={m.url ?? undefined}
											target="_blank"
											rel="noreferrer"
											aria-label={`Buka bukti ${i + 1}`}
											className="k-kaca block overflow-hidden rounded-rs-md"
										>
											{m.mediaKind === "VIDEO" ? (
												<video
													src={m.url ?? undefined}
													muted
													playsInline
													className="aspect-square w-full object-cover"
												/>
											) : (
												<img
													src={m.url ?? undefined}
													alt={`Bukti izin ${i + 1}`}
													loading="lazy"
													className="aspect-square w-full object-cover"
												/>
											)}
										</a>
									))}
								</div>
							</div>
						)}
						{excuseDetailQuery.data?.evidenceUrl && (
							<a
								href={excuseDetailQuery.data.evidenceUrl}
								target="_blank"
								rel="noreferrer"
								className="rs-text-action w-fit text-[var(--rs-brand-ink)] underline-offset-4"
							>
								Buka tautan bukti
							</a>
						)}
						<TextAreaField
							id="excuse-review-note"
							label="Catatan peninjau"
							placeholder="Wajib diisi bila menolak pengajuan izin"
							value={reviewNote}
							onChange={(e) => setReviewNote(e.target.value)}
						/>
					</div>
				)}
			</Sheet>
		</div>
	);
}
