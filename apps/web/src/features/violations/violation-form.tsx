"use client";

import { BottomSheet } from "@resora/ui/components/bottom-sheet";
import { Input } from "@resora/ui/components/input";
import { Label } from "@resora/ui/components/label";
import { Select } from "@resora/ui/components/select";
import { Textarea } from "@resora/ui/components/textarea";
import { useQuery } from "@tanstack/react-query";
import {
	AlertCircle,
	Building2,
	ImagePlus,
	ShieldAlert,
	X,
} from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { ListMessage, ListSkeleton } from "@/components/native/list";
import { Page } from "@/components/native/page";
import { Button } from "@/components/ui/button";
import { ImageUploadError } from "@/utils/image-upload";
import { queryClient, trpc, trpcClient } from "@/utils/trpc";
import { checkKtmFile, uploadKtm } from "./ktm-upload";
import {
	todayInJakarta,
	VIOLATION_TYPE_LABELS,
	VIOLATION_TYPES,
	type ViolationType,
	violationError,
} from "./violations-ui";

type DraftPayload = {
	studentName: string;
	studentNim: string;
	violationType: ViolationType;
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

type FormFieldKey =
	| "buildingId"
	| "studentName"
	| "studentNim"
	| "violationType"
	| "incidentDate"
	| "description"
	| "ktm";

type FormErrors = Partial<Record<FormFieldKey, string>>;

function FieldWarning({ message }: { message?: string }) {
	if (!message) return null;
	return (
		<p
			role="alert"
			className="flex items-center gap-1.5 text-caption text-danger"
		>
			<AlertCircle aria-hidden="true" className="size-3.5 shrink-0" />
			<span>{message}</span>
		</p>
	);
}

function EvidenceField({
	file,
	setFile,
	error,
	clearError,
}: {
	file: File | null;
	setFile: (file: File | null) => void;
	error?: string;
	clearError: () => void;
}) {
	const preview = useImagePreview(file);
	return (
		<div className="space-y-2">
			<Label htmlFor="violation-ktm">Foto KTM (wajib)</Label>
			{preview ? (
				<div className="overflow-hidden rounded-xl border border-border bg-surface-subtle">
					<div className="relative h-56 w-full">
						<Image
							src={preview}
							alt="Pratinjau bukti KTM"
							fill
							unoptimized
							className="object-contain"
						/>
					</div>
					<div className="flex items-center gap-3 border-border border-t bg-surface px-3 py-2 text-body">
						<span className="min-w-0 flex-1 truncate">
							{file?.name} · {((file?.size ?? 0) / 1024 / 1024).toFixed(2)} MiB
						</span>
						<Button
							type="button"
							variant="ghost"
							size="sm"
							leftIcon={<X aria-hidden="true" className="size-4" />}
							onClick={() => setFile(null)}
						>
							Ganti foto
						</Button>
					</div>
				</div>
			) : (
				<label
					htmlFor="violation-ktm"
					className={`flex min-h-32 cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed bg-surface-subtle px-4 py-6 text-center transition-colors focus-within:ring-2 focus-within:ring-primary hover:bg-[var(--primary-tint)] ${
						error ? "border-danger bg-danger-tint/30" : "border-border-control"
					}`}
				>
					<span className="flex size-11 items-center justify-center rounded-full bg-[var(--primary-tint)] text-[var(--primary-text)]">
						<ImagePlus aria-hidden="true" className="size-5" />
					</span>
					<span className="text-foreground text-subtitle">
						Ambil atau pilih foto KTM
					</span>
					<span className="font-normal text-caption text-muted-foreground">
						JPG, PNG, atau WEBP · maksimal 10 MiB · disimpan privat
					</span>
				</label>
			)}
			<input
				key={file?.name ?? "empty"}
				id="violation-ktm"
				type="file"
				accept="image/jpeg,image/png,image/webp"
				className="sr-only"
				onChange={(event) => {
					clearError();
					setFile(event.target.files?.[0] ?? null);
				}}
			/>
			<FieldWarning message={error} />
		</div>
	);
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
	errors,
	clearError,
}: {
	file: File | null;
	setFile: (file: File | null) => void;
	isSr: boolean;
	buildings?: Array<{ id: string; name: string }>;
	buildingId: string;
	setBuildingId: (id: string) => void;
	assignedBuildingName: string;
	maxDate: string;
	errors: FormErrors;
	clearError: (field: FormFieldKey) => void;
}) {
	return (
		<>
			{isSr ? (
				<div className="space-y-2">
					<p className="text-foreground text-label">Gedung asrama pelapor</p>
					<div className="flex flex-col gap-2 rounded-xl border border-border bg-surface-subtle px-3.5 py-2.5 text-body sm:flex-row sm:items-center sm:justify-between">
						<div className="flex min-w-0 items-center gap-2.5">
							<Building2
								aria-hidden="true"
								className="size-4 shrink-0 text-primary"
							/>
							<span className="truncate font-semibold text-foreground">
								{assignedBuildingName}
							</span>
						</div>
						<span className="w-fit whitespace-nowrap rounded-full bg-primary-tint px-2.5 py-0.5 text-caption text-link">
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
							aria-invalid={Boolean(errors.buildingId) || undefined}
							value={buildingId}
							onChange={(event) => {
								clearError("buildingId");
								setBuildingId(event.target.value);
							}}
						>
							<option value="">Pilih gedung</option>
							{buildings.map((building) => (
								<option key={building.id} value={building.id}>
									{building.name}
								</option>
							))}
						</Select>
						<FieldWarning message={errors.buildingId} />
					</div>
				)
			)}
			<div className="grid gap-4 sm:grid-cols-2">
				<div className="space-y-2">
					<Label htmlFor="student-name">Nama mahasiswa</Label>
					<Input
						id="student-name"
						name="studentName"
						aria-invalid={Boolean(errors.studentName) || undefined}
						maxLength={200}
						onChange={() => clearError("studentName")}
					/>
					<FieldWarning message={errors.studentName} />
				</div>
				<div className="space-y-2">
					<Label htmlFor="student-nim">NIM mahasiswa</Label>
					<Input
						id="student-nim"
						name="studentNim"
						aria-invalid={Boolean(errors.studentNim) || undefined}
						maxLength={40}
						onChange={() => clearError("studentNim")}
					/>
					<FieldWarning message={errors.studentNim} />
				</div>
				<div className="space-y-2">
					<Label htmlFor="violation-type">Jenis pelanggaran</Label>
					<Select
						id="violation-type"
						name="violationType"
						aria-invalid={Boolean(errors.violationType) || undefined}
						defaultValue=""
						onChange={() => clearError("violationType")}
					>
						<option value="" disabled>
							Pilih jenis pelanggaran
						</option>
						{VIOLATION_TYPES.map((type) => (
							<option key={type} value={type}>
								{VIOLATION_TYPE_LABELS[type]}
							</option>
						))}
					</Select>
					<FieldWarning message={errors.violationType} />
				</div>
				<div className="space-y-2">
					<Label htmlFor="incident-date">Tanggal kejadian</Label>
					<Input
						id="incident-date"
						name="incidentDate"
						type="date"
						aria-invalid={Boolean(errors.incidentDate) || undefined}
						max={maxDate || undefined}
						onChange={() => clearError("incidentDate")}
					/>
					<FieldWarning message={errors.incidentDate} />
				</div>
			</div>
			<div className="space-y-2">
				<Label htmlFor="violation-description">Kronologi kejadian</Label>
				<Textarea
					id="violation-description"
					name="description"
					aria-invalid={Boolean(errors.description) || undefined}
					maxLength={5000}
					rows={5}
					onChange={() => clearError("description")}
				/>
				<FieldWarning message={errors.description} />
			</div>
			<EvidenceField
				file={file}
				setFile={setFile}
				error={errors.ktm}
				clearError={() => clearError("ktm")}
			/>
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
	const [errors, setErrors] = useState<FormErrors>({});
	const clearError = (field: FormFieldKey) => {
		setErrors((prev) => {
			if (!prev[field]) return prev;
			const next = { ...prev };
			delete next[field];
			return next;
		});
	};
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
		try {
			checkKtmFile(file, true);
			const payload = JSON.stringify({
				studentName: draft.studentName,
				studentNim: draft.studentNim,
				violationType: draft.violationType,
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
				violationType: draft.violationType,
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
			toast.error(
				failure instanceof ImageUploadError ||
					(failure instanceof Error &&
						failure.message === "Pilih gedung asrama.")
					? failure.message
					: violationError(failure),
			);
			setBusy(false);
		}
	}

	return (
		<Page
			title="Catat pelanggaran"
			subtitle="Lengkapi kejadian dan lampirkan foto KTM sebagai bukti"
			back="/violations"
		>
			<div className="w-full max-w-2xl">
				{buildings.isError ? (
					<ListMessage
						alert
						tone="danger"
						icon={<ShieldAlert aria-hidden="true" />}
						title="Pilihan gedung tidak dapat dimuat"
						description={violationError(buildings.error)}
						action={
							<Button
								variant="outline"
								onClick={() => void buildings.refetch()}
							>
								Coba lagi
							</Button>
						}
					/>
				) : buildings.isPending ? (
					<ListSkeleton rows={4} label="Memuat pilihan gedung…" />
				) : (
					<form
						noValidate
						className="space-y-5 rounded-xl bg-surface p-4 shadow-[var(--elevation-card)] sm:p-6"
						onSubmit={(event) => {
							event.preventDefault();
							if (busy) return;
							const data = new FormData(event.currentTarget);
							const studentName = String(data.get("studentName") ?? "").trim();
							const studentNim = String(data.get("studentNim") ?? "").trim();
							const violationType = String(data.get("violationType") ?? "");
							const incidentDate = String(data.get("incidentDate") ?? "");
							const description = String(data.get("description") ?? "").trim();

							const nextErrors: FormErrors = {};
							if (!effectiveBuildingId) {
								nextErrors.buildingId = "Pilih gedung asrama.";
							}
							if (!studentName) {
								nextErrors.studentName = "Nama mahasiswa wajib diisi.";
							}
							if (!studentNim) {
								nextErrors.studentNim = "NIM mahasiswa wajib diisi.";
							}
							if (!violationType) {
								nextErrors.violationType = "Pilih jenis pelanggaran.";
							}
							if (!incidentDate) {
								nextErrors.incidentDate = "Tanggal kejadian wajib diisi.";
							} else if (maxDate && incidentDate > maxDate) {
								nextErrors.incidentDate =
									"Tanggal kejadian tidak boleh di masa depan.";
							}
							if (!description) {
								nextErrors.description = "Kronologi kejadian wajib diisi.";
							}
							try {
								checkKtmFile(file, true);
							} catch (failure) {
								nextErrors.ktm =
									failure instanceof Error
										? failure.message
										: violationError(failure);
							}

							const firstErrorKey = (
								[
									"buildingId",
									"studentName",
									"studentNim",
									"violationType",
									"incidentDate",
									"description",
									"ktm",
								] as const
							).find((key) => Boolean(nextErrors[key]));

							if (firstErrorKey) {
								setErrors(nextErrors);
								const fieldIds: Record<FormFieldKey, string> = {
									buildingId: "violation-building-select",
									studentName: "student-name",
									studentNim: "student-nim",
									violationType: "violation-type",
									incidentDate: "incident-date",
									description: "violation-description",
									ktm: "violation-ktm",
								};
								const target = document.getElementById(fieldIds[firstErrorKey]);
								target?.scrollIntoView({ behavior: "smooth", block: "center" });
								target?.focus();
								toast.error(
									nextErrors[firstErrorKey] ??
										"Lengkapi data yang ditandai terlebih dahulu.",
								);
								return;
							}

							setErrors({});
							setConfirmDraft({
								studentName,
								studentNim,
								violationType: violationType as ViolationType,
								incidentDate,
								description,
								buildingId: effectiveBuildingId,
								buildingName: selectedBuildingName,
							});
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
							errors={errors}
							clearError={clearError}
						/>
						<div className="flex gap-2 border-border border-t pt-4 sm:justify-end">
							<Button
								type="button"
								variant="outline"
								className="flex-1 sm:flex-none"
								disabled={busy}
								onClick={() => router.back()}
							>
								Batal
							</Button>
							<Button
								type="submit"
								className="flex-[2] sm:flex-none"
								loading={busy}
							>
								{busy ? "Mengirim laporan…" : "Simpan laporan"}
							</Button>
						</div>
					</form>
				)}
			</div>

			<BottomSheet
				open={Boolean(confirmDraft)}
				onOpenChange={(open) => {
					if (!open && !busy) setConfirmDraft(null);
				}}
				title="Konfirmasi gedung pelanggar"
				footer={
					<div className="flex gap-2">
						<Button
							type="button"
							variant="outline"
							size="md"
							className="min-w-0 flex-1 px-3"
							disabled={busy}
							onClick={() => setConfirmDraft(null)}
						>
							Periksa ulang
						</Button>
						<Button
							type="button"
							size="md"
							className="min-w-0 flex-1 px-3"
							loading={busy}
							onClick={() => {
								if (confirmDraft) void submitConfirmed(confirmDraft);
							}}
						>
							{busy ? "Menyimpan…" : "Ya, simpan"}
						</Button>
					</div>
				}
			>
				{confirmDraft && (
					<div className="space-y-3">
						<div className="flex items-start gap-3">
							<span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-warning-tint text-warning">
								<ShieldAlert aria-hidden="true" className="size-5" />
							</span>
							<p className="text-body text-muted-foreground">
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
						<p className="rounded-xl bg-surface-subtle p-3 font-normal text-caption text-muted-foreground">
							Gedung yang tercatat tidak dapat diubah setelah laporan disimpan.
							Pastikan gedung pelanggar sudah sesuai.
						</p>
					</div>
				)}
			</BottomSheet>
		</Page>
	);
}
