"use client";

import { MapPin, Trash } from "@phosphor-icons/react";
import { Button } from "@resora/ui/components/button";
import { Card } from "@resora/ui/components/card";
import { DateField, TimeField } from "@resora/ui/components/date-time-field";
import { Dialog } from "@resora/ui/components/dialog";
import {
	SelectField,
	TextAreaField,
	TextField,
} from "@resora/ui/components/field";
import { Segmented } from "@resora/ui/components/segmented";
import { type StepItem, Stepper } from "@resora/ui/components/stepper";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Route } from "next";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import * as React from "react";
import { useAccess } from "@/components/providers";
import { notify } from "@/lib/notify";
import { trpc } from "@/utils/trpc";
import {
	buildPayload,
	clearLocalDraft,
	createInitialForm,
	DORM_HALL,
	EVENT_CATEGORY_LABELS,
	type EventCategoryChoice,
	type EventFormState,
	type EventScope,
	type FieldKey,
	type FormErrors,
	firstStepWithError,
	hasAudienceCriteria,
	isFormPristine,
	type LocalDraft,
	localDraftKey,
	mapServerError,
	type Person,
	type PlaceKind,
	readLocalDraft,
	resolveRosterPreview,
	STEP_IDS,
	STEP_LABELS,
	STEP_OF_FIELD,
	type StepId,
	stepHasError,
	validateForm,
	wibToIso,
	writeLocalDraft,
} from "./event-form";
import { type CommitteeOption, RosterPicker } from "./roster-picker";

const LocationMap = dynamic(() => import("./location-map"), {
	ssr: false,
	loading: () => (
		<div className="h-64 w-full animate-pulse rounded-rs-lg bg-[var(--rs-surface-2)]" />
	),
});

interface EventWizardProps {
	scope: EventScope;
	/** Ada = ubah draf yang sudah tersimpan di server. */
	eventId?: string;
	/** Isian awal dari server (mode ubah). */
	initialForm?: EventFormState;
	/** Superadmin boleh menghapus draf di server. */
	canDeleteServerDraft?: boolean;
}

function formatWibRange(form: EventFormState) {
	const start = new Date(wibToIso(form.startDate, form.startTime));
	const end = new Date(wibToIso(form.endDate, form.endTime));
	const opts: Intl.DateTimeFormatOptions = {
		timeZone: "Asia/Jakarta",
		weekday: "long",
		day: "numeric",
		month: "long",
		year: "numeric",
	};
	const clock: Intl.DateTimeFormatOptions = {
		timeZone: "Asia/Jakarta",
		hour: "2-digit",
		minute: "2-digit",
		hour12: false,
	};
	const day = start.toLocaleDateString("id-ID", opts);
	const t1 = start.toLocaleTimeString("id-ID", clock).replace(":", ".");
	const t2 = end.toLocaleTimeString("id-ID", clock).replace(":", ".");
	const sameDay = form.startDate === form.endDate;
	return sameDay
		? `${day} · ${t1}–${t2} WIB`
		: `${day} ${t1} WIB → ${end.toLocaleDateString("id-ID", opts)} ${t2} WIB`;
}

function ErrorBox({ children }: { children: React.ReactNode }) {
	return (
		<p
			role="alert"
			className="rs-text-support rounded-rs-md bg-[var(--rs-danger-bg)] px-3 py-2.5 text-[var(--rs-danger-ink)]"
		>
			{children}
		</p>
	);
}

