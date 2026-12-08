"use client";

import { Input } from "@resora/ui/components/input";

import { Textarea } from "@resora/ui/components/textarea";

import { AlertCircle } from "lucide-react";
import type { Route } from "next";
import { useState } from "react";
import { toast } from "sonner";

import { Page } from "@/components/native/page";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
	parseRegistrationDraft,
	type RegistrationErrors,
	RegistrationFields,
} from "@/features/event-registration/public";
import {
	attendanceQueryKeys,
	getPersonalTrpc,
	queryClient,
} from "@/utils/trpc";
import {
	eventErrorMessage,
	formatEventTime,
	parseWibDateTimeInput,
	toWibDateTimeInput,
} from "../../../components/event-feedback";
import { refreshAttendanceQueries } from "../../../utils/internal-event-queries";

import {
	type DraftEditorProps,
	fieldClass,
	timeRangeMessage,
	useDraftEditor,
} from "./form-model";
import { RosterFields } from "./roster-fields";
import { ScheduleFields } from "./schedule-fields";
import { SessionFields } from "./session-fields";
export function DraftEditor(props: DraftEditorProps) {
	const [registrationErrors, setRegistrationErrors] =
		useState<RegistrationErrors>({});
	const view = useDraftEditor(props);
	if (!view) return null;
	const {
		initial,
		advancedMode,
		eventId,
		draft,
		setDraft,
		committeeMode,
		frozenCommittee,
		committee,
		submitLock,
		start,
		end,
		error,
		setError,
		reason,
		setReason,
		fullEditing,
		editorTitle,
		endError,
		setEndError,
		saving,
		setSaving,
		restoredAt,
		confirmDiscard,
		setConfirmDiscard,
		discardLocalDraft,
		formRef,
		errorRef,
		invalidFieldId,
		setInvalidFieldId,
		router,
		create,
		createRegistration,
		registration,
		setRegistration,
		edit,
		advanced,
		invitedCount,
		dtOnly,
	} = view;
	const registrationMode = Boolean(props.registrationAccount);
	const backHref = registrationMode
		? "/events?view=registration"
		: dtOnly
			? "/dt?tab=events"
			: "/events?view=manage";
	return (
		<Page
			task
			title={editorTitle}
			subtitle={
				advancedMode
					? "Perubahan administratif dicatat dalam audit"
					: registrationMode
						? "Informasi event dan pengaturan pendaftaran"
						: "Informasi event dan undangan"
			}
			back={backHref as Route}
			className="resora-events resora-events-editor"
		>
			<div className="grid w-full min-w-0 grid-cols-[minmax(0,1fr)] gap-5">
				{advancedMode ? (
					<p className="text-body text-muted-foreground">
						Perubahan administratif memerlukan alasan dan dicatat dalam audit.
						Field yang tersedia mengikuti status event dan kehadiran terkini.
					</p>
				) : (
					!registrationMode && (
						<p className="text-body text-muted-foreground">
							Peserta dapat ditinjau setelah draft disimpan.
						</p>
					)
				)}
				{restoredAt && (
					<div
						role="status"
						className="resora-event-form flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-surface-subtle p-4 text-body"
					>
						<div className="min-w-0 space-y-1">
							<p className="font-semibold text-foreground">
								Draf di perangkat ini dipulihkan. Belum dikirim.
							</p>
							<p className="font-normal text-caption text-muted-foreground">
								Disimpan lokal: {formatEventTime(restoredAt)}
							</p>
						</div>
						{confirmDiscard ? (
							<div className="flex flex-wrap items-center gap-2">
								<Button
									type="button"
									variant="danger"
									size="sm"
									onClick={discardLocalDraft}
								>
									Ya, hapus draf
								</Button>
								<Button
									type="button"
									variant="outline"
									size="sm"
									onClick={() => setConfirmDiscard(false)}
								>
									Batal
								</Button>
							</div>
						) : (
							<Button
								type="button"
								variant="outline"
								size="sm"
								onClick={() => setConfirmDiscard(true)}
							>
								Hapus draf
							</Button>
						)}
					</div>
				)}
				<form
					ref={formRef}
					aria-busy={saving}
					className="resora-event-form space-y-5"
					onSubmitCapture={() => setInvalidFieldId("")}
					onChangeCapture={(event) => {
						if (invalidFieldId && event.target.id === invalidFieldId) {
							setInvalidFieldId("");
							setError("");
						}
					}}
					onInvalidCapture={(event) => {
						event.preventDefault();
						setEndError("");
						const field = formRef.current?.querySelector<
							HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
						>("input:invalid, textarea:invalid, select:invalid");
						const details = field?.closest("details");
						if (details) details.open = true;
						if (registrationMode && field) {
							for (const name of ["opensAt", "closesAt"] as const)
								if (field.id.endsWith(`-${name}`))
									setRegistrationErrors({ [name]: field.validationMessage });
						}
						setInvalidFieldId(field?.id ?? "");
						setError(field?.validationMessage || "Periksa kembali isian form.");
					}}
					onSubmit={async (event) => {
						event.preventDefault();
						if (submitLock.current) return;
						setError("");
						setEndError("");
						if (advancedMode && !reason.trim()) {
							setError("Alasan perubahan administratif wajib diisi.");
							return;
						}
						if (
							committeeMode &&
							!frozenCommittee &&
							(!draft.committeeId || !committee.data || committee.isError)
						) {
							setError(
								"Pilih kepanitiaan dan tunggu daftar anggota berhasil dimuat.",
							);
							return;
						}
						const startDate =
							advancedMode && start === toWibDateTimeInput(initial.startsAt)
								? new Date(initial.startsAt)
								: parseWibDateTimeInput(start);
						const endDate =
							advancedMode && end === toWibDateTimeInput(initial.endsAt)
								? new Date(initial.endsAt)
								: parseWibDateTimeInput(end);
						if (
							!Number.isFinite(startDate.getTime()) ||
							!Number.isFinite(endDate.getTime())
						) {
							setEndError("Isi waktu mulai dan selesai yang valid.");
							return;
						}
						if (endDate <= startDate) {
							setEndError(timeRangeMessage);
							return;
						}
						const registrationInput = registrationMode
							? parseRegistrationDraft(registration)
							: undefined;
						if (registrationInput) {
							setRegistrationErrors(registrationInput.errors);
							if (!registrationInput.config) {
								const field = Object.keys(registrationInput.errors)[0];
								const input = formRef.current?.querySelector<HTMLInputElement>(
									`input[id$="-${field}"]`,
								);
								setInvalidFieldId(input?.id ?? "");
								setError("Periksa kembali pengaturan pendaftaran.");
								return;
							}
						}
						submitLock.current = true;
						setSaving(true);
						let saved = false;
						try {
							const input = {
								...draft,
								startsAt: startDate.toISOString(),
								endsAt: endDate.toISOString(),
							};
							const id =
								eventId ??
								(registrationInput?.config
									? (
											await createRegistration.mutateAsync({
												event: {
													title: input.title,
													description: input.description,
													startsAt: input.startsAt,
													endsAt: input.endsAt,
													session: input.session,
												},
												registration: registrationInput.config,
											})
										).eventId
									: (await create.mutateAsync(input)).eventId);
							if (eventId && advancedMode) {
								if (advancedMode === "FULL")
									await advanced.mutateAsync({
										eventId,
										mode: "FULL",
										draft: input,
										reason,
									});
								else
									await advanced.mutateAsync({
										eventId,
										mode: "LIMITED",
										title: draft.title,
										description: draft.description ?? "",
										reason,
										...(advancedMode === "LIMITED" &&
										end !== toWibDateTimeInput(initial.endsAt)
											? { endsAt: input.endsAt }
											: {}),
									});
							} else if (eventId)
								await edit.mutateAsync({ eventId, draft: input });
							saved = true;
							if (registrationMode && props.registrationAccount)
								void queryClient.invalidateQueries({
									queryKey: getPersonalTrpc(
										props.registrationAccount,
									).activity.listManagedEvents.pathKey(),
								});
							await refreshAttendanceQueries(
								queryClient,
								attendanceQueryKeys,
							).catch(() => {});
							if (registrationMode)
								toast.success("Draft event dengan pendaftaran tersimpan.");
							router.push(
								registrationMode
									? `/events/${id}/registration`
									: `/events/${id}`,
							);
						} catch (cause) {
							if (
								cause instanceof Error &&
								cause.message.includes("Event end must follow start")
							)
								setEndError(timeRangeMessage);
							else setError(eventErrorMessage(cause));
						} finally {
							if (!saved) {
								submitLock.current = false;
								setSaving(false);
							}
						}
					}}
				>
					{(error || endError) && (
						<div
							ref={errorRef}
							id="event-form-error"
							tabIndex={-1}
							role="alert"
							className="focus-ring scroll-mt-24 rounded-xl border border-destructive/25 bg-destructive/5 p-4 text-body outline-none"
						>
							<p className="flex items-center gap-2 font-semibold">
								<AlertCircle className="size-4 shrink-0" aria-hidden="true" />
								Periksa form sebelum menyimpan
							</p>
							<p className="mt-2">{error || endError}</p>
							{(endError || invalidFieldId) && (
								<a
									className="mt-2 inline-flex min-h-11 items-center font-medium text-primary underline underline-offset-4"
									href={`#${endError ? "event-end" : invalidFieldId}`}
									onClick={(event) => {
										event.preventDefault();
										const field = document.getElementById(
											endError ? "event-end" : invalidFieldId,
										);
										const details = field?.closest("details");
										if (details) details.open = true;
										field?.focus();
										field?.scrollIntoView({ block: "center" });
									}}
								>
									Perbaiki isian
								</a>
							)}
						</div>
					)}
					<fieldset disabled={saving} className="min-w-0 space-y-5">
						<legend className="sr-only">Informasi dan pengaturan event</legend>
						<Card>
							<div className="border-border border-b p-5">
								<h2 className="text-subtitle">Informasi event</h2>
								<p className="mt-1 text-body text-muted-foreground">
									Judul dan deskripsi yang akan dilihat peserta.
								</p>
							</div>
							<CardContent className="grid min-w-0 grid-cols-1 gap-5">
								<label
									htmlFor="event-title"
									className="block min-w-0 text-label"
								>
									Judul event{" "}
									<span className="font-normal text-caption text-muted-foreground">
										(wajib)
									</span>
									<Input
										id="event-title"
										aria-invalid={invalidFieldId === "event-title" || undefined}
										aria-describedby={
											invalidFieldId === "event-title"
												? "event-form-error"
												: undefined
										}
										placeholder="Contoh: Rapat koordinasi bulanan"
										required
										maxLength={200}
										className={fieldClass}
										value={draft.title}
										onChange={(e) =>
											setDraft({ ...draft, title: e.target.value })
										}
									/>
								</label>
								<label
									htmlFor="event-description"
									className="block min-w-0 text-label"
								>
									Deskripsi{" "}
									<span className="font-normal text-caption text-muted-foreground">
										(opsional)
									</span>
									<Textarea
										id="event-description"
										aria-invalid={
											invalidFieldId === "event-description" || undefined
										}
										className={fieldClass}
										maxLength={5000}
										value={draft.description}
										onChange={(e) =>
											setDraft({ ...draft, description: e.target.value })
										}
									/>
								</label>
							</CardContent>
						</Card>
						{advancedMode !== "METADATA" && <ScheduleFields view={view} />}
						{fullEditing && (
							<>
								<SessionFields view={view} />
								{!registrationMode && <RosterFields view={view} />}
							</>
						)}
						{registrationMode && (
							<RegistrationFields
								draft={registration}
								errors={registrationErrors}
								disabled={saving}
								onChange={(next) => {
									setRegistration(next);
									setRegistrationErrors({});
								}}
							/>
						)}
						{advancedMode && (
							<label
								htmlFor="form-field-3"
								className="block space-y-2 text-body"
							>
								Alasan perubahan administratif
								<Textarea
									id="form-field-3"
									required
									maxLength={2000}
									className={fieldClass}
									value={reason}
									disabled={saving}
									onChange={(e) => setReason(e.target.value)}
								/>
							</label>
						)}
					</fieldset>
					<div className="resora-event-form-actions z-10 flex items-center justify-between gap-3 rounded-2xl border border-border bg-surface p-4 shadow-md">
						<div className="min-w-0 text-body">
							<p className="font-semibold">
								{registrationMode
									? "Draft pendaftaran"
									: fullEditing
										? `${invitedCount} ${advancedMode ? "calon peserta" : "peserta dipilih"}`
										: "Perubahan event"}
							</p>
							<p className="mt-1 hidden font-normal text-caption text-muted-foreground sm:block">
								{advancedMode
									? "Perubahan dicatat dalam audit."
									: "Disimpan sebagai draft. Belum dipublikasikan."}
							</p>
						</div>
						<Button
							type="submit"
							className="shrink-0"
							disabled={saving}
							loading={saving}
						>
							{saving
								? "Menyimpan perubahan…"
								: advancedMode
									? "Simpan perubahan"
									: eventId
										? "Simpan perubahan draft"
										: "Simpan draft"}
						</Button>
					</div>
				</form>
			</div>
		</Page>
	);
}
