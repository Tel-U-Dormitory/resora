"use client";

import { CalendarDays, MapPin, Pencil, ScanLine } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import {
	DetailList,
	ListMessage,
	ListSkeleton,
} from "@/components/native/list";
import { AppBarAction, Page } from "@/components/native/page";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { EventRecap } from "@/features/attendance/public";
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
export default function EventDetail({
	eventId,
	registrationAccount,
}: {
	eventId: string;
	registrationAccount?: string;
}) {
	const { confirm, confirmation } = useEventConfirmation();
	const state = useEventDetail(eventId);
	const { detail } = state;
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
						<Button variant="outline" onClick={() => void detail.refetch()}>
							Coba kembali
						</Button>
					}
				/>
			</Page>
		);
	const view = createDetailView(state, detail.data);
	const {
		activeAction,
		feedback,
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
	return (
		<Page
			title={event.title}
			subtitle={formatEventSchedule(event.startsAt, event.endsAt)}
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
		>
			<div className="grid w-full min-w-0 grid-cols-[minmax(0,1fr)] gap-4">
				<section
					aria-label="Ringkasan kegiatan"
					className="grid gap-3 rounded-xl bg-surface p-4 shadow-[var(--elevation-card)] sm:p-5"
				>
					<div className="flex flex-wrap items-center gap-2">
						<StatusBadge status={event.status} />
						{event.visibility !== "VISIBLE" && (
							<StatusBadge status={event.visibility} />
						)}
						<span className="text-muted-foreground text-xs">
							{event.organizationContext === "COMMITTEE"
								? `Kepanitiaan · ${data.committeeName ?? "Kepanitiaan"}`
								: "Struktural SR"}
						</span>
					</div>
					<h2 className="break-words font-semibold text-foreground text-lg leading-snug">
						{event.title}
					</h2>
					<p className="whitespace-pre-wrap break-words text-muted-foreground text-sm leading-relaxed">
						{event.description || "Belum ada deskripsi event."}
					</p>
					{!canManage && data.isInvited && (
						<div className="flex items-start gap-3 rounded-xl bg-[var(--primary-tint)] p-3.5 text-sm">
							<ScanLine
								aria-hidden="true"
								className="mt-0.5 size-5 shrink-0 text-[var(--primary-text)]"
							/>
							<p className="text-foreground">
								Kamu diundang pada kegiatan ini. Gunakan{" "}
								<Link
									href="/scan"
									className="focus-ring rounded-sm font-semibold text-[var(--primary-text)] underline"
								>
									Scan QR
								</Link>{" "}
								untuk check-in, lalu cek status di{" "}
								<Link
									href="/attendance/history"
									className="focus-ring rounded-sm font-semibold text-[var(--primary-text)] underline"
								>
									riwayat kehadiran
								</Link>
								.
							</p>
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
				{error && (
					<p
						role="alert"
						className="rounded-xl bg-[var(--danger-tint)] p-4 text-danger text-sm"
					>
						{error}
					</p>
				)}
				{feedback && (
					<p
						role="status"
						className="rounded-xl bg-[var(--success-tint)] p-4 text-foreground text-sm"
					>
						{feedback}
					</p>
				)}
				{detail.isRefetchError && (
					<p role="alert" className="text-muted-foreground text-sm">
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
						<p role="status" className="text-muted-foreground text-sm">
							Memperbarui tampilan event…
						</p>
					)}
				<section
					aria-labelledby="event-schedule-title"
					className="grid gap-4 rounded-xl bg-surface p-4 shadow-[var(--elevation-card)] sm:p-5"
				>
					<div className="flex items-center justify-between gap-3">
						<h2
							id="event-schedule-title"
							className="flex items-center gap-2 font-semibold text-base text-foreground"
						>
							<CalendarDays
								aria-hidden="true"
								className="size-5 text-[var(--primary-text)]"
							/>
							Jadwal & lokasi
						</h2>
						<StatusBadge status={session.status} />
					</div>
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
								value: (
									<span className="inline-flex items-center gap-1 font-medium tabular-nums">
										<MapPin aria-hidden="true" className="size-3.5 shrink-0" />
										{session.centerLat}, {session.centerLng}
									</span>
								),
							},
						]}
					/>
				</section>
				{event.status === "CLOSED" && (
					<div
						role="status"
						className="rounded-xl border border-border bg-muted/50 p-5 text-sm"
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
								className="focus-ring rounded-md font-semibold text-primary text-sm underline"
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
				{event.status !== "DRAFT" && (
					<ParticipantRegistrationCard
						key={`participant-reg:${eventId}`}
						eventId={eventId}
					/>
				)}
				{administration && <AdministrationPanel view={view} />}
				{event.status !== "DRAFT" && (
					<ScoringPanel key={`scoring:${eventId}`} view={view} />
				)}
				{event.status !== "DRAFT" && <EventEvaluationCard eventId={eventId} />}
				{canManage && event.status === "PUBLISHED" && (
					<>
						<div className="grid items-stretch gap-6 xl:grid-cols-2">
							<MetadataPanel view={view} />
							<SessionPanel view={view} />
						</div>
						<Card className="resora-danger-panel">
							<CardContent className="flex flex-wrap items-center justify-between gap-4">
								<div className="max-w-xl space-y-1">
									<h2 className="font-semibold">Tutup event</h2>
									<p className="text-muted-foreground text-sm">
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
					</>
				)}
				{canManage && <InvitationsPanel view={view} />}
				{!canManage && canViewDtQr && event.status === "PUBLISHED" && (
					<SessionPanel view={view} />
				)}
				{administration && <EventAuditHistory eventId={eventId} />}
				{canManage && event.status !== "DRAFT" && (
					<EventRecap key={`recap:${eventId}`} eventId={eventId} />
				)}
				{confirmation}
			</div>
		</Page>
	);
}
