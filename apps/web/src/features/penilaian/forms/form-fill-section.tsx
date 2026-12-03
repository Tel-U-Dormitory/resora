"use client";

import {
	checkAnswers,
	type FormQuestionKind,
	PARAGRAPH_MAX,
	SHORT_TEXT_MAX,
	scaleLabels,
} from "@resora/api/modules/penilaian/forms.contracts";
import { Input } from "@resora/ui/components/input";
import { Textarea } from "@resora/ui/components/textarea";
import { CheckCircle2 } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { countAnsweredQuestions } from "./forms-ui";

export type RenderableFormQuestion = {
	id: string;
	kind: FormQuestionKind;
	title: string;
	description: string | null;
	required: boolean;
	options: string[] | null;
};

export function FormFillSection({
	targetName,
	targetMeta,
	formTitle,
	formDescription,
	questions,
	answers,
	onChangeAnswers,
	onSubmit,
	isSubmitting = false,
	serverError = "",
	previewMode = false,
	submitLabel = "Kirim Penilaian",
}: {
	targetName: string;
	targetMeta?: string;
	formTitle?: string;
	formDescription?: string | null;
	questions: RenderableFormQuestion[];
	answers: Record<string, number | string>;
	onChangeAnswers: (next: Record<string, number | string>) => void;
	onSubmit?: () => void;
	isSubmitting?: boolean;
	serverError?: string;
	previewMode?: boolean;
	submitLabel?: string;
}) {
	const containerRef = useRef<HTMLFormElement>(null);
	const [missingIds, setMissingIds] = useState<string[]>([]);
	const [validationMessage, setValidationMessage] = useState("");
	const [previewSuccess, setPreviewSuccess] = useState("");

	const answeredCount = countAnsweredQuestions(questions, answers);

	const setAnswer = (questionId: string, value: number | string) => {
		const next = { ...answers };
		if (value === "") {
			delete next[questionId];
		} else {
			next[questionId] = value;
		}
		onChangeAnswers(next);
		if (missingIds.includes(questionId)) {
			const remaining = missingIds.filter((id) => id !== questionId);
			setMissingIds(remaining);
			if (remaining.length === 0) setValidationMessage("");
		}
		if (previewSuccess) setPreviewSuccess("");
	};

	const handleSubmit = (event: React.FormEvent) => {
		event.preventDefault();
		const check = checkAnswers(questions, answers);
		if (check.missing.length > 0) {
			setMissingIds(check.missing);
			setValidationMessage(
				`Lengkapi ${check.missing.length} pertanyaan wajib sebelum mengirim.`,
			);
			const firstMissing = containerRef.current?.querySelector<HTMLElement>(
				`[data-question-id="${check.missing[0]}"]`,
			);
			firstMissing?.scrollIntoView({ behavior: "smooth", block: "center" });
			return;
		}
		setMissingIds([]);
		setValidationMessage("");
		if (previewMode) {
			setPreviewSuccess(
				"Simulasi pratinjau valid — jawaban tidak dikirim ke server.",
			);
			return;
		}
		onSubmit?.();
	};

	return (
		<form
			ref={containerRef}
			onSubmit={handleSubmit}
			noValidate
			className="space-y-3 pb-24"
		>
			<div className="rounded-2xl border border-border bg-surface p-4">
				<p className="font-semibold text-[11px] text-text-secondary uppercase tracking-wider">
					SR yang dinilai
				</p>
				<h2 className="mt-0.5 font-bold text-base text-foreground">
					{targetName}
				</h2>
				{targetMeta && (
					<p className="mt-0.5 text-text-secondary text-xs">{targetMeta}</p>
				)}
				{formTitle && (
					<p className="mt-2 border-border border-t pt-2 font-medium text-foreground text-xs">
						{formTitle}
					</p>
				)}
				{formDescription && (
					<p className="mt-1 whitespace-pre-line text-text-secondary text-xs">
						{formDescription}
					</p>
				)}
			</div>

			{serverError && (
				<p
					role="alert"
					className="rounded-xl border border-border bg-[var(--danger-tint)] px-4 py-3 font-medium text-danger text-sm"
				>
					{serverError}
				</p>
			)}

			{validationMessage && (
				<p
					role="alert"
					className="rounded-xl border border-border bg-[var(--danger-tint)] px-4 py-3 font-medium text-danger text-sm"
				>
					{validationMessage}
				</p>
			)}

			{previewSuccess && (
				<p
					role="status"
					className="flex items-center gap-2 rounded-xl border border-border bg-[var(--success-tint)] px-4 py-3 font-medium text-sm text-success"
				>
					<CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
					<span>{previewSuccess}</span>
				</p>
			)}

			{questions.map((question, index) => {
				const isMissing = missingIds.includes(question.id);
				const current = answers[question.id];
				return (
					<section
						key={question.id}
						data-question-id={question.id}
						aria-invalid={isMissing || undefined}
						className={cn(
							"rounded-2xl border bg-surface p-4 transition-colors",
							isMissing
								? "border-danger ring-2 ring-danger/20"
								: "border-border",
						)}
					>
						<div className="flex items-start justify-between gap-2">
							<h3 className="font-semibold text-foreground text-sm leading-snug">
								<span className="mr-1.5 text-text-secondary">{index + 1}.</span>
								{question.title}
								{question.required && (
									<>
										<span className="ml-1 text-danger" aria-hidden="true">
											*
										</span>
										<span className="sr-only"> (wajib)</span>
									</>
								)}
							</h3>
						</div>
						{question.description && (
							<p className="mt-1 whitespace-pre-line text-text-secondary text-xs">
								{question.description}
							</p>
						)}

						<div className="mt-3">
							{question.kind === "SCALE_5" && (
								<fieldset className="space-y-2 border-0 p-0">
									<legend className="sr-only">{question.title}</legend>
									<div className="flex items-center justify-between gap-2">
										{[1, 2, 3, 4, 5].map((score) => {
											const active = current === score;
											return (
												<button
													key={score}
													type="button"
													aria-pressed={active}
													aria-label={`${score} - ${scaleLabels[score - 1]}`}
													onClick={() => setAnswer(question.id, score)}
													className={cn(
														"inline-flex size-11 items-center justify-center rounded-full border font-bold text-sm transition-all sm:size-12",
														active
															? "border-primary bg-primary text-primary-foreground shadow-sm"
															: "border-border bg-surface-subtle text-foreground hover:border-primary/50",
													)}
												>
													{score}
												</button>
											);
										})}
									</div>
									<div className="flex items-center justify-between text-[11px] text-text-secondary">
										<span>1 · {scaleLabels[0]}</span>
										<span>5 · {scaleLabels[4]}</span>
									</div>
								</fieldset>
							)}

							{question.kind === "CHOICE" && (
								<fieldset className="space-y-2 border-0 p-0">
									<legend className="sr-only">{question.title}</legend>
									{(question.options ?? []).map((option, optIdx) => {
										const active = current === optIdx;
										return (
											<button
												key={`${question.id}-${optIdx}`}
												type="button"
												aria-pressed={active}
												onClick={() => setAnswer(question.id, optIdx)}
												className={cn(
													"flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left text-sm transition-colors",
													active
														? "border-primary bg-[var(--primary-tint)] font-semibold text-[var(--primary-text)]"
														: "border-border bg-surface-subtle text-foreground hover:bg-surface-hover",
												)}
											>
												<span>{option}</span>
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
								</fieldset>
							)}

							{question.kind === "SHORT_TEXT" && (
								<div className="space-y-1">
									<Input
										aria-label={question.title}
										value={typeof current === "string" ? current : ""}
										maxLength={SHORT_TEXT_MAX}
										placeholder="Tulis jawaban singkat…"
										onChange={(e) => setAnswer(question.id, e.target.value)}
									/>
									<p className="text-right text-[11px] text-text-secondary tabular-nums">
										{typeof current === "string" ? current.length : 0}/
										{SHORT_TEXT_MAX}
									</p>
								</div>
							)}

							{question.kind === "PARAGRAPH" && (
								<div className="space-y-1">
									<Textarea
										aria-label={question.title}
										rows={3}
										value={typeof current === "string" ? current : ""}
										maxLength={PARAGRAPH_MAX}
										placeholder="Tulis komentar atau masukan…"
										onChange={(e) => setAnswer(question.id, e.target.value)}
									/>
									<p className="text-right text-[11px] text-text-secondary tabular-nums">
										{typeof current === "string" ? current.length : 0}/
										{PARAGRAPH_MAX}
									</p>
								</div>
							)}
						</div>

						{isMissing && (
							<p className="mt-2 font-medium text-danger text-xs">
								Pertanyaan ini wajib diisi.
							</p>
						)}
					</section>
				);
			})}

			<div
				className="sticky bottom-3 z-20 rounded-2xl border border-border bg-surface/95 p-3 shadow-lg backdrop-blur"
				data-slot="form-submit-bar"
			>
				<div className="flex items-center justify-between gap-3">
					<div className="min-w-0">
						<p className="font-semibold text-foreground text-sm tabular-nums">
							{answeredCount}/{questions.length} terjawab
						</p>
						<p className="text-text-secondary text-xs">
							{questions.filter((q) => q.required).length} pertanyaan wajib
						</p>
					</div>
					<Button
						type="submit"
						disabled={isSubmitting || questions.length === 0}
						className="min-h-11 px-5"
					>
						{isSubmitting ? "Mengirim…" : submitLabel}
					</Button>
				</div>
				<div
					aria-hidden="true"
					className="mt-2.5 h-1 overflow-hidden rounded-full bg-[var(--chart-track)]"
				>
					<div
						className="h-full rounded-full bg-primary transition-[width]"
						style={{
							width: `${questions.length ? Math.round((answeredCount / questions.length) * 100) : 0}%`,
						}}
					/>
				</div>
			</div>
		</form>
	);
}
