"use client";

import { BottomSheet } from "@resora/ui/components/bottom-sheet";
import { Input } from "@resora/ui/components/input";
import { Select } from "@resora/ui/components/select";
import { Textarea } from "@resora/ui/components/textarea";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Eye, FileCheck2, Paperclip, Plus, Send } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";
import { toast } from "sonner";
import { eventErrorMessage } from "@/components/event-feedback";
import { ListMessage, ListSkeleton, StatusDot } from "@/components/native/list";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { InfoTip } from "@/components/ui/info-tip";
import { trpc, trpcClient } from "@/utils/trpc";
import { ExcuseDetailSheet } from "./excuse-detail";
import {
	ExcuseEvidencePicker,
	type ExistingEvidence,
	useExcuseEvidence,
} from "./excuse-evidence";
import {
	DEFAULT_5K_OPTIONS,
	EMERGENCY_5K_OPTIONS,
	EXCUSE_KIND_LABELS,
	EXCUSE_KIND_OPTIONS,
	type ExcuseKind,
	excuseStatusMeta,
} from "./excuse-labels";

type ExcuseEventOption = {
	id: string;
	title: string;
	startsAt: number;
	isPast: boolean;
};

const eventDateFormatter = new Intl.DateTimeFormat("id-ID", {
	weekday: "short",
	day: "numeric",
	month: "short",
	hour: "2-digit",
	minute: "2-digit",
});

function formatEventDate(ms: number) {
	return Number.isFinite(ms) ? eventDateFormatter.format(new Date(ms)) : "";
}

/** Upcoming/ongoing events first (nearest start first), then past events (most recent first). */
function sortExcuseEvents(events: ExcuseEventOption[]) {
	const upcoming = events
		.filter((ev) => !ev.isPast)
		.sort((a, b) => a.startsAt - b.startsAt);
	const past = events
		.filter((ev) => ev.isPast)
		.sort((a, b) => b.startsAt - a.startsAt);
	return [...upcoming, ...past];
}

const submitErrorMessages: Record<string, string> = {
	EXCUSE_EVIDENCE_REQUIRED: "Lampirkan minimal satu foto atau video bukti.",
	EXCUSE_MEDIA_INVALID:
		"Bukti tidak valid atau sudah dipakai. Hapus lalu unggah ulang file bukti.",
	EXCUSE_ALREADY_APPROVED: "Izin untuk event ini sudah disetujui HCO.",
	PAST_EVENT_EMERGENCY_EXCUSE_ONLY:
		"Event sudah berlalu: hanya izin kemalangan / kecelakaan / darurat (5K).",
	NOT_INVITED: "Anda tidak terdaftar sebagai undangan event ini.",
};

function submitErrorMessage(error: unknown) {
	if (error instanceof Error && submitErrorMessages[error.message])
		return submitErrorMessages[error.message] ?? error.message;
	return eventErrorMessage(error);
}

/** Form state shared by the attendance page and the event page. */
function useExcuseForm(isPastEvent: boolean) {
	const [excuseKind, setExcuseKind] = useState<ExcuseKind>("ABSENT_5K");
	const [category5k, setCategory5k] = useState(DEFAULT_5K_OPTIONS[0] ?? "");
	const [reason, setReason] = useState("");
	const [evidenceUrl, setEvidenceUrl] = useState("");
	const evidence = useExcuseEvidence();

	const effectiveExcuseKind: ExcuseKind = isPastEvent
		? "ABSENT_5K"
		: excuseKind;
	const category5kOptions = isPastEvent
		? EMERGENCY_5K_OPTIONS
		: DEFAULT_5K_OPTIONS;
	const effectiveCategory5k = category5kOptions.includes(category5k)
		? category5k
		: (category5kOptions[0] ?? "");

	return {
		isPastEvent,
		excuseKind: effectiveExcuseKind,
		setExcuseKind,
		category5k: effectiveCategory5k,
		category5kOptions,
		setCategory5k,
		reason,
		setReason,
		evidenceUrl,
		setEvidenceUrl,
		evidence,
		canSubmit:
			reason.trim().length >= 3 &&
			evidence.mediaIds.length > 0 &&
			!evidence.busy,
		reset(existing?: {
			excuseKind: string;
			category5k: string | null;
			reason: string;
			evidenceUrl: string | null;
			media: ExistingEvidence[];
		}) {
			setExcuseKind((existing?.excuseKind as ExcuseKind) ?? "ABSENT_5K");
			setCategory5k(existing?.category5k ?? DEFAULT_5K_OPTIONS[0] ?? "");
			setReason(existing?.reason ?? "");
			setEvidenceUrl(existing?.evidenceUrl ?? "");
			evidence.reset(existing?.media ?? []);
		},
		payload(eventId: string) {
			return {
				eventId,
				excuseKind: effectiveExcuseKind,
				category5k:
					effectiveExcuseKind === "ABSENT_5K" ? effectiveCategory5k : null,
				reason: reason.trim(),
				evidenceUrl: evidenceUrl.trim() || null,
				mediaIds: evidence.mediaIds,
			};
		},
	};
}

