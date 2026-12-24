"use client";

import {
	CheckCircle,
	ClipboardText,
	WarningCircle,
} from "@phosphor-icons/react";
import { Badge } from "@resora/ui/components/badge";
import { Button } from "@resora/ui/components/button";
import { Card, CardBody, CardHeader } from "@resora/ui/components/card";
import { ProgressBar } from "@resora/ui/components/gauge";
import { ListRow } from "@resora/ui/components/list-row";
import { LoadingBar } from "@resora/ui/components/loading-bar";
import { Sheet } from "@resora/ui/components/sheet";
import { SkeletonRow } from "@resora/ui/components/skeleton";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as React from "react";
import { formErrorMessage } from "@/features/penilaian-forms/form-errors";
import {
	findMissingRequiredIds,
	QuestionRenderer,
} from "@/features/penilaian-forms/question-renderer";
import { notify } from "@/lib/notify";
import { trpc } from "@/utils/trpc";

function formatDeadline(iso: string): string {
	const d = new Date(iso);
	if (Number.isNaN(d.getTime())) return iso;
	return new Intl.DateTimeFormat("id-ID", {
		day: "numeric",
		month: "short",
		hour: "2-digit",
		minute: "2-digit",
		timeZone: "Asia/Jakarta",
	}).format(d);
}

/**
 * Daftar formulir penilaian terbuka untuk responden SR aktif.
 * Menampilkan progres per formulir, daftar target, dan formulir pengisian 1x per target.
 */
/** Jawaban yang belum dikirim per rekan, supaya menutup lembar tidak menghapusnya. */
const jawabanTersimpan = new Map();

