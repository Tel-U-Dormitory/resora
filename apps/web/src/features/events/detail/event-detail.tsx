"use client";

import { BottomSheet } from "@resora/ui/components/bottom-sheet";
import {
	CalendarDays,
	Clock,
	ExternalLink,
	MapPin,
	Pencil,
	ScanLine,
	ShieldCheck,
} from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
	DetailList,
	ListGroup,
	ListMessage,
	ListRow,
	ListSkeleton,
	SectionLabel,
	Segmented,
} from "@/components/native/list";
import { AppBarAction, Page } from "@/components/native/page";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
	EventExcuseSubmitCard,
	EventRecap,
} from "@/features/attendance/public";
import {
	ParticipantRegistrationCard,
	RegistrationSettingsLink,
} from "@/features/event-registration/public";
import { EventEvaluationCard } from "@/features/penilaian/public";
import {
	eventErrorMessage,
	formatEventSchedule,
	formatEventTime,
	StatusBadge,
} from "../../../components/event-feedback";
import { EventAuditHistory } from "../event-admin-history";
import { AdministrationPanel } from "./administration-panel";
import { createDetailView, useEventDetail } from "./detail-model";
import { useEventConfirmation } from "./event-confirmation";
import { InvitationsPanel } from "./invitations-panel";
import { MetadataPanel } from "./metadata-panel";
import { ScoringPanel } from "./scoring-panel";
import { SessionPanel } from "./session-panel";

type DetailSection = "summary" | "manage" | "attendance";

const SECTION_OPTIONS: ReadonlyArray<{ value: DetailSection; label: string }> =
	[
		{ value: "summary", label: "Ringkasan" },
		{ value: "manage", label: "Kelola" },
		{ value: "attendance", label: "Kehadiran" },
	];

function formatCoordinate(value: number | string) {
	const numeric = Number(value);
	return Number.isFinite(numeric) ? numeric.toFixed(5) : String(value);
}