type ExcuseForm = ReturnType<typeof useExcuseForm>;

function ExcuseFormFields({
	idPrefix,
	form,
	disabled,
}: {
	idPrefix: string;
	form: ExcuseForm;
	disabled: boolean;
}) {
	return (
		<>
			<div className="space-y-1">
				<label htmlFor={`${idPrefix}-kind`} className="text-label">
					Jenis Izin
				</label>
				<Select
					id={`${idPrefix}-kind`}
					value={form.excuseKind}
					disabled={disabled || form.isPastEvent}
					onChange={(e) => form.setExcuseKind(e.target.value as ExcuseKind)}
				>
					{EXCUSE_KIND_OPTIONS.map((kind) => (
						<option key={kind} value={kind}>
							{EXCUSE_KIND_LABELS[kind]}
						</option>
					))}
				</Select>
			</div>

			{form.isPastEvent && (
				<p className="rounded-lg border border-border bg-muted/40 px-3 py-2 text-caption text-text-secondary">
					Event sudah berlalu — khusus izin kemalangan / kecelakaan / darurat
					(5K).
				</p>
			)}

			{form.excuseKind === "ABSENT_5K" && (
				<div className="space-y-1">
					<label htmlFor={`${idPrefix}-5k`} className="text-label">
						Kategori 5K
					</label>
					<Select
						id={`${idPrefix}-5k`}
						value={form.category5k}
						disabled={disabled}
						onChange={(e) => form.setCategory5k(e.target.value)}
					>
						{form.category5kOptions.map((opt) => (
							<option key={opt} value={opt}>
								{opt}
							</option>
						))}
					</Select>
				</div>
			)}

			<div className="space-y-1">
				<label htmlFor={`${idPrefix}-reason`} className="text-label">
					Alasan Izin
				</label>
				<Textarea
					id={`${idPrefix}-reason`}
					rows={3}
					disabled={disabled}
					placeholder="Jelaskan alasan tidak dapat hadir atau terlambat…"
					value={form.reason}
					onChange={(e) => form.setReason(e.target.value)}
				/>
			</div>

			<ExcuseEvidencePicker
				id={`${idPrefix}-evidence`}
				evidence={form.evidence}
				disabled={disabled}
			/>

			<div className="space-y-1">
				<label htmlFor={`${idPrefix}-link`} className="text-label">
					Tautan Bukti Tambahan (Opsional)
				</label>
				<Input
					id={`${idPrefix}-link`}
					disabled={disabled}
					placeholder="https://drive.google.com/…"
					value={form.evidenceUrl}
					onChange={(e) => form.setEvidenceUrl(e.target.value)}
				/>
			</div>
		</>
	);
}

function SheetFooter({
	pending,
	canSubmit,
	busyEvidence,
	onCancel,
	onSubmit,
}: {
	pending: boolean;
	canSubmit: boolean;
	busyEvidence: boolean;
	onCancel: () => void;
	onSubmit: () => void;
}) {
	return (
		<div className="grid grid-cols-2 gap-2">
			<Button
				type="button"
				variant="outline"
				size="lg"
				disabled={pending}
				onClick={onCancel}
			>
				Batal
			</Button>
			<Button
				type="button"
				size="lg"
				loading={pending}
				disabled={!canSubmit || pending}
				leftIcon={<Send className="size-4" aria-hidden="true" />}
				onClick={onSubmit}
			>
				{busyEvidence ? "Memproses bukti…" : "Kirim Izin"}
			</Button>
		</div>
	);
}

function useSubmitExcuse(onDone: () => void) {
	const queryClient = useQueryClient();
	return useMutation({
		...trpc.attendance.submitExcuseRequest.mutationOptions(),
		onSuccess: () => {
			toast.success("Pengajuan izin dikirim ke HCO.");
			onDone();
			return queryClient.invalidateQueries({
				queryKey: trpc.attendance.pathKey(),
			});
		},
		onError: (err) => toast.error(submitErrorMessage(err)),
	});
}

