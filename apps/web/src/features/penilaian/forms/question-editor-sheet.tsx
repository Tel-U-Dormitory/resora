"use client";

import type {
	FormQuestionInput,
	FormQuestionKind,
} from "@resora/api/modules/penilaian/forms.contracts";
import { BottomSheet } from "@resora/ui/components/bottom-sheet";
import { Checkbox } from "@resora/ui/components/checkbox";
import { Input } from "@resora/ui/components/input";
import { Label } from "@resora/ui/components/label";
import { Select } from "@resora/ui/components/select";
import { Textarea } from "@resora/ui/components/textarea";
import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { FORM_QUESTION_KIND_LABELS } from "./forms-ui";

export function QuestionEditorSheet({
	open,
	onOpenChange,
	initial,
	onSave,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	initial?: FormQuestionInput | null;
	onSave: (question: FormQuestionInput) => void;
}) {
	const [kind, setKind] = useState<FormQuestionKind>(
		initial?.kind ?? "SCALE_5",
	);
	const [title, setTitle] = useState(initial?.title ?? "");
	const [description, setDescription] = useState(initial?.description ?? "");
	const [required, setRequired] = useState(initial?.required ?? true);
	const [options, setOptions] = useState<string[]>(
		initial?.options?.length ? initial.options : ["Opsi 1", "Opsi 2"],
	);
	const [error, setError] = useState("");

	const handleSubmit = (event: React.FormEvent) => {
		event.preventDefault();
		const cleanTitle = title.trim();
		if (!cleanTitle) {
			setError("Judul pertanyaan wajib diisi.");
			return;
		}
		let cleanOptions: string[] | null = null;
		if (kind === "CHOICE") {
			cleanOptions = options.map((o) => o.trim()).filter(Boolean);
			if (cleanOptions.length < 2) {
				setError("Pertanyaan pilihan membutuhkan minimal 2 opsi.");
				return;
			}
		}
		setError("");
		onSave({
			kind,
			title: cleanTitle,
			description: description.trim() ? description.trim() : null,
			required,
			options: cleanOptions,
		});
		onOpenChange(false);
	};

	return (
		<BottomSheet
			open={open}
			onOpenChange={onOpenChange}
			title={initial ? "Edit Pertanyaan" : "Tambah Pertanyaan"}
			footer={
				<>
					<Button
						type="button"
						variant="outline"
						onClick={() => onOpenChange(false)}
					>
						Batal
					</Button>
					<Button type="submit" form="question-editor-form">
						Simpan Pertanyaan
					</Button>
				</>
			}
		>
			<form
				id="question-editor-form"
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
					<Label htmlFor="q-kind">Jenis pertanyaan</Label>
					<Select
						id="q-kind"
						value={kind}
						onChange={(e) => setKind(e.target.value as FormQuestionKind)}
					>
						{(["SCALE_5", "CHOICE", "SHORT_TEXT", "PARAGRAPH"] as const).map(
							(k) => (
								<option key={k} value={k}>
									{FORM_QUESTION_KIND_LABELS[k]}
								</option>
							),
						)}
					</Select>
				</div>

				<div className="space-y-1.5">
					<Label htmlFor="q-title">Pertanyaan</Label>
					<Input
						id="q-title"
						value={title}
						onChange={(e) => setTitle(e.target.value)}
						placeholder="Tulis teks pertanyaan"
						maxLength={300}
						required
					/>
				</div>

				<div className="space-y-1.5">
					<Label htmlFor="q-desc">Keterangan tambahan (opsional)</Label>
					<Textarea
						id="q-desc"
						rows={2}
						value={description}
						onChange={(e) => setDescription(e.target.value)}
						placeholder="Panduan penilaian atau contoh"
						maxLength={500}
					/>
				</div>

				{kind === "CHOICE" && (
					<div className="space-y-2">
						<div className="flex items-center justify-between">
							<Label>Opsi pilihan (2–10)</Label>
							{options.length < 10 && (
								<button
									type="button"
									className="n-text-action"
									onClick={() =>
										setOptions((prev) => [...prev, `Opsi ${prev.length + 1}`])
									}
								>
									<Plus className="size-4" aria-hidden="true" />
									Tambah opsi
								</button>
							)}
						</div>
						<div className="space-y-2">
							{options.map((opt, idx) => (
								<div key={idx} className="flex items-center gap-2">
									<Input
										aria-label={`Opsi ${idx + 1}`}
										value={opt}
										maxLength={120}
										onChange={(e) =>
											setOptions((prev) =>
												prev.map((item, i) =>
													i === idx ? e.target.value : item,
												),
											)
										}
									/>
									{options.length > 2 && (
										<button
											type="button"
											className="n-icon-btn text-danger"
											aria-label={`Hapus opsi ${idx + 1}`}
											onClick={() =>
												setOptions((prev) => prev.filter((_, i) => i !== idx))
											}
										>
											<Trash2 className="size-4" aria-hidden="true" />
										</button>
									)}
								</div>
							))}
						</div>
					</div>
				)}

				<div className="flex min-h-11 items-center gap-2.5 rounded-xl border border-border bg-surface-subtle px-3 py-2 text-sm">
					<Checkbox
						id="q-required"
						checked={required}
						onCheckedChange={(checked) => setRequired(Boolean(checked))}
					/>
					<Label
						htmlFor="q-required"
						className="flex-1 cursor-pointer font-medium text-foreground"
					>
						Pertanyaan wajib dijawab
					</Label>
				</div>
			</form>
		</BottomSheet>
	);
}
