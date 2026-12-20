"use client";

import { Badge } from "@resora/ui/components/badge";
import { TextAreaField, TextField } from "@resora/ui/components/field";
import { cn } from "@resora/ui/lib/utils";

export type FormQuestionKind =
	| "SCALE_5"
	| "CHOICE"
	| "SHORT_TEXT"
	| "PARAGRAPH";

export interface RenderableQuestion {
	id: string;
	kind: FormQuestionKind;
	title: string;
	description?: string | null;
	required: boolean;
	options?: string[] | null;
}

export interface QuestionRendererProps {
	questions: readonly RenderableQuestion[];
	answers: Record<string, number | string>;
	onChange?: (questionId: string, value: number | string) => void;
	missingIds?: ReadonlySet<string>;
	readOnly?: boolean;
}

const SCALE_LABELS: Record<number, string> = {
	1: "Sangat kurang",
	2: "Kurang",
	3: "Cukup",
	4: "Baik",
	5: "Sangat baik",
};

export function findMissingRequiredIds(
	questions: readonly RenderableQuestion[],
	answers: Record<string, number | string>,
): string[] {
	const missing: string[] = [];
	for (const q of questions) {
		if (!q.required) continue;
		const val = answers[q.id];
		if (
			val === undefined ||
			(typeof val === "string" && val.trim().length === 0)
		) {
			missing.push(q.id);
		}
	}
	return missing;
}

export function QuestionRenderer({
	questions,
	answers,
	onChange,
	missingIds,
	readOnly = false,
}: QuestionRendererProps) {
	return (
		<div className="flex flex-col gap-4" data-testid="form-question-renderer">
			{questions.map((question, index) => {
				const value = answers[question.id];
				const isMissing = Boolean(missingIds?.has(question.id));

				return (
					<div
						key={question.id}
						id={`question-${question.id}`}
						data-testid={`form-question-${index}`}
						className={cn(
							"rounded-rs-md border bg-[var(--rs-surface)] p-4",
							isMissing
								? "border-[var(--rs-danger-ink)] bg-[var(--rs-danger-bg)]/30"
								: "border-[var(--rs-line)]",
						)}
					>
						<div className="mb-2 flex items-start justify-between gap-2">
							<div className="min-w-0">
								<p className="rs-text-item text-[var(--rs-ink)]">
									<span className="rs-tabular text-[var(--rs-ink-muted)]">
										{index + 1}.{" "}
									</span>
									{question.title}
								</p>
								{question.description && (
									<p className="rs-text-support mt-0.5 text-[var(--rs-ink-muted)]">
										{question.description}
									</p>
								)}
							</div>
							{question.required && (
								<Badge tone={isMissing ? "danger" : "neutral"} showDot={false}>
									Wajib
								</Badge>
							)}
						</div>

						{question.kind === "SCALE_5" && (
							<div className="mt-3 flex flex-col gap-2">
								<fieldset
									aria-label={question.title}
									className="grid grid-cols-5 gap-2 border-0 p-0"
								>
									{[1, 2, 3, 4, 5].map((score) => {
										const selected = value === score;
										return (
											<button
												key={score}
												type="button"
												aria-pressed={selected}
												aria-label={`Skor ${score} (${SCALE_LABELS[score]})`}
												disabled={readOnly}
												data-testid={`q-${index}-scale-${score}`}
												onClick={() => onChange?.(question.id, score)}
												className={cn(
													"rs-text-title rs-tabular flex min-h-11 items-center justify-center rounded-rs-md border transition-colors",
													selected
														? "border-[var(--rs-brand)] bg-[var(--rs-brand)] text-[var(--rs-on-brand)]"
														: "border-[var(--rs-line)] bg-[var(--rs-surface-2)] text-[var(--rs-ink)] hover:border-[var(--rs-brand)]",
													readOnly && "cursor-default opacity-80",
												)}
											>
												{score}
											</button>
										);
									})}
								</fieldset>
								<div className="flex justify-between">
									<span className="rs-text-caption text-[var(--rs-ink-subtle)]">
										1 · Sangat kurang
									</span>
									<span className="rs-text-caption text-[var(--rs-ink-subtle)]">
										5 · Sangat baik
									</span>
								</div>
							</div>
						)}

						{question.kind === "CHOICE" && (
							<fieldset
								aria-label={question.title}
								className="mt-3 flex flex-col gap-2 border-0 p-0"
							>
								{(question.options ?? []).map((option, optIndex) => {
									const selected = value === optIndex;
									return (
										<button
											key={`${question.id}-opt-${optIndex}`}
											type="button"
											aria-pressed={selected}
											disabled={readOnly}
											data-testid={`q-${index}-choice-${optIndex}`}
											onClick={() => onChange?.(question.id, optIndex)}
											className={cn(
												"rs-text-body flex min-h-11 items-center gap-3 rounded-rs-md border px-3.5 py-2.5 text-left transition-colors",
												selected
													? "border-[var(--rs-brand)] bg-[var(--rs-brand-tint)] text-[var(--rs-brand-ink)]"
													: "border-[var(--rs-line)] bg-[var(--rs-surface-2)] text-[var(--rs-ink)] hover:border-[var(--rs-brand)]",
												readOnly && "cursor-default opacity-80",
											)}
										>
											<span
												aria-hidden="true"
												className={cn(
													"size-4 shrink-0 rounded-rs-full border",
													selected
														? "border-[var(--rs-brand)] bg-[var(--rs-brand)]"
														: "border-[var(--rs-ink-subtle)]",
												)}
											/>
											<span>{option}</span>
										</button>
									);
								})}
							</fieldset>
						)}

						{question.kind === "SHORT_TEXT" && (
							<div className="mt-2">
								<TextField
									id={`input-${question.id}`}
									label="Jawaban singkat"
									maxLength={200}
									readOnly={readOnly}
									value={typeof value === "string" ? value : ""}
									onChange={(e) => onChange?.(question.id, e.target.value)}
									placeholder="Tulis jawaban singkat (maks. 200 karakter)"
									data-testid={`q-${index}-short-text`}
								/>
							</div>
						)}

						{question.kind === "PARAGRAPH" && (
							<div className="mt-2">
								<TextAreaField
									id={`input-${question.id}`}
									label="Jawaban uraian"
									rows={3}
									maxLength={2000}
									readOnly={readOnly}
									value={typeof value === "string" ? value : ""}
									onChange={(e) => onChange?.(question.id, e.target.value)}
									placeholder="Tulis catatan atau masukan (maks. 2.000 karakter)"
									data-testid={`q-${index}-paragraph`}
								/>
							</div>
						)}

						{isMissing && (
							<p className="rs-text-caption mt-2 text-[var(--rs-danger-ink)]">
								Pertanyaan ini wajib diisi.
							</p>
						)}
					</div>
				);
			})}
		</div>
	);
}
