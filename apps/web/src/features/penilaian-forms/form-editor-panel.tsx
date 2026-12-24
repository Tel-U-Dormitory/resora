"use client";

import {
	CaretLeft,
	ChartBar,
	CheckCircle,
	Copy,
	Eye,
	LockSimple,
	NotePencil,
	Plus,
	ShareNetwork,
	Sparkle,
	Trash,
} from "@phosphor-icons/react";
import type { ActionMenuItem } from "@resora/ui/components/action-menu";
import { ActionMenu } from "@resora/ui/components/action-menu";
import { Badge } from "@resora/ui/components/badge";
import { Button } from "@resora/ui/components/button";
import { Card, CardBody, CardHeader } from "@resora/ui/components/card";
import { Chip } from "@resora/ui/components/chip";
import { Dialog } from "@resora/ui/components/dialog";
import {
	SelectField,
	TextAreaField,
	TextField,
} from "@resora/ui/components/field";
import { PageHeader } from "@resora/ui/components/page-header";
import { SkeletonRow } from "@resora/ui/components/skeleton";
import { useKembali } from "@resora/ui/hooks/use-kembali";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as React from "react";
import type { PilihanTab } from "@/components/pola/tab-ikon";
import { TabIkon, useArah } from "@/components/pola/tab-ikon";
import { Urutkan } from "@/components/pola/urutkan";
import { formErrorMessage } from "@/features/penilaian-forms/form-errors";
import { FormResultsPanel } from "@/features/penilaian-forms/form-results-panel";
import { QuestionRenderer } from "@/features/penilaian-forms/question-renderer";
import { perute } from "@/lib/navigasi";
import { notify } from "@/lib/notify";
import { trpc } from "@/utils/trpc";
import type { FormQuestionKind } from "./question-renderer";

type Audience = "SR" | "EXTERNAL";

type RespondentRole = "SR" | "MABA" | "ASUS" | "DITMAWA" | "KKA" | "HELP_DESK";

type TargetScope = "BUILDING" | "DEPARTMENT" | "ALL";

type LinkedComponent = "NONE" | "SR_MABA" | "EXTERNAL_ASUS_DITMAWA";

interface EditableQuestion {
	localId: string;
	kind: FormQuestionKind;
	title: string;
	description: string;
	required: boolean;
	options: string[];
}

export interface FormEditorPanelProps {
	formId: string;
	/** Sub-tab yang dibuka pertama (dari menu baris daftar). */
	initialTab?: FormEditorTab;
	onBack: () => void;
	onDeleted: () => void;
}

export type FormEditorTab = "editor" | "preview" | "results";

const MAX_QUESTIONS = 40;

const TAB: PilihanTab<FormEditorTab>[] = [
	{
		id: "editor",
		label: "Susun",
		Ikon: NotePencil,
		testId: "form-subtab-editor",
	},
	{
		id: "preview",
		label: "Pratinjau",
		Ikon: Eye,
		testId: "form-subtab-preview",
	},
	{
		id: "results",
		label: "Hasil",
		Ikon: ChartBar,
		testId: "form-subtab-results",
	},
];

function toLocalInputValue(iso: string): string {
	const d = new Date(iso);
	if (Number.isNaN(d.getTime())) return "";
	const pad = (n: number) => String(n).padStart(2, "0");
	// Tampilkan dalam WIB (+07:00) agar konsisten dengan aturan waktu RESORA.
	const wib = new Date(d.getTime() + 7 * 3_600_000);
	return `${wib.getUTCFullYear()}-${pad(wib.getUTCMonth() + 1)}-${pad(wib.getUTCDate())}T${pad(wib.getUTCHours())}:${pad(wib.getUTCMinutes())}`;
}

function fromLocalInputValue(localValue: string): string {
	if (!localValue) return new Date().toISOString();
	return `${localValue}:00+07:00`;
}

