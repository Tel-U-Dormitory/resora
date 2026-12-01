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
import { ArrowLeft } from "lucide-react";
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
	const save = useMutation(api.saveInspectionDraft.mutationOptions());
	const hasUnsavedChanges =
		draft &&
		(description !== (draft.description ?? "") ||
			criteria.some(
				(criterion) => ratings[criterion] !== draft.ratings[criterion],
			));
	const code =
		save.error instanceof TRPCClientError ? save.error.data?.code : undefined;
	const blocked =
		code === "PRECONDITION_FAILED" ||
		code === "FORBIDDEN" ||
		code === "UNAUTHORIZED";
	const editable =
		inspection.period.status === "OPEN" && !draft?.finalizedAt && !blocked;

	function submit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (!editable || save.isPending || code === "CONFLICT") return;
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
					<p className="rounded-xl border border-border bg-surface-subtle p-3 text-sm">
						{draft?.finalizedAt
							? "Laporan ini sudah final."
							: "Draf hanya dapat disimpan selama periode berlangsung."}
					</p>
				)}
				{!editable && !draft && !save.isError ? (
					<EmptyState compact title="Belum ada draf inspeksi." />
				) : (
					<form
						className="space-y-4 [--primary-foreground:var(--secondary-foreground)]"
						onSubmit={submit}
					>
						<fieldset
							disabled={!editable || save.isPending}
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
								? `Nilai draf tersimpan ${scoreFormat.format(draft.score)} dari 5.`
								: "Nilai tersedia setelah keempat penilaian disimpan."}
						</p>
						{editable && (
							<Button
								type="submit"
								loading={save.isPending}
								disabled={code === "CONFLICT"}
								className="w-full sm:w-auto"
							>
								{save.isPending ? "Menyimpan…" : "Simpan draf"}
							</Button>
						)}
						{save.isSuccess && !hasUnsavedChanges && (
							<p
								role="status"
								className="rounded-xl bg-[var(--success-tint)] p-3 text-sm text-success"
							>
								Draf disimpan.
							</p>
						)}
					</form>
				)}
				{save.isError && (
					<>
						<CleanDormError
							message={
								code === "CONFLICT" || code === "PRECONDITION_FAILED"
									? save.error.message
									: queryErrorMessage(save.error)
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
