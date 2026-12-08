"use client";

import { BottomSheet } from "@resora/ui/components/bottom-sheet";
import { Input } from "@resora/ui/components/input";
import { Label } from "@resora/ui/components/label";
import { Select } from "@resora/ui/components/select";
import { Textarea } from "@resora/ui/components/textarea";
import { useQuery } from "@tanstack/react-query";
import { Clock3, IdCard, Info, Pencil, Trash2 } from "lucide-react";
import Image from "next/image";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
	DetailList,
	ListGroup,
	ListMessage,
	ListRow,
	ListSkeleton,
	SectionLabel,
	StatusDot,
} from "@/components/native/list";
import { Page } from "@/components/native/page";
import { Button } from "@/components/ui/button";
import { ImageUploadError } from "@/utils/image-upload";
import { queryClient, trpc, trpcClient } from "@/utils/trpc";
import { uploadKtm } from "./ktm-upload";
import {
	formatViolationDate,
	todayInJakarta,
	VIOLATION_TYPE_LABELS,
	VIOLATION_TYPES,
	type ViolationType,
	violationError,
	violationTypeLabel,
} from "./violations-ui";

export function ViolationDetail({
	reportId,
	userId,
	isSuperadmin,
}: {
	reportId: string;
	userId: string;
	isSuperadmin: boolean;
}) {
	const [mode, setMode] = useState<"idle" | "edit" | "delete">("idle");
	const [sheet, setSheet] = useState<"info" | "ktm" | "audit" | null>(null);
	const [reason, setReason] = useState("");
	const [editStudentName, setEditStudentName] = useState("");
	const [editStudentNim, setEditStudentNim] = useState("");
	const [editIncidentDate, setEditIncidentDate] = useState("");
	const [editDescription, setEditDescription] = useState("");
	const [editViolationType, setEditViolationType] = useState("");
	const [editReason, setEditReason] = useState("");
	const [editFile, setEditFile] = useState<File | null>(null);
	const [maxDate, setMaxDate] = useState("");
	const [busy, setBusy] = useState(false);

	useEffect(() => {
		setMaxDate(todayInJakarta());
	}, []);

	const detail = useQuery({
		...trpc.violations.detail.queryOptions({ reportId }),
		retry: false,
		meta: { errorHandledLocally: true },
	});
	const canManage = isSuperadmin || detail.data?.reporterUserId === userId;
	const canReadAudit = Boolean(
		detail.data &&
			(isSuperadmin ||
				(!detail.data.deletedAt && detail.data.reporterUserId === userId)),
	);
	const audit = useQuery({
		...trpc.violations.history.queryOptions({ reportId }),
		enabled: canReadAudit,
		retry: false,
		meta: { errorHandledLocally: true },
	});

	function openEdit() {
		if (!detail.data) return;
		setEditStudentName(detail.data.studentName ?? "");
		setEditStudentNim(detail.data.studentNim ?? "");
		setEditIncidentDate(detail.data.incidentDate?.slice(0, 10) ?? "");
		setEditDescription(detail.data.description ?? "");
		setEditViolationType(detail.data.violationType ?? "");
		setEditReason("");
		setEditFile(null);
		setMode("edit");
	}

	async function saveEdit() {
		if (!detail.data || busy) return;
		const trimmedReason = editReason.trim();
		if (!trimmedReason) {
			toast.error("Alasan perubahan wajib diisi.");
			return;
		}
		const trimmedName = editStudentName.trim();
		const trimmedNim = editStudentNim.trim();
		const trimmedDesc = editDescription.trim();
		const payload: {
			reportId: string;
			expectedVersion: number;
			reason: string;
			studentName?: string;
			studentNim?: string;
			violationType?: ViolationType;
			incidentDate?: string;
			description?: string;
			uploadIntentId?: string;
		} = {
			reportId,
			expectedVersion: detail.data.version,
			reason: trimmedReason,
		};

		if (trimmedName && trimmedName !== (detail.data.studentName ?? "")) {
			payload.studentName = trimmedName;
		}
		if (trimmedNim && trimmedNim !== (detail.data.studentNim ?? "")) {
			payload.studentNim = trimmedNim;
		}
		if (
			editViolationType &&
			editViolationType !== (detail.data.violationType ?? "")
		) {
			payload.violationType = editViolationType as ViolationType;
		}
		if (
			editIncidentDate &&
			editIncidentDate !== (detail.data.incidentDate?.slice(0, 10) ?? "")
		) {
			payload.incidentDate = editIncidentDate;
		}
		if (trimmedDesc && trimmedDesc !== (detail.data.description ?? "")) {
			payload.description = trimmedDesc;
		}

		const hasFieldChange =
			payload.studentName !== undefined ||
			payload.studentNim !== undefined ||
			payload.violationType !== undefined ||
			payload.incidentDate !== undefined ||
			payload.description !== undefined ||
			editFile !== null;

		if (!hasFieldChange) {
			toast.error("Ubah minimal satu data atau lampirkan foto KTM baru.");
			return;
		}

		setBusy(true);
		try {
			if (editFile) {
				payload.uploadIntentId = await uploadKtm(editFile);
			}
			await trpcClient.violations.update.mutate(payload);
			await queryClient
				.invalidateQueries({ queryKey: trpc.violations.pathKey() })
				.catch(() => undefined);
			setMode("idle");
			setEditReason("");
			setEditFile(null);
			await detail.refetch();
			await audit.refetch();
		} catch (error) {
			toast.error(
				error instanceof ImageUploadError
					? error.message
					: violationError(error),
			);
		} finally {
			setBusy(false);
		}
	}

	async function removeReport() {
		if (!detail.data || busy) return;
		setBusy(true);
		try {
			await trpcClient.violations.remove.mutate({
				reportId,
				reason: reason.trim(),
			});
			await queryClient
				.invalidateQueries({ queryKey: trpc.violations.pathKey() })
				.catch(() => undefined);
			setMode("idle");
			setReason("");
			await detail.refetch();
			if (isSuperadmin) {
				await audit.refetch();
			}
		} catch (error) {
			toast.error(violationError(error));
		} finally {
			setBusy(false);
		}
	}

	const closeAction = () => {
		setMode("idle");
		setReason("");
		setEditFile(null);
	};
	const d = detail.data;
	return (
		<Page
			title={d?.publicCode ?? "Detail laporan"}
			back="/violations"
			menu={
				d && ((canManage && !d.deletedAt) || canReadAudit)
					? [
							...(canManage && !d.deletedAt
								? [
										{
											label: "Edit laporan",
											icon: <Pencil aria-hidden="true" />,
											onClick: openEdit,
										},
									]
								: []),
							...(canReadAudit
								? [
										{
											label: "Riwayat perubahan",
											icon: <Clock3 aria-hidden="true" />,
											onClick: () => setSheet("audit"),
										},
									]
								: []),
							...(canManage && !d.deletedAt
								? [
										{
											label: "Hapus laporan",
											icon: <Trash2 aria-hidden="true" />,
											danger: true,
											onClick: () => {
												setMode("delete");
											},
										},
									]
								: []),
						]
					: undefined
			}
		>
			<div className="grid w-full max-w-3xl gap-6">
				{detail.isPending ? (
					<ListSkeleton rows={4} label="Memuat detail laporan…" />
				) : detail.isError ? (
					<ListMessage
						alert
						title="Laporan belum dapat dimuat"
						description={violationError(detail.error)}
						action={
							<Button variant="outline" onClick={() => void detail.refetch()}>
								Coba lagi
							</Button>
						}
					/>
				) : (
					d && (
						<>
							<section className="rounded-2xl border border-border/60 bg-surface p-5 shadow-[var(--elevation-card)]">
								<div className="flex items-center justify-between gap-3">
									<span className="font-semibold text-caption text-muted-foreground uppercase tracking-wide">
										{violationTypeLabel(d.violationType)}
									</span>
									<StatusDot tone={d.deletedAt ? "neutral" : "success"}>
										{d.deletedAt ? "Dihapus" : "Aktif"}
									</StatusDot>
								</div>
								<h2 className="mt-2 break-words text-foreground text-title">
									{d.studentName ?? "Data disamarkan"}
								</h2>
								<p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-body text-muted-foreground">
									{d.studentNim && (
										<span className="tabular-nums">{d.studentNim}</span>
									)}
									{d.studentNim && d.recordedBuildingName && (
										<span aria-hidden="true">·</span>
									)}
									{d.recordedBuildingName && (
										<span>{d.recordedBuildingName}</span>
									)}
								</p>
								<p className="mt-3 border-border/60 border-t pt-3 text-caption text-muted-foreground">
									Dicatat {formatViolationDate(d.recordedAt)} oleh{" "}
									{d.reporterName ?? "pelapor"}
								</p>
							</section>

							{d.deletedAt && (
								<div
									role="status"
									className="rounded-2xl border border-border/60 bg-surface-subtle px-4 py-3 text-body text-foreground"
								>
									Dihapus oleh {d.deletedByName ?? "pelapor"} karena{" "}
									{d.deleteReason ?? "-"} · {formatViolationDate(d.deletedAt)}
								</div>
							)}

							<section
								aria-labelledby="violation-chronology"
								className="grid gap-2.5"
							>
								<SectionLabel id="violation-chronology">Kronologi</SectionLabel>
								<p className="whitespace-pre-wrap break-words rounded-2xl border border-border/60 bg-surface p-5 text-body leading-relaxed shadow-[var(--elevation-card)]">
									{d.description ?? "Informasi laporan disamarkan."}
								</p>
							</section>

							<section
								aria-labelledby="violation-related-info"
								className="grid gap-2.5"
							>
								<SectionLabel id="violation-related-info">
									Informasi terkait
								</SectionLabel>
								<ListGroup label="Rincian laporan">
									<ListRow
										leading={<Info />}
										tone="info"
										title="Rincian laporan"
										supporting={`${d.recordedBuildingName ?? "Gedung disamarkan"}${d.incidentDate ? ` · ${formatViolationDate(d.incidentDate)}` : ""}`}
										onClick={() => setSheet("info")}
										chevron
									/>
									<ListRow
										leading={<IdCard />}
										tone="primary"
										title="Bukti KTM"
										supporting={
											d.ktm?.url
												? "Ketuk untuk melihat foto"
												: "Bukti tidak tersedia"
										}
										onClick={d.ktm?.url ? () => setSheet("ktm") : undefined}
										chevron={Boolean(d.ktm?.url)}
									/>
								</ListGroup>
							</section>

							<BottomSheet
								open={sheet === "info"}
								onOpenChange={(open) => setSheet(open ? "info" : null)}
								title="Rincian laporan"
							>
								<DetailList
									items={[
										{
											label: "Nama mahasiswa",
											value: d.studentName ?? "Data disamarkan",
										},
										{ label: "NIM", value: d.studentNim ?? "Data disamarkan" },
										{
											label: "Jenis pelanggaran",
											value: violationTypeLabel(d.violationType),
										},
										{
											label: "ID pelanggar",
											value: d.offenderCode
												? `${d.offenderCode} · ${d.offenderReportCount ?? 1} kali tercatat`
												: "Data disamarkan",
										},
										{
											label: "Gedung asrama",
											value: d.recordedBuildingName ?? "Data disamarkan",
										},
										{
											label: "Tanggal kejadian",
											value: d.incidentDate
												? formatViolationDate(d.incidentDate)
												: "Data disamarkan",
										},
									]}
								/>
							</BottomSheet>

							<BottomSheet
								open={sheet === "ktm"}
								onOpenChange={(open) => setSheet(open ? "ktm" : null)}
								title="Bukti KTM"
							>
								{d.ktm?.url && (
									<a
										href={d.ktm.url}
										target="_blank"
										rel="noreferrer"
										className="block rounded-2xl border border-border p-2"
									>
										<div className="relative h-72 w-full">
											<Image
												src={d.ktm.url}
												alt={`Bukti KTM untuk ${d.publicCode}`}
												fill
												unoptimized
												className="rounded-lg object-contain"
											/>
										</div>
									</a>
								)}
							</BottomSheet>

							<BottomSheet
								open={sheet === "audit"}
								onOpenChange={(open) => setSheet(open ? "audit" : null)}
								title="Riwayat perubahan"
							>
								{audit.isPending ? (
									<p role="status" className="text-body text-muted-foreground">
										Memuat riwayat…
									</p>
								) : audit.isError ? (
									<div role="alert" className="space-y-2">
										<p className="text-body text-muted-foreground">
											{violationError(audit.error)}
										</p>
										<Button
											variant="outline"
											size="sm"
											onClick={() => void audit.refetch()}
										>
											Coba lagi
										</Button>
									</div>
								) : audit.data?.length ? (
									<ol className="space-y-3">
										{audit.data.map((entry) => (
											<li
												key={entry.id}
												className="rounded-xl bg-surface-subtle p-3.5"
											>
												<div className="flex flex-wrap justify-between gap-2">
													<span className="text-subtitle">{entry.action}</span>
													<time className="font-normal text-caption text-muted-foreground">
														{formatViolationDate(entry.createdAt)}
													</time>
												</div>
												<p className="mt-1 text-body text-muted-foreground">
													{entry.actorName}
													{entry.reason ? ` · ${entry.reason}` : ""}
												</p>
											</li>
										))}
									</ol>
								) : (
									<p className="text-body text-muted-foreground">
										Belum ada catatan perubahan.
									</p>
								)}
							</BottomSheet>

							<BottomSheet
								open={mode === "edit"}
								onOpenChange={(open) => {
									if (!open && !busy) closeAction();
								}}
								title="Edit laporan"
								description="Perubahan menyimpan alasan dan catatan audit secara permanen."
							>
								<form
									className="space-y-4"
									onSubmit={(event) => {
										event.preventDefault();
										void saveEdit();
									}}
								>
									<div className="grid gap-4 sm:grid-cols-2">
										<div className="space-y-2">
											<Label htmlFor="edit-student-name">Nama mahasiswa</Label>
											<Input
												id="edit-student-name"
												value={editStudentName}
												maxLength={200}
												required
												onChange={(event) =>
													setEditStudentName(event.target.value)
												}
											/>
										</div>
										<div className="space-y-2">
											<Label htmlFor="edit-student-nim">NIM mahasiswa</Label>
											<Input
												id="edit-student-nim"
												value={editStudentNim}
												maxLength={40}
												required
												onChange={(event) =>
													setEditStudentNim(event.target.value)
												}
											/>
										</div>
										<div className="space-y-2">
											<Label htmlFor="edit-violation-type">
												Jenis pelanggaran
											</Label>
											<Select
												id="edit-violation-type"
												value={editViolationType}
												onChange={(event) =>
													setEditViolationType(event.target.value)
												}
											>
												{VIOLATION_TYPES.map((type) => (
													<option key={type} value={type}>
														{VIOLATION_TYPE_LABELS[type]}
													</option>
												))}
											</Select>
										</div>
										<div className="space-y-2">
											<Label htmlFor="edit-incident-date">
												Tanggal kejadian
											</Label>
											<Input
												id="edit-incident-date"
												type="date"
												max={maxDate || undefined}
												value={editIncidentDate}
												required
												onChange={(event) =>
													setEditIncidentDate(event.target.value)
												}
											/>
										</div>
										<div className="space-y-2">
											<Label htmlFor="edit-ktm">
												Ganti foto KTM (opsional)
											</Label>
											<Input
												key={editFile?.name ?? "keep-ktm"}
												id="edit-ktm"
												type="file"
												accept="image/jpeg,image/png,image/webp"
												onChange={(event) =>
													setEditFile(event.target.files?.[0] ?? null)
												}
											/>
										</div>
									</div>
									<div className="space-y-2">
										<Label htmlFor="edit-description">Kronologi</Label>
										<Textarea
											id="edit-description"
											value={editDescription}
											maxLength={5000}
											rows={4}
											required
											onChange={(event) =>
												setEditDescription(event.target.value)
											}
										/>
									</div>
									<div className="space-y-2">
										<Label htmlFor="edit-reason">
											Alasan perubahan (wajib)
										</Label>
										<Textarea
											id="edit-reason"
											value={editReason}
											maxLength={1000}
											rows={2}
											required
											onChange={(event) => setEditReason(event.target.value)}
											placeholder="Jelaskan koreksi data yang dilakukan"
										/>
									</div>
									<div className="flex flex-wrap gap-2">
										<Button
											type="button"
											variant="outline"
											disabled={busy}
											onClick={() => {
												setMode("idle");
												setEditFile(null);
											}}
										>
											Batal
										</Button>
										<Button
											type="submit"
											disabled={busy || !editReason.trim()}
											loading={busy}
										>
											{busy ? "Menyimpan…" : "Simpan perubahan"}
										</Button>
									</div>
								</form>
							</BottomSheet>

							<BottomSheet
								open={mode === "delete"}
								onOpenChange={(open) => {
									if (!open && !busy) closeAction();
								}}
								title="Hapus laporan?"
								description="Penghapusan menyimpan alasan dan catatan audit secara permanen."
							>
								<div className="max-w-xl space-y-3">
									<label htmlFor="delete-reason" className="text-label">
										Alasan penghapusan
									</label>
									<Textarea
										id="delete-reason"
										value={reason}
										maxLength={1000}
										rows={3}
										onChange={(event) => setReason(event.target.value)}
										placeholder="Jelaskan alasan laporan dihapus"
									/>
									<div className="flex flex-wrap gap-2">
										<Button
											variant="outline"
											disabled={busy}
											onClick={() => {
												setMode("idle");
												setReason("");
											}}
										>
											Batal
										</Button>
										<Button
											variant="danger"
											disabled={busy || !reason.trim()}
											loading={busy}
											onClick={() => void removeReport()}
										>
											{busy ? "Menghapus…" : "Konfirmasi hapus"}
										</Button>
									</div>
								</div>
							</BottomSheet>
						</>
					)
				)}
			</div>
		</Page>
	);
}
