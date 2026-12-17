"use client";

import {
	Check,
	ClipboardText,
	Clock,
	ClockCounterClockwise,
	Plus,
	X,
} from "@phosphor-icons/react";
import { Badge } from "@resora/ui/components/badge";
import { Button } from "@resora/ui/components/button";
import { Card, CardBody, CardHeader } from "@resora/ui/components/card";
import { EmptyState } from "@resora/ui/components/empty-state";
import { TextAreaField, TextField } from "@resora/ui/components/field";
import { ListRow } from "@resora/ui/components/list-row";
import { Segmented } from "@resora/ui/components/segmented";
import { Sheet } from "@resora/ui/components/sheet";
import { SkeletonRow } from "@resora/ui/components/skeleton";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@resora/ui/components/table";
import { useMutation, useQuery } from "@tanstack/react-query";
import type { Route } from "next";
import { useParams, useRouter } from "next/navigation";
import * as React from "react";
import { useAccess } from "@/components/providers";
import { RouteGuard } from "@/components/route-guard";
import { hasPermission } from "@/lib/rbac";
import { trpc } from "@/utils/trpc";

type DetailTab = "kehadiran" | "izin";

export default function KegiatanDetailPage() {
	const params = useParams<{ id: string }>();
	const eventId = params?.id ?? "";
	const router = useRouter();
	const { access } = useAccess();

	const canManageManual = hasPermission(access, "events.manual_attendance");
	const canReviewExcuses = hasPermission(access, "excuse.review");
	const canManageEvents = hasPermission(access, "events.manage");
	const canSubmitExcuse = hasPermission(access, "excuse.submit");

	const [tab, setTab] = React.useState<DetailTab>("kehadiran");
	const [manualOpen, setManualOpen] = React.useState(false);
	const [manualUserId, setManualUserId] = React.useState("");
	const [manualReason, setManualReason] = React.useState("");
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

	const recapQuery = useQuery({
		...trpc.attendance.recap.queryOptions({ eventId }),
		enabled: Boolean(eventId) && access.authenticated && canManageEvents,
		retry: false,
	});

	const excusesQuery = useQuery({
		...trpc.attendance.listEventExcuseRequests.queryOptions({ eventId }),
		enabled:
			Boolean(eventId) &&
			access.authenticated &&
			canReviewExcuses &&
			tab === "izin",
		retry: false,
	});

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
		enabled: Boolean(eventId) && Boolean(auditUserId) && canManageManual,
		retry: false,
	});

	const manualInsertMutation = useMutation(
		trpc.attendance.manualInsert.mutationOptions(),
	);
	const reviewExcuseMutation = useMutation(
		trpc.attendance.reviewExcuseRequest.mutationOptions(),
	);

	async function handleManualSubmit(e: React.FormEvent) {
		e.preventDefault();
		if (!manualUserId.trim() || manualReason.trim().length < 3) return;
		await manualInsertMutation.mutateAsync({
			eventId,
			userId: manualUserId.trim(),
			reason: manualReason.trim(),
		});
		setManualOpen(false);
		setManualUserId("");
		setManualReason("");
		void recapQuery.refetch();
	}

	async function handleReviewDecision(decision: "APPROVED" | "REJECTED") {
		if (!selectedExcuseId) return;
		await reviewExcuseMutation.mutateAsync({
			excuseId: selectedExcuseId,
			decision,
			reviewNote: reviewNote.trim() || null,
		});
		setSelectedExcuseId(null);
		setReviewNote("");
		void excusesQuery.refetch();
	}

	const eventData = detailQuery.data?.event;
	const eventStart = eventData ? new Date(eventData.startsAt) : null;
	const eventEnd = eventData?.endsAt ? new Date(eventData.endsAt) : null;
	const dayCode = eventStart
		? eventStart
				.toLocaleDateString("id-ID", { weekday: "short" })
				.replace(".", "")
				.slice(0, 3)
				.toUpperCase()
		: "";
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

	return (
		<RouteGuard title={eventData?.title ?? "Detail kegiatan"}>
			<div className="flex flex-col gap-5" data-testid="screen-ABS-08">
				<div className="flex flex-wrap items-center justify-between gap-3">
					<h1 className="rs-text-display text-[var(--rs-ink)]">
						{eventData?.title ?? "Detail kegiatan"}
						<span className="rs-heading-dot" aria-hidden="true">
							.
						</span>
					</h1>
					<div className="flex flex-wrap gap-2">
						{canSubmitExcuse && (
							<Button
								variant="secondary"
								size="sm"
								onClick={() =>
									router.push(`/kegiatan/${eventId}/izin` as Route)
								}
							>
								Ajukan izin
							</Button>
						)}
						{canManageManual && (
							<Button
								variant="primary"
								size="sm"
								leadingIcon={<Plus size={16} />}
								onClick={() => setManualOpen(true)}
							>
								Input manual
							</Button>
						)}
					</div>
				</div>

				{eventData && eventStart && (
					<Card surface="solid" className="p-4 sm:p-5">
						<div className="flex flex-wrap items-center gap-4">
							<div className="flex size-16 shrink-0 flex-col items-center justify-center rounded-rs-lg bg-[var(--rs-surface-2)] text-center">
								<span className="rs-text-caption font-bold text-[var(--rs-ink-muted)]">
									{dayCode}
								</span>
								<span className="rs-text-headline rs-tabular font-extrabold text-[var(--rs-ink)]">
									{timeStr}
								</span>
							</div>
							<div className="min-w-0 flex-1">
								<div className="flex flex-wrap items-center gap-2">
									<Badge
										tone={
											eventData.status === "PUBLISHED"
												? "info"
												: eventData.status === "CLOSED"
													? "success"
													: "warning"
										}
									>
										{eventData.status === "PUBLISHED"
											? "Aktif"
											: eventData.status === "CLOSED"
												? "Selesai"
												: "Draf"}
									</Badge>
									<span className="inline-flex items-center gap-1.5 rs-text-footnote text-[var(--rs-ink-muted)]">
										<Clock size={14} weight="bold" aria-hidden="true" />
										<span>
											{eventStart.toLocaleDateString("id-ID", {
												weekday: "long",
												day: "numeric",
												month: "long",
												year: "numeric",
											})}{" "}
											· {endStr ? `${timeStr}–${endStr} WIB` : `${timeStr} WIB`}
										</span>
									</span>
								</div>
								{eventData.description && (
									<p className="mt-1.5 rs-text-callout text-[var(--rs-ink-muted)]">
										{eventData.description}
									</p>
								)}
							</div>
						</div>
					</Card>
				)}

				{canReviewExcuses && (
					<Segmented
						ariaLabel="Tab detail kegiatan"
						value={tab}
						onValueChange={setTab}
						options={[
							{ value: "kehadiran", label: "Peserta & kehadiran" },
							{ value: "izin", label: "Izin" },
						]}
					/>
				)}

				{tab === "kehadiran" &&
					(canManageEvents ? (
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
							<Table
								caption="Rekap kehadiran peserta kegiatan"
								toolbar={
									<span className="rs-text-subhead rs-tabular text-[var(--rs-ink)]">
										Hadir {recapQuery.data?.counts.present ?? 0} dari{" "}
										{recapQuery.data?.counts.invited ?? 0} peserta
									</span>
								}
							>
								<TableHeader>
									<TableRow>
										<TableHead>Nama</TableHead>
										<TableHead>Status</TableHead>
										<TableHead>Metode</TableHead>
										{canManageManual && <TableHead>Audit</TableHead>}
									</TableRow>
								</TableHeader>
								<TableBody>
									{recapQuery.data?.participants.map((p) => (
										<TableRow key={p.userId}>
											<TableCell>{p.name}</TableCell>
											<TableCell>
												<Badge
													tone={p.presence === "PRESENT" ? "success" : "neutral"}
												>
													{p.presence === "PRESENT" ? "Hadir" : "Belum hadir"}
												</Badge>
											</TableCell>
											<TableCell>{p.source ?? "—"}</TableCell>
											{canManageManual && (
												<TableCell>
													<Button
														variant="ghost"
														size="sm"
														leadingIcon={<ClockCounterClockwise size={14} />}
														onClick={() => setAuditUserId(p.userId)}
													>
														Audit
													</Button>
												</TableCell>
											)}
										</TableRow>
									))}
								</TableBody>
							</Table>
						)
					) : (
						<Card>
							<CardHeader eyebrow="RINGKASAN" title="Status kegiatan" />
							<CardBody>
								<p className="rs-text-callout text-[var(--rs-ink-muted)]">
									Gunakan tombol Scan atau Ajukan izin untuk mencatat kehadiran
									kamu pada kegiatan ini.
								</p>
							</CardBody>
						</Card>
					))}

				{tab === "izin" && canReviewExcuses && (
					<Card padding="none" className="p-2">
						{excusesQuery.isLoading ? (
							<SkeletonRow />
						) : (excusesQuery.data?.length ?? 0) === 0 ? (
							<EmptyState
								illustration={<ClipboardText size={44} weight="duotone" />}
								title="Belum ada pengajuan izin"
								description="Pengajuan izin dari peserta pada kegiatan ini akan muncul di sini untuk ditinjau."
							/>
						) : (
							excusesQuery.data?.map((ex) => (
								<ListRow
									key={ex.id}
									title={ex.userName}
									meta={`${ex.excuseKind} · ${ex.reason}`}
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

				{/* ABS-09: Input manual */}
				<Sheet
					open={manualOpen}
					onOpenChange={setManualOpen}
					side="right"
					title="Input kehadiran manual"
					description="Setiap pencatatan manual wajib menyertakan alasan untuk log audit."
					footer={
						<>
							<Button variant="secondary" onClick={() => setManualOpen(false)}>
								Batal
							</Button>
							<Button
								type="submit"
								form="manual-attendance-form"
								variant="primary"
								loading={manualInsertMutation.isPending}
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
						className="flex flex-col gap-4"
					>
						<TextField
							id="manual-user-id"
							label="ID peserta"
							placeholder="Masukkan ID pengguna peserta"
							value={manualUserId}
							onChange={(e) => setManualUserId(e.target.value)}
							required
						/>
						<TextAreaField
							id="manual-reason"
							label="Alasan pencatatan manual"
							placeholder="Contoh: Kamera perangkat bermasalah saat sesi aktif"
							value={manualReason}
							onChange={(e) => setManualReason(e.target.value)}
							required
						/>
					</form>
				</Sheet>

				{/* ABS-10: Audit peserta */}
				<Sheet
					open={auditUserId !== null}
					onOpenChange={(open) => {
						if (!open) setAuditUserId(null);
					}}
					side="right"
					title="Audit kehadiran peserta"
					description="Riwayat pencatatan dan koreksi manual untuk peserta ini."
				>
					{auditQuery.isLoading ? (
						<SkeletonRow />
					) : (auditQuery.data?.items.length ?? 0) === 0 ? (
						<p className="rs-text-callout text-[var(--rs-ink-muted)]">
							Belum ada catatan audit manual untuk peserta ini.
						</p>
					) : (
						auditQuery.data?.items.map((entry) => (
							<ListRow
								key={entry.id}
								title={entry.action}
								meta={`${entry.reason} · ${new Date(entry.createdAt).toLocaleString("id-ID")}`}
							/>
						))
					)}
				</Sheet>

				{/* ABS-11: Detail & tinjau bukti izin */}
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
							<p className="rs-text-callout text-[var(--rs-ink)]">
								{excuseDetailQuery.data?.reason ?? "—"}
							</p>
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
		</RouteGuard>
	);
}
