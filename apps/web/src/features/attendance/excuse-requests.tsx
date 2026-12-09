"use client";

import { BottomSheet } from "@resora/ui/components/bottom-sheet";
import { Input } from "@resora/ui/components/input";
import { Select } from "@resora/ui/components/select";
import { Textarea } from "@resora/ui/components/textarea";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, FileCheck2, Plus, Send, X } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { eventErrorMessage } from "@/components/event-feedback";
import { ListMessage, ListSkeleton, StatusDot } from "@/components/native/list";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { InfoTip } from "@/components/ui/info-tip";
import { trpc, trpcClient } from "@/utils/trpc";

const EXCUSE_KIND_LABELS: Record<string, string> = {
	LATE_EXCUSED: "Izin Terlambat (8 / 6 poin)",
	ABSENT_5K: "Izin Tidak Hadir 5K (4 poin)",
	ABSENT_NON_5K: "Izin Tidak Hadir Non-5K (3 poin)",
};

const DEFAULT_5K_OPTIONS = [
	"Kesehatan / Sakit",
	"Keluarga / Kedukaan",
	"Kecelakaan / Kemalangan",
	"Kuliah / Akademik",
	"Kegiatan Kampus Resmi",
	"Kondisi Darurat",
];

const EMERGENCY_5K_OPTIONS = [
	"Kecelakaan / Kemalangan",
	"Keluarga / Kedukaan",
	"Kesehatan / Sakit",
	"Kondisi Darurat",
];

function statusBadgeMeta(status: string) {
	if (status === "APPROVED") {
		return { tone: "success" as const, label: "Disetujui" };
	}
	if (status === "REJECTED") {
		return { tone: "danger" as const, label: "Ditolak" };
	}
	return { tone: "warning" as const, label: "Menunggu HCO" };
}