export default function EventDetail({
	eventId,
	registrationAccount,
}: {
	eventId: string;
	registrationAccount?: string;
}) {
	const { confirm, confirmation } = useEventConfirmation();
	const state = useEventDetail(eventId);
	const [sectionChoice, setSection] = useState<DetailSection>("summary");
	const [rulesOpen, setRulesOpen] = useState(false);
	const router = useRouter();
	const { detail, feedback: actionFeedback, error: actionError } = state;
	// Action buttons sit far below the page top on phones; a toast keeps the
	// result next to the user's focus. Errors also stay inline below.
	useEffect(() => {
		if (actionFeedback) toast.success(actionFeedback);
	}, [actionFeedback]);
	useEffect(() => {
		if (actionError) toast.error(actionError);
	}, [actionError]);
	if (detail.isPending)
		return (
			<Page title="Detail kegiatan" back="/events">
				<ListSkeleton rows={4} label="Memuat event…" />
			</Page>
		);
	if (!detail.data)
		return (
			<Page title="Detail kegiatan" back="/events">
				<ListMessage
					alert
					tone="danger"
					title="Kegiatan gagal dimuat"
					description={eventErrorMessage(detail.error)}
					action={
						<div className="flex flex-wrap gap-2">
							<Button variant="outline" onClick={() => void detail.refetch()}>
								Coba kembali
							</Button>
							<Link href="/attendance/history">
								<Button variant="ghost">Riwayat Kehadiran &amp; Izin</Button>
							</Link>
						</div>
					}
				/>
			</Page>
		);
	const view = createDetailView(state, detail.data);
	const {
		activeAction,
		publish,
		close,
		canManage,
		preview,
		activate,
		revoke,
		reissue,
		metadata,
		scoring,
		visibility,
		deleteDraft,
		error,
		act,
		event,
		session,
		administration,
		busy,
		data,
		canViewDtQr,
	} = view;
	const backHref = !canManage && canViewDtQr ? "/dt?tab=events" : "/events";
	const canEdit =
		data.advancedEditMode || (canManage && event.status === "DRAFT");
	// Managers of a live or closed event get three views instead of one long
	// stack; drafts and invitees keep the single summary view.
	const sectioned = canManage && event.status !== "DRAFT";
	const section: DetailSection = sectioned ? sectionChoice : "summary";
	const showSummary = !sectioned || section === "summary";
	const showManage = !sectioned || section === "manage";
	return (
		<Page
			title="Detail kegiatan"
			back={backHref as Route}
			className="resora-events resora-events-detail"
			actions={
				canEdit ? (
					<AppBarAction
						label={
							data.advancedEditMode ? "Edit event (SUPERADMIN)" : "Edit draft"
						}
						href={`/events/${eventId}/edit` as Route}
						icon={<Pencil aria-hidden="true" />}
					/>
				) : undefined
			}
			toolbar={
				sectioned ? (
					<Segmented
						label="Bagian detail kegiatan"
						value={section}
						onChange={setSection}
						options={SECTION_OPTIONS}
					/>
				) : undefined
			}
		>
			<div className="grid w-full min-w-0 grid-cols-[minmax(0,1fr)] gap-4">
				{showSummary && (
					<section aria-label="Ringkasan kegiatan" className="grid gap-2 px-1">
						<div className="flex flex-wrap items-center gap-2">
							<StatusBadge status={event.status} />
							{event.visibility !== "VISIBLE" && (
								<StatusBadge status={event.visibility} />
							)}
							<span className="text-caption text-muted-foreground">
								{event.organizationContext === "COMMITTEE"
									? `Kepanitiaan · ${data.committeeName ?? "Kepanitiaan"}`
									: "Struktural SR"}
							</span>
						</div>
						<h2 className="break-words text-foreground text-title">
							{event.title}
						</h2>
						<p className="flex items-center gap-1.5 text-muted-foreground text-support">
							<CalendarDays aria-hidden="true" className="size-4 shrink-0" />
							{formatEventSchedule(event.startsAt, event.endsAt)}
						</p>
						{event.description && (
							<p className="whitespace-pre-wrap break-words text-body text-foreground">
								{event.description}
							</p>
						)}
						{!canManage && data.isInvited && (
							<div className="mt-2 grid gap-1">
								<Button
									size="lg"
									fullWidth
									leftIcon={<ScanLine className="size-5" />}
									onClick={() => router.push("/scan")}
								>
									Scan QR untuk check-in
								</Button>
								<Link
									href="/attendance/history"
									className="n-text-action justify-center"
								>
									Lihat riwayat kehadiran
								</Link>
							</div>
						)}
						{registrationAccount && (
							<RegistrationSettingsLink
								key={`${registrationAccount}:${eventId}`}
								eventId={eventId}
								accountId={registrationAccount}
							/>
						)}
					</section>
				)}
				{error && (
					<p
						role="alert"
						className="rounded-xl bg-[var(--danger-tint)] p-4 text-body text-danger"
					>
						{error}
					</p>
				)}
				{detail.isRefetchError && (
					<p role="alert" className="text-body text-muted-foreground">
						Tampilan event belum berhasil diperbarui. Muat ulang halaman; jangan
						mengulangi aksi yang sudah berhasil.
					</p>
				)}
				{activeAction &&
					![
						publish,
						activate,
						close,
						revoke,
						reissue,
						metadata,
						scoring,
						visibility,
						deleteDraft,
					].some((mutation) => mutation.isPending) && (
						<p role="status" className="text-body text-muted-foreground">
							Memperbarui tampilan event…
						</p>
					)}
				{showSummary && (
					<section aria-labelledby="event-schedule-title" className="space-y-2">
						<SectionLabel id="event-schedule-title">
							Jadwal & lokasi
						</SectionLabel>
						<ListGroup label="Jadwal & lokasi">
							<ListRow
								leading={<Clock />}
								tone="primary"
								title="Sesi kehadiran"
								supporting={`${formatEventTime(event.startsAt)} – ${formatEventTime(event.endsAt)}`}
								trailing={<StatusBadge status={session.status} />}
							/>
							<ListRow
								leading={<ShieldCheck />}
								tone="accent"
								title="Aturan absensi"
								supporting={`Radius ${session.geofenceRadiusM} m · toleransi ${session.lateGraceMinutes} menit`}
								onClick={() => setRulesOpen(true)}
								chevron
							/>
							<li className="n-row-item">
								<a
									href={`https://www.google.com/maps?q=${session.centerLat},${session.centerLng}`}
									target="_blank"
									rel="noopener noreferrer"
									className="n-row"
									data-interactive=""
								>
									<span
										className="n-row-leading"
										data-tone="success"
										aria-hidden="true"
									>
										<MapPin />
									</span>
									<span className="n-row-text">
										<span className="n-row-title">Lihat lokasi di peta</span>
										<span className="n-row-supporting tabular-nums">
											{formatCoordinate(session.centerLat)},{" "}
											{formatCoordinate(session.centerLng)}
										</span>
									</span>
									<span className="n-row-trailing">
										<ExternalLink className="n-row-chevron" aria-hidden />
									</span>
								</a>
							</li>
						</ListGroup>
						<BottomSheet
							open={rulesOpen}
							onOpenChange={setRulesOpen}
							title="Aturan absensi"
							description="Berlaku untuk sesi kehadiran kegiatan ini."
						>
							<DetailList
								items={[
									{ label: "Mulai", value: formatEventTime(event.startsAt) },
									{ label: "Selesai", value: formatEventTime(event.endsAt) },
									{
										label: "Radius lokasi",
										value: `${session.geofenceRadiusM} meter`,
									},
									{
										label: "Toleransi terlambat",
										value: `${session.lateGraceMinutes} menit`,
									},
									{
										label: "Masa berlaku QR",
										value: `${session.qrTtlMinutes} menit`,
									},
									{
										label: "Titik pusat",
										value: `${formatCoordinate(session.centerLat)}, ${formatCoordinate(session.centerLng)}`,
									},
								]}
							/>
						</BottomSheet>
					</section>
				)}
				{showSummary && event.status === "CLOSED" && (
					<div
						role="status"
						className="rounded-xl border border-border bg-muted/50 p-5 text-body"
					>
						<p className="font-semibold">Event telah ditutup</p>
						<p className="mt-1 text-muted-foreground">
							Sesi kehadiran berakhir dan QR tidak dapat digunakan. Event tidak
							dapat dibuka kembali.
						</p>
					</div>
				)}
				{canManage && event.status === "DRAFT" && (
					<Card>
						<CardHeader
							title="Siap mempublikasikan?"
							description="Jadwal, pilihan peserta, dan konfigurasi akan dikunci setelah publikasi. Sesi perlu diaktifkan secara terpisah."
						/>
						<CardContent className="flex flex-wrap items-center gap-4">
							<Link
								href={`/events/${eventId}/edit`}
								className="focus-ring rounded-md text-primary text-subtitle underline"
							>
								Edit draft
							</Link>
							<Button
								disabled={
									busy ||
									publish.isSuccess ||
									preview.isPending ||
									Boolean(preview.error)
								}
								loading={activeAction === "publish"}
								onClick={() =>
									act("publish", "Event berhasil dipublikasikan.", () =>
										publish.mutateAsync({ eventId }),
									)
								}
							>
								{activeAction === "publish"
									? "Mempublikasikan…"
									: "Publikasikan event"}
							</Button>
						</CardContent>
					</Card>
				)}
				{showSummary && event.status !== "DRAFT" && (
					<ParticipantRegistrationCard
						key={`participant-reg:${eventId}`}
						eventId={eventId}
					/>
				)}
				{showSummary && event.status !== "DRAFT" && (
					<EventEvaluationCard eventId={eventId} />
				)}
				{showSummary && event.status !== "DRAFT" && (
					<EventExcuseSubmitCard
						eventId={eventId}
						isPastEvent={
							event.status === "CLOSED" ||
							new Date(event.endsAt).getTime() <= Date.now()
						}
					/>
				)}
				{showManage && canManage && event.status === "PUBLISHED" && (
					<div className="grid items-stretch gap-6 xl:grid-cols-2">
						<SessionPanel view={view} />
						<MetadataPanel view={view} />
					</div>
				)}
				{showManage && event.status !== "DRAFT" && (
					<ScoringPanel key={`scoring:${eventId}`} view={view} />
				)}
				{showManage && canManage && <InvitationsPanel view={view} />}
				{showManage && administration && <AdministrationPanel view={view} />}
				{showManage && administration && (
					<EventAuditHistory eventId={eventId} />
				)}
				{showManage && canManage && event.status === "PUBLISHED" && (
					<Card className="resora-danger-panel">
						<CardContent className="flex flex-wrap items-center justify-between gap-4">
							<div className="max-w-xl space-y-1">
								<h2 className="font-semibold">Tutup event</h2>
								<p className="text-body text-muted-foreground">
									Mengakhiri sesi dan membatalkan QR. Event tidak dapat dibuka
									kembali.
								</p>
							</div>
							<Button
								variant="danger"
								className="w-full sm:w-auto"
								disabled={busy}
								loading={activeAction === "close"}
								onClick={async () => {
									if (
										await confirm(
											"Tutup event ini? Sesi akan berakhir dan QR dibatalkan. Event tidak dapat dibuka kembali.",
											"Tutup event",
										)
									)
										void act(
											"close",
											"Event dan sesi kehadiran berhasil ditutup.",
											() => close.mutateAsync({ eventId }),
										);
								}}
							>
								{activeAction === "close" ? "Menutup event…" : "Tutup event"}
							</Button>
						</CardContent>
					</Card>
				)}
				{!canManage && canViewDtQr && event.status === "PUBLISHED" && (
					<SessionPanel view={view} />
				)}
				{sectioned && section === "attendance" && (
					<EventRecap key={`recap:${eventId}`} eventId={eventId} />
				)}
				{confirmation}
			</div>
		</Page>
	);
}
