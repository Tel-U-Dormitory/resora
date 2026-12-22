"use client";

import {
	CheckCircle,
	Clock,
	LockSimple,
	MagnifyingGlass,
	WarningCircle,
} from "@phosphor-icons/react";
import { Badge } from "@resora/ui/components/badge";
import { Button } from "@resora/ui/components/button";
import { Card, CardBody, CardHeader } from "@resora/ui/components/card";
import { EmptyState } from "@resora/ui/components/empty-state";
import { SelectField, TextField } from "@resora/ui/components/field";
import { LoadingBar } from "@resora/ui/components/loading-bar";
import { SkeletonRow } from "@resora/ui/components/skeleton";
import { useMutation, useQuery } from "@tanstack/react-query";
import * as React from "react";
import { notify } from "@/lib/notify";
import { trpc } from "@/utils/trpc";
import { formErrorMessage } from "./form-errors";
import { findMissingRequiredIds, QuestionRenderer } from "./question-renderer";

export interface PublicFormViewProps {
	token: string;
}

function formatDateTime(iso: string): string {
	const d = new Date(iso);
	if (Number.isNaN(d.getTime())) return iso;
	return new Intl.DateTimeFormat("id-ID", {
		day: "numeric",
		month: "long",
		year: "numeric",
		hour: "2-digit",
		minute: "2-digit",
		timeZone: "Asia/Jakarta",
	}).format(d);
}