export function AttendanceExcuseSection() {
	const queryClient = useQueryClient();
	const [qrMode, setQrMode] = useState(false);
	const [sheetOpen, setSheetOpen] = useState(false);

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
			const byId = new Map<
				string,
				{ id: string; title: string; isPast: boolean }
			>();
			const now = Date.now();
			if (listRes.status === "fulfilled") {
				for (const ev of listRes.value.events) {
					if (ev.status !== "DRAFT") {
						byId.set(ev.id, {
							id: ev.id,
							title: ev.title,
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
							isPast:
								item.event.status === "CLOSED" ||
								new Date(item.event.endsAt).getTime() <= now,
						});
					}
				}
			}
			return [...byId.values()];
		},
		retry: false,
		meta: { errorHandledLocally: true },
	});

	const myExcusesQuery = useQuery({
		...trpc.attendance.listMyExcuseRequests.queryOptions(),
		retry: false,
		meta: { errorHandledLocally: true },
	});

	const [eventId, setEventId] = useState("");
	const [excuseKind, setExcuseKind] = useState<
		"LATE_EXCUSED" | "ABSENT_5K" | "ABSENT_NON_5K"
	>("ABSENT_5K");
	const [category5k, setCategory5k] = useState(DEFAULT_5K_OPTIONS[0] ?? "");
	const [reason, setReason] = useState("");
	const [evidenceUrl, setEvidenceUrl] = useState("");

	const eligibleEvents = (eventsQuery.data ?? []).filter((ev) =>
		qrMode ? !ev.isPast : true,
	);
	const selectedEvent = eligibleEvents.find((ev) => ev.id === eventId) ?? null;
	const isPastSelected = Boolean(selectedEvent?.isPast);
	const effectiveExcuseKind = isPastSelected ? "ABSENT_5K" : excuseKind;
	const effective5kOptions = isPastSelected
		? EMERGENCY_5K_OPTIONS
		: DEFAULT_5K_OPTIONS;
	const effectiveCategory5k = effective5kOptions.includes(category5k)
		? category5k
		: (effective5kOptions[0] ?? "");

	const submitExcuse = useMutation({
		...trpc.attendance.submitExcuseRequest.mutationOptions(),
		onSuccess: () => {
			toast.success("Pengajuan izin dikirim ke HCO.");
			setReason("");
			setEvidenceUrl("");
			setSheetOpen(false);
			return queryClient.invalidateQueries({
				queryKey: trpc.attendance.pathKey(),
			});
		},
		onError: (err) => toast.error(eventErrorMessage(err)),
	});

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
									: "Ajukan izin 5K/Non-5K/Terlambat sebelum event berakhir. Event yang sudah berlalu hanya menerima izin kemalangan / kecelakaan / darurat (5K)."}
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
							description="Klik Ajukan Izin untuk mengirim keterangan ke HCO."
						/>
					) : (
						excuses.map((item) => {
							const meta = statusBadgeMeta(item.status);
							return (
								<div
									key={item.id}
									className="space-y-1 rounded-xl border border-border p-3"
								>
									<div className="flex flex-wrap items-center justify-between gap-2">
										<p className="font-semibold text-foreground text-label">
											{item.eventTitle}
										</p>
										<StatusDot tone={meta.tone}>{meta.label}</StatusDot>
									</div>
									<p className="text-caption text-text-secondary">
										{EXCUSE_KIND_LABELS[item.excuseKind] ?? item.excuseKind}
										{item.category5k ? ` · ${item.category5k}` : ""}
									</p>
									<p className="text-body text-foreground">{item.reason}</p>
									{item.reviewNote && (
										<p className="text-caption text-text-secondary">
											Catatan HCO: {item.reviewNote}
										</p>
									)}
								</div>
							);
						})
					)}
				</CardContent>
			</Card>

			<BottomSheet
				open={sheetOpen}
				onOpenChange={setSheetOpen}
				title="Ajukan Izin Kehadiran"
				description={
					qrMode
						? "Pilih event aktif yang belum berakhir."
						: "Pilih event dan lengkapi keterangan izin."
				}
				footer={
					<div className="grid grid-cols-2 gap-2">
						<Button
							type="button"
							variant="outline"
							size="lg"
							disabled={submitExcuse.isPending}
							onClick={() => setSheetOpen(false)}
						>
							Batal
						</Button>
						<Button
							type="button"
							size="lg"
							loading={submitExcuse.isPending}
							disabled={!eventId || !reason.trim() || submitExcuse.isPending}
							leftIcon={<Send className="size-4" aria-hidden="true" />}
							onClick={() =>
								submitExcuse.mutate({
									eventId,
									excuseKind: effectiveExcuseKind,
									category5k:
										effectiveExcuseKind === "ABSENT_5K"
											? effectiveCategory5k
											: null,
									reason: reason.trim(),
									evidenceUrl: evidenceUrl.trim() || null,
								})
							}
						>
							Kirim Izin
						</Button>
					</div>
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
							onChange={(e) => setEventId(e.target.value)}
						>
							<option value="">Pilih event yang mengundang Anda…</option>
							{eligibleEvents.map((ev) => (
								<option key={ev.id} value={ev.id}>
									{ev.title}
									{ev.isPast ? " (Sudah berlalu)" : ""}
								</option>
							))}
						</Select>
					</div>

					<div className="space-y-1">
						<label htmlFor="att-exc-kind" className="text-label">
							Jenis Izin
						</label>
						<Select
							id="att-exc-kind"
							value={effectiveExcuseKind}
							disabled={isPastSelected}
							onChange={(e) =>
								setExcuseKind(
									e.target.value as
										| "LATE_EXCUSED"
										| "ABSENT_5K"
										| "ABSENT_NON_5K",
								)
							}
						>
							<option value="ABSENT_5K">
								Izin Tidak Hadir 5K (4 / 2.4 poin)
							</option>
							<option value="ABSENT_NON_5K">
								Izin Tidak Hadir Non-5K (3 / 1.8 poin)
							</option>
							<option value="LATE_EXCUSED">
								Izin Terlambat (8/6 atau 4.8/3.6 poin)
							</option>
						</Select>
					</div>

					{isPastSelected && (
						<p className="rounded-lg border border-border bg-muted/40 px-3 py-2 text-caption text-text-secondary">
							Event sudah berlalu — khusus izin kemalangan / kecelakaan /
							darurat (5K).
						</p>
					)}

					{effectiveExcuseKind === "ABSENT_5K" && (
						<div className="space-y-1">
							<label htmlFor="att-exc-5k" className="text-label">
								Kategori 5K
							</label>
							<Select
								id="att-exc-5k"
								value={effectiveCategory5k}
								onChange={(e) => setCategory5k(e.target.value)}
							>
								{effective5kOptions.map((opt) => (
									<option key={opt} value={opt}>
										{opt}
									</option>
								))}
							</Select>
						</div>
					)}

					<div className="space-y-1">
						<label htmlFor="att-exc-reason" className="text-label">
							Alasan Izin
						</label>
						<Textarea
							id="att-exc-reason"
							rows={3}
							placeholder="Jelaskan alasan tidak dapat hadir atau terlambat…"
							value={reason}
							onChange={(e) => setReason(e.target.value)}
						/>
					</div>

					<div className="space-y-1">
						<label htmlFor="att-exc-evidence" className="text-label">
							Tautan Bukti (Opsional)
						</label>
						<Input
							id="att-exc-evidence"
							placeholder="https://drive.google.com/…"
							value={evidenceUrl}
							onChange={(e) => setEvidenceUrl(e.target.value)}
						/>
					</div>
				</div>
			</BottomSheet>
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
	const queryClient = useQueryClient();
	const [sheetOpen, setSheetOpen] = useState(false);
	const myExcusesQuery = useQuery({
		...trpc.attendance.listMyExcuseRequests.queryOptions(),
		retry: false,
		meta: { errorHandledLocally: true },
	});

	const [excuseKind, setExcuseKind] = useState<
		"LATE_EXCUSED" | "ABSENT_5K" | "ABSENT_NON_5K"
	>("ABSENT_5K");
	const [category5k, setCategory5k] = useState(
		(isPastEvent ? EMERGENCY_5K_OPTIONS : DEFAULT_5K_OPTIONS)[0] ?? "",
	);
	const effectiveExcuseKind = isPastEvent ? "ABSENT_5K" : excuseKind;
	const effective5kOptions = isPastEvent
		? EMERGENCY_5K_OPTIONS
		: DEFAULT_5K_OPTIONS;
	const effectiveCategory5k = effective5kOptions.includes(category5k)
		? category5k
		: (effective5kOptions[0] ?? "");
	const [reason, setReason] = useState("");
	const [evidenceUrl, setEvidenceUrl] = useState("");

	const submitExcuse = useMutation({
		...trpc.attendance.submitExcuseRequest.mutationOptions(),
		onSuccess: () => {
			toast.success("Pengajuan izin dikirim ke HCO.");
			setReason("");
			setEvidenceUrl("");
			setSheetOpen(false);
			return queryClient.invalidateQueries({
				queryKey: trpc.attendance.pathKey(),
			});
		},
		onError: (err) => toast.error(eventErrorMessage(err)),
	});

	const existing = (myExcusesQuery.data ?? []).find(
		(item) => item.eventId === eventId,
	);
	const existingMeta = existing ? statusBadgeMeta(existing.status) : null;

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
									? "Event sudah berlalu: hanya izin kemalangan / kecelakaan / darurat (5K). Diverifikasi HCO di Kelola Event."
									: "Ajukan izin jika berhalangan hadir atau terlambat pada event ini. Diverifikasi HCO di Kelola Event."}
							</InfoTip>
						</div>
						{existing?.status !== "APPROVED" && (
							<Button
								type="button"
								size="sm"
								variant={existing ? "outline" : "primary"}
								leftIcon={<Plus className="size-4" aria-hidden="true" />}
								onClick={() => setSheetOpen(true)}
							>
								{existing ? "Perbarui Izin" : "Ajukan Izin"}
							</Button>
						)}
					</div>
				</CardHeader>
				{existing && existingMeta && (
					<CardContent>
						<div className="space-y-1 rounded-xl border border-border p-3">
							<div className="flex flex-wrap items-center justify-between gap-2">
								<p className="font-semibold text-foreground text-label">
									{EXCUSE_KIND_LABELS[existing.excuseKind] ??
										existing.excuseKind}
									{existing.category5k ? ` · ${existing.category5k}` : ""}
								</p>
								<StatusDot tone={existingMeta.tone}>
									{existingMeta.label}
								</StatusDot>
							</div>
							<p className="text-body text-foreground">{existing.reason}</p>
							{existing.reviewNote && (
								<p className="text-caption text-text-secondary">
									Catatan HCO: {existing.reviewNote}
								</p>
							)}
						</div>
					</CardContent>
				)}
			</Card>

			<BottomSheet
				open={sheetOpen}
				onOpenChange={setSheetOpen}
				title={existing ? "Perbarui Pengajuan Izin" : "Ajukan Izin Event"}
				description="Izin akan diverifikasi HCO pada menu Kelola Event."
				footer={
					<div className="grid grid-cols-2 gap-2">
						<Button
							type="button"
							variant="outline"
							size="lg"
							disabled={submitExcuse.isPending}
							onClick={() => setSheetOpen(false)}
						>
							Batal
						</Button>
						<Button
							type="button"
							size="lg"
							loading={submitExcuse.isPending}
							disabled={!reason.trim() || submitExcuse.isPending}
							leftIcon={<Send className="size-4" aria-hidden="true" />}
							onClick={() =>
								submitExcuse.mutate({
									eventId,
									excuseKind: effectiveExcuseKind,
									category5k:
										effectiveExcuseKind === "ABSENT_5K"
											? effectiveCategory5k
											: null,
									reason: reason.trim(),
									evidenceUrl: evidenceUrl.trim() || null,
								})
							}
						>
							Kirim Izin
						</Button>
					</div>
				}
			>
				<div className="space-y-3">
					<div className="space-y-1">
						<label htmlFor="ev-exc-kind" className="text-label">
							Jenis Izin
						</label>
						<Select
							id="ev-exc-kind"
							value={effectiveExcuseKind}
							disabled={isPastEvent}
							onChange={(e) =>
								setExcuseKind(
									e.target.value as
										| "LATE_EXCUSED"
										| "ABSENT_5K"
										| "ABSENT_NON_5K",
								)
							}
						>
							<option value="ABSENT_5K">
								Izin Tidak Hadir 5K (4 / 2.4 poin)
							</option>
							<option value="ABSENT_NON_5K">
								Izin Tidak Hadir Non-5K (3 / 1.8 poin)
							</option>
							<option value="LATE_EXCUSED">
								Izin Terlambat (8/6 atau 4.8/3.6 poin)
							</option>
						</Select>
					</div>

					{isPastEvent && (
						<p className="rounded-lg border border-border bg-muted/40 px-3 py-2 text-caption text-text-secondary">
							Event sudah berlalu — khusus izin kemalangan / kecelakaan /
							darurat (5K).
						</p>
					)}

					{effectiveExcuseKind === "ABSENT_5K" && (
						<div className="space-y-1">
							<label htmlFor="ev-exc-5k" className="text-label">
								Kategori 5K
							</label>
							<Select
								id="ev-exc-5k"
								value={effectiveCategory5k}
								onChange={(e) => setCategory5k(e.target.value)}
							>
								{effective5kOptions.map((opt) => (
									<option key={opt} value={opt}>
										{opt}
									</option>
								))}
							</Select>
						</div>
					)}

					<div className="space-y-1">
						<label htmlFor="ev-exc-reason" className="text-label">
							Alasan Izin
						</label>
						<Textarea
							id="ev-exc-reason"
							rows={3}
							placeholder="Jelaskan alasan tidak dapat hadir atau terlambat…"
							value={reason}
							onChange={(e) => setReason(e.target.value)}
						/>
					</div>

					<div className="space-y-1">
						<label htmlFor="ev-exc-evidence" className="text-label">
							Tautan Bukti (Opsional)
						</label>
						<Input
							id="ev-exc-evidence"
							placeholder="https://drive.google.com/…"
							value={evidenceUrl}
							onChange={(e) => setEvidenceUrl(e.target.value)}
						/>
					</div>
				</div>
			</BottomSheet>
		</>
	);
}