function ExcuseSummaryRow({
	title,
	item,
	onOpen,
	children,
}: {
	title: ReactNode;
	item: {
		status: string;
		excuseKind: string;
		category5k: string | null;
		reason: string;
		reviewNote: string | null;
		media: { id: string }[];
	};
	onOpen: () => void;
	children?: ReactNode;
}) {
	const meta = excuseStatusMeta(item.status);
	return (
		<div className="space-y-1 rounded-xl border border-border p-3">
			<div className="flex flex-wrap items-center justify-between gap-2">
				<p className="font-semibold text-foreground text-label">{title}</p>
				<StatusDot tone={meta.tone}>{meta.label}</StatusDot>
			</div>
			<p className="text-caption text-text-secondary">
				{EXCUSE_KIND_LABELS[item.excuseKind] ?? item.excuseKind}
				{item.category5k ? ` · ${item.category5k}` : ""}
			</p>
			<p className="line-clamp-2 text-body text-foreground">{item.reason}</p>
			{item.reviewNote && (
				<p className="text-caption text-text-secondary">
					Catatan HCO: {item.reviewNote}
				</p>
			)}
			<div className="flex flex-wrap items-center justify-between gap-2 pt-1">
				<span className="inline-flex items-center gap-1 text-caption text-text-secondary">
					<Paperclip className="size-3.5" aria-hidden="true" />
					{item.media.length} bukti
				</span>
				<div className="flex items-center gap-2">
					{children}
					<Button
						type="button"
						size="sm"
						variant="outline"
						leftIcon={<Eye className="size-3.5" aria-hidden="true" />}
						onClick={onOpen}
					>
						Detail
					</Button>
				</div>
			</div>
		</div>
	);
}

