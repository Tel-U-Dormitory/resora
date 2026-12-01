"use client";

import {
	type InspectionRatings,
	inspectionCriteria,
	inspectionDescriptionLimit,
} from "@resora/api/modules/clean-dorm/clean-dorm.contracts";
import type { AppRouter } from "@resora/api/routers/index";
import { Select } from "@resora/ui/components/select";
import { Textarea } from "@resora/ui/components/textarea";
import { useMutation, useQuery } from "@tanstack/react-query";
import { TRPCClientError } from "@trpc/client";
import type { inferRouterOutputs } from "@trpc/server";
import { ArrowLeft, CheckCircle2 } from "lucide-react";
import Link from "next/link";
import { type FormEvent, useState } from "react";
import { EmptyState } from "@/components/empty-state";
import { formatEventSchedule } from "@/components/event-feedback";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { queryErrorMessage } from "@/utils/request-error";
import { getPersonalTrpc } from "@/utils/trpc";
import { CleanDormError, CleanDormLoading, PeriodBadge } from "./presentation";

type Inspection = inferRouterOutputs<AppRouter>["cleanDorm"]["inspectionDraft"];
type Target = { periodId: string; roomId: string };

const criteria = Object.keys(inspectionCriteria) as (keyof InspectionRatings)[];
const ratingLabels = ["Sangat Buruk", "Buruk", "Cukup", "Baik", "Sangat Baik"];
const scoreFormat = new Intl.NumberFormat("id-ID", {
	maximumFractionDigits: 2,
});

function InspectionDraftForm({
	userId,
	target,
	inspection,
	reload,
}: {
	userId: string;
	target: Target;
	inspection: Inspection;
	reload: () => void;
}) {
	const api = getPersonalTrpc(userId).cleanDorm;
	const [draft, setDraft] = useState(inspection.draft);
	const [ratings, setRatings] = useState<InspectionRatings>(
		draft?.ratings ?? {
			bathroom: null,
			room: null,
			mattress: null,
			odor: null,
		},
	);
	const [description, setDescription] = useState(draft?.description ?? "");
	const [confirmFinalize, setConfirmFinalize] = useState(false);
	const save = useMutation(api.saveInspectionDraft.mutationOptions());
	const finalize = useMutation(api.finalizeInspection.mutationOptions());
	const hasUnsavedChanges =
		!draft ||
		description !== (draft.description ?? "") ||
		criteria.some(
			(criterion) => ratings[criterion] !== draft.ratings[criterion],
		);
	const activeError = finalize.error ?? save.error;
	const code =
		activeError instanceof TRPCClientError ? activeError.data?.code : undefined;
	const blocked =
		code === "PRECONDITION_FAILED" ||
		code === "FORBIDDEN" ||
		code === "UNAUTHORIZED";
	const editable =
		inspection.period.status === "OPEN" && !draft?.finalizedAt && !blocked;
	const allRatingsFilled = criteria.every(
		(criterion) => ratings[criterion] !== null,
	);
	const canFinalize = Boolean(
		editable && draft && !hasUnsavedChanges && allRatingsFilled,
	);
	const busy = save.isPending || finalize.isPending;

	function submit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (!editable || busy || code === "CONFLICT") return;
		finalize.reset();
		setConfirmFinalize(false);
		save.mutate(
			{ ...target, version: draft?.version ?? null, ratings, description },
			{
				onSuccess(saved) {
					setDraft(saved);
					setDescription(saved.description ?? "");
				},
			},
		);
	}

	function handleFinalize() {
		if (!canFinalize || !draft || busy || code === "CONFLICT") return;
		save.reset();
		finalize.mutate(
			{ ...target, version: draft.version },
			{
				onSuccess(finalized) {
					setDraft(finalized);
					setConfirmFinalize(false);
				},
			},
		);
	}

	return (
		<Card className="resora-panel min-w-0">
			<CardHeader className="space-y-2 border-border border-b pb-5">
				<h2 className="wrap-break-word">{inspection.roomLabel}</h2>
				<p className="wrap-break-word text-muted-foreground text-sm">
					{inspection.buildingName} · {inspection.floorLabel}
				</p>
				<div className="flex flex-wrap items-center gap-x-3 gap-y-2">
					<PeriodBadge status={inspection.period.status} />
					<p className="wrap-break-word text-muted-foreground text-sm">
						{inspection.period.name} ·{" "}
						{formatEventSchedule(
							inspection.period.startsAt,
							inspection.period.endsAt,
						)}
					</p>
				</div>
			</CardHeader>
			<CardContent className="space-y-4">
				{!editable && !blocked && (
					<p
						className={`rounded-xl border p-3 text-sm ${draft?.finalizedAt ? "border-success/30 bg-success-tint font-medium text-success" : "border-border bg-surface-subtle"}`}
					>
						{draft?.finalizedAt
							? "Laporan ini sudah difinalisasi dan dikunci."
							: "Draf hanya dapat disimpan selama periode berlangsung."}
					</p>
				)}
				{!editable && !draft && !activeError ? (
					<EmptyState compact title="Belum ada draf inspeksi." />
				) : (
					<form className="space-y-4" onSubmit={submit}>
						<fieldset
							disabled={!editable || busy}
							className="grid min-w-0 gap-4 sm:grid-cols-2"
						>
							<legend className="mb-3 font-semibold">Penilaian kamar</legend>
							{criteria.map((criterion) => (
								<label
									key={criterion}
									htmlFor={`rating-${criterion}`}
									className="grid min-w-0 gap-2 font-medium text-sm"
								>
									{inspectionCriteria[criterion]}
									<Select
										id={`rating-${criterion}`}
										value={ratings[criterion] ?? ""}
										onChange={(event) => {
											const value = event.target.value;
											setRatings((current) => ({
												...current,
												[criterion]: value === "" ? null : Number(value),
											}));
										}}
									>
										<option value="">Belum dinilai</option>
										{ratingLabels.map((label, index) => (
											<option key={label} value={index + 1}>
												{index + 1} · {label}
											</option>
										))}
									</Select>
								</label>
							))}
							<label
								htmlFor="clean-dorm-description"
								className="grid gap-2 font-medium text-sm sm:col-span-2"
							>
								Deskripsi (opsional)
								<Textarea
									id="clean-dorm-description"
									value={description}
									maxLength={inspectionDescriptionLimit}
									onChange={(event) => setDescription(event.target.value)}
								/>
							</label>
						</fieldset>
						<p role="status" className="text-muted-foreground text-sm">
							{draft?.score != null
								? `${draft.finalizedAt ? "Nilai final" : "Nilai draf tersimpan"} ${scoreFormat.format(draft.score)} dari 5.`
								: "Nilai tersedia setelah keempat penilaian disimpan."}
						</p>
						{editable && (
							<div className="space-y-3">
								<div className="flex flex-wrap items-center gap-2">
									<Button
										type="submit"
										loading={save.isPending}
										disabled={busy || code === "CONFLICT"}
										className="w-full sm:w-auto"
									>
										{save.isPending ? "Menyimpan…" : "Simpan draf"}
									</Button>
									{!confirmFinalize && (
										<Button
											type="button"
											variant="outline"
											disabled={!canFinalize || busy || code === "CONFLICT"}
											leftIcon={
												<CheckCircle2 aria-hidden="true" className="size-4" />
											}
											className="w-full sm:w-auto"
											onClick={() => setConfirmFinalize(true)}
										>
											Finalisasi laporan
										</Button>
									)}
								</div>
								{draft && hasUnsavedChanges && allRatingsFilled && (
									<p className="text-muted-foreground text-xs">
										Simpan perubahan draf terlebih dahulu untuk mengaktifkan
										finalisasi.
									</p>
								)}
								{confirmFinalize && (
									<div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-warning/30 bg-warning-tint p-3 text-sm">
										<p className="text-foreground">
											Laporan final tidak dapat diubah lagi. Yakin finalisasi
											inspeksi ini?
										</p>
										<div className="flex flex-wrap gap-2">
											<Button
												type="button"
												variant="outline"
												size="sm"
												disabled={busy}
												onClick={() => setConfirmFinalize(false)}
											>
												Batal
											</Button>
											<Button
												type="button"
												size="sm"
												loading={finalize.isPending}
												disabled={busy}
												onClick={handleFinalize}
											>
												{finalize.isPending
													? "Memfinalisasi…"
													: "Ya, finalisasi"}
											</Button>
										</div>
									</div>
								)}
							</div>
						)}
						{finalize.isSuccess && (
							<p
								role="status"
								className="rounded-xl bg-[var(--success-tint)] p-3 text-sm text-success"
							>
								Laporan berhasil difinalisasi.
							</p>
						)}
						{save.isSuccess && !hasUnsavedChanges && !finalize.isSuccess && (
							<p
								role="status"
								className="rounded-xl bg-[var(--success-tint)] p-3 text-sm text-success"
							>
								Draf disimpan.
							</p>
						)}
					</form>
				)}
				{activeError && (
					<>
						<CleanDormError
							message={
								code === "CONFLICT" ||
								code === "PRECONDITION_FAILED" ||
								code === "BAD_REQUEST"
									? activeError.message
									: queryErrorMessage(activeError)
							}
						/>
						{(blocked || code === "CONFLICT") && (
							<Button variant="outline" onClick={reload}>
								Muat ulang draf
							</Button>
						)}
					</>
				)}
			</CardContent>
		</Card>
	);
}

