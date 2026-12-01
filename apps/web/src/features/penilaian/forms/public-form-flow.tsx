"use client";

import { Input } from "@resora/ui/components/input";
import { Label } from "@resora/ui/components/label";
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
import {
	ListGroup,
	ListMessage,
	ListRow,
	ListSkeleton,
	SectionLabel,
	StatusDot,
} from "@/components/native/list";
import { Button } from "@/components/ui/button";
import { trpc } from "@/utils/trpc";
import { penilaianErrorMessage } from "../penilaian-ui";
import { FormFillSection } from "./form-fill-section";
import { formatFormDateTime } from "./forms-ui";

type Step = "identity" | "building" | "target" | "fill" | "done";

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
	const [submitError, setSubmitError] = useState("");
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
			setSubmitError("");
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
			setSubmitError(penilaianErrorMessage(err));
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

	return (
		<div className="resora-workspace min-h-dvh bg-[var(--canvas)] text-foreground">
			<main className="mx-auto flex w-full max-w-xl flex-col gap-4 px-4 py-6 sm:py-8">
				<header className="flex items-center justify-between gap-3">
					{/* Same brand mark as the login page, on a light surface. */}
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
							<p className="font-extrabold text-base text-foreground leading-none tracking-tight">
								RESORA<span className="text-primary">.</span>
							</p>
							<p className="text-[11px] text-text-secondary">
								Formulir Penilaian SR
							</p>
						</div>
					</div>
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
						<section className="rounded-2xl border border-border bg-surface p-4">
							<h1 className="font-bold text-foreground text-lg leading-snug">
								{openForm.title}
							</h1>
							{openForm.description && (
								<p className="mt-1 whitespace-pre-line text-sm text-text-secondary">
									{openForm.description}
								</p>
							)}
							<p className="mt-2 text-text-secondary text-xs">
								Batas pengisian: {formatFormDateTime(openForm.closesAt)}
							</p>
						</section>

						{step === "identity" && (
							<form
								onSubmit={handleIdentitySubmit}
								noValidate
								className="space-y-4 rounded-2xl border border-border bg-surface p-4"
							>
								<div>
									<h2 className="font-bold text-base text-foreground">
										1. Identitas Responden
									</h2>
									<p className="text-text-secondary text-xs">
										Digunakan untuk validasi satu respons per SR.
									</p>
								</div>

								{identityError && (
									<p
										role="alert"
										className="rounded-xl border border-border bg-[var(--danger-tint)] px-3.5 py-2.5 font-medium text-danger text-xs"
									>
										{identityError}
									</p>
								)}

								<div className="space-y-1.5">
									<Label htmlFor="pub-nim">NIM</Label>
									<Input
										id="pub-nim"
										value={respondentNim}
										onChange={(e) => setRespondentNim(e.target.value)}
										placeholder="Contoh: 1301220001"
										maxLength={32}
										autoComplete="off"
										required
									/>
								</div>

								<div className="space-y-1.5">
									<Label htmlFor="pub-name">Nama lengkap</Label>
									<Input
										id="pub-name"
										value={respondentName}
										onChange={(e) => setRespondentName(e.target.value)}
										placeholder="Nama lengkap sesuai data mahasiswa"
										maxLength={120}
										autoComplete="name"
										required
									/>
								</div>

								{/* Honeypot field: stays hidden and empty for real users. */}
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

								<Button type="submit" className="min-h-11 w-full">
									Lanjut Pilih Gedung
								</Button>
							</form>
						)}

						{step === "building" && (
							<section className="space-y-3">
								<div className="flex items-center justify-between gap-2">
									<button
										type="button"
										onClick={() => setStep("identity")}
										className="inline-flex min-h-10 items-center gap-1.5 rounded-lg px-2 font-semibold text-sm text-text-secondary hover:bg-surface-hover"
									>
										<ArrowLeft className="size-4" aria-hidden="true" />
										Ubah identitas
									</button>
									<span className="text-text-secondary text-xs">
										{respondentName} ({respondentNim})
									</span>
								</div>

								<SectionLabel>2. Pilih gedung asrama</SectionLabel>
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
							</section>
						)}

						{step === "target" && (
							<section className="space-y-3">
								<div className="flex items-center justify-between gap-2">
									<button
										type="button"
										onClick={() => setStep("building")}
										className="inline-flex min-h-10 items-center gap-1.5 rounded-lg px-2 font-semibold text-sm text-text-secondary hover:bg-surface-hover"
									>
										<ArrowLeft className="size-4" aria-hidden="true" />
										Ganti gedung
									</button>
									<span className="text-text-secondary text-xs">
										{selectedBuilding?.name ?? buildingCode}
									</span>
								</div>

								<SectionLabel>3. Pilih Senior Resident</SectionLabel>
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
																	setSubmitError("");
																	setAnswers({});
																	setSelectedTarget(target);
																	setStep("fill");
																}
													}
													trailing={
														ratedInSession ? (
															<StatusDot tone="success">Terkirim</StatusDot>
														) : (
															<span className="rounded-lg bg-[var(--primary-tint)] px-2.5 py-1 font-semibold text-[var(--primary-text)] text-xs">
																Nilai
															</span>
														)
													}
												/>
											);
										})}
									</ListGroup>
								)}
							</section>
						)}

						{step === "fill" && selectedTarget && (
							<section className="space-y-3">
								<div className="flex items-center justify-between gap-2">
									<button
										type="button"
										onClick={() => {
											setSubmitError("");
											setStep("target");
										}}
										className="inline-flex min-h-10 items-center gap-1.5 rounded-lg px-2 font-semibold text-sm text-text-secondary hover:bg-surface-hover"
									>
										<ArrowLeft className="size-4" aria-hidden="true" />
										Pilih SR lain
									</button>
									<span className="text-text-secondary text-xs">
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
									serverError={submitError}
									onSubmit={() => {
										setSubmitError("");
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
							</section>
						)}

						{step === "done" && (
							<section className="space-y-4 rounded-2xl border border-border bg-surface p-5 text-center">
								<span className="mx-auto inline-flex size-12 items-center justify-center rounded-full bg-[var(--success-tint)] text-success">
									<CheckCircle2 className="size-6" aria-hidden="true" />
								</span>
								<div className="space-y-1">
									<h2 className="font-bold text-base text-foreground">
										Penilaian Terkirim
									</h2>
									<p className="text-sm text-text-secondary">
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
										className="min-h-11"
										onClick={() => {
											setSelectedTarget(null);
											setAnswers({});
											setStep("target");
										}}
									>
										Nilai SR lain di gedung ini
									</Button>
									<Button
										type="button"
										variant="outline"
										className="min-h-11"
										onClick={() => {
											setSelectedTarget(null);
											setAnswers({});
											setStep("building");
										}}
									>
										Ganti gedung
									</Button>
								</div>
							</section>
						)}
					</>
				)}
			</main>
		</div>
	);
}