export function EventWizard({
	scope,
	eventId: initialEventId,
	initialForm,
	canDeleteServerDraft = false,
}: EventWizardProps) {
	const router = useRouter();
	const queryClient = useQueryClient();
	const { access } = useAccess();
	const userId = access.session?.userId ?? "anon";
	const draftKey = localDraftKey(userId, scope, initialEventId ?? null);

	const baseForm = React.useMemo(
		() => initialForm ?? createInitialForm(scope),
		[initialForm, scope],
	);
	const [form, setForm] = React.useState<EventFormState>(baseForm);
	const [step, setStep] = React.useState<StepId>("info");
	const [errors, setErrors] = React.useState<FormErrors>({});
	const [general, setGeneral] = React.useState<string | null>(null);
	const [savedEventId, setSavedEventId] = React.useState<string | null>(
		initialEventId ?? null,
	);
	const [pendingLocal, setPendingLocal] = React.useState<LocalDraft | null>(
		null,
	);
	const [confirmLocalDelete, setConfirmLocalDelete] = React.useState(false);
	const [confirmPublish, setConfirmPublish] = React.useState(false);
	const [confirmServerDelete, setConfirmServerDelete] = React.useState(false);
	const [deleteReason, setDeleteReason] = React.useState("");
	const [locating, setLocating] = React.useState(false);
	const [dirty, setDirty] = React.useState(false);

	/* Draf lokal: tawarkan pemulihan sekali saat halaman dibuka. */
	React.useEffect(() => {
		const found = readLocalDraft(draftKey);
		if (found && !isFormPristine(found.form, scope)) setPendingLocal(found);
	}, [draftKey, scope]);

	/* Simpan otomatis ke perangkat setelah pengguna mengubah isian. */
	React.useEffect(() => {
		if (!dirty || pendingLocal) return;
		const handle = window.setTimeout(() => {
			if (isFormPristine(form, scope)) clearLocalDraft(draftKey);
			else
				writeLocalDraft(draftKey, {
					form,
					step,
					savedAt: new Date().toISOString(),
				});
		}, 400);
		return () => window.clearTimeout(handle);
	}, [form, step, dirty, pendingLocal, draftKey, scope]);

	const patch = React.useCallback((next: Partial<EventFormState>) => {
		setDirty(true);
		setForm((prev) => ({ ...prev, ...next }));
		setGeneral(null);
		setErrors((prev) => {
			if (Object.keys(prev).length === 0) return prev;
			const cleared = { ...prev };
			const touched = Object.keys(next);
			const drop = (key: FieldKey) => {
				delete cleared[key];
			};
			if (touched.includes("title")) drop("title");
			if (touched.includes("description")) drop("description");
			if (touched.includes("category")) drop("category");
			if (touched.some((k) => k.startsWith("start"))) drop("startsAt");
			if (touched.some((k) => k.startsWith("end"))) drop("endsAt");
			if (touched.includes("lat")) drop("lat");
			if (touched.includes("lng")) drop("lng");
			if (touched.includes("place")) {
				drop("lat");
				drop("lng");
			}
			if (touched.includes("radius")) drop("radius");
			if (touched.includes("grace")) drop("grace");
			if (touched.includes("qrTtl")) drop("qrTtl");
			if (
				touched.some((k) =>
					[
						"audience",
						"committeeId",
						"allSr",
						"allDt",
						"inti",
						"kadep",
						"departments",
						"individuals",
						"exclude",
					].includes(k),
				)
			) {
				drop("participants");
				drop("committee");
			}
			return cleared;
		});
	}, []);

	/* Data rujukan peserta. */
	const directoryQuery = useQuery({
		...trpc.attendance.directory.queryOptions(),
		retry: false,
	});
	const committeesQuery = useQuery({
		...trpc.committee.list.queryOptions({ search: "", limit: 50, offset: 0 }),
		enabled: scope === "internal",
		retry: false,
	});
	const committeeDetailQuery = useQuery({
		...trpc.committee.detail.queryOptions({
			committeeId: form.committeeId ?? "",
		}),
		enabled: form.audience === "COMMITTEE" && Boolean(form.committeeId),
		retry: false,
	});

	const people = React.useMemo<Person[]>(() => {
		const data = directoryQuery.data;
		if (!data) return [];
		const all = [...data.candidates, ...data.dtCandidates];
		return all.map((c) => ({
			userId: c.userId,
			nim: c.nim,
			name: c.name,
			departmentCode: c.departmentCode,
			positionCode: c.positionCode,
			buildingName: c.buildingName,
		}));
	}, [directoryQuery.data]);

	const departments = React.useMemo(
		() =>
			[
				...new Set(
					(directoryQuery.data?.candidates ?? []).map((c) => c.departmentCode),
				),
			]
				.filter((code) => code !== "INTI")
				.sort(),
		[directoryQuery.data],
	);

	const committees = React.useMemo<CommitteeOption[]>(
		() =>
			(committeesQuery.data?.committees ?? []).map((c) => ({
				id: c.id,
				name: c.name,
				memberCount: c.memberCount,
			})),
		[committeesQuery.data],
	);

	const committeeMemberIds = React.useMemo(
		() =>
			committeeDetailQuery.data
				? new Set(
						committeeDetailQuery.data.members
							.filter((m) => m.eligible)
							.map((m) => m.userId),
					)
				: null,
		[committeeDetailQuery.data],
	);

	const preview = React.useMemo(
		() => resolveRosterPreview(people, form, committeeMemberIds),
		[people, form, committeeMemberIds],
	);

	/* Pratinjau server: hanya bila draf tersimpan dan isian belum berubah. */
	const serverPreviewQuery = useQuery({
		...trpc.attendance.preview.queryOptions({ eventId: savedEventId ?? "" }),
		enabled: step === "tinjau" && Boolean(savedEventId) && !dirty,
		retry: false,
	});

	const createMutation = useMutation(trpc.attendance.create.mutationOptions());
	const editDraftMutation = useMutation(
		trpc.attendance.editDraft.mutationOptions(),
	);
	const publishMutation = useMutation(
		trpc.attendance.publish.mutationOptions(),
	);
	const deleteDraftMutation = useMutation(
		trpc.attendance.deleteDraft.mutationOptions(),
	);
	const busy =
		createMutation.isPending ||
		editDraftMutation.isPending ||
		publishMutation.isPending;

	function validateStep(target: StepId): FormErrors {
		const all = validateForm(form);
		const own: FormErrors = {};
		for (const key of Object.keys(all) as FieldKey[]) {
			if (STEP_OF_FIELD[key] === target) own[key] = all[key];
		}
		if (target === "peserta" && !own.committee && !hasAudienceCriteria(form))
			own.participants =
				"Pilih minimal satu kriteria peserta atau tambahkan individu.";
		return own;
	}

	function goPrev() {
		const index = STEP_IDS.indexOf(step);
		const prev = STEP_IDS[index - 1];
		if (prev) changeStep(prev);
	}
	function goNext() {
		const own = validateStep(step);
		setErrors(own);
		if (Object.keys(own).length > 0) return;
		const index = STEP_IDS.indexOf(step);
		const next = STEP_IDS[index + 1];
		if (next) changeStep(next);
	}
	/** Tiap langkah punya entri riwayat: tombol back (HP/browser) mundur satu langkah. */
	function changeStep(next: StepId) {
		if (next === step) return;
		window.history.pushState({ ...window.history.state, wizStep: next }, "");
		setStep(next);
	}
	React.useEffect(() => {
		const onPop = (event: PopStateEvent) =>
			setStep((event.state?.wizStep as StepId | undefined) ?? "info");
		window.addEventListener("popstate", onPop);
		return () => window.removeEventListener("popstate", onPop);
	}, []);

	/** Simpan draf ke server; mengembalikan id atau null bila gagal. */
	async function persistDraft(): Promise<string | null> {
		const all = validateForm(form);
		if (!all.committee && !hasAudienceCriteria(form))
			all.participants =
				"Pilih minimal satu kriteria peserta atau tambahkan individu.";
		if (Object.keys(all).length > 0) {
			setErrors(all);
			const target = firstStepWithError(all);
			if (target) changeStep(target);
			return null;
		}
		const payload = buildPayload(form);
		try {
			if (savedEventId) {
				await editDraftMutation.mutateAsync({
					eventId: savedEventId,
					draft: payload,
				});
				return savedEventId;
			}
			const created = await createMutation.mutateAsync(payload);
			setSavedEventId(created.eventId);
			return created.eventId;
		} catch (error) {
			const mapped = mapServerError(error);
			setErrors(mapped.fields);
			setGeneral(mapped.general);
			const target = firstStepWithError(mapped.fields);
			if (target) changeStep(target);
			return null;
		}
	}

	function afterSave(id: string) {
		clearLocalDraft(draftKey);
		setDirty(false);
		void queryClient.invalidateQueries();
		router.push(`/kegiatan/${id}` as Route);
	}

	async function handleSaveDraft() {
		setGeneral(null);
		const id = await persistDraft();
		if (!id) return;
		notify.success("Draf kegiatan tersimpan.");
		afterSave(id);
	}

	async function handlePublish() {
		setGeneral(null);
		const id = await persistDraft();
		if (!id) {
			setConfirmPublish(false);
			return;
		}
		try {
			const result = await publishMutation.mutateAsync({ eventId: id });
			setConfirmPublish(false);
			notify.success(
				`Kegiatan terbit. ${result.participantCount} peserta diundang.`,
			);
			afterSave(id);
		} catch (error) {
			setConfirmPublish(false);
			const mapped = mapServerError(error);
			setErrors(mapped.fields);
			setGeneral(
				mapped.general ??
					"Draf tersimpan, tetapi belum bisa diterbitkan. Periksa isian.",
			);
			const target = firstStepWithError(mapped.fields);
			if (target) changeStep(target);
		}
	}

	async function handleServerDelete() {
		if (!savedEventId || deleteReason.trim().length < 3) return;
		try {
			await deleteDraftMutation.mutateAsync({
				eventId: savedEventId,
				reason: deleteReason.trim(),
			});
			clearLocalDraft(draftKey);
			setConfirmServerDelete(false);
			void queryClient.invalidateQueries();
			notify.success("Draf dihapus.");
			router.push("/kegiatan" as Route);
		} catch {
			setConfirmServerDelete(false);
			setGeneral("Draf tidak bisa dihapus. Mungkin sudah ada data terkait.");
		}
	}

	function restoreLocal() {
		if (!pendingLocal) return;
		setForm(pendingLocal.form);
		changeStep(pendingLocal.step);
		setDirty(true);
		setPendingLocal(null);
	}
	function deleteLocal() {
		clearLocalDraft(draftKey);
		setPendingLocal(null);
		setConfirmLocalDelete(false);
		notify.info("Draf di perangkat ini dihapus.");
	}

	function useMyLocation() {
		if (!("geolocation" in navigator)) {
			setErrors((prev) => ({
				...prev,
				lat: "Perangkat ini tidak mendukung lokasi.",
			}));
			return;
		}
		setLocating(true);
		navigator.geolocation.getCurrentPosition(
			(pos) => {
				patch({
					lat: pos.coords.latitude.toFixed(7),
					lng: pos.coords.longitude.toFixed(7),
				});
				setLocating(false);
			},
			() => {
				setLocating(false);
				setErrors((prev) => ({
					...prev,
					lat: "Lokasi tidak bisa dibaca. Isi koordinat manual.",
				}));
			},
			{ enableHighAccuracy: true, timeout: 10_000 },
		);
	}

	const stepIndex = STEP_IDS.indexOf(step);
	const steps: StepItem[] = STEP_IDS.map((id, index) => ({
		id,
		label: STEP_LABELS[id],
		status: id === step ? "active" : index < stepIndex ? "done" : "idle",
	}));
	const isFirst = stepIndex === 0;
	const isLast = step === "tinjau";
	const parsedLat = Number(form.lat);
	const parsedLng = Number(form.lng);
	const mapValid =
		Number.isFinite(parsedLat) &&
		Number.isFinite(parsedLng) &&
		Math.abs(parsedLat) <= 90 &&
		Math.abs(parsedLng) <= 180;
	const mapLat =
		form.place === "CUSTOM" && mapValid ? parsedLat : DORM_HALL.lat;
	const mapLng =
		form.place === "CUSTOM" && mapValid ? parsedLng : DORM_HALL.lng;
	const serverCount = serverPreviewQuery.data?.participants.length;

	const placeLabel =
		form.place === "DORM_HALL"
			? "Dorm Hall"
			: `Titik khusus (${form.lat}, ${form.lng})`;

	return (
		<div
			className="mx-auto flex w-full max-w-3xl flex-col gap-5"
			data-testid="screen-KGT-02"
		>
			<header className="flex flex-col gap-1">
				<h1 className="rs-text-page-title text-[var(--rs-ink)]">
					{initialEventId ? "Ubah kegiatan" : "Buat kegiatan"}
					<span className="rs-heading-dot" aria-hidden="true">
						.
					</span>
				</h1>
				<p className="rs-text-support text-[var(--rs-ink-muted)]">
					{scope === "dt"
						? "Kegiatan ADAPTIF untuk Dorm Team."
						: "Isi per langkah. Draf otomatis tersimpan di perangkat ini."}
				</p>
			</header>

			{pendingLocal && (
				<Card data-testid="local-draft-banner">
					<div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
						<div className="grid gap-0.5">
							<span className="rs-text-item text-[var(--rs-ink)]">
								Ada draf tersimpan di perangkat ini
							</span>
							<span className="rs-text-meta text-[var(--rs-ink-muted)]">
								{pendingLocal.form.title.trim() || "Tanpa judul"} · disimpan{" "}
								{new Date(pendingLocal.savedAt).toLocaleString("id-ID", {
									timeZone: "Asia/Jakarta",
									day: "numeric",
									month: "short",
									hour: "2-digit",
									minute: "2-digit",
									hour12: false,
								})}{" "}
								WIB
							</span>
						</div>
						<div className="grid grid-cols-2 gap-2 sm:flex">
							<Button
								variant="secondary"
								size="sm"
								onClick={() => setConfirmLocalDelete(true)}
							>
								Hapus
							</Button>
							<Button variant="tonal" size="sm" onClick={restoreLocal}>
								Pulihkan
							</Button>
						</div>
					</div>
				</Card>
			)}

			<section
				className="flex flex-col gap-2 sm:hidden"
				aria-label="Langkah membuat kegiatan"
			>
				<div className="flex items-baseline justify-between gap-2">
					<span className="rs-text-item text-[var(--rs-ink)]">
						{STEP_LABELS[step]}
					</span>
					<span className="rs-text-meta rs-tabular text-[var(--rs-ink-muted)]">
						Langkah {STEP_IDS.indexOf(step) + 1} dari {STEP_IDS.length}
					</span>
				</div>
				<div className="flex gap-1.5" aria-hidden="true">
					{STEP_IDS.map((id, index) => (
						<span
							key={id}
							className={`h-1.5 flex-1 rounded-rs-full ${
								index <= STEP_IDS.indexOf(step)
									? "bg-[var(--rs-brand)]"
									: "bg-[var(--rs-line)]"
							}`}
						/>
					))}
				</div>
			</section>
			<Stepper
				ariaLabel="Langkah membuat kegiatan"
				steps={steps}
				onStepSelect={(id) => changeStep(id as StepId)}
				className="max-sm:hidden [&_li]:min-w-0"
			/>

			<Card className="flex flex-col gap-4">
				{general && <ErrorBox>{general}</ErrorBox>}

				{step === "info" && (
					<div className="flex flex-col gap-4">
						<TextField
							label="Judul kegiatan"
							required
							value={form.title}
							maxLength={200}
							error={errors.title}
							onChange={(e) => patch({ title: e.target.value })}
						/>
						{scope === "internal" && (
							<SelectField
								id="event-category"
								label="Kategori kegiatan"
								required
								value={form.category}
								error={errors.category}
								helper="Menentukan bobot nilai. Untuk kepanitiaan, HCO memilih event utamanya di halaman kepanitiaan."
								onChange={(e) =>
									patch({ category: e.target.value as EventCategoryChoice })
								}
								options={Object.entries(EVENT_CATEGORY_LABELS).map(
									([value, label]) => ({ value, label }),
								)}
							/>
						)}
						<TextAreaField
							label="Deskripsi"
							value={form.description}
							error={errors.description}
							helper="Opsional. Tampil di detail kegiatan."
							onChange={(e) => patch({ description: e.target.value })}
						/>
					</div>
				)}

				{step === "jadwal" && (
					<div className="flex flex-col gap-4">
						<p className="rs-text-support text-[var(--rs-ink-muted)]">
							Semua waktu dalam WIB (Asia/Jakarta).
						</p>
						<div className="grid gap-4 sm:grid-cols-2">
							<DateField
								label="Tanggal mulai"
								value={form.startDate}
								error={errors.startsAt}
								onValueChange={(v) => patch({ startDate: v })}
							/>
							<TimeField
								label="Jam mulai (WIB)"
								value={form.startTime}
								onValueChange={(v) => patch({ startTime: v })}
							/>
							<DateField
								label="Tanggal selesai"
								value={form.endDate}
								error={errors.endsAt}
								onValueChange={(v) => patch({ endDate: v })}
							/>
							<TimeField
								label="Jam selesai (WIB)"
								value={form.endTime}
								onValueChange={(v) => patch({ endTime: v })}
							/>
						</div>
					</div>
				)}

				{step === "lokasi" && (
					<div className="flex flex-col gap-4">
						<Segmented<PlaceKind>
							ariaLabel="Lokasi kegiatan"
							fullWidth
							value={form.place}
							onValueChange={(place) =>
								patch(
									place === "DORM_HALL"
										? {
												place,
												lat: String(DORM_HALL.lat),
												lng: String(DORM_HALL.lng),
											}
										: { place },
								)
							}
							options={[
								{ value: "DORM_HALL", label: "Dorm Hall" },
								{ value: "CUSTOM", label: "Lokasi lain" },
							]}
						/>
						{form.place === "CUSTOM" && (
							<div className="flex flex-col gap-3">
								<div className="grid gap-4 sm:grid-cols-2">
									<TextField
										label="Lintang"
										inputMode="decimal"
										value={form.lat}
										error={errors.lat}
										onChange={(e) => patch({ lat: e.target.value })}
									/>
									<TextField
										label="Bujur"
										inputMode="decimal"
										value={form.lng}
										error={errors.lng}
										onChange={(e) => patch({ lng: e.target.value })}
									/>
								</div>
								<Button
									variant="secondary"
									size="sm"
									loading={locating}
									leadingIcon={<MapPin size={16} weight="bold" />}
									onClick={useMyLocation}
								>
									Pakai lokasi saya
								</Button>
							</div>
						)}
						<LocationMap
							lat={mapLat}
							lng={mapLng}
							radius={Number(form.radius) > 0 ? Number(form.radius) : 20}
							onPick={
								form.place === "CUSTOM"
									? (la, lo) =>
											patch({ lat: la.toFixed(7), lng: lo.toFixed(7) })
									: undefined
							}
						/>
						<p className="rs-text-meta text-[var(--rs-ink-muted)]">
							{form.place === "CUSTOM"
								? "Ketuk peta atau geser pin untuk memilih titik. Lingkaran menunjukkan radius."
								: "Dorm Hall dipakai sebagai titik pusat. Pilih Lokasi lain untuk memindahkan pin."}
						</p>
						<div className="grid gap-4 sm:grid-cols-3">
							<TextField
								label="Radius (meter)"
								type="number"
								inputMode="numeric"
								min={1}
								value={form.radius}
								error={errors.radius}
								onChange={(e) => patch({ radius: e.target.value })}
							/>
							<TextField
								label="Toleransi terlambat (menit)"
								type="number"
								inputMode="numeric"
								min={0}
								value={form.grace}
								error={errors.grace}
								onChange={(e) => patch({ grace: e.target.value })}
							/>
							<TextField
								label="Masa berlaku QR (menit)"
								type="number"
								inputMode="numeric"
								min={1}
								value={form.qrTtl}
								error={errors.qrTtl}
								onChange={(e) => patch({ qrTtl: e.target.value })}
							/>
						</div>
						<p className="rs-text-meta text-[var(--rs-ink-muted)]">
							Radius, toleransi, dan masa berlaku QR terkunci setelah kegiatan
							terbit.
						</p>
					</div>
				)}

				{step === "peserta" && (
					<RosterPicker
						form={form}
						scope={scope}
						people={people}
						departments={departments}
						committees={committees}
						committeeMemberIds={committeeMemberIds}
						committeeLoading={committeeDetailQuery.isFetching}
						onChange={patch}
						error={errors.participants}
						committeeError={errors.committee}
					/>
				)}

				{step === "tinjau" && (
					<div className="flex flex-col gap-4" data-testid="review-step">
						<dl className="grid gap-0">
							{(
								[
									["Judul", form.title.trim()],
									...(scope === "internal" && form.category
										? [
												[
													"Kategori",
													EVENT_CATEGORY_LABELS[form.category],
												] as const,
											]
										: []),
									["Deskripsi", form.description.trim() || "—"],
									["Jadwal", formatWibRange(form)],
									["Lokasi", placeLabel],
									[
										"Geofence & QR",
										`Radius ${form.radius} m · toleransi ${form.grace} menit · QR ${form.qrTtl} menit`,
									],
									[
										"Peserta",
										`${preview.length} orang · ${
											form.audience === "COMMITTEE"
												? `Kepanitiaan ${
														committees.find((c) => c.id === form.committeeId)
															?.name ?? ""
													}`
												: scope === "dt"
													? "Dorm Team"
													: "Struktural SR"
										}`,
									],
								] as const
							).map(([label, value]) => (
								<div
									key={label}
									className="grid gap-0.5 border-[var(--rs-line)] border-b py-2.5 first:pt-0 last:border-b-0"
								>
									<dt className="rs-text-meta text-[var(--rs-ink-muted)]">
										{label}
									</dt>
									<dd className="rs-text-item break-words text-[var(--rs-ink)]">
										{value}
									</dd>
								</div>
							))}
						</dl>
						{serverCount !== undefined && (
							<p className="rs-text-meta text-[var(--rs-ink-muted)]">
								Pratinjau server: {serverCount} peserta.
							</p>
						)}
						{errors.participants && <ErrorBox>{errors.participants}</ErrorBox>}
						<p className="rs-text-meta text-[var(--rs-ink-muted)]">
							Setelah terbit, daftar peserta dibekukan dan hanya judul serta
							deskripsi yang bisa diubah.
						</p>
					</div>
				)}

				<div className="flex flex-col gap-2 border-[var(--rs-line)] border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
					<div className="hidden items-center gap-2 sm:flex">
						{!isFirst && (
							<Button variant="secondary" onClick={goPrev} disabled={busy}>
								Kembali
							</Button>
						)}
						{canDeleteServerDraft && (
							<Button
								variant="danger"
								leadingIcon={<Trash size={16} weight="bold" />}
								onClick={() => setConfirmServerDelete(true)}
								disabled={busy}
							>
								Hapus draf
							</Button>
						)}
					</div>
					<div className="flex flex-col gap-2 sm:ml-auto sm:flex-row sm:items-center">
						{isLast ? (
							<Button
								variant="primary"
								block
								className="sm:order-2 sm:w-auto"
								onClick={() => setConfirmPublish(true)}
								disabled={busy}
							>
								Terbitkan
							</Button>
						) : (
							<Button
								variant="primary"
								block
								className="sm:order-2 sm:w-auto"
								onClick={goNext}
							>
								Lanjut
							</Button>
						)}
						{isLast && (
							<Button
								variant="secondary"
								block
								className="sm:order-1 sm:w-auto"
								onClick={handleSaveDraft}
								loading={busy && !confirmPublish}
								disabled={busy}
							>
								Simpan draf
							</Button>
						)}
						{canDeleteServerDraft && (
							<Button
								variant="danger"
								block
								className="sm:hidden"
								leadingIcon={<Trash size={16} weight="bold" />}
								onClick={() => setConfirmServerDelete(true)}
								disabled={busy}
							>
								Hapus draf
							</Button>
						)}
					</div>
				</div>
				{Object.keys(errors).length > 0 &&
					STEP_IDS.some((id) => id !== step && stepHasError(errors, id)) && (
						<ErrorBox>
							Ada isian di langkah lain yang perlu diperbaiki. Kembali ke
							langkah sebelumnya untuk melihatnya.
						</ErrorBox>
					)}
			</Card>

			<Dialog
				open={confirmPublish}
				onOpenChange={setConfirmPublish}
				title="Terbitkan kegiatan ini?"
				description="Peserta dibekukan dan jadwal, lokasi, radius, toleransi, serta masa berlaku QR tidak bisa diubah lagi."
				confirmLabel="Terbitkan"
				confirmLoading={busy}
				onConfirm={handlePublish}
			/>
			<Dialog
				open={confirmLocalDelete}
				onOpenChange={setConfirmLocalDelete}
				title="Hapus draf di perangkat ini?"
				description="Isian yang tersimpan lokal akan hilang. Draf di server tidak terpengaruh."
				confirmLabel="Hapus draf"
				confirmTone="danger"
				onConfirm={deleteLocal}
			/>
			<Dialog
				open={confirmServerDelete}
				onOpenChange={setConfirmServerDelete}
				title="Hapus draf kegiatan ini?"
				description="Draf dihapus permanen dari server dan tercatat di audit. Tindakan ini tidak bisa dibatalkan."
				confirmLabel="Hapus draf"
				confirmTone="danger"
				confirmDisabled={deleteReason.trim().length < 3}
				confirmLoading={deleteDraftMutation.isPending}
				onConfirm={handleServerDelete}
			>
				<TextAreaField
					label="Alasan penghapusan"
					required
					value={deleteReason}
					helper="Minimal 3 karakter."
					onChange={(e) => setDeleteReason(e.target.value)}
				/>
			</Dialog>
		</div>
	);
}
