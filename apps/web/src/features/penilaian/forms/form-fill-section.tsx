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
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { PenilaianCallout, PenilaianSurface } from "../penilaian-shared";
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
	previewMode?: boolean;
	submitLabel?: string;
}) {
	const containerRef = useRef<HTMLFormElement>(null);
	const [missingIds, setMissingIds] = useState<string[]>([]);
	const [validationMessage, setValidationMessage] = useState("");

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
			toast.success(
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
			className="space-y-4 pb-24"
		>
			<PenilaianSurface className="space-y-1.5">
				<p className="text-caption text-text-secondary uppercase tracking-wider">
					SR yang dinilai
				</p>
				<h2 className="text-foreground text-title">{targetName}</h2>
				{targetMeta && (
					<p className="font-normal text-caption text-text-secondary">
						{targetMeta}
					</p>
				)}
				{formTitle && (
					<p className="mt-2 border-border border-t pt-2.5 text-foreground text-label">
						{formTitle}
					</p>
				)}
				{formDescription && (
					<p className="whitespace-pre-line font-normal text-caption text-text-secondary">
						{formDescription}
					</p>
				)}
			</PenilaianSurface>

			{validationMessage && (
				<PenilaianCallout tone="danger" alert>
					{validationMessage}
				</PenilaianCallout>
			)}

			<div className="space-y-3">
				{questions.map((question, index) => {
					const isMissing = missingIds.includes(question.id);
					const current = answers[question.id];
					return (
						<section
							key={question.id}
							data-question-id={question.id}
							aria-invalid={isMissing || undefined}
							className={cn(
								"space-y-3 rounded-2xl bg-surface p-4 shadow-[var(--elevation-card)] transition-shadow sm:p-5",
								isMissing && "ring-2 ring-danger/40",
							)}
						>
							<div className="space-y-1">
								<h3 className="text-foreground text-subtitle">
									<span className="mr-1.5 text-text-secondary tabular-nums">
										{index + 1}.
									</span>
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
								{question.description && (
									<p className="whitespace-pre-line font-normal text-caption text-text-secondary">
										{question.description}
									</p>
								)}
							</div>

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
														"inline-flex size-11 items-center justify-center rounded-full text-subtitle transition-all sm:size-12",
														active
															? "bg-primary text-primary-foreground shadow-sm"
															: "bg-surface-subtle text-foreground hover:bg-primary-tint hover:text-primary-text",
													)}
												>
													{score}
												</button>
											);
										})}
									</div>
									<div className="flex items-center justify-between font-normal text-caption text-text-secondary">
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
													"flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left text-body transition-colors",
													active
														? "border-primary bg-primary-tint font-semibold text-primary-text"
														: "border-transparent bg-surface-subtle text-foreground hover:bg-surface-hover",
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
									<p className="text-right font-normal text-caption text-text-secondary tabular-nums">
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
									<p className="text-right font-normal text-caption text-text-secondary tabular-nums">
										{typeof current === "string" ? current.length : 0}/
										{PARAGRAPH_MAX}
									</p>
								</div>
							)}

							{isMissing && (
								<p className="text-caption text-danger">
									Pertanyaan ini wajib diisi.
								</p>
							)}
						</section>
					);
				})}
			</div>

			<div
				className="sticky bottom-3 z-20 rounded-2xl bg-surface/95 p-3.5 shadow-[var(--dock-shadow)] backdrop-blur"
				data-slot="form-submit-bar"
			>
				<div className="flex items-center justify-between gap-3">
					<div className="min-w-0">
						<p className="text-foreground text-subtitle tabular-nums">
							{answeredCount}/{questions.length} terjawab
						</p>
						<p className="font-normal text-caption text-text-secondary">
							{questions.filter((q) => q.required).length} pertanyaan wajib
						</p>
					</div>
					<Button
						type="submit"
						loading={isSubmitting}
						disabled={isSubmitting || questions.length === 0}
					>
						{submitLabel}
					</Button>
				</div>
				<div
					aria-hidden="true"
					className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-[var(--chart-track)]"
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
