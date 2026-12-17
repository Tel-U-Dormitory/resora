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
	ChevronDown,
	Copy,
	Edit3,
	Eye,
	FilePlus2,
	Globe,
	ListChecks,
	Lock,
	Plus,
	RefreshCw,
	Send,
	Settings2,
	Share2,
	Trash2,
	Users,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import {
	DetailList,
	ListMessage,
	ListSkeleton,
	StatusDot,
} from "@/components/native/list";
import { AppBarMenu } from "@/components/native/page";
import { Button } from "@/components/ui/button";
import { trpc } from "@/utils/trpc";
import { ConfirmSheet } from "../confirm-sheet";
import {
	CompactList,
	CompactRow,
	DataCard,
	PenilaianCallout,
	PenilaianStack,
	PenilaianSurface,
	SectionTabs,
} from "../penilaian-shared";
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
	const [confirmPublish, setConfirmPublish] = useState(false);
	const [confirmTemplate, setConfirmTemplate] = useState<
		"SR_MABA" | "EXTERNAL_ASUS_DITMAWA" | null
	>(null);
	const [previewAnswers, setPreviewAnswers] = useState<
		Record<string, number | string>
	>({});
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
			toast.success("Daftar pertanyaan tersimpan.");
			void queryClient.invalidateQueries({
				queryKey: trpc.penilaian.pathKey(),
			});
		},
		onError: (err) => toast.error(penilaianErrorMessage(err)),
	});

	const publishMutation = useMutation({
		...trpc.penilaian.forms.publish.mutationOptions(),
		onSuccess: () => {
			setConfirmPublish(false);
			toast.success("Formulir dipublikasikan dan siap diisi.");
			void queryClient.invalidateQueries({
				queryKey: trpc.penilaian.pathKey(),
			});
		},
		onError: (err) => toast.error(penilaianErrorMessage(err)),
	});

	const closeMutation = useMutation({
		...trpc.penilaian.forms.close.mutationOptions(),
		onSuccess: () => {
			setConfirmAction(null);
			toast.success("Formulir ditutup.");
			void queryClient.invalidateQueries({
				queryKey: trpc.penilaian.pathKey(),
			});
		},
		onError: (err) => toast.error(penilaianErrorMessage(err)),
	});

	const deleteMutation = useMutation({
		...trpc.penilaian.forms.remove.mutationOptions(),
		onSuccess: () => {
			setConfirmAction(null);
			toast.success("Draft formulir dihapus.");
			setSelectedFormId(null);
			void queryClient.invalidateQueries({
				queryKey: trpc.penilaian.pathKey(),
			});
		},
		onError: (err) => toast.error(penilaianErrorMessage(err)),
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
				// Fall back to clipboard copy.
			}
		}
		try {
			await navigator.clipboard.writeText(url);
			toast.success("Tautan publik disalin.");
		} catch {
			toast.success(`Tautan publik: ${url}`);
		}
	};

	const copyPublicLink = async (token: string) => {
		const url = `${window.location.origin}${buildPublicFormPath(token)}`;
		try {
			await navigator.clipboard.writeText(url);
			toast.success("Tautan publik disalin ke papan klip.");
		} catch {
			toast.success(`Tautan publik: ${url}`);
		}
	};

	// ── Detail view ──
	if (selectedFormId) {
		if (detailQuery.isLoading) {
			return <ListSkeleton rows={4} label="Memuat detail formulir…" />;
		}
		if (detailQuery.error || !form) {
			return (
				<PenilaianStack>
					<div>
						<Button
							type="button"
							variant="outline"
							size="sm"
							leftIcon={<ArrowLeft className="size-4" aria-hidden="true" />}
							onClick={() => setSelectedFormId(null)}
						>
							Kembali ke Daftar
						</Button>
					</div>
					<ListMessage
						alert
						title="Gagal memuat detail formulir"
						description={penilaianErrorMessage(detailQuery.error)}
					/>
				</PenilaianStack>
			);
		}

		const statusMeta = FORM_STATUS_META[form.status];
		const isDraft = form.status === "DRAFT";
		const isPublished = form.status === "PUBLISHED";
		const periodFinal = form.periodStatus === "FINAL";
		const questionInputs = toInputs(form.questions);
		const pubErrors = publishErrors(form, questionInputs);

		const infoItems = [
			{
				label: "Responden & cakupan",
				value: `${FORM_ROLE_LABELS[form.respondentRole]} · ${FORM_SCOPE_LABELS[form.targetScope]}`,
			},
			{
				label: "Komponen & siklus",
				value: `${FORM_COMPONENT_LABELS[form.linkedComponent]} · Siklus ${form.cycleNumber}`,
			},
			{
				label: "Jendela pengisian",
				value: `${formatFormDateTime(form.opensAt)} – ${formatFormDateTime(form.closesAt)}`,
			},
		];
		const openPreview = () => {
			setPreviewAnswers({});
			setPreviewOpen(true);
		};
		const openSettings = () => {
			setEditingForm(form);
			setSettingsOpen(true);
		};
		const applyTemplate = (template: "SR_MABA" | "EXTERNAL_ASUS_DITMAWA") => {
			if (form.questions.length) setConfirmTemplate(template);
			else persistQuestions(buildScaleTemplateQuestions(template));
		};
		const canEditInfo = form.status !== "CLOSED" && !periodFinal;
		const canEndForm = isPublished || (isDraft && !form.hasResponses);
		const hasPublicLink = Boolean(
			form.audience === "EXTERNAL" && form.publicToken,
		);
		// Phones: the same permitted actions, minus the primary one, in one menu.
		const mobileMenu = [
			...(canEditInfo
				? [
						{
							label: "Ubah Info & Jadwal",
							icon: <Edit3 aria-hidden="true" />,
							onClick: openSettings,
						},
					]
				: []),
			...(hasPublicLink
				? [
						{
							label: "Salin Tautan",
							icon: <Copy aria-hidden="true" />,
							onClick: () => void copyPublicLink(form.publicToken ?? ""),
						},
						{
							label: "Bagikan Tautan",
							icon: <Share2 aria-hidden="true" />,
							onClick: () =>
								void sharePublicLink(form.publicToken ?? "", form.title),
						},
					]
				: []),
			...(canEndForm
				? [
						{
							label: isPublished ? "Tutup Formulir" : "Hapus Draft",
							icon: isPublished ? (
								<Lock aria-hidden="true" />
							) : (
								<Trash2 aria-hidden="true" />
							),
							danger: true,
							onClick: () => setConfirmAction(isPublished ? "close" : "delete"),
						},
					]
				: []),
		];

		return (
			<PenilaianStack>
				<div className="max-md:-my-1">
					<Button
						type="button"
						variant="ghost"
						size="sm"
						leftIcon={<ArrowLeft className="size-4" aria-hidden="true" />}
						onClick={() => setSelectedFormId(null)}
					>
						Kembali ke Daftar
					</Button>
				</div>

				<PenilaianSurface className="flex flex-col gap-3 md:gap-4">
					<div className="flex items-start justify-between gap-3 md:flex-wrap">
						<div className="min-w-0 space-y-1">
							<h2 className="text-foreground text-subtitle md:text-title">
								{form.title}
							</h2>
							{form.description && (
								<p className="hidden text-body text-text-secondary md:block">
									{form.description}
								</p>
							)}
						</div>
						<span className="shrink-0">
							<StatusDot tone={statusMeta.tone}>{statusMeta.label}</StatusDot>
						</span>
					</div>

					<details className="group md:hidden">
						<summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-xl bg-surface-subtle px-3.5 font-medium text-caption text-foreground [&::-webkit-details-marker]:hidden">
							Info & jadwal formulir
							<ChevronDown
								className="size-4 text-text-secondary transition-transform group-open:rotate-180 motion-reduce:transition-none"
								aria-hidden="true"
							/>
						</summary>
						<div className="space-y-2 pt-3">
							{form.description && (
								<p className="text-label text-text-secondary">
									{form.description}
								</p>
							)}
							<DetailList items={infoItems} />
							{hasPublicLink && (
								<p className="break-all font-mono text-caption text-text-secondary">
									{buildPublicFormPath(form.publicToken ?? "")}
								</p>
							)}
						</div>
					</details>
					<div className="hidden md:block">
						<DetailList items={infoItems} />
					</div>

					<div className="flex items-center gap-2 md:hidden">
						<Button
							type="button"
							size="sm"
							variant="outline"
							className="min-h-11 flex-1"
							leftIcon={<Eye className="size-4" aria-hidden="true" />}
							onClick={openPreview}
						>
							Pratinjau
						</Button>
						{isDraft && !periodFinal && (
							<Button
								type="button"
								size="sm"
								className="min-h-11 flex-1"
								leftIcon={<Send className="size-4" aria-hidden="true" />}
								disabled={publishMutation.isPending || pubErrors.length > 0}
								onClick={() => setConfirmPublish(true)}
							>
								Publikasikan
							</Button>
						)}
						{mobileMenu.length > 0 && (
							<AppBarMenu items={mobileMenu} label="Aksi formulir lainnya" />
						)}
					</div>

					{form.audience === "EXTERNAL" && form.publicToken && (
						<div className="hidden flex-wrap items-center justify-between gap-2 rounded-xl bg-surface-subtle px-3.5 py-2.5 md:flex">
							<p className="min-w-0 flex-1 truncate font-mono text-caption text-text-secondary">
								{buildPublicFormPath(form.publicToken)}
							</p>
							<div className="flex shrink-0 items-center gap-1.5">
								<Button
									type="button"
									size="sm"
									variant="outline"
									leftIcon={<Copy className="size-3.5" aria-hidden="true" />}
									onClick={() => void copyPublicLink(form.publicToken ?? "")}
								>
									Salin Tautan
								</Button>
								<Button
									type="button"
									size="sm"
									variant="outline"
									leftIcon={<Share2 className="size-3.5" aria-hidden="true" />}
									onClick={() =>
										void sharePublicLink(form.publicToken ?? "", form.title)
									}
								>
									Bagikan Tautan
								</Button>
							</div>
						</div>
					)}

					<div className="hidden flex-wrap items-center justify-between gap-2 border-border border-t pt-3 md:flex">
						<div className="flex flex-wrap items-center gap-2">
							<Button
								type="button"
								size="sm"
								variant="outline"
								leftIcon={<Eye className="size-4" aria-hidden="true" />}
								onClick={openPreview}
							>
								Pratinjau Soal
							</Button>
							{canEditInfo && (
								<Button
									type="button"
									size="sm"
									variant="outline"
									leftIcon={<Edit3 className="size-4" aria-hidden="true" />}
									onClick={openSettings}
								>
									Ubah Info & Jadwal
								</Button>
							)}
						</div>

						<div className="flex flex-wrap items-center gap-2">
							{canEndForm && (
								<Button
									type="button"
									size="sm"
									variant="ghost"
									className="text-danger hover:bg-[var(--danger-tint)] hover:text-danger"
									leftIcon={
										isPublished ? (
											<Lock className="size-4" aria-hidden="true" />
										) : (
											<Trash2 className="size-4" aria-hidden="true" />
										)
									}
									onClick={() =>
										setConfirmAction(isPublished ? "close" : "delete")
									}
								>
									{isPublished ? "Tutup Formulir" : "Hapus Draft"}
								</Button>
							)}
							{isDraft && !periodFinal && (
								<Button
									type="button"
									size="sm"
									leftIcon={<Send className="size-4" aria-hidden="true" />}
									disabled={publishMutation.isPending || pubErrors.length > 0}
									onClick={() => setConfirmPublish(true)}
								>
									Publikasikan
								</Button>
							)}
						</div>
					</div>
				</PenilaianSurface>

				<SectionTabs
					label="Bagian detail formulir"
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
					<div className="space-y-3 md:space-y-4">
						{isDraft && pubErrors.length > 0 && (
							<PenilaianCallout tone="warning" title="Syarat sebelum publikasi">
								<ul className="mt-1 list-disc pl-4">
									{pubErrors.map((msg) => (
										<li key={msg}>{msg}</li>
									))}
								</ul>
							</PenilaianCallout>
						)}

						{isDraft && (
							<div className="flex flex-wrap items-center gap-2">
								<Button
									type="button"
									size="sm"
									className="max-md:min-h-11 max-md:flex-1"
									leftIcon={<Plus className="size-4" aria-hidden="true" />}
									onClick={() =>
										setQuestionEditor({
											open: true,
											index: null,
											initial: null,
										})
									}
								>
									Tambah Pertanyaan
								</Button>
								<span className="md:hidden">
									<AppBarMenu
										label="Pakai templat pertanyaan"
										items={[
											{
												label: "Templat 20 Skala (SR/Maba)",
												icon: <ListChecks aria-hidden="true" />,
												disabled: saveQuestionsMutation.isPending,
												onClick: () => applyTemplate("SR_MABA"),
											},
											{
												label: "Templat 10 Skala (Eksternal)",
												icon: <ListChecks aria-hidden="true" />,
												disabled: saveQuestionsMutation.isPending,
												onClick: () => applyTemplate("EXTERNAL_ASUS_DITMAWA"),
											},
										]}
									/>
								</span>
								<Button
									type="button"
									size="sm"
									variant="outline"
									className="max-md:hidden"
									leftIcon={
										<ListChecks className="size-3.5" aria-hidden="true" />
									}
									disabled={saveQuestionsMutation.isPending}
									onClick={() => applyTemplate("SR_MABA")}
								>
									Templat 20 Skala (SR/Maba)
								</Button>
								<Button
									type="button"
									size="sm"
									variant="outline"
									className="max-md:hidden"
									leftIcon={
										<ListChecks className="size-3.5" aria-hidden="true" />
									}
									disabled={saveQuestionsMutation.isPending}
									onClick={() => applyTemplate("EXTERNAL_ASUS_DITMAWA")}
								>
									Templat 10 Skala (Eksternal)
								</Button>
							</div>
						)}

						{!form.questions.length ? (
							<ListMessage
								title="Belum ada pertanyaan"
								description="Tambahkan pertanyaan manual atau pakai templat cepat di atas."
							/>
						) : (
							<div className="space-y-2 md:space-y-2.5">
								{form.questions.map((q, index) => (
									<PenilaianSurface
										key={q.id}
										className="flex items-start gap-3 p-3 sm:p-4"
										padded={false}
									>
										<span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg bg-surface-subtle text-caption text-text-secondary tabular-nums">
											{index + 1}
										</span>
										<div className="min-w-0 flex-1 space-y-0.5">
											<p className="font-semibold text-foreground text-label md:text-subtitle">
												{q.title}
												{q.required && (
													<span className="ml-1 text-danger">*</span>
												)}
											</p>
											<p className="font-normal text-caption text-text-secondary">
												{FORM_QUESTION_KIND_LABELS[q.kind]}
												{q.kind === "CHOICE" && q.options
													? ` · ${q.options.join(", ")}`
													: ""}
											</p>
											{q.description && (
												<p className="pt-0.5 font-normal text-caption text-text-secondary">
													{q.description}
												</p>
											)}
										</div>

										{isDraft && (
											<span className="-my-1 -mr-1 shrink-0 md:hidden">
												<AppBarMenu
													label={`Aksi pertanyaan ${index + 1}`}
													items={[
														{
															label: "Edit",
															icon: <Edit3 aria-hidden="true" />,
															onClick: () =>
																setQuestionEditor({
																	open: true,
																	index,
																	initial: questionInputs[index] ?? null,
																}),
														},
														{
															label: "Naikkan",
															icon: <ArrowUp aria-hidden="true" />,
															disabled:
																index === 0 || saveQuestionsMutation.isPending,
															onClick: () =>
																persistQuestions(
																	moveItem(questionInputs, index, -1),
																),
														},
														{
															label: "Turunkan",
															icon: <ArrowDown aria-hidden="true" />,
															disabled:
																index === form.questions.length - 1 ||
																saveQuestionsMutation.isPending,
															onClick: () =>
																persistQuestions(
																	moveItem(questionInputs, index, 1),
																),
														},
														{
															label: "Hapus",
															icon: <Trash2 aria-hidden="true" />,
															danger: true,
															disabled: saveQuestionsMutation.isPending,
															onClick: () =>
																persistQuestions(
																	questionInputs.filter((_, i) => i !== index),
																),
														},
													]}
												/>
											</span>
										)}
										{isDraft && (
											<div className="hidden shrink-0 items-center gap-0.5 md:flex">
												<button
													type="button"
													className="n-icon-btn disabled:cursor-not-allowed disabled:opacity-40"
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
													className="n-icon-btn disabled:cursor-not-allowed disabled:opacity-40"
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
													className="n-icon-btn text-danger hover:bg-[var(--danger-tint)] hover:text-danger disabled:cursor-not-allowed disabled:opacity-40"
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
									</PenilaianSurface>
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

				{/* Confirmation sheets */}
				<ConfirmSheet
					open={confirmPublish}
					title="Publikasikan Formulir?"
					description={form.title}
					confirmLabel="Ya, Publikasikan"
					busy={publishMutation.isPending}
					onCancel={() => setConfirmPublish(false)}
					onConfirm={() => publishMutation.mutate({ formId: form.id })}
				>
					<p className="text-body text-foreground">
						Responden langsung dapat mengisi sesuai jadwal. Daftar pertanyaan
						terkunci setelah formulir dipublikasikan.
					</p>
				</ConfirmSheet>

				<ConfirmSheet
					open={confirmAction !== null}
					title={confirmAction === "close" ? "Tutup Formulir?" : "Hapus Draft?"}
					description={form.title}
					confirmLabel={
						confirmAction === "close" ? "Ya, Tutup" : "Ya, Hapus Permanen"
					}
					danger
					busy={closeMutation.isPending || deleteMutation.isPending}
					onCancel={() => setConfirmAction(null)}
					onConfirm={() => {
						if (confirmAction === "close") {
							closeMutation.mutate({ formId: form.id });
						} else if (confirmAction === "delete") {
							deleteMutation.mutate({ formId: form.id });
						}
					}}
				>
					<p className="text-body text-foreground">
						{confirmAction === "close"
							? "Formulir yang ditutup tidak dapat dibuka kembali dan berhenti menerima respons baru."
							: "Draft formulir beserta seluruh pertanyaannya akan dihapus permanen."}
					</p>
				</ConfirmSheet>

				<ConfirmSheet
					open={confirmTemplate !== null}
					title="Ganti Semua Pertanyaan?"
					confirmLabel="Ya, Ganti"
					danger
					busy={saveQuestionsMutation.isPending}
					onCancel={() => setConfirmTemplate(null)}
					onConfirm={() => {
						if (!confirmTemplate) return;
						persistQuestions(buildScaleTemplateQuestions(confirmTemplate));
						setConfirmTemplate(null);
					}}
				>
					<p className="text-body text-foreground">
						{form.questions.length} pertanyaan yang ada akan diganti kerangka{" "}
						{confirmTemplate === "SR_MABA"
							? "20 skala (SR/Maba)"
							: "10 skala (Eksternal)"}
						.
					</p>
				</ConfirmSheet>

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
							toast.success("Pengaturan formulir disimpan.");
							setSelectedFormId(id);
						}}
					/>
				)}
			</PenilaianStack>
		);
	}

	// ── List view ──
	const forms = listQuery.data ?? [];
	const locked = periodStatus === "FINAL";
	const openCreate = () => {
		setEditingForm(null);
		setSettingsOpen(true);
	};

	return (
		<PenilaianStack>
			{locked && forms.length > 0 && (
				<PenilaianCallout tone="warning">
					Periode ini berstatus FINAL. Pembuatan formulir baru, publikasi, dan
					pengecualian respons dikunci.
				</PenilaianCallout>
			)}

			<DataCard
				title="Formulir Penilaian"
				tip="Buat instrumen penilaian Sesama SR atau tautan publik untuk Maba, ASUS, dan Ditmawa."
				actions={
					!locked && forms.length > 0 ? (
						<Button
							type="button"
							size="sm"
							leftIcon={<FilePlus2 className="size-4" aria-hidden="true" />}
							onClick={openCreate}
						>
							Buat Formulir
						</Button>
					) : undefined
				}
			>
				{listQuery.isLoading ? (
					<div className="p-4 sm:p-5">
						<ListSkeleton rows={3} label="Memuat daftar formulir…" />
					</div>
				) : listQuery.error ? (
					<div className="p-4 sm:p-5">
						<ListMessage
							alert
							title="Gagal memuat daftar formulir"
							description={penilaianErrorMessage(listQuery.error)}
							action={
								<Button
									variant="outline"
									size="sm"
									leftIcon={
										<RefreshCw className="size-3.5" aria-hidden="true" />
									}
									onClick={() => void listQuery.refetch()}
								>
									Coba lagi
								</Button>
							}
						/>
					</div>
				) : !forms.length ? (
					<div className="p-4 sm:p-5">
						<ListMessage
							icon={<FilePlus2 aria-hidden="true" />}
							title="Belum ada formulir pada periode ini"
							description={
								locked
									? "Periode sudah FINAL. Pilih periode terbuka untuk membuat formulir."
									: "Buat formulir pertama untuk mulai mengumpulkan penilaian rekan SR atau eksternal."
							}
							action={
								locked ? undefined : (
									<Button
										type="button"
										leftIcon={
											<FilePlus2 className="size-4" aria-hidden="true" />
										}
										onClick={openCreate}
									>
										Buat Formulir
									</Button>
								)
							}
						/>
					</div>
				) : (
					<>
						<div className="border-border border-t md:hidden">
							<CompactList label="Daftar formulir penilaian">
								{forms.map((item) => {
									const meta = FORM_STATUS_META[item.status];
									const supporting = [
										item.audience === "SR"
											? "Sesama SR"
											: `Publik · ${item.respondentRole === "MABA" ? "Maba" : FORM_ROLE_LABELS[item.respondentRole]}`,
										`${item.questionCount} soal`,
										`${item.responseCount} respons`,
									].join(" · ");

									return (
										<CompactRow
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
											onClick={() => {
												setDetailTab("questions");
												setConfirmAction(null);
												setSelectedFormId(item.id);
											}}
										/>
									);
								})}
							</CompactList>
						</div>

						<div className="hidden overflow-x-auto border-border border-t md:block">
							<table className="w-full text-left text-body">
								<thead>
									<tr className="border-border border-b bg-surface-subtle/50 text-caption text-text-secondary">
										<th className="px-5 py-3 font-semibold">Judul Formulir</th>
										<th className="px-3 py-3 font-semibold">Audiens</th>
										<th className="px-3 py-3 text-right font-semibold">Soal</th>
										<th className="px-3 py-3 text-right font-semibold">
											Respons
										</th>
										<th className="px-3 py-3 font-semibold">Status</th>
										<th className="px-5 py-3 text-right font-semibold">Aksi</th>
									</tr>
								</thead>
								<tbody className="divide-y divide-border">
									{forms.map((item) => {
										const meta = FORM_STATUS_META[item.status];
										return (
											<tr
												key={item.id}
												className="transition-colors hover:bg-surface-hover"
											>
												<td className="px-5 py-3 font-semibold text-foreground">
													{item.title}
												</td>
												<td className="px-3 py-3 font-normal text-caption text-text-secondary">
													{item.audience === "SR"
														? "Sesama SR"
														: `Publik · ${item.respondentRole === "MABA" ? "Maba" : FORM_ROLE_LABELS[item.respondentRole]}`}
												</td>
												<td className="px-3 py-3 text-right font-normal text-caption text-text-secondary tabular-nums">
													{item.questionCount}
												</td>
												<td className="px-3 py-3 text-right font-semibold text-foreground tabular-nums">
													{item.responseCount}
												</td>
												<td className="px-3 py-3">
													<StatusDot tone={meta.tone}>{meta.label}</StatusDot>
												</td>
												<td className="px-5 py-3 text-right">
													<Button
														type="button"
														size="sm"
														variant="outline"
														leftIcon={
															<Settings2
																className="size-3.5"
																aria-hidden="true"
															/>
														}
														onClick={() => {
															setDetailTab("questions");
															setConfirmAction(null);
															setSelectedFormId(item.id);
														}}
													>
														Kelola Formulir
													</Button>
												</td>
											</tr>
										);
									})}
								</tbody>
							</table>
						</div>
					</>
				)}
			</DataCard>

			{settingsOpen && (
				<FormSettingsSheet
					key={editingForm?.id ?? "new"}
					open={settingsOpen}
					onOpenChange={setSettingsOpen}
					evaluationPeriodId={evaluationPeriodId}
					existing={editingForm}
					onSaved={(id) => {
						toast.success(
							"Formulir dibuat. Lengkapi pertanyaan lalu publikasikan.",
						);
						setDetailTab("questions");
						setSelectedFormId(id);
					}}
				/>
			)}
		</PenilaianStack>
	);
}