export function PublicFormView({ token }: PublicFormViewProps) {
	const [respondentNim, setRespondentNim] = React.useState("");
	const [respondentName, setRespondentName] = React.useState("");
	const [buildingCode, setBuildingCode] = React.useState("");
	const [targetUserId, setTargetUserId] = React.useState("");
	const [website, setWebsite] = React.useState("");
	const [answers, setAnswers] = React.useState<Record<string, number | string>>(
		{},
	);
	const [missingIds, setMissingIds] = React.useState<Set<string>>(new Set());
	const [submitError, setSubmitError] = React.useState<string | null>(null);
	const [submittedTargets, setSubmittedTargets] = React.useState<string[]>([]);
	const [lastSubmittedName, setLastSubmittedName] = React.useState<
		string | null
	>(null);

	const formQuery = useQuery({
		...trpc.penilaianPublicForm.get.queryOptions({ token }),
		enabled: Boolean(token),
		retry: false,
	});

	const targetsQuery = useQuery({
		...trpc.penilaianPublicForm.targets.queryOptions({
			token,
			buildingCode,
		}),
		enabled:
			Boolean(token) &&
			formQuery.data?.state === "OPEN" &&
			Boolean(buildingCode),
		retry: false,
	});

	const submitMutation = useMutation(
		trpc.penilaianPublicForm.submit.mutationOptions(),
	);

	const data = formQuery.data;
	const openData = data?.state === "OPEN" ? data : null;
	const targets = targetsQuery.data ?? [];
	const selectedTarget = targets.find((t) => t.userId === targetUserId) ?? null;

	async function handleSubmit(e: React.FormEvent) {
		e.preventDefault();
		if (data?.state !== "OPEN") return;
		setSubmitError(null);

		if (respondentNim.trim().length < 3 || respondentName.trim().length < 2) {
			setSubmitError("Lengkapi NIM (min. 3 karakter) dan nama lengkap kamu.");
			return;
		}
		if (!buildingCode || !targetUserId) {
			setSubmitError("Pilih gedung dan SR target terlebih dahulu.");
			return;
		}

		const missing = findMissingRequiredIds(data.questions, answers);
		if (missing.length > 0) {
			setMissingIds(new Set(missing));
			const first = document.getElementById(`question-${missing[0]}`);
			first?.scrollIntoView({ behavior: "smooth", block: "center" });
			setSubmitError(
				`${missing.length} pertanyaan wajib belum diisi. Lengkapi terlebih dahulu.`,
			);
			return;
		}

		try {
			await submitMutation.mutateAsync({
				token,
				respondentNim: respondentNim.trim(),
				respondentName: respondentName.trim(),
				buildingCode,
				targetUserId,
				answers,
				website: website || undefined,
			});
			setSubmittedTargets((prev) => [...new Set([...prev, targetUserId])]);
			setLastSubmittedName(selectedTarget?.name ?? "SR");
			setTargetUserId("");
			setAnswers({});
			setMissingIds(new Set());
			notify.success("Terima kasih! Respons penilaian berhasil dikirim.");
		} catch (error) {
			const message = formErrorMessage(error);
			setSubmitError(message);
			notify.error(message);
		}
	}

	return (
		<main
			className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col gap-5 px-4 py-8"
			data-testid="screen-FRM-PUBLIC"
		>
			<header className="flex items-center justify-between gap-3">
				<div>
					<p className="rs-text-eyebrow text-[var(--rs-brand-ink)]">
						RESORA · FORMULIR PENILAIAN
					</p>
					<h1 className="rs-text-page-title text-[var(--rs-ink)]">
						{data && "title" in data ? data.title : "Formulir penilaian"}
					</h1>
				</div>
				<Badge tone="neutral">Tanpa login</Badge>
			</header>

			{formQuery.isLoading ? (
				<Card>
					<CardBody className="flex flex-col gap-3">
						<LoadingBar label="Memuat formulir" />
						<SkeletonRow />
						<SkeletonRow />
						<SkeletonRow />
					</CardBody>
				</Card>
			) : formQuery.isError ? (
				<EmptyState
					illustration={<WarningCircle size={40} />}
					title="Formulir tidak dapat dimuat"
					description={formErrorMessage(
						formQuery.error,
						"Tautan formulir tidak valid atau server sedang sibuk.",
					)}
					data-testid="public-form-error-state"
				/>
			) : !data || data.state === "NOT_FOUND" ? (
				<EmptyState
					illustration={<MagnifyingGlass size={40} />}
					title="Formulir tidak ditemukan"
					description="Periksa kembali tautan yang kamu terima dari pengurus asrama."
					data-testid="public-form-not-found"
				/>
			) : data.state === "NOT_YET" ? (
				<EmptyState
					illustration={<Clock size={40} />}
					title="Formulir belum dibuka"
					description={`Pengisian formulir ini dibuka mulai ${formatDateTime(data.opensAt)} WIB.`}
					data-testid="public-form-not-yet"
				/>
			) : data.state === "CLOSED" ? (
				<EmptyState
					illustration={<LockSimple size={40} />}
					title="Formulir sudah ditutup"
					description={`Batas pengisian telah berakhir pada ${formatDateTime(data.closesAt)} WIB.`}
					data-testid="public-form-closed"
				/>
			) : lastSubmittedName ? (
				<Card data-testid="public-form-success-card">
					<CardHeader
						eyebrow="TERKIRIM"
						title={`Penilaian untuk ${lastSubmittedName} berhasil disimpan`}
						action={
							<Badge
								tone="success"
								icon={<CheckCircle size={14} weight="fill" />}
							>
								Berhasil
							</Badge>
						}
					>
						<p className="rs-text-support mt-1 text-[var(--rs-ink-muted)]">
							Identitas dan pilihan gedung kamu tetap tersimpan agar kamu bisa
							langsung menilai SR lain di gedung yang sama.
						</p>
					</CardHeader>
					<CardBody className="flex flex-wrap items-center justify-between gap-3 pt-0">
						<span className="rs-text-meta rs-tabular text-[var(--rs-ink-muted)]">
							{submittedTargets.length} SR sudah kamu nilai pada sesi ini.
						</span>
						<Button
							type="button"
							variant="primary"
							data-testid="public-form-next-sr-btn"
							onClick={() => setLastSubmittedName(null)}
						>
							Nilai SR berikutnya
						</Button>
					</CardBody>
				</Card>
			) : !openData ? null : (
				<form
					onSubmit={(e) => void handleSubmit(e)}
					className="flex flex-col gap-5"
				>
					{openData.description && (
						<Card padding="default">
							<p className="rs-text-body text-[var(--rs-ink-muted)]">
								{openData.description}
							</p>
							<p className="rs-text-caption rs-tabular mt-2 text-[var(--rs-ink-subtle)]">
								Batas pengisian: {formatDateTime(openData.closesAt)} WIB
							</p>
						</Card>
					)}

					<Card as="section" aria-label="Identitas responden dan target SR">
						<CardHeader
							eyebrow="LANGKAH 1"
							title="Identitas responden & pilih SR"
						>
							<p className="rs-text-support mt-1 text-[var(--rs-ink-muted)]">
								Isi identitas kamu lalu pilih gedung dan SR yang akan dinilai.
							</p>
						</CardHeader>
						<CardBody className="flex flex-col gap-3.5 pt-0">
							<div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
								<TextField
									id="public-nim"
									label="NIM / Nomor identitas"
									required
									value={respondentNim}
									onChange={(e) => setRespondentNim(e.target.value)}
									placeholder="Contoh: 1202269901"
									data-testid="public-nim-input"
								/>
								<TextField
									id="public-name"
									label="Nama lengkap"
									required
									value={respondentName}
									onChange={(e) => setRespondentName(e.target.value)}
									placeholder="Tulis nama lengkap kamu"
									data-testid="public-name-input"
								/>
							</div>

							<SelectField
								id="public-building"
								label="Gedung asrama"
								value={buildingCode}
								onChange={(e) => {
									setBuildingCode(e.target.value);
									setTargetUserId("");
								}}
								options={[
									{ value: "", label: "Pilih gedung..." },
									...openData.buildings.map((b) => ({
										value: b.code,
										label: b.name,
									})),
								]}
								data-testid="public-building-select"
							/>

							{buildingCode && (
								<SelectField
									id="public-target"
									label="SR yang dinilai"
									value={targetUserId}
									disabled={targetsQuery.isLoading}
									onChange={(e) => setTargetUserId(e.target.value)}
									options={[
										{
											value: "",
											label: targetsQuery.isLoading
												? "Memuat daftar SR..."
												: "Pilih nama SR...",
										},
										...targets.map((t) => ({
											value: t.userId,
											label: submittedTargets.includes(t.userId)
												? `${t.name} (Sudah dinilai)`
												: t.name,
										})),
									]}
									data-testid="public-target-select"
								/>
							)}

							{/* Honeypot anti-bot tersembunyi */}
							<div className="sr-only" aria-hidden="true">
								<label htmlFor="public-website">Website</label>
								<input
									id="public-website"
									tabIndex={-1}
									autoComplete="off"
									value={website}
									onChange={(e) => setWebsite(e.target.value)}
								/>
							</div>
						</CardBody>
					</Card>

					{targetUserId && (
						<Card as="section" aria-label="Pertanyaan formulir">
							<CardHeader
								eyebrow="LANGKAH 2"
								title={`Isi penilaian untuk ${selectedTarget?.name ?? "SR"}`}
							/>
							<CardBody className="flex flex-col gap-4 pt-0">
								{submitError && (
									<div
										role="alert"
										data-testid="public-form-submit-error"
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
									questions={openData.questions}
									answers={answers}
									missingIds={missingIds}
									onChange={(qid, val) => {
										setAnswers((prev) => ({ ...prev, [qid]: val }));
										setMissingIds((prev) => {
											if (!prev.has(qid)) return prev;
											const next = new Set(prev);
											next.delete(qid);
											return next;
										});
									}}
								/>

								<div className="flex justify-end">
									<Button
										type="submit"
										variant="primary"
										loading={submitMutation.isPending}
										data-testid="public-form-submit-btn"
									>
										Kirim penilaian
									</Button>
								</div>
							</CardBody>
						</Card>
					)}
				</form>
			)}
		</main>
	);
}