export function EventExcuseReviewSection({ eventId }: { eventId: string }) {
	const queryClient = useQueryClient();
	const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});

	const excusesQuery = useQuery({
		...trpc.attendance.listEventExcuseRequests.queryOptions({ eventId }),
		retry: false,
		meta: { errorHandledLocally: true },
	});

	const reviewExcuse = useMutation({
		...trpc.attendance.reviewExcuseRequest.mutationOptions(),
		onSuccess: () => {
			toast.success("Verifikasi izin event diperbarui.");
			return Promise.all([
				queryClient.invalidateQueries({
					queryKey: trpc.attendance.pathKey(),
				}),
				queryClient.invalidateQueries({
					queryKey: trpc.penilaian.pathKey(),
				}),
			]);
		},
		onError: (err) => toast.error(eventErrorMessage(err)),
	});

	if (excusesQuery.isPending || excusesQuery.error) return null;
	const rows = excusesQuery.data ?? [];
	if (rows.length === 0) return null;

	return (
		<div className="mt-4 space-y-3 border-border border-t pt-4">
			<div className="flex items-center gap-1.5">
				<FileCheck2 className="size-4 text-primary" aria-hidden="true" />
				<h3 className="font-semibold text-foreground text-subtitle">
					Verifikasi Izin Kehadiran ({rows.length})
				</h3>
				<InfoTip label="Dampak verifikasi izin">
					Izin disetujui otomatis menyesuaikan poin (5K = 4, Non-5K = 3,
					Terlambat = 8/6). Jika ditolak, dihitung tidak hadir / tanpa izin.
				</InfoTip>
			</div>
			{rows.map((item) => {
				const meta = statusBadgeMeta(item.status);
				return (
					<div
						key={item.id}
						className="space-y-2 rounded-xl border border-border p-3"
					>
						<div className="flex flex-wrap items-center justify-between gap-2">
							<div>
								<p className="font-semibold text-foreground text-label">
									{item.userName}
								</p>
								<p className="text-caption text-text-secondary">
									{EXCUSE_KIND_LABELS[item.excuseKind] ?? item.excuseKind}
									{item.category5k ? ` · ${item.category5k}` : ""}
								</p>
							</div>
							<StatusDot tone={meta.tone}>{meta.label}</StatusDot>
						</div>
						<p className="text-body text-foreground">{item.reason}</p>
						{item.evidenceUrl && (
							<a
								href={item.evidenceUrl}
								target="_blank"
								rel="noreferrer"
								className="inline-block text-caption text-primary underline"
							>
								Lihat bukti pendukung
							</a>
						)}
						{item.status === "PENDING" && (
							<div className="flex flex-col gap-2 pt-1 sm:flex-row sm:items-center">
								<Input
									placeholder="Catatan verifikasi (opsional)…"
									value={reviewNotes[item.id] ?? ""}
									onChange={(e) =>
										setReviewNotes((prev) => ({
											...prev,
											[item.id]: e.target.value,
										}))
									}
								/>
								<div className="flex shrink-0 gap-2">
									<Button
										type="button"
										size="sm"
										disabled={reviewExcuse.isPending}
										leftIcon={<Check className="size-3.5" aria-hidden="true" />}
										onClick={() =>
											reviewExcuse.mutate({
												excuseId: item.id,
												decision: "APPROVED",
												reviewNote: reviewNotes[item.id]?.trim() || undefined,
											})
										}
									>
										Setujui
									</Button>
									<Button
										type="button"
										size="sm"
										variant="outline"
										disabled={reviewExcuse.isPending}
										leftIcon={<X className="size-3.5" aria-hidden="true" />}
										onClick={() =>
											reviewExcuse.mutate({
												excuseId: item.id,
												decision: "REJECTED",
												reviewNote: reviewNotes[item.id]?.trim() || undefined,
											})
										}
									>
										Tolak
									</Button>
								</div>
							</div>
						)}
					</div>
				);
			})}
		</div>
	);
}