export function CleanDormInspection({
	userId,
	periodId,
	roomId,
}: Target & { userId: string }) {
	const api = getPersonalTrpc(userId).cleanDorm;
	const target = { periodId, roomId };
	const query = useQuery({
		...api.inspectionDraft.queryOptions(target),
		meta: { errorHandledLocally: true },
		refetchOnMount: "always",
		refetchOnWindowFocus: false,
		refetchOnReconnect: false,
	});

	return (
		<section className="resora-page min-w-0 space-y-6">
			<header className="space-y-2">
				<Link
					href={`/kebersihan-kamar?periode=${encodeURIComponent(periodId)}`}
					className="focus-ring inline-flex min-h-11 items-center gap-2 rounded-xl px-2 font-semibold text-link text-sm hover:bg-muted"
				>
					<ArrowLeft aria-hidden="true" className="size-4" />
					Kebersihan Kamar
				</Link>
				<h1 className="font-bold text-2xl tracking-tight">Inspeksi kamar</h1>
			</header>
			<div className="max-w-[var(--form-max-width)]">
				{!query.isFetchedAfterMount || query.isPending ? (
					<CleanDormLoading label="Memuat inspeksi kamar…" />
				) : query.isError ? (
					<CleanDormError
						message={queryErrorMessage(query.error)}
						busy={query.isFetching}
						retry={() => query.refetch()}
					/>
				) : (
					<InspectionDraftForm
						key={query.dataUpdatedAt}
						userId={userId}
						target={target}
						inspection={query.data}
						reload={() => query.refetch()}
					/>
				)}
			</div>
		</section>
	);
}
