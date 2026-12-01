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
import { Label } from "@resora/ui/components/label";
import { Select } from "@resora/ui/components/select";
import { Textarea } from "@resora/ui/components/textarea";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { trpc } from "@/utils/trpc";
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
		existing?.linkedComponent ?? "NONE",
	);
	const [cycleNumber, setCycleNumber] = useState(existing?.cycleNumber ?? 1);
	const [opensLocal, setOpensLocal] = useState(
		existing ? toDatetimeLocalValue(existing.opensAt) : defaults.opensAt,
	);
	const [closesLocal, setClosesLocal] = useState(
		existing ? toDatetimeLocalValue(existing.closesAt) : defaults.closesAt,
	);
	const [error, setError] = useState("");

	const createMutation = useMutation({
		...trpc.penilaian.forms.create.mutationOptions(),
		onSuccess: (res) => {
			setError("");
			void queryClient.invalidateQueries();
			onOpenChange(false);
			onSaved(res.formId);
		},
		onError: (err) => setError(penilaianErrorMessage(err)),
	});

	const updateMutation = useMutation({
		...trpc.penilaian.forms.update.mutationOptions(),
		onSuccess: (res) => {
			setError("");
			void queryClient.invalidateQueries();
			onOpenChange(false);
			onSaved(res.formId);
		},
		onError: (err) => setError(penilaianErrorMessage(err)),
	});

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
			setError("Judul formulir wajib diisi.");
			return;
		}
		if (validationErrors.length > 0) {
			setError(validationErrors.join(" "));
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
					? "Formulir sudah dibuka. Hanya judul, deskripsi, dan waktu tutup yang dapat diubah."
					: "Atur audiens, cakupan target, dan komponen penilaian."
			}
			footer={
				<>
					<Button
						type="button"
						variant="outline"
						onClick={() => onOpenChange(false)}
						disabled={isPending}
					>
						Batal
					</Button>
					<Button
						type="submit"
						form="form-settings-editor"
						disabled={isPending || validationErrors.length > 0}
					>
						{isPending ? "Menyimpan…" : existing ? "Simpan" : "Buat Formulir"}
					</Button>
				</>
			}
		>
			<form
				id="form-settings-editor"
				onSubmit={handleSubmit}
				className="space-y-3.5"
			>
				{error && (
					<p
						role="alert"
						className="rounded-xl border border-border bg-[var(--danger-tint)] px-3.5 py-2.5 font-medium text-danger text-xs"
					>
						{error}
					</p>
				)}

				<div className="space-y-1.5">
					<Label htmlFor="form-title">Judul formulir</Label>
					<Input
						id="form-title"
						value={title}
						onChange={(e) => setTitle(e.target.value)}
						placeholder="Contoh: Penilaian Sesama SR Triwulan 1"
						maxLength={160}
						required
					/>
				</div>

				<div className="space-y-1.5">
					<Label htmlFor="form-desc">Deskripsi (opsional)</Label>
					<Textarea
						id="form-desc"
						rows={2}
						value={description}
						onChange={(e) => setDescription(e.target.value)}
						placeholder="Petunjuk singkat untuk responden"
						maxLength={1000}
					/>
				</div>

				<div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
					<div className="space-y-1.5">
						<Label htmlFor="form-audience">Audiens</Label>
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
					</div>

					<div className="space-y-1.5">
						<Label htmlFor="form-role">Peran responden</Label>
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
					</div>
				</div>

				<div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
					<div className="space-y-1.5">
						<Label htmlFor="form-scope">Cakupan target SR</Label>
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
									(val) => !(audience === "EXTERNAL" && val === "DEPARTMENT"),
								)
								.map((val) => (
									<option key={val} value={val}>
										{FORM_SCOPE_LABELS[val]}
									</option>
								))}
						</Select>
					</div>

					<div className="space-y-1.5">
						<Label htmlFor="form-cycle">Siklus ke-</Label>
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
					</div>
				</div>

				<div className="space-y-1.5">
					<Label htmlFor="form-component">Tautan komponen penilaian</Label>
					<Select
						id="form-component"
						value={linkedComponent}
						disabled={isPublished}
						onChange={(e) =>
							handleComponentChange(e.target.value as FormLinkedComponent)
						}
					>
						{(["NONE", "SR_MABA", "EXTERNAL_ASUS_DITMAWA"] as const).map(
							(val) => (
								<option key={val} value={val}>
									{FORM_COMPONENT_LABELS[val]}
								</option>
							),
						)}
					</Select>
				</div>

				<div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
					<div className="space-y-1.5">
						<Label htmlFor="form-opens">Waktu buka</Label>
						<Input
							id="form-opens"
							type="datetime-local"
							disabled={isPublished}
							value={opensLocal}
							onChange={(e) => setOpensLocal(e.target.value)}
							required
						/>
					</div>
					<div className="space-y-1.5">
						<Label htmlFor="form-closes">Waktu tutup</Label>
						<Input
							id="form-closes"
							type="datetime-local"
							value={closesLocal}
							onChange={(e) => setClosesLocal(e.target.value)}
							required
						/>
					</div>
				</div>

				{validationErrors.length > 0 && (
					<div
						role="status"
						className="rounded-xl border border-border bg-[var(--warning-tint)] px-3.5 py-2.5 text-warning text-xs"
					>
						{validationErrors.map((msg) => (
							<p key={msg}>{msg}</p>
						))}
					</div>
				)}
			</form>
		</BottomSheet>
	);
}
