"use client";

import { Input } from "@resora/ui/components/input";
import { Label } from "@resora/ui/components/label";
import { Select } from "@resora/ui/components/select";
import { Textarea } from "@resora/ui/components/textarea";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Building2, ImagePlus, ShieldAlert } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { queryClient, trpc, trpcClient } from "@/utils/trpc";
import { todayInJakarta, violationError } from "./violations-ui";

const maxImageBytes = 10 * 1024 * 1024;
const imageTypes = ["image/jpeg", "image/png", "image/webp"] as const;

type DraftPayload = {
	studentName: string;
	studentNim: string;
	incidentDate: string;
	description: string;
	buildingId: string;
	buildingName: string;
};

function useImagePreview(file: File | null) {
	const [preview, setPreview] = useState("");
	useEffect(() => {
		if (!file) {
			setPreview("");
			return;
		}
		const url = URL.createObjectURL(file);
		setPreview(url);
		return () => URL.revokeObjectURL(url);
	}, [file]);
	return preview;
}

function EvidenceField({
	file,
	setFile,
}: {
	file: File | null;
	setFile: (file: File | null) => void;
}) {
	const preview = useImagePreview(file);
	return (
		<div className="space-y-2">
			<Label htmlFor="violation-ktm">Foto KTM (wajib)</Label>
			<Input
				key={file?.name ?? "empty"}
				id="violation-ktm"
				type="file"
				accept="image/jpeg,image/png,image/webp"
				required
				onChange={(event) => setFile(event.target.files?.[0] ?? null)}
			/>
			<p className="text-muted-foreground text-xs">
				JPG, PNG, atau WEBP · maksimal 10 MiB. Bukti disimpan di penyimpanan
				privat.
			</p>
			{file && (
				<div className="flex items-center justify-between gap-3 text-sm">
					<span className="truncate">
						{file.name} · {(file.size / 1024 / 1024).toFixed(2)} MiB
					</span>
					<Button
						type="button"
						variant="ghost"
						size="sm"
						onClick={() => setFile(null)}
					>
						Hapus pilihan
					</Button>
				</div>
			)}
			{preview && (
				<div className="relative h-64 w-full max-w-xl overflow-hidden rounded-xl border border-border">
					<Image
						src={preview}
						alt="Pratinjau bukti KTM"
						fill
						unoptimized
						className="object-contain"
					/>
				</div>
			)}
		</div>
	);
}

function checkFile(file: File | null, required: boolean) {
	if (!file && required) throw new Error("Pilih file KTM terlebih dahulu.");
	if (!file) return;
	if (!(imageTypes as readonly string[]).includes(file.type))
		throw new Error("Gunakan file JPG, PNG, atau WEBP.");
	if (file.size <= 0 || file.size > maxImageBytes)
		throw new Error("Ukuran foto KTM harus lebih dari 0 dan maksimal 10 MiB.");
}

async function uploadKtm(file: File) {
	const contentType = file.type as (typeof imageTypes)[number];
	const intent = await trpcClient.violations.createUploadIntent.mutate({
		contentType,
	});
	const response = await fetch(intent.upload.url, {
		method: intent.upload.method,
		headers: intent.upload.headers,
		body: file,
	});
	if (!response.ok)
		throw new Error(
			"Unggah foto KTM gagal. Periksa koneksi atau konfigurasi penyimpanan.",
		);
	return intent.uploadIntentId;
}

function Fields({
	file,
	setFile,
	isSr,
	buildings,
	buildingId,
	setBuildingId,
	assignedBuildingName,
	maxDate,
}: {
	file: File | null;
	setFile: (file: File | null) => void;
	isSr: boolean;
	buildings?: Array<{ id: string; name: string }>;
	buildingId: string;
	setBuildingId: (id: string) => void;
	assignedBuildingName: string;
	maxDate: string;
}) {
	return (
		<>
			{isSr ? (
				<div className="space-y-2">
					<p className="font-medium text-foreground text-sm">
						Gedung asrama pelapor
					</p>
					<div className="flex items-center gap-2.5 rounded-xl border border-border bg-surface-subtle px-3.5 py-2.5 text-sm">
						<Building2
							aria-hidden="true"
							className="size-4 shrink-0 text-primary"
						/>
						<span className="font-semibold text-foreground">
							{assignedBuildingName}
						</span>
						<span className="ml-auto rounded-md bg-primary-tint px-2 py-0.5 font-semibold text-[11px] text-link">
							Otomatis dari penugasan SR
						</span>
					</div>
				</div>
			) : (
				buildings && (
					<div className="space-y-2">
						<Label htmlFor="violation-building-select">Gedung asrama</Label>
						<Select
							id="violation-building-select"
							required
							value={buildingId}
							onChange={(event) => setBuildingId(event.target.value)}
						>
							<option value="">Pilih gedung</option>
							{buildings.map((building) => (
								<option key={building.id} value={building.id}>
									{building.name}
								</option>
							))}
						</Select>
					</div>
				)
			)}
			<div className="grid gap-4 sm:grid-cols-2">
				<div className="space-y-2">
					<Label htmlFor="student-name">Nama mahasiswa</Label>
					<Input
						id="student-name"
						name="studentName"
						required
						minLength={1}
						maxLength={200}
					/>
				</div>
				<div className="space-y-2">
					<Label htmlFor="student-nim">NIM mahasiswa</Label>
					<Input
						id="student-nim"
						name="studentNim"
						required
						minLength={1}
						maxLength={40}
					/>
				</div>
				<div className="space-y-2">
					<Label htmlFor="incident-date">Tanggal kejadian</Label>
					<Input
						id="incident-date"
						name="incidentDate"
						type="date"
						max={maxDate || undefined}
						required
					/>
				</div>
			</div>
			<div className="space-y-2">
				<Label htmlFor="violation-description">Kronologi kejadian</Label>
				<Textarea
					id="violation-description"
					name="description"
					required
					minLength={1}
					maxLength={5000}
					rows={5}
				/>
			</div>
			<EvidenceField file={file} setFile={setFile} />
		</>
	);
}

