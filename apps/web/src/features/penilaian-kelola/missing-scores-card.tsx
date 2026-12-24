"use client";

import { NotePencil } from "@phosphor-icons/react";
import { ActionMenu } from "@resora/ui/components/action-menu";
import { Badge } from "@resora/ui/components/badge";
import { Button } from "@resora/ui/components/button";
import { Card, CardBody, CardHeader } from "@resora/ui/components/card";
import {
	SelectField,
	TextAreaField,
	TextField,
} from "@resora/ui/components/field";
import { ListPreview } from "@resora/ui/components/list-preview";
import { ListRow } from "@resora/ui/components/list-row";
import { LoadingBar } from "@resora/ui/components/loading-bar";
import { SearchFilterBar } from "@resora/ui/components/search-filter-bar";
import { Sheet } from "@resora/ui/components/sheet";
import { SkeletonRow } from "@resora/ui/components/skeleton";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as React from "react";
import { GeserAksi } from "@/components/pola/geser-aksi";
import { kelolaErrorMessage } from "@/features/penilaian-kelola/kelola-errors";
import { notify } from "@/lib/notify";
import { trpc } from "@/utils/trpc";

interface MissingItem {
	kind: "EVENT" | "DEPARTMENT";
	periodEventId: string | null;
	label: string;
	isRequired: boolean;
	targetUserId: string;
	targetName: string;
	targetNim: string;
	evaluators: { userId: string; name: string }[];
}

const INDICATORS = [
	{ key: "commitment", label: "Komitmen" },
	{ key: "teamwork", label: "Teamwork" },
	{ key: "communication", label: "Komunikasi" },
	{ key: "contribution", label: "Kontribusi" },
] as const;

const EMPTY = {
	evaluatorUserId: "",
	quarter: "1",
	commitment: "",
	teamwork: "",
	communication: "",
	contribution: "",
	comment: "",
	reason: "",
};

function parseScore(raw: string) {
	if (!/^\d{1,3}$/.test(raw.trim())) return null;
	const value = Number(raw);
	return value <= 100 ? value : null;
}

