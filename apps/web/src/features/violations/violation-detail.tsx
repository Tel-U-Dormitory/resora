"use client";

import { Input } from "@resora/ui/components/input";
import { Label } from "@resora/ui/components/label";
import { Select } from "@resora/ui/components/select";
import { Textarea } from "@resora/ui/components/textarea";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Clock3, FileText, Pencil, Trash2 } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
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
	const [actionError, setActionError] = useState("");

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
		setActionError("");
		setMode("edit");
	}

	async function saveEdit() {
		if (!detail.data || busy) return;
		const trimmedReason = editReason.trim();
		if (!trimmedReason) {
			setActionError("Alasan perubahan wajib diisi.");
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
			setActionError("Ubah minimal satu data atau lampirkan foto KTM baru.");
			return;
		}

		setBusy(true);
		setActionError("");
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
			setActionError(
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
		setActionError("");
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
			setActionError(violationError(error));
		} finally {
			setBusy(false);
		}
	}

	return (
		<section className="resora-page mx-auto max-w-4xl space-y-6">
			<Link
				href="/violations"
				className="inline-flex min-h-10 items-center gap-2 rounded-lg px-2 font-semibold text-muted-foreground text-sm hover:text-foreground"
			>
				<ArrowLeft aria-hidden="true" className="size-4" />
				Kembali ke laporan
			</Link>
			{detail.isPending ? (
				<p role="status" className="py-12 text-center text-muted-foreground">
					Memuat detail laporan…
				</p>
			) : detail.isError ? (
				<Card className="resora-panel">
					<CardContent className="space-y-3 p-6" role="alert">
						<p>{violationError(detail.error)}</p>
						<Button variant="outline" onClick={() => void detail.refetch()}>
							Coba lagi
						</Button>
					</CardContent>
				</Card>
			) : (
				detail.data && (
					<article className="space-y-6">
						<header className="flex flex-wrap items-start justify-between gap-4">
							<div className="space-y-2">
								<p className="font-semibold text-primary text-xs uppercase tracking-[0.14em]">
									Detail laporan
								</p>
								<h1 className="font-bold text-2xl tracking-tight">
									{detail.data.publicCode}
								</h1>
								<p className="text-muted-foreground text-sm">
									Dicatat {formatViolationDate(detail.data.recordedAt)} oleh{" "}
									{detail.data.reporterName ?? "pelapor"}
								</p>
							</div>
							<span
								className={`rounded-md px-3 py-1 font-semibold text-xs ${detail.data.deletedAt ? "bg-surface-subtle text-muted-foreground" : "bg-success-tint text-success"}`}
							>
								{detail.data.deletedAt ? "Dihapus" : "Aktif"}
							</span>
						</header>
						<div className="grid gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(16rem,.8fr)]">
							<Card className="resora-panel">
								<CardContent className="space-y-5 p-5 sm:p-6">
									<div className="grid gap-4 sm:grid-cols-2">
										<Info
											label="Nama mahasiswa"
											value={detail.data.studentName}
										/>
										<Info label="NIM" value={detail.data.studentNim} />
										<Info
											label="Jenis pelanggaran"
											value={violationTypeLabel(detail.data.violationType)}
										/>
										<Info
											label="ID pelanggar"
											value={
												detail.data.offenderCode
													? `${detail.data.offenderCode} · ${detail.data.offenderReportCount ?? 1} kali tercatat`
													: null
											}
										/>
										<Info
											label="Gedung asrama"
											value={detail.data.recordedBuildingName}
										/>
										<Info
											label="Tanggal kejadian"
											value={
												detail.data.incidentDate
													? formatViolationDate(detail.data.incidentDate)
													: null
											}
										/>
									</div>
									<div className="space-y-2">
										<h2 className="font-semibold text-sm">Kronologi</h2>
										<p className="whitespace-pre-wrap break-words rounded-xl bg-muted/50 p-4 text-sm leading-6">
											{detail.data.description ??
												"Informasi laporan disamarkan."}
										</p>
									</div>
									{detail.data.deletedAt && (
										<div className="space-y-1.5 rounded-xl border border-border bg-surface-subtle p-4">
											<p className="font-semibold text-sm">
												Informasi penghapusan
											</p>
											<p className="text-foreground text-sm">
												Laporan {detail.data.publicCode} dihapus oleh{" "}
												{detail.data.deletedByName ?? "pelapor"} karena{" "}
												{detail.data.deleteReason ?? "-"}.
											</p>
											<p className="text-muted-foreground text-xs">
												Waktu hapus:{" "}
												{formatViolationDate(detail.data.deletedAt)}
											</p>
										</div>
									)}
								</CardContent>
							</Card>
							<Card className="resora-panel">
								<CardContent className="space-y-3 p-5 sm:p-6">
									<h2 className="font-semibold text-lg">Bukti KTM</h2>
									{detail.data.ktm?.url ? (
										<a
											href={detail.data.ktm.url}
											target="_blank"
											rel="noreferrer"
											className="block rounded-xl border border-border p-2"
										>
											<div className="relative h-80 w-full">
												<Image
													src={detail.data.ktm.url}
													alt={`Bukti KTM untuk ${detail.data.publicCode}`}
													fill
													unoptimized
													className="rounded-lg object-contain"
												/>
											</div>
										</a>
									) : (
										<div className="flex min-h-40 flex-col items-center justify-center gap-2 rounded-xl border border-border border-dashed text-center text-muted-foreground">
											<FileText aria-hidden="true" className="size-6" />
											<p className="text-sm">
												Bukti tidak tersedia untuk laporan ini.
											</p>
										</div>
									)}
								</CardContent>
							</Card>
						</div>
						{canManage && !detail.data.deletedAt && (
							<Card className="resora-panel">
								<CardContent className="space-y-4 p-5">
									<div>
										<h2 className="font-semibold text-lg">Tindakan laporan</h2>
										<p className="text-muted-foreground text-sm">
											Perubahan atau penghapusan menyimpan alasan dan catatan
											audit secara permanen.
										</p>
									</div>
									{mode === "idle" && (
										<div className="flex flex-wrap gap-2">
											<Button
												type="button"
												variant="outline"
												leftIcon={
													<Pencil aria-hidden="true" className="size-4" />
												}
												onClick={openEdit}
											>
												Edit laporan
											</Button>
											<Button
												type="button"
												variant="danger"
												leftIcon={
													<Trash2 aria-hidden="true" className="size-4" />
												}
												onClick={() => {
													setActionError("");
													setMode("delete");
												}}
											>
												Hapus laporan
											</Button>
										</div>
									)}

									{mode === "edit" && (
										<form
											className="space-y-4"
											onSubmit={(event) => {
												event.preventDefault();
												void saveEdit();
											}}
										>
											<div className="grid gap-4 sm:grid-cols-2">
												<div className="space-y-2">
													<Label htmlFor="edit-student-name">
														Nama mahasiswa
													</Label>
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
													<Label htmlFor="edit-student-nim">
														NIM mahasiswa
													</Label>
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
													onChange={(event) =>
														setEditReason(event.target.value)
													}
													placeholder="Jelaskan koreksi data yang dilakukan"
												/>
											</div>
											{actionError && (
												<p role="alert" className="text-danger text-sm">
													{actionError}
												</p>
											)}
											<div className="flex flex-wrap gap-2">
												<Button
													type="button"
													variant="outline"
													disabled={busy}
													onClick={() => {
														setMode("idle");
														setActionError("");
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
									)}

									{mode === "delete" && (
										<div className="max-w-xl space-y-3">
											<label
												htmlFor="delete-reason"
												className="font-medium text-sm"
											>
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
											{actionError && (
												<p role="alert" className="text-danger text-sm">
													{actionError}
												</p>
											)}
											<div className="flex flex-wrap gap-2">
												<Button
													variant="outline"
													disabled={busy}
													onClick={() => {
														setMode("idle");
														setReason("");
														setActionError("");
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
									)}
								</CardContent>
							</Card>
						)}
						{canReadAudit && (
							<Card className="resora-panel">
								<CardContent className="space-y-4 p-5">
									<div className="flex items-center gap-2">
										<Clock3
											aria-hidden="true"
											className="size-5 text-primary"
										/>
										<div>
											<h2 className="font-semibold text-lg">
												Riwayat perubahan
											</h2>
											<p className="text-muted-foreground text-sm">
												Catatan audit laporan ini.
											</p>
										</div>
									</div>
									{audit.isPending ? (
										<p role="status" className="text-muted-foreground text-sm">
											Memuat riwayat…
										</p>
									) : audit.isError ? (
										<div role="alert" className="space-y-2">
											<p className="text-muted-foreground text-sm">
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
														<span className="font-semibold text-sm">
															{entry.action}
														</span>
														<time className="text-muted-foreground text-xs">
															{formatViolationDate(entry.createdAt)}
														</time>
													</div>
													<p className="mt-1 text-muted-foreground text-sm">
														{entry.actorName}
														{entry.reason ? ` · ${entry.reason}` : ""}
													</p>
												</li>
											))}
										</ol>
									) : (
										<p className="text-muted-foreground text-sm">
											Belum ada catatan perubahan.
										</p>
									)}
								</CardContent>
							</Card>
						)}
					</article>
				)
			)}
		</section>
	);
}

function Info({ label, value }: { label: string; value: string | null }) {
	return (
		<div className="space-y-1">
			<p className="text-muted-foreground text-xs">{label}</p>
			<p className="break-words font-semibold text-sm">
				{value ?? "Data disamarkan"}
			</p>
		</div>
	);
}
