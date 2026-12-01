"use client";

import { Checkbox } from "@resora/ui/components/checkbox";
import { Input } from "@resora/ui/components/input";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { TRPCClientError } from "@trpc/client";
import { ArrowLeft, CalendarDays, Pencil } from "lucide-react";
import Link from "next/link";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { EmptyState } from "@/components/empty-state";
import {
	formatEventSchedule,
	parseWibDateTimeInput,
	toWibDateTimeInput,
} from "@/components/event-feedback";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { queryErrorMessage } from "@/utils/request-error";
import { getPersonalTrpc } from "@/utils/trpc";
import { CleanDormError, CleanDormLoading, PeriodBadge } from "./presentation";

export function CleanDormManagement({
	userId,
	isSr,
}: {
	userId: string;
	isSr: boolean;
}) {
	const api = getPersonalTrpc(userId).cleanDorm;
	const client = useQueryClient();
	const management = useQuery({
		...api.management.queryOptions(),
		staleTime: 0,
		meta: { errorHandledLocally: true },
	});
	type Period = NonNullable<typeof management.data>["periods"][number];
	const [editing, setEditing] = useState<Period | null>(null);
	const [formKey, setFormKey] = useState(0);
	const nameInput = useRef<HTMLInputElement>(null);
	const [feedback, setFeedback] = useState<{
		error: boolean;
		text: string;
		field?: "dates" | "buildings";
	} | null>(null);
	const create = useMutation(api.createPeriod.mutationOptions());
	const update = useMutation(api.updatePeriod.mutationOptions());
	const pending = create.isPending || update.isPending;

	useEffect(() => {
		if (editing) nameInput.current?.focus();
	}, [editing]);

	function openForm(period: Period | null) {
		setEditing(period);
		setFormKey((current) => current + 1);
		setFeedback(null);
	}

	async function submit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		const form = new FormData(event.currentTarget);
		const start = String(form.get("startsAt"));
		const end = String(form.get("endsAt"));
		const startsAt = parseWibDateTimeInput(start);
		const endsAt = parseWibDateTimeInput(end);
		const buildingIds = form.getAll("buildingIds").map(String);
		if (!(startsAt < endsAt)) {
			setFeedback({
				error: true,
				text: "Waktu selesai harus setelah waktu mulai.",
				field: "dates",
			});
			return;
		}
		const fields = {
			name: String(form.get("name")),
			startsAt: startsAt.toISOString(),
			endsAt: endsAt.toISOString(),
		};
		if (!editing && buildingIds.length === 0) {
			setFeedback({
				error: true,
				text: "Pilih minimal satu gedung.",
				field: "buildings",
			});
			return;
		}
		setFeedback(null);
		try {
			if (editing) {
				await update.mutateAsync({
					...fields,
					periodId: editing.id,
					version: editing.version,
				});
			} else {
				await create.mutateAsync({ ...fields, buildingIds });
			}
			await client.invalidateQueries({ queryKey: api.pathKey() });
			openForm(null);
			setFeedback({ error: false, text: "Periode disimpan." });
		} catch (error) {
			const code = error instanceof TRPCClientError ? error.data?.code : null;
			if (code === "CONFLICT") await management.refetch();
			setFeedback({
				error: true,
				text:
					error instanceof TRPCClientError &&
					["BAD_REQUEST", "CONFLICT", "NOT_FOUND"].includes(code ?? "")
						? error.message
						: queryErrorMessage(error),
			});
		}
	}

	const dateError = feedback?.field === "dates";
	const buildingError = feedback?.field === "buildings";

	return (
		<section className="resora-page min-w-0 space-y-6">
			<header className="space-y-2">
				<Link
					className="focus-ring inline-flex min-h-11 items-center gap-2 rounded-xl px-2 font-semibold text-link text-sm hover:bg-muted"
					href={isSr ? "/kebersihan-kamar" : "/dashboard"}
				>
					<ArrowLeft aria-hidden="true" className="size-4" />
					{isSr ? "Kebersihan Kamar" : "Beranda"}
				</Link>
				<h1 className="font-bold text-2xl tracking-tight">
					Kelola periode inspeksi
				</h1>
			</header>
			{management.isPending && <CleanDormLoading label="Memuat periode…" />}
			{management.isError && (
				<CleanDormError
					message={queryErrorMessage(management.error)}
					busy={management.isFetching}
					retry={() => management.refetch()}
				/>
			)}
			{management.data === null && (
				<CleanDormError message="Anda tidak memiliki akses kelola periode." />
			)}
			{!management.isError && management.data && (
				<div className="grid min-w-0 items-start gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
					<Card className="resora-panel min-w-0">
						<CardHeader className="border-border border-b pb-5">
							<h2>{editing ? "Ubah periode" : "Tambah periode"}</h2>
						</CardHeader>
						<CardContent>
							<form
								key={formKey}
								className="grid max-w-[var(--form-max-width)] gap-5 [--primary-foreground:var(--secondary-foreground)]"
								onSubmit={submit}
							>
								<label
									className="grid gap-2 font-medium text-sm"
									htmlFor="clean-dorm-period-name"
								>
									Nama periode
									<Input
										ref={nameInput}
										id="clean-dorm-period-name"
										name="name"
										defaultValue={editing?.name}
										maxLength={120}
										required
									/>
								</label>
								<div className="grid min-w-0 gap-4 sm:grid-cols-2">
									<label
										className="grid min-w-0 gap-2 font-medium text-sm"
										htmlFor="clean-dorm-period-start"
									>
										Mulai (WIB)
										<Input
											id="clean-dorm-period-start"
											name="startsAt"
											type="datetime-local"
											step={1}
											defaultValue={
												editing
													? toWibDateTimeInput(editing.startsAt, true)
													: ""
											}
											required
										/>
									</label>
									<label
										className="grid min-w-0 gap-2 font-medium text-sm"
										htmlFor="clean-dorm-period-end"
									>
										Selesai (WIB)
										<Input
											id="clean-dorm-period-end"
											name="endsAt"
											type="datetime-local"
											step={1}
											defaultValue={
												editing ? toWibDateTimeInput(editing.endsAt, true) : ""
											}
											aria-invalid={dateError || undefined}
											aria-describedby={
												dateError ? "clean-dorm-date-error" : undefined
											}
											required
										/>
									</label>
									{dateError && (
										<p
											id="clean-dorm-date-error"
											role="alert"
											className="text-danger text-sm sm:col-span-2"
										>
											{feedback.text}
										</p>
									)}
								</div>
								{!editing && (
									<fieldset
										className="min-w-0 space-y-3"
										aria-describedby={
											buildingError
												? "clean-dorm-building-hint clean-dorm-building-error"
												: "clean-dorm-building-hint"
										}
									>
										<legend className="font-semibold text-sm">
											Gedung yang diperiksa
										</legend>
										<p
											id="clean-dorm-building-hint"
											className="text-muted-foreground text-sm"
										>
											Periode mencakup semua kamar yang terdaftar di gedung yang
											dipilih saat disimpan.
										</p>
										<div className="grid grid-cols-2 gap-x-3 gap-y-1 sm:grid-cols-3">
											{management.data.buildings.map((building) => (
												<label
													key={building.id}
													htmlFor={`clean-dorm-building-${building.id}`}
													className="flex min-h-11 min-w-0 items-center gap-2 rounded-lg px-2 text-sm hover:bg-surface-subtle"
												>
													<Checkbox
														id={`clean-dorm-building-${building.id}`}
														className="rounded"
														name="buildingIds"
														value={building.id}
													/>
													<span className="wrap-break-word min-w-0">
														{building.name}
														{building.classification && (
															<span className="block text-muted-foreground text-xs">
																{building.classification === "male"
																	? "Putra"
																	: "Putri"}
															</span>
														)}
													</span>
												</label>
											))}
										</div>
										{buildingError && (
											<p
												id="clean-dorm-building-error"
												role="alert"
												className="text-danger text-sm"
											>
												{feedback.text}
											</p>
										)}
									</fieldset>
								)}
								<div className="flex flex-wrap gap-2">
									<Button
										type="submit"
										loading={pending}
										className="w-full sm:w-auto"
									>
										{pending ? "Menyimpan…" : "Simpan periode"}
									</Button>
									{editing && (
										<Button
											variant="outline"
											disabled={pending}
											onClick={() => openForm(null)}
										>
											Batal
										</Button>
									)}
								</div>
								{feedback &&
									!feedback.field &&
									(feedback.error ? (
										<CleanDormError message={feedback.text} />
									) : (
										<p
											role="status"
											className="rounded-xl border border-border bg-[var(--success-tint)] p-3 text-sm text-success"
										>
											{feedback.text}
										</p>
									))}
							</form>
						</CardContent>
					</Card>
					<Card className="resora-panel min-w-0">
						<CardHeader className="flex items-center gap-3 border-border border-b pb-5">
							<CalendarDays
								aria-hidden="true"
								className="size-5 shrink-0 text-link"
							/>
							<h2>Daftar periode</h2>
						</CardHeader>
						<CardContent>
							{management.data.periods.length === 0 ? (
								<EmptyState
									compact
									variant="calendar"
									title="Belum ada periode inspeksi."
								/>
							) : (
								<ul className="divide-y divide-border">
									{management.data.periods.map((period) => (
										<li
											key={period.id}
											className="flex flex-wrap items-start justify-between gap-3 py-4 first:pt-0 last:pb-0"
										>
											<div className="min-w-0 flex-1 basis-40 space-y-2">
												<h3 className="wrap-break-word font-semibold">
													{period.name}
												</h3>
												<PeriodBadge status={period.status} />
												<p className="text-muted-foreground text-sm">
													{formatEventSchedule(period.startsAt, period.endsAt)}
												</p>
											</div>
											<Button
												variant="outline"
												disabled={pending}
												onClick={() => openForm(period)}
												aria-label={`Ubah periode ${period.name}`}
												leftIcon={
													<Pencil aria-hidden="true" className="size-4" />
												}
											>
												Ubah
											</Button>
										</li>
									))}
								</ul>
							)}
						</CardContent>
					</Card>
				</div>
			)}
		</section>
	);
}
