"use client";

import { Button } from "@resora/ui/components/button";
import { Card } from "@resora/ui/components/card";
import { DateField } from "@resora/ui/components/date-time-field";
import { EmptyState } from "@resora/ui/components/empty-state";
import { TextField } from "@resora/ui/components/field";
import { ProgressBar } from "@resora/ui/components/gauge";
import { Sheet } from "@resora/ui/components/sheet";
import { SkeletonRow } from "@resora/ui/components/skeleton";
import type { StatusTone } from "@resora/ui/components/status-dot";
import { StatusDot } from "@resora/ui/components/status-dot";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as React from "react";
import { adminErrorMessage } from "@/lib/admin-errors";
import { notify } from "@/lib/notify";
import { tanggalWib } from "@/lib/tanggal";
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

/** Letak hari ini di dalam satu periode. */
function letakHariIni(p: { startsOn: string; endsOn: string }): {
	tone: StatusTone;
	label: string;
	jalan: number;
} {
	const hari = tanggalWib();
	if (hari < p.startsOn)
		return { tone: "info", label: "Belum mulai", jalan: 0 };
	if (hari > p.endsOn)
		return { tone: "neutral", label: "Sudah berakhir", jalan: 100 };
	const awal = Date.parse(p.startsOn);
	const akhir = Date.parse(p.endsOn);
	const kini = Date.parse(hari);
	return {
		tone: "success",
		label: "Sedang berjalan",
		jalan: Math.round((100 * (kini - awal)) / (akhir - awal)),
	};
}

/** Periode menjabat: buat, perpanjang. Penetapan ke akun ada di isi akun. buat: bertambah saat tombol "Periode baru" ditekan. */
export function PeriodsPanel({ buat }: { buat: number }) {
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
	React.useEffect(() => {
		if (!buat) return;
		setError(null);
		setDraft({ id: null, name: "", startsOn: "", endsOn: "" });
	}, [buat]);
	async function save(event: React.FormEvent) {
		event.preventDefault();
		if (!draft) return;
		setError(null);
		if (
			!draft.endsOn ||
			(!draft.id && (!draft.name.trim() || !draft.startsOn))
		) {
			setError("Nama dan tanggalnya diisi dulu, ya.");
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
	const daftar = query.data ?? [];
	return (
		<div data-testid="periods-panel">
			{query.isLoading ? (
				<Card padding="none" className="p-2">
					<SkeletonRow />
				</Card>
			) : daftar.length === 0 ? (
				<EmptyState
					art="/assets/tile-jadwal.svg"
					title="Belum ada periode menjabat"
					description="Buat periode, lalu tetapkan ke akun SR."
				/>
			) : (
				<div className="k-kisi">
					{daftar.map((p) => {
						const { tone, label, jalan } = letakHariIni(p);
						return (
							<Card key={p.id} className="k-rekap-kartu">
								<div className="flex items-center justify-between gap-3">
									<h2 className="rs-text-card-title">{p.name}</h2>
									<span className="rs-text-meta">
										<StatusDot tone={tone} label={label} />
									</span>
								</div>
								<ProgressBar
									ariaLabel={`Masa ${p.name} yang sudah berjalan`}
									value={jalan}
								/>
								<p className="rs-text-meta text-[var(--rs-ink-muted)]">
									{`${formatPeriodDate(p.startsOn)} sampai ${formatPeriodDate(p.endsOn)}`}
								</p>
								<div>
									<Button
										variant="secondary"
										size="sm"
										aria-label={`Perpanjang ${p.name}`}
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
								</div>
							</Card>
						);
					})}
				</div>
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