/** HCO melengkapi nilai yang belum masuk dari data cadangan (Pedoman §12). */
export function MissingScoresCard({
	evaluationPeriodId,
}: {
	evaluationPeriodId: string;
}) {
	const queryClient = useQueryClient();
	const [search, setSearch] = React.useState("");
	const [item, setItem] = React.useState<MissingItem | null>(null);
	const [form, setForm] = React.useState(EMPTY);
	const [showErrors, setShowErrors] = React.useState(false);
	const missingQuery = useQuery({
		...trpc.penilaian.missingScores.queryOptions({ evaluationPeriodId }),
		retry: false,
	});
	const saveMutation = useMutation(
		trpc.penilaian.upsertManualScore.mutationOptions(),
	);
	const data = missingQuery.data;
	const query = search.trim().toLowerCase();
	const items = (data?.items ?? []).filter(
		(row) =>
			!query ||
			`${row.targetName} ${row.targetNim} ${row.label}`
				.toLowerCase()
				.includes(query),
	);
	const patch = (next: Partial<typeof EMPTY>) =>
		setForm((prev) => ({ ...prev, ...next }));
	function open(row: MissingItem) {
		setForm({ ...EMPTY, evaluatorUserId: row.evaluators[0]?.userId ?? "" });
		setShowErrors(false);
		setItem(row);
	}
	async function handleSave() {
		if (!item) return;
		const commitment = parseScore(form.commitment);
		const teamwork = parseScore(form.teamwork);
		const communication = parseScore(form.communication);
		const contribution = parseScore(form.contribution);
		const reason = form.reason.trim();
		if (
			commitment === null ||
			teamwork === null ||
			communication === null ||
			contribution === null ||
			reason.length < 3
		) {
			setShowErrors(true);
			return;
		}
		try {
			await saveMutation.mutateAsync({
				evaluationPeriodId,
				targetKind: item.kind,
				periodEventId: item.periodEventId ?? undefined,
				quarterNumber:
					item.kind === "DEPARTMENT"
						? (data?.fixedQuarter ?? Number(form.quarter))
						: undefined,
				targetUserId: item.targetUserId,
				evaluatorUserId: form.evaluatorUserId || undefined,
				commitment,
				teamwork,
				communication,
				contribution,
				comment: form.comment.trim() || undefined,
				reason,
			});
			setItem(null);
			notify.success("Nilai disimpan dan tercatat di audit.");
			await queryClient.invalidateQueries({ queryKey: [["penilaian"]] });
		} catch (error) {
			notify.error(kelolaErrorMessage(error));
		}
	}
	const aksiKosong = (row: Parameters<typeof open>[0]) => [
		{
			label: "Isi nilai",
			icon: <NotePencil size={18} />,
			testId: `fill-score-${row.kind}-${row.targetUserId}`,
			onSelect: () => open(row),
		},
	];
	return (
		<Card
			as="section"
			aria-label="Lengkapi nilai yang kosong"
			data-testid="missing-scores-card"
		>
			<CardHeader title="Lengkapi nilai yang kosong">
				<p className="rs-text-support mt-1 text-[var(--rs-ink-muted)]">
					Diisi atas nama penilai aslinya.
				</p>
			</CardHeader>
			<CardBody className="flex flex-col gap-3 pt-0">
				{missingQuery.isLoading ? (
					<>
						<LoadingBar label="Memuat nilai yang kosong" />
						<SkeletonRow />
					</>
				) : missingQuery.isError ? (
					<p
						className="rs-text-support text-[var(--rs-danger-ink)]"
						role="alert"
					>
						{kelolaErrorMessage(missingQuery.error)}
					</p>
				) : !data?.canFill ? (
					<p className="rs-text-support text-[var(--rs-ink-muted)]">
						Periode sudah dikunci. Nilai bisa dilengkapi setelah revisi dibuka.
					</p>
				) : data.items.length === 0 ? (
					<p
						className="rs-text-support text-[var(--rs-ink-muted)]"
						data-testid="missing-scores-empty"
					>
						Semua nilai kegiatan dan departemen sudah masuk.
					</p>
				) : (
					<>
						<SearchFilterBar
							value={search}
							onValueChange={setSearch}
							ariaLabel="Cari nilai yang kosong"
							placeholder="Cari nama SR atau kegiatan..."
						/>
						{items.length === 0 ? (
							<p className="rs-text-support text-[var(--rs-ink-muted)]">
								Tidak ada nilai kosong yang cocok dengan pencarian.
							</p>
						) : (
							<ListPreview
								items={items}
								limit={8}
								getKey={(row) =>
									`${row.kind}-${row.periodEventId}-${row.targetUserId}`
								}
								renderItem={(row) => (
									<GeserAksi items={aksiKosong(row)} nama={row.targetName}>
										<ListRow
											title={row.targetName}
											meta={`${row.label} · ${
												row.evaluators.length
													? `${row.evaluators.length} penilai belum mengisi`
													: "belum ada penilai"
											}`}
											data-testid={`missing-score-${row.kind}-${row.targetUserId}`}
											trailing={
												<div className="flex items-center gap-2">
													{!row.isRequired && (
														<Badge tone="neutral">Opsional</Badge>
													)}
													<ActionMenu
														label={`Aksi nilai ${row.targetName}`}
														items={aksiKosong(row)}
													/>
												</div>
											}
										/>
									</GeserAksi>
								)}
							/>
						)}
					</>
				)}
			</CardBody>
			<Sheet
				open={Boolean(item)}
				onOpenChange={(next) => {
					if (!next && !saveMutation.isPending) setItem(null);
				}}
				side="right"
				title={item ? `Isi nilai · ${item.targetName}` : "Isi nilai"}
				description={item?.label}
				footer={
					<div className="flex items-center justify-between gap-3">
						<Button
							type="button"
							variant="secondary"
							disabled={saveMutation.isPending}
							onClick={() => setItem(null)}
						>
							Batal
						</Button>
						<Button
							type="button"
							variant="primary"
							loading={saveMutation.isPending}
							data-testid="missing-score-save"
							onClick={() => void handleSave()}
						>
							Simpan nilai
						</Button>
					</div>
				}
			>
				{item && (
					<div className="flex flex-col gap-4">
						{item.evaluators.length > 0 && (
							<SelectField
								id="missing-evaluator"
								label="Atas nama penilai"
								value={form.evaluatorUserId}
								onChange={(e) => patch({ evaluatorUserId: e.target.value })}
								options={item.evaluators.map((row) => ({
									value: row.userId,
									label: row.name,
								}))}
							/>
						)}
						{item.kind === "DEPARTMENT" && data?.fixedQuarter === null && (
							<SelectField
								id="missing-quarter"
								label="Triwulan"
								value={form.quarter}
								onChange={(e) => patch({ quarter: e.target.value })}
								options={["1", "2", "3", "4"].map((value) => ({
									value,
									label: `Triwulan ${value}`,
								}))}
							/>
						)}
						<div className="grid grid-cols-2 gap-3">
							{INDICATORS.map(({ key, label }) => (
								<TextField
									key={key}
									id={`missing-${key}`}
									label={label}
									type="number"
									inputMode="numeric"
									min={0}
									max={100}
									value={form[key]}
									error={
										showErrors && parseScore(form[key]) === null
											? "Isi angka bulat 0–100."
											: undefined
									}
									onChange={(e) => patch({ [key]: e.target.value })}
								/>
							))}
						</div>
						<TextAreaField
							id="missing-comment"
							label="Komentar penilai (opsional)"
							helper="Tampil anonim kepada SR yang dinilai."
							rows={2}
							maxLength={1000}
							value={form.comment}
							onChange={(e) => patch({ comment: e.target.value })}
						/>
						<TextAreaField
							id="missing-reason"
							label="Alasan dan sumber data (wajib)"
							rows={3}
							value={form.reason}
							error={
								showErrors && form.reason.trim().length < 3
									? "Isi alasan minimal 3 karakter."
									: undefined
							}
							onChange={(e) => patch({ reason: e.target.value })}
							placeholder="Contoh: rekap cadangan HCO tanggal 20 Desember."
						/>
					</div>
				)}
			</Sheet>
		</Card>
	);
}
