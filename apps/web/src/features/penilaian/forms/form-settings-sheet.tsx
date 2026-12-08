"use client";

import {
	type FormAudience,
	type FormLinkedComponent,
	type FormRespondentRole,
	type FormTargetScope,
	formSettingsErrors,
} from "@resora/api/modules/penilaian/forms.contracts";
import { BottomSheet } from "@resora/ui/components/bottom-sheet";
import { Input } from "@resora/ui/components/input";
import { Select } from "@resora/ui/components/select";
import { Textarea } from "@resora/ui/components/textarea";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ChevronDown, ChevronUp } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { trpc } from "@/utils/trpc";
import { FieldGroup, PenilaianCallout } from "../penilaian-shared";
import { penilaianErrorMessage } from "../penilaian-ui";
import {
	FORM_AUDIENCE_LABELS,
	FORM_COMPONENT_LABELS,
	FORM_ROLE_LABELS,
	FORM_SCOPE_LABELS,
	type FormStatusValue,
	fromDatetimeLocalValue,
	toDatetimeLocalValue,
} from "./forms-ui";

export type EditableFormValues = {
	id: string;
	title: string;
	description: string | null;
	audience: FormAudience;
	respondentRole: FormRespondentRole;
	targetScope: FormTargetScope;
	linkedComponent: FormLinkedComponent;
	cycleNumber: number;
	status: FormStatusValue;
	opensAt: string;
	closesAt: string;
};

type FormPresetId =
	| "SR_BUILDING"
	| "MABA_BUILDING"
	| "EXTERNAL_ASUS"
	| "CUSTOM";

const FORM_PRESETS: Array<{
	id: FormPresetId;
	label: string;
	hint: string;
	config?: {
		audience: FormAudience;
		respondentRole: FormRespondentRole;
		targetScope: FormTargetScope;
		linkedComponent: FormLinkedComponent;
	};
}> = [
	{
		id: "SR_BUILDING",
		label: "Sesama SR Segedung (50%)",
		hint: "SR login menilai rekan segedung · masuk komponen GForm 50%",
		config: {
			audience: "SR",
			respondentRole: "SR",
			targetScope: "BUILDING",
			linkedComponent: "SR_MABA",
		},
	},
	{
		id: "MABA_BUILDING",
		label: "Maba ke SR Segedung (50%)",
		hint: "Tautan publik untuk Maba · masuk komponen GForm 50%",
		config: {
			audience: "EXTERNAL",
			respondentRole: "MABA",
			targetScope: "BUILDING",
			linkedComponent: "SR_MABA",
		},
	},
	{
		id: "EXTERNAL_ASUS",
		label: "Eksternal ASUS / Ditmawa",
		hint: "Tautan publik 10 soal · tampil terpisah dari total KPI",
		config: {
			audience: "EXTERNAL",
			respondentRole: "ASUS",
			targetScope: "ALL",
			linkedComponent: "EXTERNAL_ASUS_DITMAWA",
		},
	},
	{
		id: "CUSTOM",
		label: "Formulir Kustom",
		hint: "Atur audiens, cakupan, dan tautan komponen secara manual",
	},
];

function defaultWindow() {
	const now = new Date();
	now.setMinutes(0, 0, 0);
	const close = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
	return {
		opensAt: toDatetimeLocalValue(now),
		closesAt: toDatetimeLocalValue(close),
	};
}

