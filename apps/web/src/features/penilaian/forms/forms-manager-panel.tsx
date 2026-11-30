"use client";

import {
	type FormQuestionInput,
	publishErrors,
} from "@resora/api/modules/penilaian/forms.contracts";
import { BottomSheet } from "@resora/ui/components/bottom-sheet";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
	ArrowDown,
	ArrowLeft,
	ArrowUp,
	Copy,
	Edit3,
	Eye,
	FilePlus2,
	Globe,
	Lock,
	Plus,
	Send,
	Share2,
	Trash2,
	Users,
} from "lucide-react";
import { useState } from "react";
import {
	ListGroup,
	ListMessage,
	ListRow,
	ListSkeleton,
	SectionLabel,
	Segmented,
	StatusDot,
} from "@/components/native/list";
import { Button } from "@/components/ui/button";
import { trpc } from "@/utils/trpc";
import { penilaianErrorMessage } from "../penilaian-ui";
import { FormFillSection } from "./form-fill-section";
import { FormResultsPanel } from "./form-results-panel";
import {
	type EditableFormValues,
	FormSettingsSheet,
} from "./form-settings-sheet";
import {
	buildPublicFormPath,
	buildScaleTemplateQuestions,
	FORM_COMPONENT_LABELS,
	FORM_QUESTION_KIND_LABELS,
	FORM_ROLE_LABELS,
	FORM_SCOPE_LABELS,
	FORM_STATUS_META,
	formatFormDateTime,
	moveItem,
} from "./forms-ui";
import { QuestionEditorSheet } from "./question-editor-sheet";

type DetailTab = "questions" | "results" | "responses";

