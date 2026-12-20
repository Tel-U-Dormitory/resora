"use client";

import { Plus } from "@phosphor-icons/react";
import { Button } from "@resora/ui/components/button";
import { Card } from "@resora/ui/components/card";
import { DateField } from "@resora/ui/components/date-time-field";
import { TextField } from "@resora/ui/components/field";
import { ListRow } from "@resora/ui/components/list-row";
import { Sheet } from "@resora/ui/components/sheet";
import { SkeletonRow } from "@resora/ui/components/skeleton";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as React from "react";
import { adminErrorMessage } from "@/lib/admin-errors";
import { notify } from "@/lib/notify";
import { trpc } from "@/utils/trpc";

function formatPeriodDate(iso: string) {
	const parsed = new Date(`${iso}T00:00:00+07:00`);
	if (Number.isNaN(parsed.getTime())) return iso;
	return parsed.toLocaleDateString("id-ID", {
		day: "numeric",
		month: "short",
		year: "numeric",
		timeZone: "Asia/Jakarta",
	});
}

/** Periode menjabat: buat, perpanjang. Penetapan ke akun ada di daftar akun. */
export function PeriodsPanel() {
	const queryClient = useQueryClient();
	const query = useQuery({
		...trpc.identity.listPeriods.queryOptions(),
		retry: false,
	});
	const create = useMutation(trpc.identity.createPeriod.mutationOptions());
	const extend = useMutation(trpc.identity.extendPeriod.mutationOptions());
	const [draft, setDraft] = React.useState<{
		id: string | null;
		name: string;
		startsOn: string;
		endsOn: string;
	} | null>(null);
	const [error, setError] = React.useState<string | null>(null);

	async function save(event: React.FormEvent) {
		event.preventDefault();
		if (!draft) return;
		setError(null);
		if (
			!draft.endsOn ||
			(!draft.id && (!draft.name.trim() || !draft.startsOn))
		) {
			setError("Lengkapi nama dan tanggal.");
			return;
		}
		try {
			if (draft.id)
				await extend.mutateAsync({ periodId: draft.id, endsOn: draft.endsOn });
			else
				await create.mutateAsync({
					name: draft.name.trim(),
					startsOn: draft.startsOn,
					endsOn: draft.endsOn,
				});
			await queryClient.invalidateQueries();
			notify.success(draft.id ? "Periode diperpanjang." : "Periode dibuat.");
			setDraft(null);
		} catch (err) {
			setError(adminErrorMessage(err));
		}
	}

	return (
		<div className="flex flex-col gap-3" data-testid="periods-panel">
			<div className="flex justify-end">
				<Button
					variant="secondary"
					leadingIcon={<Plus size={18} weight="bold" />}
					onClick={() => {
						setError(null);
						setDraft({ id: null, name: "", startsOn: "", endsOn: "" });
					}}
				>
					Periode baru
				</Button>
			</div>
			{query.isLoading ? (
				<Card padding="none" className="p-2">
					<SkeletonRow />
				</Card>
			) : (
				<Card padding="none" className="p-2">
					{(query.data ?? []).length === 0 && (
						<p className="rs-text-support p-4 text-[var(--rs-ink-muted)]">
							Belum ada periode menjabat.
						</p>
					)}
					{(query.data ?? []).map((p) => (
						<ListRow
							key={p.id}
							title={p.name}
							meta={`${formatPeriodDate(p.startsOn)} – ${formatPeriodDate(p.endsOn)}`}
							trailing={
								<Button
									variant="secondary"
									onClick={() => {
										setError(null);
										setDraft({
											id: p.id,
											name: p.name,
											startsOn: p.startsOn,
											endsOn: p.endsOn,
										});
									}}
								>
									Perpanjang
								</Button>
							}
						/>
					))}
				</Card>
			)}
			<Sheet
				open={draft !== null}
				onOpenChange={(open) => !open && setDraft(null)}
				side="right"
				title={draft?.id ? "Perpanjang periode" : "Periode baru"}
				footer={
					<>
						<Button variant="secondary" onClick={() => setDraft(null)}>
							Batal
						</Button>
						<Button
							type="submit"
							form="period-form"
							variant="primary"
							loading={create.isPending || extend.isPending}
						>
							Simpan
						</Button>
					</>
				}
			>
				{draft && (
					<form
						id="period-form"
						onSubmit={save}
						className="flex flex-col gap-4"
					>
						<TextField
							id="period-name"
							label="Nama periode"
							value={draft.name}
							disabled={draft.id !== null}
							onChange={(e) => setDraft({ ...draft, name: e.target.value })}
						/>
						{!draft.id && (
							<DateField
								label="Mulai"
								value={draft.startsOn}
								onValueChange={(v) => setDraft({ ...draft, startsOn: v })}
							/>
						)}
						<DateField
							label={draft.id ? "Berakhir (baru)" : "Berakhir"}
							value={draft.endsOn}
							onValueChange={(v) => setDraft({ ...draft, endsOn: v })}
						/>
						{error && (
							<p
								role="alert"
								className="rs-text-meta text-[var(--rs-danger-ink)]"
							>
								{error}
							</p>
						)}
					</form>
				)}
			</Sheet>
		</div>
	);
}
