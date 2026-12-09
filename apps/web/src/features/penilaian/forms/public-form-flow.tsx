"use client";

import { Input } from "@resora/ui/components/input";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
	ArrowLeft,
	Building2,
	CheckCircle2,
	Clock,
	FileQuestion,
	Lock,
	UserRound,
} from "lucide-react";
import Image from "next/image";
import { useState } from "react";
import { toast } from "sonner";
import {
	ListGroup,
	ListMessage,
	ListRow,
	ListSkeleton,
	StatusDot,
} from "@/components/native/list";
import { Button } from "@/components/ui/button";
import { trpc } from "@/utils/trpc";
import {
	FieldGroup,
	PenilaianCallout,
	PenilaianSection,
	PenilaianSurface,
} from "../penilaian-shared";
import { penilaianErrorMessage } from "../penilaian-ui";
import { FormFillSection } from "./form-fill-section";
import { formatFormDateTime } from "./forms-ui";

type Step = "identity" | "building" | "target" | "fill" | "done";

const STEP_INDEX: Record<Step, number> = {
	identity: 1,
	building: 2,
	target: 3,
	fill: 4,
	done: 4,
};

export function PublicFormFlow({ token }: { token: string }) {
	const [step, setStep] = useState<Step>("identity");
	const [respondentNim, setRespondentNim] = useState("");
	const [respondentName, setRespondentName] = useState("");
	const [honeypot, setHoneypot] = useState("");
	const [identityError, setIdentityError] = useState("");

	const [buildingCode, setBuildingCode] = useState("");
	const [selectedTarget, setSelectedTarget] = useState<{
		userId: string;
		name: string;
	} | null>(null);
	const [answers, setAnswers] = useState<Record<string, number | string>>({});
	const [submittedTargets, setSubmittedTargets] = useState<string[]>([]);

	const formQuery = useQuery({
		...trpc.penilaianPublicForm.get.queryOptions({ token }),
		retry: false,
		meta: { errorHandledLocally: true },
	});

	const form = formQuery.data;
	const openForm = form?.state === "OPEN" ? form : null;
	const isOpen = Boolean(openForm);

	const targetsQuery = useQuery({
		...trpc.penilaianPublicForm.targets.queryOptions({
			token,
			buildingCode,
		}),
		enabled: Boolean(isOpen && buildingCode),
		retry: false,
		meta: { errorHandledLocally: true },
	});

	const submitMutation = useMutation({
		...trpc.penilaianPublicForm.submit.mutationOptions(),
		onSuccess: () => {
			if (selectedTarget) {
				setSubmittedTargets((prev) =>
					prev.includes(selectedTarget.userId)
						? prev
						: [...prev, selectedTarget.userId],
				);
			}
			setAnswers({});
			setStep("done");
		},
		onError: (err) => {
			toast.error(penilaianErrorMessage(err));
		},
	});

	const selectedBuilding = openForm?.buildings.find(
		(b) => b.code === buildingCode,
	);

	const handleIdentitySubmit = (event: React.FormEvent) => {
		event.preventDefault();
		const nim = respondentNim.trim();
		const name = respondentName.trim();
		if (nim.length < 3 || nim.length > 32) {
			setIdentityError("NIM harus diisi (3–32 karakter).");
			return;
		}
		if (name.length < 2 || name.length > 120) {
			setIdentityError("Nama lengkap harus diisi (minimal 2 karakter).");
			return;
		}
		setIdentityError("");
		setStep("building");
	};

	const currentStep = STEP_INDEX[step];

	return (
		<div className="resora-workspace min-h-dvh bg-[var(--canvas)] text-foreground">
			<main className="mx-auto flex w-full max-w-xl flex-col gap-5 px-4 py-6 sm:py-8">
				<header className="flex items-center justify-between gap-3">
					<div className="flex items-center gap-2.5">
						<Image
							src="/Logo-Teldorm.png"
							alt="Logo Tel-U Dormitory"
							width={937}
							height={1024}
							priority
							className="h-9 w-auto object-contain"
						/>
						<div>
							<p className="text-foreground text-subtitle">
								RESORA<span className="text-primary">.</span>
							</p>
							<p className="font-normal text-caption text-text-secondary">
								Formulir Penilaian SR
							</p>
						</div>
					</div>
					{openForm && step !== "done" && (
						<span className="rounded-full bg-surface px-3 py-1 text-caption text-text-secondary tabular-nums shadow-[var(--elevation-card)]">
							Langkah {currentStep} / 4
						</span>
					)}
				</header>

				{formQuery.isLoading ? (
					<ListSkeleton rows={4} label="Memuat formulir…" />
				) : formQuery.error ? (
					<ListMessage
						alert
						title="Gagal memuat formulir"
						description={penilaianErrorMessage(formQuery.error)}
						action={
							<Button
								variant="outline"
								size="sm"
								onClick={() => void formQuery.refetch()}
							>
								Coba lagi
							</Button>
						}
					/>
				) : !form || form.state === "NOT_FOUND" ? (
					<ListMessage
						icon={<FileQuestion aria-hidden="true" />}
						title="Formulir tidak ditemukan"
						description="Tautan formulir tidak valid atau belum dipublikasikan."
					/>
				) : form.state === "NOT_YET" ? (
					<ListMessage
						icon={<Clock aria-hidden="true" />}
						tone="info"
						title={form.title}
						description={`Formulir belum dibuka. Pengisian dibuka pada ${formatFormDateTime(form.opensAt)}.`}
					/>
				) : !openForm ? (
					<ListMessage
						icon={<Lock aria-hidden="true" />}
						tone="warning"
						title={form.title}
						description={`Formulir telah ditutup pada ${formatFormDateTime(form.closesAt)}.`}
					/>
				) : (
					<>
						<PenilaianSurface className="space-y-1.5">
							<h1 className="text-foreground text-title">{openForm.title}</h1>
							{openForm.description && (
								<p className="whitespace-pre-line text-body text-text-secondary">
									{openForm.description}
								</p>
							)}
							<p className="pt-1 font-normal text-caption text-text-secondary">
								Batas pengisian: {formatFormDateTime(openForm.closesAt)}
							</p>
						</PenilaianSurface>

						{step === "identity" && (
							<PenilaianSurface>
								<form
									onSubmit={handleIdentitySubmit}
									noValidate
									className="space-y-4"
								>
									<div className="space-y-0.5">
										<h2 className="text-foreground text-subtitle">
											1. Identitas Responden
										</h2>
										<p className="font-normal text-caption text-text-secondary">
											Digunakan untuk validasi satu respons per SR.
										</p>
									</div>

									{identityError && (
										<PenilaianCallout tone="danger" alert>
											{identityError}
										</PenilaianCallout>
									)}

									<FieldGroup htmlFor="pub-nim" label="NIM">
										<Input
											id="pub-nim"
											value={respondentNim}
											onChange={(e) => setRespondentNim(e.target.value)}
											placeholder="Contoh: 1301220001"
											maxLength={32}
											autoComplete="off"
											required
										/>
									</FieldGroup>

									<FieldGroup htmlFor="pub-name" label="Nama Lengkap">
										<Input
											id="pub-name"
											value={respondentName}
											onChange={(e) => setRespondentName(e.target.value)}
											placeholder="Nama lengkap sesuai data mahasiswa"
											maxLength={120}
											autoComplete="name"
											required
										/>
									</FieldGroup>

									<div className="sr-only" aria-hidden="true">
										<label htmlFor="pub-website">Website</label>
										<input
											id="pub-website"
											type="text"
											name="website"
											tabIndex={-1}
											autoComplete="off"
											value={honeypot}
											onChange={(e) => setHoneypot(e.target.value)}
										/>
									</div>

									<Button type="submit" size="lg" fullWidth>
										Lanjut Pilih Gedung
									</Button>
								</form>
							</PenilaianSurface>
						)}

						{step === "building" && (
							<PenilaianSection
								title="2. Pilih Gedung Asrama"
								description={`${respondentName} (${respondentNim})`}
								action={
									<Button
										type="button"
										variant="ghost"
										size="sm"
										leftIcon={
											<ArrowLeft className="size-4" aria-hidden="true" />
										}
										onClick={() => setStep("identity")}
									>
										Ubah Identitas
									</Button>
								}
							>
								{!openForm.buildings.length ? (
									<ListMessage
										icon={<Building2 aria-hidden="true" />}
										title="Belum ada data gedung"
										description="Daftar gedung aktif belum tersedia untuk formulir ini."
									/>
								) : (
									<ListGroup label="Daftar gedung">
										{openForm.buildings.map((building) => (
											<ListRow
												key={building.code}
												leading={<Building2 aria-hidden="true" />}
												tone="primary"
												title={building.name}
												supporting={`Kode gedung: ${building.code}`}
												chevron
												onClick={() => {
													setBuildingCode(building.code);
													setSelectedTarget(null);
													setStep("target");
												}}
											/>
										))}
									</ListGroup>
								)}
							</PenilaianSection>
						)}

						{step === "target" && (
							<PenilaianSection
								title="3. Pilih Senior Resident"
								description={selectedBuilding?.name ?? buildingCode}
								action={
									<Button
										type="button"
										variant="ghost"
										size="sm"
										leftIcon={
											<ArrowLeft className="size-4" aria-hidden="true" />
										}
										onClick={() => setStep("building")}
									>
										Ganti Gedung
									</Button>
								}
							>
								{targetsQuery.isLoading ? (
									<ListSkeleton rows={4} label="Memuat daftar SR…" />
								) : targetsQuery.error ? (
									<ListMessage
										alert
										title="Gagal memuat daftar SR"
										description={penilaianErrorMessage(targetsQuery.error)}
										action={
											<Button
												variant="outline"
												size="sm"
												onClick={() => void targetsQuery.refetch()}
											>
												Coba lagi
											</Button>
										}
									/>
								) : !targetsQuery.data?.length ? (
									<ListMessage
										icon={<UserRound aria-hidden="true" />}
										title="Tidak ada SR di gedung ini"
										description="Pilih gedung lain untuk melanjutkan."
									/>
								) : (
									<ListGroup label="Daftar SR target">
										{targetsQuery.data.map((target) => {
											const ratedInSession = submittedTargets.includes(
												target.userId,
											);
											return (
												<ListRow
													key={target.userId}
													leading={<UserRound aria-hidden="true" />}
													tone={ratedInSession ? "success" : "primary"}
													title={target.name}
													supporting={
														selectedBuilding?.name ?? `Gedung ${buildingCode}`
													}
													onClick={
														ratedInSession
															? undefined
															: () => {
																	setAnswers({});
																	setSelectedTarget(target);
																	setStep("fill");
																}
													}
													trailing={
														ratedInSession ? (
															<StatusDot tone="success">Terkirim</StatusDot>
														) : (
															<span className="rounded-md bg-primary-tint px-2.5 py-1 text-caption text-primary-text">
																Nilai
															</span>
														)
													}
												/>
											);
										})}
									</ListGroup>
								)}
							</PenilaianSection>
						)}

						{step === "fill" && selectedTarget && (
							<div className="space-y-3">
								<div className="flex items-center justify-between gap-2">
									<Button
										type="button"
										variant="ghost"
										size="sm"
										leftIcon={
											<ArrowLeft className="size-4" aria-hidden="true" />
										}
										onClick={() => setStep("target")}
									>
										Pilih SR Lain
									</Button>
									<span className="font-normal text-caption text-text-secondary">
										{selectedBuilding?.name ?? buildingCode}
									</span>
								</div>

								<FormFillSection
									targetName={selectedTarget.name}
									targetMeta={
										selectedBuilding?.name ?? `Gedung ${buildingCode}`
									}
									questions={openForm.questions}
									answers={answers}
									onChangeAnswers={setAnswers}
									isSubmitting={submitMutation.isPending}
									onSubmit={() => {
										submitMutation.mutate({
											token,
											respondentNim: respondentNim.trim(),
											respondentName: respondentName.trim(),
											buildingCode,
											targetUserId: selectedTarget.userId,
											answers,
											...(honeypot ? { website: honeypot } : {}),
										});
									}}
								/>
							</div>
						)}

						{step === "done" && (
							<PenilaianSurface className="space-y-4 text-center">
								<span className="mx-auto inline-flex size-12 items-center justify-center rounded-full bg-[var(--success-tint)] text-success">
									<CheckCircle2 className="size-6" aria-hidden="true" />
								</span>
								<div className="space-y-1">
									<h2 className="text-foreground text-title">
										Penilaian Terkirim
									</h2>
									<p className="text-body text-text-secondary">
										Terima kasih, {respondentName}. Respons untuk{" "}
										<strong className="text-foreground">
											{selectedTarget?.name}
										</strong>{" "}
										telah tercatat.
									</p>
								</div>
								<div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
									<Button
										type="button"
										onClick={() => {
											setSelectedTarget(null);
											setAnswers({});
											setStep("target");
										}}
									>
										Nilai SR Lain di Gedung Ini
									</Button>
									<Button
										type="button"
										variant="outline"
										onClick={() => {
											setSelectedTarget(null);
											setAnswers({});
											setStep("building");
										}}
									>
										Ganti Gedung
									</Button>
								</div>
							</PenilaianSurface>
						)}
					</>
				)}
			</main>
		</div>
	);
}