export function ViolationCreateForm({
	isSr = false,
	srBuildingId = "",
}: {
	isSr?: boolean;
	srBuildingId?: string;
}) {
	const router = useRouter();
	const [file, setFile] = useState<File | null>(null);
	const [buildingId, setBuildingId] = useState(isSr ? srBuildingId : "");
	const [maxDate, setMaxDate] = useState("");
	const [confirmDraft, setConfirmDraft] = useState<DraftPayload | null>(null);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState("");
	const pendingSubmission = useRef<{
		key: string;
		payload: string;
		file: File | null;
		uploadIntentId?: string;
	} | null>(null);
	const buildings = useQuery({
		...trpc.violations.activeBuildings.queryOptions({}),
		retry: false,
		meta: { errorHandledLocally: true },
	});

	useEffect(() => {
		setMaxDate(todayInJakarta());
	}, []);

	useEffect(() => {
		if (isSr) {
			if (srBuildingId) setBuildingId(srBuildingId);
			return;
		}
		if (!buildingId && buildings.data?.length === 1) {
			setBuildingId(buildings.data[0].id);
		}
	}, [isSr, srBuildingId, buildingId, buildings.data]);

	useEffect(() => {
		if (!confirmDraft) return;
		const onKeyDown = (event: KeyboardEvent) => {
			if (event.key === "Escape" && !busy) {
				setConfirmDraft(null);
			}
		};
		window.addEventListener("keydown", onKeyDown);
		return () => window.removeEventListener("keydown", onKeyDown);
	}, [confirmDraft, busy]);

	const effectiveBuildingId = isSr ? srBuildingId : buildingId;
	const selectedBuilding = buildings.data?.find(
		(item) => item.id === effectiveBuildingId,
	);
	const selectedBuildingName =
		selectedBuilding?.name ??
		(isSr ? "gedung penugasan Anda" : "gedung terpilih");

	async function submitConfirmed(draft: DraftPayload) {
		if (busy) return;
		setBusy(true);
		setError("");
		try {
			checkFile(file, true);
			const payload = JSON.stringify({
				studentName: draft.studentName,
				studentNim: draft.studentNim,
				incidentDate: draft.incidentDate,
				description: draft.description,
				buildingId: draft.buildingId,
			});
			if (
				!pendingSubmission.current ||
				pendingSubmission.current.payload !== payload ||
				pendingSubmission.current.file !== file
			) {
				pendingSubmission.current = {
					key: crypto.randomUUID(),
					payload,
					file,
				};
			}
			if (!pendingSubmission.current.uploadIntentId) {
				pendingSubmission.current.uploadIntentId = await uploadKtm(
					file as File,
				);
			}
			const result = await trpcClient.violations.create.mutate({
				studentName: draft.studentName,
				studentNim: draft.studentNim,
				incidentDate: draft.incidentDate,
				description: draft.description,
				uploadIntentId: pendingSubmission.current.uploadIntentId,
				idempotencyKey: pendingSubmission.current.key,
				confirmedBuildingId: draft.buildingId,
			});
			if (!result?.reportId)
				throw new Error(
					"Laporan tersimpan, tetapi respons tidak memuat ID laporan.",
				);
			pendingSubmission.current = null;
			setConfirmDraft(null);
			await queryClient
				.invalidateQueries({ queryKey: trpc.violations.pathKey() })
				.catch(() => undefined);
			router.replace(`/violations/${result.reportId}`);
		} catch (failure) {
			setConfirmDraft(null);
			setError(
				failure instanceof Error &&
					[
						"Pilih file KTM terlebih dahulu.",
						"Gunakan file JPG, PNG, atau WEBP.",
						"Ukuran foto KTM harus lebih dari 0 dan maksimal 10 MiB.",
						"Pilih gedung asrama.",
						"Unggah foto KTM gagal. Periksa koneksi atau konfigurasi penyimpanan.",
					].includes(failure.message)
					? failure.message
					: violationError(failure),
			);
			setBusy(false);
		}
	}

	return (
		<section className="resora-page mx-auto max-w-3xl space-y-6">
			<Link
				href="/violations"
				className="inline-flex min-h-10 items-center gap-2 rounded-lg px-2 font-semibold text-muted-foreground text-sm hover:text-foreground"
			>
				<ArrowLeft aria-hidden="true" className="size-4" />
				Kembali ke laporan
			</Link>
			<header className="flex flex-wrap items-start justify-between gap-4">
				<div className="space-y-2">
					<p className="font-semibold text-primary text-xs uppercase tracking-[0.14em]">
						Input pelaporan baru
					</p>
					<h1 className="font-bold text-2xl tracking-tight">
						Catat pelanggaran
					</h1>
					<p className="text-muted-foreground text-sm">
						Lengkapi informasi kejadian dan lampirkan foto KTM sebagai bukti.
					</p>
				</div>
			</header>
			<Card className="resora-panel">
				<CardContent className="p-4 sm:p-6">
					{buildings.isError ? (
						<div role="alert" className="space-y-3">
							<p>{violationError(buildings.error)}</p>
							<Button
								variant="outline"
								onClick={() => void buildings.refetch()}
							>
								Coba lagi
							</Button>
						</div>
					) : buildings.isPending ? (
						<p role="status" className="py-8 text-center text-muted-foreground">
							Memuat pilihan gedung…
						</p>
					) : (
						<form
							className="space-y-5"
							onSubmit={(event) => {
								event.preventDefault();
								if (busy) return;
								setError("");
								const data = new FormData(event.currentTarget);
								try {
									checkFile(file, true);
									if (!effectiveBuildingId) {
										throw new Error("Pilih gedung asrama.");
									}
									const incidentDate = String(data.get("incidentDate") ?? "");
									if (maxDate && incidentDate > maxDate) {
										throw new Error(
											"Tanggal kejadian tidak boleh di masa depan.",
										);
									}
									setConfirmDraft({
										studentName: String(data.get("studentName") ?? "").trim(),
										studentNim: String(data.get("studentNim") ?? "").trim(),
										incidentDate,
										description: String(data.get("description") ?? "").trim(),
										buildingId: effectiveBuildingId,
										buildingName: selectedBuildingName,
									});
								} catch (failure) {
									setError(
										failure instanceof Error
											? failure.message
											: violationError(failure),
									);
								}
							}}
						>
							<Fields
								file={file}
								setFile={setFile}
								isSr={isSr}
								buildings={buildings.data}
								buildingId={effectiveBuildingId}
								setBuildingId={setBuildingId}
								assignedBuildingName={selectedBuildingName}
								maxDate={maxDate}
							/>
							{error && (
								<p
									role="alert"
									className="rounded-lg bg-danger/10 p-3 text-danger text-sm"
								>
									{error}
								</p>
							)}
							<div className="flex flex-wrap justify-end gap-2 border-border border-t pt-4">
								<Button
									type="button"
									variant="outline"
									disabled={busy}
									onClick={() => router.back()}
								>
									Batal
								</Button>
								<Button
									type="submit"
									loading={busy}
									leftIcon={<ImagePlus aria-hidden="true" className="size-4" />}
								>
									{busy ? "Mengirim laporan…" : "Simpan laporan"}
								</Button>
							</div>
						</form>
					)}
				</CardContent>
			</Card>

			{confirmDraft && (
				<div
					role="dialog"
					aria-modal="true"
					aria-labelledby="confirm-building-title"
					className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
				>
					<Card className="w-full max-w-md border border-border bg-surface shadow-lg">
						<CardContent className="space-y-4 p-6">
							<div className="flex items-start gap-3">
								<div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-warning-tint text-warning">
									<ShieldAlert aria-hidden="true" className="size-5" />
								</div>
								<div className="space-y-1">
									<h2
										id="confirm-building-title"
										className="font-bold text-base text-foreground"
									>
										Konfirmasi gedung pelanggar
									</h2>
									<p className="text-muted-foreground text-sm leading-6">
										Apakah pelanggar{" "}
										<strong className="text-foreground">
											{confirmDraft.studentName}
										</strong>{" "}
										({confirmDraft.studentNim}) adalah penghuni{" "}
										<strong className="text-foreground">
											{confirmDraft.buildingName}
										</strong>
										?
									</p>
								</div>
							</div>
							<p className="rounded-xl bg-surface-subtle p-3 text-muted-foreground text-xs leading-5">
								Gedung yang tercatat tidak dapat diubah setelah laporan
								disimpan. Pastikan gedung pelanggar sudah sesuai.
							</p>
							<div className="flex flex-wrap justify-end gap-2 pt-2">
								<Button
									type="button"
									variant="outline"
									disabled={busy}
									onClick={() => setConfirmDraft(null)}
								>
									Periksa ulang
								</Button>
								<Button
									type="button"
									loading={busy}
									onClick={() => void submitConfirmed(confirmDraft)}
								>
									{busy ? "Menyimpan…" : "Ya, simpan laporan"}
								</Button>
							</div>
						</CardContent>
					</Card>
				</div>
			)}
		</section>
	);
}