export function AttendanceExcuseSection() {
	const [qrMode, setQrMode] = useState(false);
	const [sheetOpen, setSheetOpen] = useState(false);
	const [detailId, setDetailId] = useState<string | null>(null);

	useEffect(() => {
		const isQr =
			new URLSearchParams(window.location.search).get("mode") === "qr";
		setQrMode(isQr);
		if (isQr) setSheetOpen(true);
	}, []);

	const eventsQuery = useQuery({
		queryKey: ["attendance", "excuseEligibleEvents"],
		queryFn: async () => {
			const [listRes, historyRes] = await Promise.allSettled([
				trpcClient.attendance.list.query({ visibility: "NON_ARCHIVED" }),
				trpcClient.attendance.ownHistory.query({ offset: 0, limit: 50 }),
			]);
			const byId = new Map<string, ExcuseEventOption>();
			const now = Date.now();
			if (listRes.status === "fulfilled") {
				for (const ev of listRes.value.events) {
					if (ev.status !== "DRAFT") {
						byId.set(ev.id, {
							id: ev.id,
							title: ev.title,
							startsAt: new Date(ev.startsAt).getTime(),
							isPast:
								ev.status === "CLOSED" || new Date(ev.endsAt).getTime() <= now,
						});
					}
				}
			}
			if (historyRes.status === "fulfilled") {
				for (const item of historyRes.value.items) {
					if (!byId.has(item.event.id)) {
						byId.set(item.event.id, {
							id: item.event.id,
							title: item.event.title,
							startsAt: new Date(item.event.startsAt).getTime(),
							isPast:
								item.event.status === "CLOSED" ||
								new Date(item.event.endsAt).getTime() <= now,
						});
					}
				}
			}
			return sortExcuseEvents([...byId.values()]);
		},
		retry: false,
		meta: { errorHandledLocally: true },
	});

	const myExcusesQuery = useQuery({
		...trpc.attendance.listMyExcuseRequests.queryOptions(),
		retry: false,
		meta: { errorHandledLocally: true },
	});

	const [pickedEventId, setPickedEventId] = useState("");
	const eligibleEvents = (eventsQuery.data ?? []).filter((ev) =>
		qrMode ? !ev.isPast : true,
	);
	// Default to the nearest upcoming/ongoing event until the user picks another.
	const nearestEvent = eligibleEvents.find((ev) => !ev.isPast) ?? null;
	const eventId = eligibleEvents.some((ev) => ev.id === pickedEventId)
		? pickedEventId
		: (nearestEvent?.id ?? "");
	const selectedEvent = eligibleEvents.find((ev) => ev.id === eventId) ?? null;
	const form = useExcuseForm(Boolean(selectedEvent?.isPast));

	const closeSheet = () => {
		setSheetOpen(false);
		setPickedEventId("");
		form.reset();
	};
	const submitExcuse = useSubmitExcuse(closeSheet);
	const excuses = myExcusesQuery.data ?? [];

	return (
		<div id="izin" className="space-y-4">
			<Card>
				<CardHeader>
					<div className="flex flex-wrap items-center justify-between gap-2">
						<div className="flex items-center gap-1.5">
							<h2 className="font-semibold text-foreground text-subtitle">
								Perizinan Kehadiran
							</h2>
							<InfoTip label="Ketentuan pengajuan izin">
								{qrMode
									? "Mode Scan QR: pilih event yang sedang berlangsung. Verifikasi dilakukan HCO di Kelola Event."
									: "Ajukan izin 5K/Non-5K/Terlambat sebelum event berakhir dengan bukti foto/video. Event yang sudah berlalu hanya menerima izin kemalangan / kecelakaan / darurat (5K)."}
							</InfoTip>
						</div>
						<Button
							type="button"
							size="sm"
							leftIcon={<Plus className="size-4" aria-hidden="true" />}
							onClick={() => setSheetOpen(true)}
						>
							Ajukan Izin
						</Button>
					</div>
				</CardHeader>
				<CardContent className="space-y-2">
					{myExcusesQuery.isLoading ? (
						<ListSkeleton rows={2} label="Memuat riwayat izin…" />
					) : excuses.length === 0 ? (
						<ListMessage
							title="Belum ada pengajuan izin"
							description="Klik Ajukan Izin untuk mengirim keterangan dan bukti ke HCO."
						/>
					) : (
						excuses.map((item) => (
							<ExcuseSummaryRow
								key={item.id}
								title={item.eventTitle}
								item={item}
								onOpen={() => setDetailId(item.id)}
							/>
						))
					)}
				</CardContent>
			</Card>

			<BottomSheet
				open={sheetOpen}
				onOpenChange={(open) => (open ? setSheetOpen(true) : closeSheet())}
				title="Ajukan Izin Kehadiran"
				description={
					qrMode
						? "Pilih event aktif yang belum berakhir."
						: "Pilih event dan lengkapi keterangan serta bukti izin."
				}
				footer={
					<SheetFooter
						pending={submitExcuse.isPending}
						canSubmit={Boolean(eventId) && form.canSubmit}
						busyEvidence={form.evidence.busy}
						onCancel={closeSheet}
						onSubmit={() => submitExcuse.mutate(form.payload(eventId))}
					/>
				}
			>
				<div className="space-y-3">
					<div className="space-y-1">
						<label htmlFor="att-exc-event" className="text-label">
							Event
						</label>
						<Select
							id="att-exc-event"
							value={eventId}
							disabled={submitExcuse.isPending}
							onChange={(e) => setPickedEventId(e.target.value)}
						>
							{!nearestEvent && (
								<option value="">
									{eventsQuery.isLoading
										? "Memuat event…"
										: "Pilih event yang mengundang Anda…"}
								</option>
							)}
							{eligibleEvents.map((ev) => {
								const date = formatEventDate(ev.startsAt);
								const tag =
									ev.id === nearestEvent?.id
										? " · Terdekat"
										: ev.isPast
											? " · Sudah berlalu"
											: "";
								return (
									<option key={ev.id} value={ev.id}>
										{ev.title}
										{date ? ` — ${date}` : ""}
										{tag}
									</option>
								);
							})}
						</Select>
						{nearestEvent && eventId === nearestEvent.id && (
							<p className="text-caption text-text-secondary">
								Otomatis dipilih kegiatan terdekat berikutnya. Ganti jika izin
								untuk event lain.
							</p>
						)}
					</div>
					<ExcuseFormFields
						idPrefix="att-exc"
						form={form}
						disabled={submitExcuse.isPending}
					/>
				</div>
			</BottomSheet>

			<ExcuseDetailSheet
				excuseId={detailId}
				onOpenChange={(open) => !open && setDetailId(null)}
			/>
		</div>
	);
}