export function SrFormsSection() {
	const queryClient = useQueryClient();
	const [activeFormId, setActiveFormId] = React.useState<string | null>(null);
	const [selectedTarget, setSelectedTarget] = React.useState<{
		userId: string;
		name: string;
	} | null>(null);
	const [answers, setAnswers] = React.useState<Record<string, number | string>>(
		{},
	);
	const [missingIds, setMissingIds] = React.useState<Set<string>>(new Set());
	const [submitError, setSubmitError] = React.useState<string | null>(null);
	const openFormsQuery = useQuery({
		...trpc.penilaian.forms.myOpenForms.queryOptions(),
		retry: false,
	});
	const taskQuery = useQuery({
		...trpc.penilaian.forms.myTask.queryOptions({
			formId: activeFormId ?? "",
		}),
		enabled: Boolean(activeFormId),
		retry: false,
	});
	const submitMutation = useMutation(
		trpc.penilaian.forms.submit.mutationOptions(),
	);
	const openForms = openFormsQuery.data ?? [];
	// Tidak merender kerangka saat memuat: bagian ini sering kosong, jadi
	// kerangka lalu hilang membuat tata letak melompat (15-Audit-UI §4.1).
	if (openFormsQuery.isLoading || openForms.length === 0) return null;
	const task = taskQuery.data;
	const kunciJawaban = (userId: string) => `${activeFormId}:${userId}`;
	async function handleSubmit() {
		if (!activeFormId || !selectedTarget || !task) return;
		setSubmitError(null);
		const missing = findMissingRequiredIds(task.questions, answers);
		if (missing.length > 0) {
			setMissingIds(new Set(missing));
			const first = document.getElementById(`question-${missing[0]}`);
			first?.scrollIntoView({ behavior: "smooth", block: "center" });
			setSubmitError(`Eits, ${missing.length} pertanyaan wajib belum diisi.`);
			return;
		}
		try {
			await submitMutation.mutateAsync({
				formId: activeFormId,
				targetUserId: selectedTarget.userId,
				answers,
			});
			await queryClient.invalidateQueries({ queryKey: [["penilaian"]] });
			jawabanTersimpan.delete(kunciJawaban(selectedTarget.userId));
			notify.success(`Beres! Respons untuk ${selectedTarget.name} terkirim.`);
			setSelectedTarget(null);
			setAnswers({});
			setMissingIds(new Set());
		} catch (error) {
			const msg = formErrorMessage(error);
			setSubmitError(msg);
			notify.error(msg);
		}
	}
	return (
		<section
			aria-label="Formulir penilaian terbuka"
			className="flex flex-col gap-4"
			data-testid="sr-open-forms-section"
		>
			<div className="flex items-center justify-between gap-2">
				<h2 className="rs-text-section text-[var(--rs-ink)]">
					Formulir penilaian
				</h2>
				<span className="rs-text-meta rs-tabular text-[var(--rs-ink-muted)]">
					{openForms.length}
					{" terbuka"}
				</span>
			</div>
			<div className="flex flex-col gap-3">
				{openForms.map((form) => {
					const pct =
						form.targetCount > 0
							? Math.round((form.doneCount / form.targetCount) * 100)
							: 0;
					const allDone =
						form.targetCount > 0 && form.doneCount >= form.targetCount;
					return (
						<Card key={form.id} data-testid={`sr-open-form-card-${form.id}`}>
							<CardHeader
								title={form.title}
								action={
									<Badge tone={allDone ? "success" : "warning"}>
										<span className="rs-tabular">
											{form.doneCount}
											{" dari "}
											{form.targetCount}
											{" SR dinilai"}
										</span>
									</Badge>
								}
							>
								<p className="rs-text-meta mt-1 text-[var(--rs-ink-muted)]">
									{"Ditutup "}
									{formatDeadline(form.closesAt)}
								</p>
							</CardHeader>
							<CardBody className="flex flex-col gap-3 pt-0">
								<ProgressBar
									value={pct}
									ariaLabel={`Progres formulir ${form.title}`}
								/>
								<div className="flex justify-end">
									<Button
										type="button"
										size="sm"
										variant={allDone ? "secondary" : "primary"}
										leadingIcon={<ClipboardText size={16} />}
										data-testid={`sr-open-form-btn-${form.id}`}
										onClick={() => {
											setActiveFormId(form.id);
											setSelectedTarget(null);
											setAnswers({});
											setMissingIds(new Set());
											setSubmitError(null);
										}}
									>
										{allDone ? "Lihat status" : "Isi formulir"}
									</Button>
								</div>
							</CardBody>
						</Card>
					);
				})}
			</div>
			<Sheet
				tanpaJaga
				open={Boolean(activeFormId)}
				onOpenChange={(open) => {
					if (!open && !submitMutation.isPending) {
						setActiveFormId(null);
						setSelectedTarget(null);
					}
				}}
				side="right"
				title={
					selectedTarget
						? `Nilai ${selectedTarget.name}`
						: (task?.title ?? "Formulir penilaian")
				}
				description={
					selectedTarget
						? (task?.title ?? undefined)
						: "Pilih rekan SR untuk mengisi formulir penilaian."
				}
				footer={
					selectedTarget ? (
						<div className="flex items-center justify-between gap-3">
							<Button
								type="button"
								variant="secondary"
								disabled={submitMutation.isPending}
								onClick={() => {
									setSelectedTarget(null);
									setAnswers({});
									setMissingIds(new Set());
									setSubmitError(null);
								}}
							>
								Daftar target
							</Button>
							<Button
								type="button"
								variant="primary"
								loading={submitMutation.isPending}
								data-testid="sr-form-submit-btn"
								onClick={() => void handleSubmit()}
							>
								Kirim respons
							</Button>
						</div>
					) : undefined
				}
			>
				{taskQuery.isLoading ? (
					<div className="flex flex-col gap-3">
						<LoadingBar label="Memuat pertanyaan formulir" />
						<SkeletonRow />
						<SkeletonRow />
					</div>
				) : !task ? (
					<p className="rs-text-support text-[var(--rs-ink-muted)]">
						Formulir tidak ditemukan atau sudah ditutup.
					</p>
				) : selectedTarget ? (
					<div className="flex flex-col gap-4" data-testid="sr-form-fill-view">
						{submitError && (
							<div
								role="alert"
								data-testid="sr-form-submit-error"
								className="flex items-start gap-2.5 rounded-rs-md bg-[var(--rs-danger-bg)] px-3.5 py-3 text-[var(--rs-danger-ink)]"
							>
								<WarningCircle
									size={18}
									weight="fill"
									className="mt-0.5 shrink-0"
									aria-hidden="true"
								/>
								<p className="rs-text-support">{submitError}</p>
							</div>
						)}
						<QuestionRenderer
							questions={task.questions}
							answers={answers}
							missingIds={missingIds}
							onChange={(qid, val) => {
								const baru = { ...answers, [qid]: val };
								jawabanTersimpan.set(kunciJawaban(selectedTarget.userId), baru);
								setAnswers(baru);
								setMissingIds((prev) => {
									if (!prev.has(qid)) return prev;
									const next = new Set(prev);
									next.delete(qid);
									return next;
								});
							}}
						/>
					</div>
				) : (
					<div
						className="flex flex-col divide-y divide-[var(--rs-line)]"
						data-testid="sr-form-target-list"
					>
						{task.targets.map((target) => (
							<ListRow
								key={target.userId}
								title={target.name}
								meta={[target.buildingName, target.departmentName]
									.filter(Boolean)
									.join(" · ")}
								data-testid={`sr-form-target-${target.userId}`}
								trailing={
									target.done ? (
										<Badge
											tone="success"
											data-testid={`sr-form-target-done-${target.userId}`}
											icon={<CheckCircle size={14} weight="fill" />}
										>
											Sudah dinilai
										</Badge>
									) : (
										<Button
											type="button"
											size="sm"
											variant="secondary"
											disabled={!task.open}
											data-testid={`sr-form-target-btn-${target.userId}`}
											onClick={() => {
												setSelectedTarget({
													userId: target.userId,
													name: target.name,
												});
												setAnswers(
													jawabanTersimpan.get(kunciJawaban(target.userId)) ??
														{},
												);
												setMissingIds(new Set());
												setSubmitError(null);
											}}
										>
											Nilai
										</Button>
									)
								}
							/>
						))}
					</div>
				)}
			</Sheet>
		</section>
	);
}