export function FormsManagerPanel({
	evaluationPeriodId,
	periodStatus,
	canViewComments,
}: {
	evaluationPeriodId: string;
	periodStatus: string;
	canViewComments: boolean;
}) {
	const queryClient = useQueryClient();
	const [selectedFormId, setSelectedFormId] = useState<string | null>(null);
	const [detailTab, setDetailTab] = useState<DetailTab>("questions");
	const [settingsOpen, setSettingsOpen] = useState(false);
	const [editingForm, setEditingForm] = useState<EditableFormValues | null>(
		null,
	);
	const [questionEditor, setQuestionEditor] = useState<{
		open: boolean;
		index: number | null;
		initial: FormQuestionInput | null;
	}>({ open: false, index: null, initial: null });
	const [previewOpen, setPreviewOpen] = useState(false);
	const [previewAnswers, setPreviewAnswers] = useState<
		Record<string, number | string>
	>({});
	const [feedback, setFeedback] = useState("");
	const [error, setError] = useState("");
	const [confirmAction, setConfirmAction] = useState<"close" | "delete" | null>(
		null,
	);

	const listQuery = useQuery({
		...trpc.penilaian.forms.list.queryOptions({ evaluationPeriodId }),
		enabled: Boolean(evaluationPeriodId),
		retry: false,
		meta: { errorHandledLocally: true },
	});

	const detailQuery = useQuery({
		...trpc.penilaian.forms.get.queryOptions({
			formId: selectedFormId ?? "00000000-0000-0000-0000-000000000000",
		}),
		enabled: Boolean(selectedFormId),
		retry: false,
		meta: { errorHandledLocally: true },
	});

	const saveQuestionsMutation = useMutation({
		...trpc.penilaian.forms.saveQuestions.mutationOptions(),
		onSuccess: () => {
			setError("");
			setFeedback("Daftar pertanyaan tersimpan.");
			void queryClient.invalidateQueries();
		},
		onError: (err) => setError(penilaianErrorMessage(err)),
	});

	const publishMutation = useMutation({
		...trpc.penilaian.forms.publish.mutationOptions(),
		onSuccess: () => {
			setError("");
			setFeedback("Formulir dipublikasikan dan siap diisi.");
			void queryClient.invalidateQueries();
		},
		onError: (err) => setError(penilaianErrorMessage(err)),
	});

	const closeMutation = useMutation({
		...trpc.penilaian.forms.close.mutationOptions(),
		onSuccess: () => {
			setError("");
			setFeedback("Formulir ditutup.");
			void queryClient.invalidateQueries();
		},
		onError: (err) => setError(penilaianErrorMessage(err)),
	});

	const deleteMutation = useMutation({
		...trpc.penilaian.forms.remove.mutationOptions(),
		onSuccess: () => {
			setError("");
			setFeedback("Draft formulir dihapus.");
			setSelectedFormId(null);
			void queryClient.invalidateQueries();
		},
		onError: (err) => setError(penilaianErrorMessage(err)),
	});

	const form = detailQuery.data;

	const persistQuestions = (next: FormQuestionInput[]) => {
		if (!form) return;
		saveQuestionsMutation.mutate({
			formId: form.id,
			questions: next,
		});
	};

	const toInputs = (
		rows: NonNullable<typeof form>["questions"],
	): FormQuestionInput[] =>
		rows.map((q) => ({
			kind: q.kind,
			title: q.title,
			description: q.description,
			required: q.required,
			options: q.options,
		}));

	const sharePublicLink = async (token: string, title: string) => {
		const url = `${window.location.origin}${buildPublicFormPath(token)}`;
		if (typeof navigator.share === "function") {
			try {
				await navigator.share({ title, url });
				return;
			} catch {
				// User cancelled share or share failed — fall back to copy.
			}
		}
		try {
			await navigator.clipboard.writeText(url);
			setFeedback(`Tautan publik disalin: ${url}`);
		} catch {
			setFeedback(`Tautan publik: ${url}`);
		}
	};

	const copyPublicLink = async (token: string) => {
		const url = `${window.location.origin}${buildPublicFormPath(token)}`;
		try {
			await navigator.clipboard.writeText(url);
			setFeedback("Tautan publik disalin ke papan klip.");
		} catch {
			setFeedback(`Tautan publik: ${url}`);
		}
	};

	// ── Detail view ──
	if (selectedFormId) {
		if (detailQuery.isLoading) {
			return <ListSkeleton rows={4} label="Memuat detail formulir…" />;
		}
		if (detailQuery.error || !form) {
			return (
				<div className="space-y-3">
					<Button
						type="button"
						variant="outline"
						onClick={() => setSelectedFormId(null)}
					>
						<ArrowLeft className="mr-1.5 size-4" aria-hidden="true" />
						Kembali ke daftar
					</Button>
					<ListMessage
						alert
						title="Gagal memuat detail formulir"
						description={penilaianErrorMessage(detailQuery.error)}
					/>
				</div>
			);
		}

		const statusMeta = FORM_STATUS_META[form.status];
		const isDraft = form.status === "DRAFT";
		const isPublished = form.status === "PUBLISHED";
		const periodFinal = form.periodStatus === "FINAL";
		const questionInputs = toInputs(form.questions);
		const pubErrors = publishErrors(form, questionInputs);

		return (
			<div className="space-y-4">
				<div className="flex flex-wrap items-center justify-between gap-2">
					<button
						type="button"
						onClick={() => {
							setSelectedFormId(null);
							setFeedback("");
							setError("");
						}}
						className="inline-flex min-h-10 items-center gap-1.5 rounded-lg px-2 font-semibold text-sm text-text-secondary hover:bg-surface-hover"
					>
						<ArrowLeft className="size-4" aria-hidden="true" />
						Daftar formulir
					</button>
				</div>

				<section className="space-y-2 rounded-2xl border border-border bg-surface p-4">
					<div className="flex flex-wrap items-start justify-between gap-2">
						<div>
							<h2 className="font-bold text-foreground text-lg">
								{form.title}
							</h2>
							{form.description && (
								<p className="mt-0.5 text-sm text-text-secondary">
									{form.description}
								</p>
							)}
						</div>
						<StatusDot tone={statusMeta.tone}>{statusMeta.label}</StatusDot>
					</div>

					<div className="flex flex-wrap gap-x-4 gap-y-1 text-text-secondary text-xs">
						<span>
							Audiens:{" "}
							<strong className="text-foreground">
								{FORM_ROLE_LABELS[form.respondentRole]}
							</strong>
						</span>
						<span>
							Cakupan:{" "}
							<strong className="text-foreground">
								{FORM_SCOPE_LABELS[form.targetScope]}
							</strong>
						</span>
						<span>
							Komponen:{" "}
							<strong className="text-foreground">
								{FORM_COMPONENT_LABELS[form.linkedComponent]}
							</strong>
						</span>
						<span>
							Siklus{" "}
							<strong className="text-foreground">{form.cycleNumber}</strong>
						</span>
						<span>
							Jendela: {formatFormDateTime(form.opensAt)} –{" "}
							{formatFormDateTime(form.closesAt)}
						</span>
					</div>

					{form.audience === "EXTERNAL" && form.publicToken && (
						<p className="break-all rounded-lg bg-surface-subtle px-3 py-2 font-mono text-text-secondary text-xs">
							Tautan publik: {buildPublicFormPath(form.publicToken)}
						</p>
					)}

					{/* Secondary actions: one compact row, scrolls sideways on small screens. */}
					<div className="-mx-1 flex gap-2 overflow-x-auto px-1 pt-1 pb-0.5 [scrollbar-width:none]">
						<Button
							className="shrink-0"
							type="button"
							size="sm"
							variant="outline"
							onClick={() => {
								setPreviewAnswers({});
								setPreviewOpen(true);
							}}
						>
							<Eye className="mr-1.5 size-4" aria-hidden="true" />
							Pratinjau
						</Button>

						{form.audience === "EXTERNAL" && form.publicToken && (
							<>
								<Button
									className="shrink-0"
									type="button"
									size="sm"
									variant="outline"
									onClick={() => void copyPublicLink(form.publicToken ?? "")}
								>
									<Copy className="mr-1.5 size-4" aria-hidden="true" />
									Salin tautan
								</Button>
								<Button
									className="shrink-0"
									type="button"
									size="sm"
									variant="outline"
									onClick={() =>
										void sharePublicLink(form.publicToken ?? "", form.title)
									}
								>
									<Share2 className="mr-1.5 size-4" aria-hidden="true" />
									Bagikan
								</Button>
							</>
						)}

						{form.status !== "CLOSED" && !periodFinal && (
							<Button
								className="shrink-0"
								type="button"
								size="sm"
								variant="outline"
								onClick={() => {
									setEditingForm(form);
									setSettingsOpen(true);
								}}
							>
								<Edit3 className="mr-1.5 size-4" aria-hidden="true" />
								Edit info
							</Button>
						)}
					</div>

					{/* Lifecycle: one primary action; irreversible steps need a second tap. */}
					{isDraft && !periodFinal && (
						<Button
							type="button"
							className="min-h-11 w-full"
							disabled={publishMutation.isPending || pubErrors.length > 0}
							onClick={() => publishMutation.mutate({ formId: form.id })}
						>
							<Send className="mr-1.5 size-4" aria-hidden="true" />
							{publishMutation.isPending ? "Mempublikasikan…" : "Publikasikan"}
						</Button>
					)}

					{(isPublished || (isDraft && !form.hasResponses)) &&
						(confirmAction ? (
							<div
								role="alertdialog"
								aria-label="Konfirmasi tindakan"
								className="space-y-2 rounded-xl border border-border bg-[var(--danger-tint)] p-3"
							>
								<p className="text-danger text-xs">
									{confirmAction === "close"
										? "Formulir yang ditutup tidak bisa dibuka lagi dan tidak menerima respons baru."
										: "Draft formulir beserta pertanyaannya akan dihapus permanen."}
								</p>
								<div className="flex gap-2">
									<Button
										type="button"
										size="sm"
										variant="danger"
										disabled={
											closeMutation.isPending || deleteMutation.isPending
										}
										onClick={() => {
											if (confirmAction === "close")
												closeMutation.mutate({ formId: form.id });
											else deleteMutation.mutate({ formId: form.id });
											setConfirmAction(null);
										}}
									>
										{confirmAction === "close" ? "Ya, tutup" : "Ya, hapus"}
									</Button>
									<Button
										type="button"
										size="sm"
										variant="ghost"
										onClick={() => setConfirmAction(null)}
									>
										Batal
									</Button>
								</div>
							</div>
						) : (
							<Button
								type="button"
								size="sm"
								variant="ghost"
								className="text-danger"
								disabled={closeMutation.isPending || deleteMutation.isPending}
								onClick={() =>
									setConfirmAction(isPublished ? "close" : "delete")
								}
							>
								{isPublished ? (
									<Lock className="mr-1.5 size-4" aria-hidden="true" />
								) : (
									<Trash2 className="mr-1.5 size-4" aria-hidden="true" />
								)}
								{closeMutation.isPending
									? "Menutup…"
									: isPublished
										? "Tutup formulir"
										: "Hapus draft"}
							</Button>
						))}
				</section>

				{feedback && (
					<p
						role="status"
						className="rounded-xl border border-border bg-[var(--success-tint)] px-4 py-3 font-medium text-sm text-success"
					>
						{feedback}
					</p>
				)}
				{error && (
					<p
						role="alert"
						className="rounded-xl border border-border bg-[var(--danger-tint)] px-4 py-3 font-medium text-danger text-sm"
					>
						{error}
					</p>
				)}

				<Segmented
					label="Navigasi detail formulir"
					value={detailTab}
					onChange={setDetailTab}
					options={[
						{
							value: "questions",
							label: `Pertanyaan (${form.questions.length})`,
						},
						{ value: "results", label: "Hasil" },
						{ value: "responses", label: "Respons" },
					]}
				/>

				{detailTab === "questions" && (
					<div className="space-y-3">
						{isDraft && pubErrors.length > 0 && (
							<div
								role="status"
								className="rounded-xl border border-border bg-[var(--warning-tint)] px-4 py-3 text-warning text-xs"
							>
								<p className="font-semibold">Syarat sebelum publikasi:</p>
								<ul className="mt-1 list-disc pl-4">
									{pubErrors.map((msg) => (
										<li key={msg}>{msg}</li>
									))}
								</ul>
							</div>
						)}

						{isDraft && (
							<div className="flex flex-wrap items-center gap-2">
								<Button
									type="button"
									size="sm"
									onClick={() =>
										setQuestionEditor({
											open: true,
											index: null,
											initial: null,
										})
									}
								>
									<Plus className="mr-1.5 size-4" aria-hidden="true" />
									Tambah pertanyaan
								</Button>
								<Button
									type="button"
									size="sm"
									variant="outline"
									disabled={saveQuestionsMutation.isPending}
									onClick={() =>
										persistQuestions(buildScaleTemplateQuestions("SR_MABA"))
									}
								>
									20 skala (GForm SR/Maba)
								</Button>
								<Button
									type="button"
									size="sm"
									variant="outline"
									disabled={saveQuestionsMutation.isPending}
									onClick={() =>
										persistQuestions(
											buildScaleTemplateQuestions("EXTERNAL_ASUS_DITMAWA"),
										)
									}
								>
									10 skala (Eksternal)
								</Button>
							</div>
						)}

						{!form.questions.length ? (
							<ListMessage
								title="Belum ada pertanyaan"
								description="Tambahkan pertanyaan manual atau pakai kerangka cepat di atas."
							/>
						) : (
							<div className="space-y-2">
								{form.questions.map((q, index) => (
									<div
										key={q.id}
										className="flex items-start gap-2 rounded-2xl border border-border bg-surface p-3.5"
									>
										<div className="min-w-0 flex-1">
											<p className="font-semibold text-foreground text-sm">
												{index + 1}. {q.title}
												{q.required && (
													<span className="ml-1 text-danger">*</span>
												)}
											</p>
											<p className="mt-0.5 text-text-secondary text-xs">
												{FORM_QUESTION_KIND_LABELS[q.kind]}
												{q.kind === "CHOICE" && q.options
													? ` · ${q.options.join(", ")}`
													: ""}
											</p>
											{q.description && (
												<p className="mt-1 text-text-secondary text-xs">
													{q.description}
												</p>
											)}
										</div>

										{isDraft && (
											<div className="flex shrink-0 items-center gap-0.5">
												<button
													type="button"
													className="n-icon-btn"
													aria-label={`Naikkan pertanyaan ${index + 1}`}
													disabled={
														index === 0 || saveQuestionsMutation.isPending
													}
													onClick={() =>
														persistQuestions(
															moveItem(questionInputs, index, -1),
														)
													}
												>
													<ArrowUp className="size-4" aria-hidden="true" />
												</button>
												<button
													type="button"
													className="n-icon-btn"
													aria-label={`Turunkan pertanyaan ${index + 1}`}
													disabled={
														index === form.questions.length - 1 ||
														saveQuestionsMutation.isPending
													}
													onClick={() =>
														persistQuestions(moveItem(questionInputs, index, 1))
													}
												>
													<ArrowDown className="size-4" aria-hidden="true" />
												</button>
												<button
													type="button"
													className="n-icon-btn"
													aria-label={`Edit pertanyaan ${index + 1}`}
													onClick={() =>
														setQuestionEditor({
															open: true,
															index,
															initial: questionInputs[index] ?? null,
														})
													}
												>
													<Edit3 className="size-4" aria-hidden="true" />
												</button>
												<button
													type="button"
													className="n-icon-btn text-danger"
													aria-label={`Hapus pertanyaan ${index + 1}`}
													disabled={saveQuestionsMutation.isPending}
													onClick={() =>
														persistQuestions(
															questionInputs.filter((_, i) => i !== index),
														)
													}
												>
													<Trash2 className="size-4" aria-hidden="true" />
												</button>
											</div>
										)}
									</div>
								))}
							</div>
						)}
					</div>
				)}

				{detailTab === "results" && (
					<FormResultsPanel
						formId={form.id}
						mode="results"
						canViewComments={canViewComments}
						periodFinal={periodFinal}
					/>
				)}

				{detailTab === "responses" && (
					<FormResultsPanel
						formId={form.id}
						mode="responses"
						canViewComments={canViewComments}
						periodFinal={periodFinal}
					/>
				)}

				{questionEditor.open && (
					<QuestionEditorSheet
						open={questionEditor.open}
						onOpenChange={(open) =>
							setQuestionEditor((prev) => ({ ...prev, open }))
						}
						initial={questionEditor.initial}
						onSave={(saved) => {
							const next =
								questionEditor.index === null
									? [...questionInputs, saved]
									: questionInputs.map((item, idx) =>
											idx === questionEditor.index ? saved : item,
										);
							persistQuestions(next);
						}}
					/>
				)}

				<BottomSheet
					open={previewOpen}
					onOpenChange={setPreviewOpen}
					title="Pratinjau Formulir"
					description="Tampilan sebagaimana dilihat responden."
				>
					<FormFillSection
						targetName="Contoh Target SR"
						targetMeta="Gedung A · Departemen RND"
						formTitle={form.title}
						formDescription={form.description}
						questions={form.questions}
						answers={previewAnswers}
						onChangeAnswers={setPreviewAnswers}
						previewMode
						submitLabel="Uji Validasi Kirim"
					/>
				</BottomSheet>

				{settingsOpen && (
					<FormSettingsSheet
						key={editingForm?.id ?? "new"}
						open={settingsOpen}
						onOpenChange={setSettingsOpen}
						evaluationPeriodId={evaluationPeriodId}
						existing={editingForm}
						onSaved={(id) => {
							setFeedback("Pengaturan formulir disimpan.");
							setSelectedFormId(id);
						}}
					/>
				)}
			</div>
		);
	}

	// ── List view (FORM-01) ──
	const forms = listQuery.data ?? [];
	const locked = periodStatus === "FINAL";
	const openCreate = () => {
		setEditingForm(null);
		setSettingsOpen(true);
	};

	return (
		<div className="space-y-4">
			<div className="flex flex-wrap items-center justify-between gap-3">
				<div>
					<h2 className="font-bold text-base text-foreground">
						Formulir Penilaian Kustom
					</h2>
					<p className="text-text-secondary text-xs">
						Buat instrumen penilaian Sesama SR atau Eksternal
						(Maba/ASUS/Ditmawa).
					</p>
				</div>
				{/* One primary action: the empty state carries it when there are no forms. */}
				{!locked && forms.length > 0 && (
					<Button type="button" onClick={openCreate}>
						<FilePlus2 className="mr-1.5 size-4" aria-hidden="true" />
						Buat formulir
					</Button>
				)}
			</div>

			{locked && forms.length > 0 && (
				<p
					role="status"
					className="rounded-xl border border-border bg-[var(--warning-tint)] px-4 py-3 text-warning text-xs"
				>
					Periode ini berstatus FINAL. Pembuatan formulir baru, publikasi, dan
					pengecualian respons dikunci.
				</p>
			)}

			{feedback && (
				<p
					role="status"
					className="rounded-xl border border-border bg-[var(--success-tint)] px-4 py-3 font-medium text-sm text-success"
				>
					{feedback}
				</p>
			)}

			{listQuery.isLoading ? (
				<ListSkeleton rows={3} label="Memuat daftar formulir…" />
			) : listQuery.error ? (
				<ListMessage
					alert
					title="Gagal memuat daftar formulir"
					description={penilaianErrorMessage(listQuery.error)}
					action={
						<Button variant="outline" onClick={() => void listQuery.refetch()}>
							Coba lagi
						</Button>
					}
				/>
			) : !forms.length ? (
				<ListMessage
					icon={<FilePlus2 aria-hidden="true" />}
					title="Belum ada formulir pada periode ini"
					description={
						locked
							? "Periode ini sudah FINAL, jadi formulir baru tidak bisa dibuat. Pilih periode yang masih terbuka."
							: "Buat formulir pertama untuk mulai mengumpulkan penilaian SR atau eksternal."
					}
					action={
						locked ? undefined : (
							<Button type="button" onClick={openCreate}>
								<FilePlus2 className="mr-1.5 size-4" aria-hidden="true" />
								Buat formulir
							</Button>
						)
					}
				/>
			) : (
				<>
					<SectionLabel>Daftar formulir ({forms.length})</SectionLabel>
					<ListGroup label="Daftar formulir penilaian">
						{forms.map((item) => {
							const meta = FORM_STATUS_META[item.status];
							// Dense one-line meta; the title keeps the row's width.
							const supporting = [
								item.audience === "SR"
									? "Sesama SR"
									: `Publik · ${item.respondentRole === "MABA" ? "Maba" : FORM_ROLE_LABELS[item.respondentRole]}`,
								`${item.questionCount} soal`,
								`${item.responseCount} respons`,
							].join(" · ");

							return (
								<ListRow
									key={item.id}
									leading={
										item.audience === "EXTERNAL" ? (
											<Globe aria-hidden="true" />
										) : (
											<Users aria-hidden="true" />
										)
									}
									tone={meta.tone}
									title={item.title}
									supporting={supporting}
									trailing={
										<StatusDot tone={meta.tone}>{meta.label}</StatusDot>
									}
									chevron
									onClick={() => {
										setFeedback("");
										setError("");
										setDetailTab("questions");
										setConfirmAction(null);
										setSelectedFormId(item.id);
									}}
								/>
							);
						})}
					</ListGroup>
				</>
			)}

			{settingsOpen && (
				<FormSettingsSheet
					key={editingForm?.id ?? "new"}
					open={settingsOpen}
					onOpenChange={setSettingsOpen}
					evaluationPeriodId={evaluationPeriodId}
					existing={editingForm}
					onSaved={(id) => {
						setFeedback(
							"Formulir dibuat. Tambahkan pertanyaan sebelum publikasi.",
						);
						setDetailTab("questions");
						setSelectedFormId(id);
					}}
				/>
			)}
		</div>
	);
}