export function EventExcuseSubmitCard({
	eventId,
	isPastEvent = false,
}: {
	eventId: string;
	isPastEvent?: boolean;
}) {
	const [sheetOpen, setSheetOpen] = useState(false);
	const [detailId, setDetailId] = useState<string | null>(null);
	const myExcusesQuery = useQuery({
		...trpc.attendance.listMyExcuseRequests.queryOptions(),
		retry: false,
		meta: { errorHandledLocally: true },
	});
	const form = useExcuseForm(isPastEvent);
	const existing = (myExcusesQuery.data ?? []).find(
		(item) => item.eventId === eventId,
	);

	const closeSheet = () => {
		setSheetOpen(false);
		form.reset();
	};
	const submitExcuse = useSubmitExcuse(closeSheet);

	return (
		<>
			<Card>
				<CardHeader>
					<div className="flex flex-wrap items-center justify-between gap-2">
						<div className="flex items-center gap-1.5">
							<h2 className="font-semibold text-foreground text-subtitle">
								Perizinan Event
							</h2>
							<InfoTip label="Ketentuan izin event">
								{isPastEvent
									? "Event sudah berlalu: hanya izin kemalangan / kecelakaan / darurat (5K) dengan bukti foto/video. Diverifikasi HCO di Kelola Event."
									: "Ajukan izin dengan bukti foto/video jika berhalangan hadir atau terlambat pada event ini. Diverifikasi HCO di Kelola Event."}
							</InfoTip>
						</div>
						{existing?.status !== "APPROVED" && (
							<Button
								type="button"
								size="sm"
								variant={existing ? "outline" : "primary"}
								leftIcon={<Plus className="size-4" aria-hidden="true" />}
								onClick={() => {
									// Updating keeps the evidence already attached unless removed.
									form.reset(existing);
									setSheetOpen(true);
								}}
							>
								{existing ? "Perbarui Izin" : "Ajukan Izin"}
							</Button>
						)}
					</div>
				</CardHeader>
				{existing && (
					<CardContent>
						<ExcuseSummaryRow
							title="Pengajuan Anda"
							item={existing}
							onOpen={() => setDetailId(existing.id)}
						/>
					</CardContent>
				)}
			</Card>

			<BottomSheet
				open={sheetOpen}
				onOpenChange={(open) => (open ? setSheetOpen(true) : closeSheet())}
				title={existing ? "Perbarui Pengajuan Izin" : "Ajukan Izin Event"}
				description="Izin akan diverifikasi HCO pada menu Kelola Event."
				footer={
					<SheetFooter
						pending={submitExcuse.isPending}
						canSubmit={form.canSubmit}
						busyEvidence={form.evidence.busy}
						onCancel={closeSheet}
						onSubmit={() => submitExcuse.mutate(form.payload(eventId))}
					/>
				}
			>
				<div className="space-y-3">
					<ExcuseFormFields
						idPrefix="ev-exc"
						form={form}
						disabled={submitExcuse.isPending}
					/>
				</div>
			</BottomSheet>

			<ExcuseDetailSheet
				excuseId={detailId}
				onOpenChange={(open) => !open && setDetailId(null)}
			/>
		</>
	);
}

/** HCO list of all excuses for one event; decisions are made in the detail view, next to the evidence. */
export function EventExcuseReviewSection({
	eventId,
	onOpenDetail,
}: {
	eventId: string;
	onOpenDetail: (excuseId: string) => void;
}) {
	const excusesQuery = useQuery({
		...trpc.attendance.listEventExcuseRequests.queryOptions({ eventId }),
		retry: false,
		meta: { errorHandledLocally: true },
	});

	if (excusesQuery.isPending || excusesQuery.error) return null;
	const rows = excusesQuery.data ?? [];
	if (rows.length === 0) return null;
	const pending = rows.filter((row) => row.status === "PENDING").length;

	return (
		<div className="mt-4 space-y-3 border-border border-t pt-4">
			<div className="flex items-center gap-1.5">
				<FileCheck2 className="size-4 text-primary" aria-hidden="true" />
				<h3 className="font-semibold text-foreground text-subtitle">
					Verifikasi Izin Kehadiran ({rows.length}
					{pending ? ` · ${pending} menunggu` : ""})
				</h3>
				<InfoTip label="Dampak verifikasi izin">
					Buka detail untuk melihat bukti sebelum menyetujui. Izin disetujui
					otomatis menyesuaikan poin; jika ditolak, dihitung tidak hadir / tanpa
					izin.
				</InfoTip>
			</div>
			{rows.map((item) => (
				<ExcuseSummaryRow
					key={item.id}
					title={item.userName}
					item={item}
					onOpen={() => onOpenDetail(item.id)}
				/>
			))}
		</div>
	);
}
