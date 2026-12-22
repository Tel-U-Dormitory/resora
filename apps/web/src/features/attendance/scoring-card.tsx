"use client";

import { Badge } from "@resora/ui/components/badge";
import { Button } from "@resora/ui/components/button";
import { Card, CardBody, CardHeader } from "@resora/ui/components/card";
import { Dialog } from "@resora/ui/components/dialog";
import { SelectField } from "@resora/ui/components/field";
import { Segmented } from "@resora/ui/components/segmented";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import * as React from "react";
import { notify } from "@/lib/notify";
import { trpc } from "@/utils/trpc";

type ScoringMode = "INCLUDED" | "EXCLUDED";
type Classification =
	| "REGULAR_EVENT"
	| "RAPAT_ALL_PANITIA"
	| "RAPAT_DEPARTEMEN"
	| "SIDAK";

const CLASSIFICATION_OPTIONS: readonly {
	value: Classification;
	label: string;
}[] = [
	{ value: "REGULAR_EVENT", label: "Kegiatan biasa" },
	{ value: "RAPAT_ALL_PANITIA", label: "Rapat all panitia" },
	{ value: "RAPAT_DEPARTEMEN", label: "Rapat departemen/divisi" },
	{ value: "SIDAK", label: "Sidak" },
];

/**
 * Klasifikasi poin kegiatan (KADEP HCO / Superadmin): Belum / Dihitung /
 * Tidak dihitung. Tiap perubahan dicatat di audit kegiatan oleh server.
 */
export function ScoringCard({
	eventId,
	scoringMode,
	classification,
}: {
	eventId: string;
	scoringMode: ScoringMode | null;
	classification: Classification | null;
}) {
	const queryClient = useQueryClient();
	const mutation = useMutation(
		trpc.attendance.setScoringMode.mutationOptions(),
	);
	const [mode, setMode] = React.useState<ScoringMode | null>(scoringMode);
	const [kind, setKind] = React.useState<Classification>(
		classification ?? "REGULAR_EVENT",
	);
	const [confirm, setConfirm] = React.useState(false);
	const [error, setError] = React.useState<string | null>(null);

	// Rapat departemen/divisi tidak pernah dihitung (Pedoman §7.1).
	const effectiveMode: ScoringMode | null =
		kind === "RAPAT_DEPARTEMEN" ? "EXCLUDED" : mode;
	const dirty =
		effectiveMode !== scoringMode ||
		kind !== (classification ?? "REGULAR_EVENT");

	async function save() {
		if (!effectiveMode) return;
		setError(null);
		try {
			await mutation.mutateAsync({
				eventId,
				scoringMode: effectiveMode,
				activityClassification: kind,
			});
		} catch (cause) {
			setConfirm(false);
			setError(
				cause instanceof Error &&
					cause.message === "EVALUATION_PERIOD_FINALIZED"
					? "Periode penilaian kegiatan ini sudah dikunci. Buka revisi dulu untuk mengubahnya."
					: "Klasifikasi belum tersimpan. Muat ulang halaman lalu coba lagi.",
			);
			return;
		}
		setConfirm(false);
		notify.success(
			effectiveMode === "INCLUDED"
				? "Kegiatan dihitung dalam poin kehadiran."
				: "Kegiatan tidak dihitung dalam poin kehadiran.",
		);
		await queryClient.invalidateQueries();
	}

	return (
		<Card as="section" aria-label="Klasifikasi poin" data-testid="scoring-card">
			<CardHeader
				eyebrow="POIN KEHADIRAN"
				title="Klasifikasi kegiatan"
				action={
					scoringMode === null ? (
						<Badge tone="warning">Belum diklasifikasi</Badge>
					) : (
						<Badge tone={scoringMode === "INCLUDED" ? "success" : "neutral"}>
							{scoringMode === "INCLUDED" ? "Dihitung" : "Tidak dihitung"}
						</Badge>
					)
				}
			/>
			<CardBody className="grid gap-4">
				<p className="rs-text-support text-[var(--rs-ink-muted)]">
					Kegiatan yang belum diklasifikasi tidak masuk matriks poin. Setiap
					perubahan tercatat di audit.
				</p>
				<SelectField
					id="scoring-kind"
					label="Jenis kegiatan"
					value={kind}
					onChange={(e) => setKind(e.target.value as Classification)}
					options={CLASSIFICATION_OPTIONS.map((o) => ({ ...o }))}
				/>
				<Segmented
					ariaLabel="Perlakuan poin"
					fullWidth
					value={effectiveMode ?? ("" as ScoringMode)}
					onValueChange={(next) => setMode(next)}
					options={[
						{
							value: "INCLUDED",
							label: "Dihitung",
							disabled: kind === "RAPAT_DEPARTEMEN",
						},
						{ value: "EXCLUDED", label: "Tidak dihitung" },
					]}
				/>
				{kind === "RAPAT_DEPARTEMEN" && (
					<p className="rs-text-meta text-[var(--rs-ink-muted)]">
						Rapat departemen/divisi tidak pernah dihitung.
					</p>
				)}
				{error && (
					<p role="alert" className="rs-text-meta text-[var(--rs-danger-ink)]">
						{error}
					</p>
				)}
				<div className="flex justify-end">
					<Button
						variant="primary"
						disabled={!dirty || !effectiveMode}
						onClick={() => setConfirm(true)}
					>
						Simpan klasifikasi
					</Button>
				</div>
			</CardBody>
			<Dialog
				open={confirm}
				onOpenChange={setConfirm}
				title="Simpan klasifikasi poin?"
				description="Perubahan langsung memengaruhi matriks poin kehadiran dan tercatat di audit."
				confirmLabel="Simpan"
				confirmLoading={mutation.isPending}
				onConfirm={() => void save()}
			/>
		</Card>
	);
}