export function FormSettingsSheet({
	open,
	onOpenChange,
	evaluationPeriodId,
	existing,
	onSaved,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	evaluationPeriodId: string;
	existing?: EditableFormValues | null;
	onSaved: (formId: string) => void;
}) {
	const queryClient = useQueryClient();
	const defaults = defaultWindow();
	const isPublished = existing?.status === "PUBLISHED";

	const [preset, setPreset] = useState<FormPresetId>(
		existing ? "CUSTOM" : "SR_BUILDING",
	);
	const [showAdvanced, setShowAdvanced] = useState(Boolean(existing));

	const [title, setTitle] = useState(existing?.title ?? "");
	const [description, setDescription] = useState(existing?.description ?? "");
	const [audience, setAudience] = useState<FormAudience>(
		existing?.audience ?? "SR",
	);
	const [respondentRole, setRespondentRole] = useState<FormRespondentRole>(
		existing?.respondentRole ?? "SR",
	);
	const [targetScope, setTargetScope] = useState<FormTargetScope>(
		existing?.targetScope ?? "BUILDING",
	);
	const [linkedComponent, setLinkedComponent] = useState<FormLinkedComponent>(
		existing?.linkedComponent ?? "SR_MABA",
	);
	const [cycleNumber, setCycleNumber] = useState(existing?.cycleNumber ?? 1);
	const [opensLocal, setOpensLocal] = useState(
		existing ? toDatetimeLocalValue(existing.opensAt) : defaults.opensAt,
	);
	const [closesLocal, setClosesLocal] = useState(
		existing ? toDatetimeLocalValue(existing.closesAt) : defaults.closesAt,
	);

	const createMutation = useMutation({
		...trpc.penilaian.forms.create.mutationOptions(),
		onSuccess: (res) => {
			void queryClient.invalidateQueries({
				queryKey: trpc.penilaian.pathKey(),
			});
			onOpenChange(false);
			onSaved(res.formId);
		},
		onError: (err) => toast.error(penilaianErrorMessage(err)),
	});

	const updateMutation = useMutation({
		...trpc.penilaian.forms.update.mutationOptions(),
		onSuccess: (res) => {
			void queryClient.invalidateQueries({
				queryKey: trpc.penilaian.pathKey(),
			});
			onOpenChange(false);
			onSaved(res.formId);
		},
		onError: (err) => toast.error(penilaianErrorMessage(err)),
	});

	const applyPreset = (id: FormPresetId) => {
		setPreset(id);
		const picked = FORM_PRESETS.find((p) => p.id === id);
		if (picked?.config) {
			setAudience(picked.config.audience);
			setRespondentRole(picked.config.respondentRole);
			setTargetScope(picked.config.targetScope);
			setLinkedComponent(picked.config.linkedComponent);
			setShowAdvanced(false);
		} else {
			setShowAdvanced(true);
		}
	};

	const handleAudienceChange = (next: FormAudience) => {
		setAudience(next);
		if (next === "SR") {
			setRespondentRole("SR");
			if (linkedComponent === "EXTERNAL_ASUS_DITMAWA") {
				setLinkedComponent("NONE");
			}
		} else {
			setRespondentRole("MABA");
			if (targetScope === "DEPARTMENT") setTargetScope("BUILDING");
			if (linkedComponent === "EXTERNAL_ASUS_DITMAWA") {
				setLinkedComponent("NONE");
			}
		}
	};

	const handleRoleChange = (next: FormRespondentRole) => {
		setRespondentRole(next);
		if (linkedComponent === "SR_MABA" && next !== "SR" && next !== "MABA") {
			setLinkedComponent("NONE");
		}
		if (
			linkedComponent === "EXTERNAL_ASUS_DITMAWA" &&
			next !== "ASUS" &&
			next !== "DITMAWA"
		) {
			setLinkedComponent("NONE");
		}
	};

	const handleComponentChange = (next: FormLinkedComponent) => {
		setLinkedComponent(next);
		if (next === "SR_MABA") {
			setTargetScope("BUILDING");
			if (respondentRole !== "SR" && respondentRole !== "MABA") {
				setRespondentRole(audience === "SR" ? "SR" : "MABA");
			}
		} else if (next === "EXTERNAL_ASUS_DITMAWA") {
			setAudience("EXTERNAL");
			if (respondentRole !== "ASUS" && respondentRole !== "DITMAWA") {
				setRespondentRole("ASUS");
			}
			if (targetScope === "DEPARTMENT") setTargetScope("BUILDING");
		}
	};

	const opensIso =
		isPublished && existing
			? existing.opensAt
			: fromDatetimeLocalValue(opensLocal);
	const closesIso = fromDatetimeLocalValue(closesLocal);

	const validationErrors = formSettingsErrors({
		audience,
		respondentRole,
		targetScope,
		linkedComponent,
		opensAt: opensIso,
		closesAt: closesIso,
	});

	const isPending = createMutation.isPending || updateMutation.isPending;

	const handleSubmit = (event: React.FormEvent) => {
		event.preventDefault();
		if (!title.trim()) {
			toast.error("Judul formulir wajib diisi.");
			return;
		}
		if (validationErrors.length > 0) {
			toast.error(validationErrors.join(" "));
			return;
		}
		const payload = {
			title: title.trim(),
			description: description.trim() ? description.trim() : null,
			audience,
			respondentRole,
			targetScope,
			linkedComponent,
			cycleNumber,
			opensAt: opensIso,
			closesAt: closesIso,
		};
		if (existing) {
			updateMutation.mutate({ formId: existing.id, ...payload });
		} else {
			createMutation.mutate({ evaluationPeriodId, ...payload });
		}
	};

	return (
		<BottomSheet
			open={open}
			onOpenChange={onOpenChange}
			title={existing ? "Edit Info Formulir" : "Buat Formulir Penilaian"}
			description={
				isPublished
					? "Formulir sudah dibuka. Hanya judul, deskripsi, dan waktu ditutup yang dapat diubah."
					: "Pilih jenis formulir agar aturan komponen terisi otomatis."
			}
			footer={
				<div className="grid grid-cols-2 gap-2">
					<Button
						type="button"
						variant="outline"
						size="lg"
						onClick={() => onOpenChange(false)}
						disabled={isPending}
					>
						Batal
					</Button>
					<Button
						type="submit"
						form="form-settings-editor"
						size="lg"
						loading={isPending}
						disabled={isPending || validationErrors.length > 0}
					>
						{existing ? "Simpan" : "Buat Formulir"}
					</Button>
				</div>
			}
		>
			<form
				id="form-settings-editor"
				onSubmit={handleSubmit}
				className="space-y-4"
			>
				{!existing && (
					<div className="space-y-2">
						<p className="text-foreground text-label">1. Jenis Formulir</p>
						<div className="grid gap-2">
							{FORM_PRESETS.map((item) => {
								const active = preset === item.id;
								return (
									<button
										key={item.id}
										type="button"
										aria-pressed={active}
										onClick={() => applyPreset(item.id)}
										className={cn(
											"flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-colors",
											active
												? "border-primary bg-primary-tint text-primary-text"
												: "border-border bg-surface-subtle text-foreground hover:border-border-control hover:bg-surface",
										)}
									>
										<div className="min-w-0">
											<p className="text-label">{item.label}</p>
											<p className="font-normal text-caption opacity-80">
												{item.hint}
											</p>
										</div>
										<span
											className={cn(
												"size-4 shrink-0 rounded-full border-2",
												active
													? "border-primary bg-primary"
													: "border-border-control",
											)}
											aria-hidden="true"
										/>
									</button>
								);
							})}
						</div>
					</div>
				)}

				<FieldGroup htmlFor="form-title" label="Judul Formulir">
					<Input
						id="form-title"
						value={title}
						onChange={(e) => setTitle(e.target.value)}
						placeholder="Contoh: Penilaian Rekan Segedung Triwulan 1"
						maxLength={160}
						required
					/>
				</FieldGroup>

				<FieldGroup htmlFor="form-desc" label="Petunjuk Singkat (Opsional)">
					<Textarea
						id="form-desc"
						rows={2}
						value={description}
						onChange={(e) => setDescription(e.target.value)}
						placeholder="Instruksi singkat untuk responden sebelum mengisi"
						maxLength={1000}
					/>
				</FieldGroup>

				<div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
					<FieldGroup htmlFor="form-cycle" label="Siklus / Triwulan">
						<Input
							id="form-cycle"
							type="number"
							min={1}
							max={12}
							disabled={isPublished}
							value={cycleNumber}
							onChange={(e) =>
								setCycleNumber(
									Math.max(1, Math.min(12, Number(e.target.value) || 1)),
								)
							}
						/>
					</FieldGroup>

					<FieldGroup htmlFor="form-opens" label="Waktu Dibuka">
						<Input
							id="form-opens"
							aria-label="Waktu dibuka formulir"
							type="datetime-local"
							disabled={isPublished}
							value={opensLocal}
							onChange={(e) => setOpensLocal(e.target.value)}
							required
						/>
					</FieldGroup>

					<FieldGroup htmlFor="form-closes" label="Waktu Ditutup">
						<Input
							id="form-closes"
							aria-label="Waktu ditutup formulir"
							type="datetime-local"
							value={closesLocal}
							onChange={(e) => setClosesLocal(e.target.value)}
							required
						/>
					</FieldGroup>
				</div>

				{/* Advanced configuration: collapsed by default when using a preset */}
				<div className="space-y-3 rounded-xl bg-surface-subtle p-3.5">
					<button
						type="button"
						className="flex w-full items-center justify-between gap-2 text-left text-foreground text-label"
						onClick={() => setShowAdvanced((v) => !v)}
					>
						<span>
							Pengaturan Lanjutan ({FORM_ROLE_LABELS[respondentRole]} ·{" "}
							{FORM_SCOPE_LABELS[targetScope]})
						</span>
						{showAdvanced ? (
							<ChevronUp className="size-4 text-text-secondary" />
						) : (
							<ChevronDown className="size-4 text-text-secondary" />
						)}
					</button>

					{showAdvanced && (
						<div className="space-y-3 border-border border-t pt-3">
							<div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
								<FieldGroup htmlFor="form-audience" label="Audiens">
									<Select
										id="form-audience"
										value={audience}
										disabled={isPublished}
										onChange={(e) =>
											handleAudienceChange(e.target.value as FormAudience)
										}
									>
										{(["SR", "EXTERNAL"] as const).map((val) => (
											<option key={val} value={val}>
												{FORM_AUDIENCE_LABELS[val]}
											</option>
										))}
									</Select>
								</FieldGroup>

								<FieldGroup htmlFor="form-role" label="Peran Responden">
									<Select
										id="form-role"
										value={respondentRole}
										disabled={isPublished || audience === "SR"}
										onChange={(e) =>
											handleRoleChange(e.target.value as FormRespondentRole)
										}
									>
										{audience === "SR" ? (
											<option value="SR">{FORM_ROLE_LABELS.SR}</option>
										) : (
											(["MABA", "ASUS", "DITMAWA"] as const).map((val) => (
												<option key={val} value={val}>
													{FORM_ROLE_LABELS[val]}
												</option>
											))
										)}
									</Select>
								</FieldGroup>
							</div>

							<div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
								<FieldGroup htmlFor="form-scope" label="Cakupan Target SR">
									<Select
										id="form-scope"
										value={targetScope}
										disabled={isPublished}
										onChange={(e) =>
											setTargetScope(e.target.value as FormTargetScope)
										}
									>
										{(["BUILDING", "DEPARTMENT", "ALL"] as const)
											.filter(
												(val) =>
													!(audience === "EXTERNAL" && val === "DEPARTMENT"),
											)
											.map((val) => (
												<option key={val} value={val}>
													{FORM_SCOPE_LABELS[val]}
												</option>
											))}
									</Select>
								</FieldGroup>

								<FieldGroup
									htmlFor="form-component"
									label="Tautan Komponen"
									tip="Menentukan apakah skor formulir otomatis masuk ke komponen GForm 50%, Evaluasi Eksternal, atau rekap formulir saja."
								>
									<Select
										id="form-component"
										value={linkedComponent}
										disabled={isPublished}
										onChange={(e) =>
											handleComponentChange(
												e.target.value as FormLinkedComponent,
											)
										}
									>
										{(
											["NONE", "SR_MABA", "EXTERNAL_ASUS_DITMAWA"] as const
										).map((val) => (
											<option key={val} value={val}>
												{FORM_COMPONENT_LABELS[val]}
											</option>
										))}
									</Select>
								</FieldGroup>
							</div>
						</div>
					)}
				</div>

				{validationErrors.length > 0 && (
					<PenilaianCallout tone="warning">
						{validationErrors.map((msg) => (
							<p key={msg}>{msg}</p>
						))}
					</PenilaianCallout>
				)}
			</form>
		</BottomSheet>
	);
}