function buildScaleTemplate(count: number, prefix: string): EditableQuestion[] {
	const items: EditableQuestion[] = Array.from({ length: count }, (_, i) => ({
		localId: `tpl-${count}-${i + 1}-${Date.now()}`,
		kind: "SCALE_5" as const,
		title: `${prefix} — Indikator ${i + 1}`,
		description: "",
		required: true,
		options: [],
	}));
	if (count < MAX_QUESTIONS)
		items.push({
			localId: `tpl-${count}-note-${Date.now()}`,
			kind: "PARAGRAPH",
			title: "Catatan atau masukan tambahan (opsional)",
			description: "Saran membangun untuk peningkatan kinerja SR.",
			required: false,
			options: [],
		});
	return items;
}

export function FormEditorPanel({
	formId,
	initialTab = "editor",
	onBack,
	onDeleted,
}: FormEditorPanelProps) {
	const queryClient = useQueryClient();
	const [subTab, setSubTab] = React.useState<FormEditorTab>(initialTab);
	const arah = useArah(TAB, subTab);
	const formQuery = useQuery({
		...trpc.penilaian.forms.get.queryOptions({ formId }),
		enabled: Boolean(formId),
		retry: false,
	});
	const [title, setTitle] = React.useState("");
	const [description, setDescription] = React.useState("");
	const [audience, setAudience] = React.useState<Audience>("SR");
	const [respondentRole, setRespondentRole] =
		React.useState<RespondentRole>("SR");
	const [targetScope, setTargetScope] = React.useState<TargetScope>("BUILDING");
	const [linkedComponent, setLinkedComponent] =
		React.useState<LinkedComponent>("NONE");
	const [cycleNumber, setCycleNumber] = React.useState("1");
	const [opensAtLocal, setOpensAtLocal] = React.useState("");
	const [closesAtLocal, setClosesAtLocal] = React.useState("");
	const [questions, setQuestions] = React.useState<EditableQuestion[]>([]);
	const [templateCountInput, setTemplateCountInput] = React.useState<
		string | null
	>(null);
	const [previewAnswers, setPreviewAnswers] = React.useState<
		Record<string, number | string>
	>({});
	const [confirmAction, setConfirmAction] = React.useState<
		"publish" | "close" | "delete" | null
	>(null);
	// Perubahan yang belum disimpan tidak ditimpa saat data dimuat ulang.
	const asal = React.useRef<{
		atur?: string;
		soal?: string;
		/** Baru disimpan: data server berikutnya menggantikan isian. */
		simpanAtur?: boolean;
		simpanSoal?: boolean;
	}>({});
	const isiAtur = JSON.stringify([
		title,
		description,
		audience,
		respondentRole,
		targetScope,
		linkedComponent,
		cycleNumber,
		opensAtLocal,
		closesAtLocal,
	]);
	const isiSoal = JSON.stringify(questions.map(({ localId, ...q }) => q));
	const kotorAtur =
		asal.current.atur !== undefined && asal.current.atur !== isiAtur;
	const kotorSoal =
		asal.current.soal !== undefined && asal.current.soal !== isiSoal;
	const kotor = kotorAtur || kotorSoal;
	const [keluar, setKeluar] = React.useState<(() => void) | null>(null);
	const kotorRef = React.useRef(false);
	const lepas = React.useRef(false);
	kotorRef.current = kotor && !lepas.current;
	React.useEffect(() => {
		perute.penjaga = (lanjut) => {
			if (kotorRef.current && lanjut) setKeluar(() => lanjut);
			return kotorRef.current;
		};
		return () => {
			perute.penjaga = null;
		};
	}, []);
	const mintaKembali = () => (kotor ? setKeluar(() => onBack) : onBack());
	useKembali(true, mintaKembali);
	React.useEffect(() => {
		const data = formQuery.data;
		if (!data) return;
		const soal = data.questions.map((q) => ({
			localId: q.id,
			kind: q.kind,
			title: q.title,
			description: q.description ?? "",
			required: q.required,
			options: q.options ?? [],
		}));
		if (!kotorAtur || asal.current.simpanAtur) {
			const tanggal = {
				buka: toLocalInputValue(data.opensAt),
				tutup: toLocalInputValue(data.closesAt),
			};
			setTitle(data.title);
			setDescription(data.description ?? "");
			setAudience(data.audience);
			setRespondentRole(data.respondentRole);
			setTargetScope(data.targetScope);
			setLinkedComponent(data.linkedComponent);
			setCycleNumber(String(data.cycleNumber));
			setOpensAtLocal(tanggal.buka);
			setClosesAtLocal(tanggal.tutup);
			// Urutannya sama dengan isiAtur.
			asal.current.atur = JSON.stringify([
				data.title,
				data.description ?? "",
				data.audience,
				data.respondentRole,
				data.targetScope,
				data.linkedComponent,
				String(data.cycleNumber),
				tanggal.buka,
				tanggal.tutup,
			]);
			asal.current.simpanAtur = false;
		}
		if (!kotorSoal || asal.current.simpanSoal) {
			setQuestions(soal);
			asal.current.soal = JSON.stringify(soal.map(({ localId, ...q }) => q));
			asal.current.simpanSoal = false;
		}
	}, [formQuery.data]);
	const updateMutation = useMutation(
		trpc.penilaian.forms.update.mutationOptions(),
	);
	const saveQuestionsMutation = useMutation(
		trpc.penilaian.forms.saveQuestions.mutationOptions(),
	);
	const publishMutation = useMutation(
		trpc.penilaian.forms.publish.mutationOptions(),
	);
	const closeMutation = useMutation(
		trpc.penilaian.forms.close.mutationOptions(),
	);
	const deleteMutation = useMutation(
		trpc.penilaian.forms.remove.mutationOptions(),
	);
	const busy =
		updateMutation.isPending ||
		saveQuestionsMutation.isPending ||
		publishMutation.isPending ||
		closeMutation.isPending ||
		deleteMutation.isPending;
	if (formQuery.isLoading) {
		return (
			<Card>
				<CardBody className="flex flex-col gap-3">
					<SkeletonRow />
					<SkeletonRow />
				</CardBody>
			</Card>
		);
	}
	const form = formQuery.data;
	if (!form) {
		return (
			<Card>
				<CardBody className="flex flex-col gap-3">
					<p className="rs-text-body text-[var(--rs-ink-muted)]">
						Formulir tidak ditemukan.
					</p>
					<div>
						<Button type="button" variant="secondary" onClick={onBack}>
							Kembali ke daftar
						</Button>
					</div>
				</CardBody>
			</Card>
		);
	}
	const isDraft = form.status === "DRAFT";
	const isPublished = form.status === "PUBLISHED";
	const isClosed = form.status === "CLOSED";
	const periodFinal = form.periodStatus === "FINAL";
	const canEditSettings = !isClosed && !periodFinal;
	const canEditQuestions = isDraft && !periodFinal;
	const publicUrl =
		form.publicToken && typeof window !== "undefined"
			? `${window.location.origin}/f/${form.publicToken}`
			: form.publicToken
				? `/f/${form.publicToken}`
				: null;
	async function handleSaveSettings() {
		try {
			await updateMutation.mutateAsync({
				formId,
				title: title.trim(),
				description: description.trim() || null,
				audience,
				respondentRole,
				targetScope,
				linkedComponent,
				cycleNumber: Math.max(
					1,
					Math.min(12, Number.parseInt(cycleNumber, 10) || 1),
				),
				opensAt: fromLocalInputValue(opensAtLocal),
				closesAt: fromLocalInputValue(closesAtLocal),
			});
			asal.current.simpanAtur = true;
			await queryClient.invalidateQueries({
				queryKey: [["penilaian", "forms"]],
			});
			notify.success("Sip, pengaturan formulir tersimpan.");
			return true;
		} catch (error) {
			notify.error(formErrorMessage(error));
			return false;
		}
	}
	async function handleSaveQuestions() {
		try {
			await saveQuestionsMutation.mutateAsync({
				formId,
				questions: questions.map((q) => ({
					kind: q.kind,
					title: q.title.trim() || "Pertanyaan",
					description: q.description.trim() || null,
					required: q.required,
					options:
						q.kind === "CHOICE"
							? q.options.map((o) => o.trim()).filter(Boolean)
							: null,
				})),
			});
			asal.current.simpanSoal = true;
			await queryClient.invalidateQueries({
				queryKey: [["penilaian", "forms"]],
			});
			notify.success(`Sip, ${questions.length} pertanyaan tersimpan.`);
			return true;
		} catch (error) {
			notify.error(formErrorMessage(error));
			return false;
		}
	}
	async function handleLifecycleConfirm() {
		if (!confirmAction) return;
		try {
			if (confirmAction === "publish") {
				// Yang terbit harus sama dengan yang terlihat di layar.
				if (
					(kotorAtur && !(await handleSaveSettings())) ||
					(kotorSoal && !(await handleSaveQuestions()))
				)
					return;
				await publishMutation.mutateAsync({ formId });
				notify.success("Formulirnya sudah tayang!");
			} else if (confirmAction === "close") {
				await closeMutation.mutateAsync({ formId });
				notify.success("Formulir ditutup. Sampai jumpa di edisi berikutnya.");
			} else if (confirmAction === "delete") {
				await deleteMutation.mutateAsync({ formId });
				notify.success("Draf formulir dihapus.");
				setConfirmAction(null);
				lepas.current = true;
				kotorRef.current = false;
				await queryClient.invalidateQueries({
					queryKey: [["penilaian", "forms"]],
				});
				onDeleted();
				return;
			}
			setConfirmAction(null);
			await queryClient.invalidateQueries({
				queryKey: [["penilaian", "forms"]],
			});
		} catch (error) {
			setConfirmAction(null);
			notify.error(formErrorMessage(error));
		}
	}
	async function handleCopyLink() {
		if (!publicUrl) return;
		try {
			await navigator.clipboard.writeText(publicUrl);
			notify.success("Tautan tersalin. Tinggal tempel!");
		} catch {
			notify.error("Tautannya belum tersalin. Coba lagi, ya.");
		}
	}
	async function handleShareLink() {
		if (!publicUrl) return;
		if (typeof navigator !== "undefined" && "share" in navigator) {
			try {
				await navigator.share({
					title: form?.title ?? "Formulir Penilaian RESORA",
					url: publicUrl,
				});
				return;
			} catch {
				// Pengguna membatalkan dialog bagikan.
			}
		}
		await handleCopyLink();
	}
	function addQuestion(kind: FormQuestionKind = "SCALE_5") {
		if (questions.length >= MAX_QUESTIONS) {
			notify.error(`Maksimal ${MAX_QUESTIONS} pertanyaan per formulir.`);
			return;
		}
		setQuestions((prev) => [
			...prev,
			{
				localId: `new-${Date.now()}-${prev.length}`,
				kind,
				title: "",
				description: "",
				required: true,
				options: kind === "CHOICE" ? ["Opsi 1", "Opsi 2"] : [],
			},
		]);
	}
	const scaleCount = questions.filter((q) => q.kind === "SCALE_5").length;
	const isExternalComponent = linkedComponent === "EXTERNAL_ASUS_DITMAWA";
	const templateCount =
		templateCountInput ?? (isExternalComponent ? "10" : "20");
	function loadScaleTemplate() {
		const count = Number(templateCount);
		if (!Number.isInteger(count) || count < 1 || count > MAX_QUESTIONS) {
			notify.error(`Isi jumlah soal skala 1–${MAX_QUESTIONS}.`);
			return;
		}
		setQuestions(
			buildScaleTemplate(
				count,
				isExternalComponent ? "Evaluasi Eksternal" : "Evaluasi SR/Maba",
			),
		);
		notify.success(`Kerangka ${count} pertanyaan skala dimuat.`);
	}
	const menuFormulir: (ActionMenuItem | false | null | undefined | "")[] = [
		publicUrl && {
			label: "Salin tautan publik",
			icon: <Copy size={18} />,
			testId: "form-copy-public-link",
			onSelect: () => void handleCopyLink(),
		},
		publicUrl && {
			label: "Bagikan",
			icon: <ShareNetwork size={18} />,
			onSelect: () => void handleShareLink(),
		},
		isPublished &&
			!periodFinal && {
				label: "Tutup formulir",
				icon: <LockSimple size={18} />,
				testId: "form-close-btn",
				onSelect: () => setConfirmAction("close"),
			},
		isDraft &&
			!periodFinal &&
			!form.hasResponses && {
				label: "Hapus draf",
				icon: <Trash size={18} />,
				tone: "danger",
				testId: "form-delete-draft-btn",
				onSelect: () => setConfirmAction("delete"),
			},
	];
	return (
		<div className="flex flex-col gap-5" data-testid="form-editor-panel">
			<Dialog
				open={keluar !== null}
				onOpenChange={(o) => !o && setKeluar(null)}
				title="Yakin pergi tanpa menyimpan?"
				description="Perubahan yang belum disimpan bakal hilang."
				cancelLabel="Lanjut mengedit"
				confirmLabel="Keluar"
				confirmTone="danger"
				onConfirm={() => {
					lepas.current = true;
					kotorRef.current = false;
					setKeluar(null);
					if (keluar) setTimeout(keluar, 150);
				}}
			/>
			<div className="flex flex-col gap-2">
				<Button
					type="button"
					variant="ghost"
					size="sm"
					className="self-start"
					leadingIcon={<CaretLeft size={16} />}
					onClick={mintaKembali}
				>
					Daftar formulir
				</Button>
				<PageHeader
					title={form.title}
					menuLabel="Aksi formulir"
					action={
						isDraft && !periodFinal ? (
							<Button
								type="button"
								variant="primary"
								leadingIcon={<CheckCircle size={18} />}
								data-testid="form-publish-btn"
								onClick={() => setConfirmAction("publish")}
							>
								Terbitkan
							</Button>
						) : undefined
					}
					menu={menuFormulir.filter((x) => !!x)}
				/>
				<div className="flex items-center gap-2">
					<Badge
						tone={isPublished ? "success" : isDraft ? "warning" : "neutral"}
						data-testid="form-editor-status-badge"
					>
						{isPublished ? "Terbit" : isDraft ? "Draf" : "Tutup"}
					</Badge>
					{kotor && <Badge tone="warning">Belum disimpan</Badge>}
					<span className="rs-text-meta text-[var(--rs-ink-muted)]">
						{form.audience === "EXTERNAL"
							? "Publik, tanpa login"
							: "Internal SR"}
					</span>
				</div>
			</div>
			{publicUrl && (
				<Card padding="default">
					<p className="rs-text-caption text-[var(--rs-ink-muted)]">
						Tautan publik
					</p>
					<p
						className="rs-text-meta mt-1 break-all text-[var(--rs-ink)]"
						data-testid="form-public-url-text"
					>
						{publicUrl}
					</p>
				</Card>
			)}
			<TabIkon
				label="Mode pengelolaan formulir"
				pilihan={TAB}
				nilai={subTab}
				ubah={setSubTab}
			/>
			<div key={subTab} className="k-dua-penuh" data-arah={arah}>
				{subTab === "editor" && (
					<div className="k-situs-meja">
						<aside className="k-situs-samping k-samping-dulu @container">
							<Card as="section" aria-label="Pengaturan formulir">
								<CardHeader title={"Identitas & jadwal formulir"}>
									{isPublished && (
										<p className="rs-text-support mt-1 text-[var(--rs-ink-muted)]">
											Setelah terbit, hanya judul, deskripsi, dan waktu tutup
											yang bisa diubah.
										</p>
									)}
								</CardHeader>
								<CardBody className="flex flex-col gap-4 pt-0">
									<TextField
										id="edit-form-title"
										label="Judul formulir"
										value={title}
										disabled={!canEditSettings}
										onChange={(e) => setTitle(e.target.value)}
										data-testid="edit-form-title"
									/>
									<TextAreaField
										id="edit-form-desc"
										label="Deskripsi (opsional)"
										rows={2}
										value={description}
										disabled={!canEditSettings}
										onChange={(e) => setDescription(e.target.value)}
									/>
									<div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
										<SelectField
											id="edit-form-audience"
											label="Audiens"
											value={audience}
											disabled={!isDraft}
											onChange={(e) => {
												const next = e.target.value as Audience;
												setAudience(next);
												if (next === "SR") setRespondentRole("SR");
												else if (respondentRole === "SR")
													setRespondentRole("MABA");
											}}
											options={[
												{ value: "SR", label: "Internal SR (wajib login)" },
												{
													value: "EXTERNAL",
													label: "Eksternal (tautan publik tanpa login)",
												},
											]}
										/>
										<SelectField
											id="edit-form-role"
											label="Peran responden"
											value={respondentRole}
											disabled={!isDraft}
											onChange={(e) =>
												setRespondentRole(e.target.value as RespondentRole)
											}
											options={
												audience === "SR"
													? [{ value: "SR", label: "Sesama SR" }]
													: [
															{ value: "MABA", label: "Mahasiswa Baru (Maba)" },
															{ value: "ASUS", label: "Asrama / ASUS" },
															{ value: "DITMAWA", label: "Ditmawa" },
															{ value: "KKA", label: "KKA" },
															{ value: "HELP_DESK", label: "Help Desk" },
														]
											}
										/>
										<SelectField
											id="edit-form-scope"
											label="Cakupan target SR"
											value={targetScope}
											disabled={!isDraft}
											onChange={(e) =>
												setTargetScope(e.target.value as TargetScope)
											}
											options={[
												{ value: "BUILDING", label: "SR segedung" },
												...(audience === "SR"
													? [{ value: "DEPARTMENT", label: "SR sedepartemen" }]
													: []),
												{ value: "ALL", label: "Semua SR aktif" },
											]}
										/>
										<SelectField
											id="edit-form-component"
											label="Komponen tertaut ke rekap"
											value={linkedComponent}
											disabled={!isDraft}
											onChange={(e) =>
												setLinkedComponent(e.target.value as LinkedComponent)
											}
											options={[
												{
													value: "NONE",
													label: "Tidak ditautkan (survei lepas)",
												},
												{
													value: "SR_MABA",
													label: "GForm SR/Maba (50%)",
												},
												{
													value: "EXTERNAL_ASUS_DITMAWA",
													label: "Evaluasi eksternal (di luar nilai total)",
												},
											]}
										/>
										<TextField
											id="edit-form-opens"
											label="Waktu buka (WIB)"
											type="datetime-local"
											value={opensAtLocal}
											disabled={!isDraft}
											onChange={(e) => setOpensAtLocal(e.target.value)}
										/>
										<TextField
											id="edit-form-closes"
											label="Waktu tutup (WIB)"
											type="datetime-local"
											value={closesAtLocal}
											disabled={!canEditSettings}
											onChange={(e) => setClosesAtLocal(e.target.value)}
										/>
									</div>
									<div className="flex items-center justify-between gap-3">
										<div className="w-32">
											<TextField
												id="edit-form-cycle"
												label="Siklus ke-"
												type="number"
												min={1}
												max={12}
												value={cycleNumber}
												disabled={!isDraft}
												onChange={(e) => setCycleNumber(e.target.value)}
											/>
										</div>
										{canEditSettings && (
											<Button
												type="button"
												variant="secondary"
												loading={updateMutation.isPending}
												data-testid="save-form-settings-btn"
												onClick={() => void handleSaveSettings()}
											>
												Simpan pengaturan
											</Button>
										)}
									</div>
								</CardBody>
							</Card>
						</aside>
						<Card as="section" aria-label="Daftar pertanyaan formulir">
							<CardHeader
								title={`Pertanyaan (${questions.length}/${MAX_QUESTIONS})`}
								action={
									<Badge tone="neutral">
										<span className="rs-tabular">
											{scaleCount}
											{" skala"}
										</span>
									</Badge>
								}
							>
								<p className="rs-text-support mt-1 text-[var(--rs-ink-muted)]">
									{"Jumlah soal bebas, hingga "}
									{MAX_QUESTIONS}. Nilai setiap respons dihitung ke skala 100.
									Membuat kerangka mengganti daftar soal di bawah.
								</p>
							</CardHeader>
							<CardBody className="flex flex-col gap-4 pt-0">
								{canEditQuestions && (
									<div className="flex flex-wrap items-end gap-2">
										<div className="w-36">
											<TextField
												id="template-scale-count"
												label="Jumlah soal skala"
												type="number"
												min={1}
												max={MAX_QUESTIONS}
												value={templateCount}
												data-testid="template-scale-count-input"
												onChange={(e) => setTemplateCountInput(e.target.value)}
											/>
										</div>
										<Button
											type="button"
											size="sm"
											variant="secondary"
											leadingIcon={<Sparkle size={16} />}
											data-testid="template-scale-btn"
											onClick={loadScaleTemplate}
										>
											Buat kerangka
										</Button>
										<Button
											type="button"
											size="sm"
											variant="ghost"
											leadingIcon={<Plus size={16} />}
											data-testid="add-question-btn"
											onClick={() => addQuestion("SCALE_5")}
										>
											Tambah pertanyaan
										</Button>
									</div>
								)}
								{questions.length === 0 ? (
									<p className="rs-text-support text-[var(--rs-ink-muted)]">
										{
											'Belum ada pertanyaan. Klik "Tambah pertanyaan" atau "Buat kerangka".'
										}
									</p>
								) : (
									<Urutkan
										items={questions}
										kunci={(q) => q.localId}
										nama={(q, i) => q.title || `Pertanyaan ${i + 1}`}
										onUbah={setQuestions}
										label="Urutan pertanyaan"
										className="k-soal"
									>
										{(q, index, pegangan) => (
											<div
												data-testid={`builder-question-${index}`}
												onPointerDown={
													canEditQuestions
														? undefined
														: (e) => e.stopPropagation()
												}
												className="rounded-rs-md bg-[var(--rs-glass-bg-thick)] p-3.5 shadow-[var(--rs-glass-highlight),var(--rs-shadow-1)]"
											>
												<div className="mb-3 flex items-center gap-2">
													{canEditQuestions && pegangan}
													<p className="rs-text-title rs-tabular text-[var(--rs-ink)]">
														{"Pertanyaan "}
														{index + 1}
													</p>
													{canEditQuestions && (
														<ActionMenu
															label={`Aksi pertanyaan ${index + 1}`}
															items={[
																{
																	label: "Hapus pertanyaan",
																	icon: <Trash size={18} />,
																	tone: "danger",
																	onSelect: () =>
																		setQuestions((prev) =>
																			prev.filter((_, i) => i !== index),
																		),
																},
															]}
														/>
													)}
												</div>
												<div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
													<div className="sm:col-span-2">
														<TextField
															id={`q-title-${index}`}
															label="Teks pertanyaan"
															value={q.title}
															disabled={!canEditQuestions}
															onChange={(e) =>
																setQuestions((prev) =>
																	prev.map((item, i) =>
																		i === index
																			? { ...item, title: e.target.value }
																			: item,
																	),
																)
															}
														/>
													</div>
													<SelectField
														id={`q-kind-${index}`}
														label="Jenis"
														value={q.kind}
														disabled={!canEditQuestions}
														onChange={(e) => {
															const nextKind = e.target
																.value as EditableQuestion["kind"];
															setQuestions((prev) =>
																prev.map((item, i) =>
																	i === index
																		? {
																				...item,
																				kind: nextKind,
																				options:
																					nextKind === "CHOICE" &&
																					item.options.length < 2
																						? ["Opsi 1", "Opsi 2"]
																						: item.options,
																			}
																		: item,
																),
															);
														}}
														options={[
															{ value: "SCALE_5", label: "Skala 1–5" },
															{ value: "CHOICE", label: "Pilihan tunggal" },
															{ value: "SHORT_TEXT", label: "Teks pendek" },
															{ value: "PARAGRAPH", label: "Paragraf" },
														]}
													/>
												</div>
												{q.kind === "CHOICE" && (
													<div className="mt-3 flex flex-col gap-2">
														<p className="rs-text-caption text-[var(--rs-ink-muted)]">
															Opsi pilihan (minimal 2, maks. 10)
														</p>
														{q.options.map((opt, optIdx) => (
															<div
																key={`${q.localId}-opt-${optIdx}`}
																className="flex items-center gap-2"
															>
																<div className="flex-1">
																	<TextField
																		id={`q-${index}-opt-${optIdx}`}
																		label={`Opsi ${optIdx + 1}`}
																		value={opt}
																		disabled={!canEditQuestions}
																		onChange={(e) =>
																			setQuestions((prev) =>
																				prev.map((item, i) =>
																					i === index
																						? {
																								...item,
																								options: item.options.map(
																									(o, oi) =>
																										oi === optIdx
																											? e.target.value
																											: o,
																								),
																							}
																						: item,
																				),
																			)
																		}
																	/>
																</div>
																{canEditQuestions && q.options.length > 2 && (
																	<Button
																		type="button"
																		size="sm"
																		variant="ghost"
																		onClick={() =>
																			setQuestions((prev) =>
																				prev.map((item, i) =>
																					i === index
																						? {
																								...item,
																								options: item.options.filter(
																									(_, oi) => oi !== optIdx,
																								),
																							}
																						: item,
																				),
																			)
																		}
																	>
																		<Trash size={15} />
																	</Button>
																)}
															</div>
														))}
														{canEditQuestions && q.options.length < 10 && (
															<div>
																<Button
																	type="button"
																	size="sm"
																	variant="ghost"
																	onClick={() =>
																		setQuestions((prev) =>
																			prev.map((item, i) =>
																				i === index
																					? {
																							...item,
																							options: [
																								...item.options,
																								`Opsi ${item.options.length + 1}`,
																							],
																						}
																					: item,
																			),
																		)
																	}
																>
																	Tambah opsi
																</Button>
															</div>
														)}
													</div>
												)}
												<div className="mt-3 flex items-center gap-2">
													<Chip
														selected={q.required}
														disabled={!canEditQuestions}
														onClick={() =>
															setQuestions((prev) =>
																prev.map((item, i) =>
																	i === index
																		? { ...item, required: !item.required }
																		: item,
																),
															)
														}
													>
														{q.required ? "Wajib diisi" : "Opsional"}
													</Chip>
												</div>
											</div>
										)}
									</Urutkan>
								)}
								{canEditQuestions && (
									<div className="flex justify-end">
										<Button
											type="button"
											variant="primary"
											loading={saveQuestionsMutation.isPending}
											data-testid="save-form-questions-btn"
											onClick={() => void handleSaveQuestions()}
										>
											Simpan pertanyaan
										</Button>
									</div>
								)}
							</CardBody>
						</Card>
					</div>
				)}
				{subTab === "preview" && (
					<Card
						className="mx-auto w-full max-w-3xl"
						as="section"
						aria-label="Pratinjau formulir"
					>
						<CardHeader title={title || form.title}>
							{description && (
								<p className="rs-text-support mt-1 text-[var(--rs-ink-muted)]">
									{description}
								</p>
							)}
						</CardHeader>
						<CardBody className="pt-0">
							{questions.length === 0 ? (
								<p className="rs-text-support text-[var(--rs-ink-muted)]">
									Belum ada pertanyaan untuk ditampilkan pada pratinjau.
								</p>
							) : (
								<QuestionRenderer
									questions={questions.map((q) => ({
										id: q.localId,
										kind: q.kind,
										title: q.title || "Pertanyaan tanpa judul",
										description: q.description || null,
										required: q.required,
										options: q.kind === "CHOICE" ? q.options : null,
									}))}
									answers={previewAnswers}
									onChange={(qid, val) =>
										setPreviewAnswers((prev) => ({ ...prev, [qid]: val }))
									}
								/>
							)}
						</CardBody>
					</Card>
				)}
				{subTab === "results" && (
					<FormResultsPanel formId={formId} periodFinal={periodFinal} />
				)}
			</div>
			<Dialog
				open={Boolean(confirmAction)}
				onOpenChange={(open) => {
					if (!open && !busy) setConfirmAction(null);
				}}
				title={
					confirmAction === "publish"
						? "Terbitkan formulir ini?"
						: confirmAction === "close"
							? "Tutup formulir ini?"
							: "Hapus draf formulir?"
				}
				description={
					confirmAction === "publish"
						? "Setelah diterbitkan, daftar pertanyaan, audiens, cakupan target, dan komponen tertaut akan terkunci."
						: confirmAction === "close"
							? "Responden tidak lagi dapat mengirim jawaban baru setelah formulir ditutup."
							: "Draf beserta seluruh pertanyaannya akan dihapus permanen."
				}
				confirmLabel={
					confirmAction === "publish"
						? "Ya, terbitkan"
						: confirmAction === "close"
							? "Ya, tutup formulir"
							: "Ya, hapus draf"
				}
				confirmTone={confirmAction === "delete" ? "danger" : "primary"}
				confirmLoading={busy}
				closeDisabled={busy}
				onConfirm={() => void handleLifecycleConfirm()}
			/>
		</div>
	);
}
