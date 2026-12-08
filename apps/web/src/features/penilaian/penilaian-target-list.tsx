"use client";

import { BottomSheet } from "@resora/ui/components/bottom-sheet";
import { Input } from "@resora/ui/components/input";
import { Textarea } from "@resora/ui/components/textarea";
import {
	ArrowLeft,
	ClipboardEdit,
	Eye,
	Lock,
	Search,
	Send,
} from "lucide-react";
import { useState } from "react";
import {
	DetailList,
	ListGroup,
	ListMessage,
	ListRow,
	StatusDot,
} from "@/components/native/list";
import { Button } from "@/components/ui/button";
import {
	FilterPills,
	PaginationBar,
	PenilaianCallout,
} from "./penilaian-shared";

/** Raw text per indicator so an empty field never silently becomes 0. */
export type IndicatorDraft = {
	commitment: string;
	teamwork: string;
	attitude: string;
	contribution: string;
	comment: string;
};

export type IndicatorScores = {
	commitment: number;
	teamwork: number;
	attitude: number;
	contribution: number;
	comment?: string;
};

export const EMPTY_INDICATOR_DRAFT: IndicatorDraft = {
	commitment: "",
	teamwork: "",
	attitude: "",
	contribution: "",
	comment: "",
};

/** Pedoman §3.1: whole numbers 0–100. Returns null for empty or invalid. */
export function parseIndicatorValue(raw: string): number | null {
	const trimmed = raw.trim();
	if (!/^\d{1,3}$/.test(trimmed)) return null;
	const value = Number(trimmed);
	return value >= 0 && value <= 100 ? value : null;
}

export function draftToScores(draft: IndicatorDraft): IndicatorScores | null {
	const values = INDICATOR_FIELDS.map((field) =>
		parseIndicatorValue(draft[field.key]),
	);
	if (values.some((value) => value === null)) return null;
	const [commitment, teamwork, attitude, contribution] = values as number[];
	const comment = draft.comment.trim();
	return {
		commitment: commitment as number,
		teamwork: teamwork as number,
		attitude: attitude as number,
		contribution: contribution as number,
		...(comment ? { comment } : {}),
	};
}

export function indicatorAverage(scores: {
	commitment: number;
	teamwork: number;
	attitude: number;
	contribution: number;
}) {
	return (
		(scores.commitment +
			scores.teamwork +
			scores.attitude +
			scores.contribution) /
		4
	);
}

const formatScore = (value: number) =>
	value.toLocaleString("id-ID", { maximumFractionDigits: 2 });

export type EvaluationTargetItem = {
	userId: string;
	name: string;
	nim: string;
	subtitle: string;
	submission: {
		commitment: number;
		teamwork: number;
		attitude: number;
		contribution: number;
	} | null;
};

const PAGE_SIZE = 10;

// Pedoman §3.1 indicator definitions.
const INDICATOR_FIELDS = [
	{
		key: "commitment",
		short: "Komitmen",
		hint: "Tanggung jawab dan konsistensi menjalankan tugas",
	},
	{
		key: "teamwork",
		short: "Teamwork",
		hint: "Kerja sama dengan rekan dan panitia",
	},
	{
		key: "attitude",
		short: "Sikap",
		hint: "Perilaku, kedisiplinan, dan etika",
	},
	{
		key: "contribution",
		short: "Kontribusi",
		hint: "Keaktifan dan sumbangan nyata pada kegiatan",
	},
] as const;

const initials = (name: string) =>
	name
		.split(/\s+/)
		.filter(Boolean)
		.slice(0, 2)
		.map((part) => part[0]?.toLocaleUpperCase("id"))
		.join("");

export function TargetEvaluationList({
	idPrefix,
	targets,
	canSubmit,
	isPending,
	drafts,
	onDraftChange,
	onSubmit,
	submitLabel,
	commentPlaceholder,
	emptyMessage,
	lockedMessage,
	embedded = false,
}: {
	idPrefix: string;
	targets: EvaluationTargetItem[];
	canSubmit: boolean;
	isPending: boolean;
	drafts: Record<string, IndicatorDraft>;
	onDraftChange: (userId: string, next: IndicatorDraft) => void;
	onSubmit: (userId: string, scores: IndicatorScores) => Promise<unknown>;
	submitLabel: string;
	commentPlaceholder: string;
	emptyMessage: string;
	lockedMessage?: string;
	/** True when already inside a DataCard to avoid double card chrome. */
	embedded?: boolean;
}) {
	const [search, setSearch] = useState("");
	const [statusFilter, setStatusFilter] = useState<"ALL" | "PENDING" | "DONE">(
		"ALL",
	);
	const [page, setPage] = useState(1);
	const [selectedId, setSelectedId] = useState<string | null>(null);
	const [confirming, setConfirming] = useState(false);

	const selected = targets.find((target) => target.userId === selectedId);
	const selectedDraft =
		(selected && drafts[selected.userId]) ?? EMPTY_INDICATOR_DRAFT;
	const selectedScores = draftToScores(selectedDraft);

	const openTarget = (userId: string | null) => {
		setConfirming(false);
		setSelectedId(userId);
	};

	const submitSelected = async () => {
		if (!selected || !selectedScores) return;
		try {
			await onSubmit(selected.userId, selectedScores);
		} catch {
			setConfirming(false);
			return;
		}
		const next = targets.find(
			(target) => !target.submission && target.userId !== selected.userId,
		);
		openTarget(next?.userId ?? null);
	};

	const doneCount = targets.filter((t) => Boolean(t.submission)).length;
	const pendingCount = targets.length - doneCount;

	const needle = search.trim().toLowerCase();
	const filtered = targets.filter((target) => {
		if (statusFilter === "PENDING" && target.submission) return false;
		if (statusFilter === "DONE" && !target.submission) return false;
		if (!needle) return true;
		return (
			target.name.toLowerCase().includes(needle) ||
			target.nim.toLowerCase().includes(needle) ||
			target.subtitle.toLowerCase().includes(needle)
		);
	});

	const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
	const safePage = Math.min(page, totalPages);
	const visible = filtered.slice(
		(safePage - 1) * PAGE_SIZE,
		safePage * PAGE_SIZE,
	);

	if (targets.length === 0) {
		return (
			<div className={embedded ? "p-4 sm:p-5" : undefined}>
				<ListMessage title="Belum ada target" description={emptyMessage} />
			</div>
		);
	}

	return (
		<div className="flex flex-col gap-3">
			{targets.length > 5 && (
				<div
					className={
						embedded
							? "flex flex-col gap-2.5 px-4 sm:flex-row sm:items-center sm:justify-between sm:px-5"
							: "flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between"
					}
				>
					<FilterPills
						label="Filter status penilaian rekan"
						value={statusFilter}
						onChange={(next) => {
							setStatusFilter(next);
							setPage(1);
						}}
						options={[
							{ value: "ALL", label: `Semua (${targets.length})` },
							{ value: "PENDING", label: `Belum (${pendingCount})` },
							{ value: "DONE", label: `Sudah (${doneCount})` },
						]}
					/>
					<div className="relative min-w-0 sm:w-64">
						<Search
							aria-hidden="true"
							className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-text-secondary"
						/>
						<Input
							aria-label="Cari nama atau NIM rekan SR"
							type="search"
							className="pl-9"
							placeholder="Cari nama, NIM, atau peran…"
							value={search}
							onChange={(event) => {
								setSearch(event.target.value);
								setPage(1);
							}}
						/>
					</div>
				</div>
			)}

			{visible.length === 0 ? (
				<div className={embedded ? "px-4 pb-4 sm:px-5 sm:pb-5" : undefined}>
					<ListMessage
						title="Rekan tidak ditemukan"
						description="Ubah filter atau kata pencarian."
					/>
				</div>
			) : (
				<>
					{/* Mobile rows (wrapped so native.css .n-list never defeats md:hidden) */}
					<div className={embedded ? "px-4 pb-2 md:hidden" : "md:hidden"}>
						<ListGroup label="Daftar rekan SR yang dinilai">
							{visible.map((target) => (
								<ListRow
									key={target.userId}
									leading={
										<span className="text-subtitle">
											{initials(target.name)}
										</span>
									}
									tone={target.submission ? "success" : "primary"}
									title={target.name}
									supporting={[target.nim, target.subtitle]
										.filter(Boolean)
										.join(" · ")}
									trailing={
										target.submission ? (
											<StatusDot tone="success">
												Sudah<span className="sr-only"> dinilai</span>
											</StatusDot>
										) : (
											<StatusDot tone="warning">
												Belum<span className="sr-only"> dinilai</span>
											</StatusDot>
										)
									}
									chevron
									onClick={() => openTarget(target.userId)}
								/>
							))}
						</ListGroup>
					</div>

					{/* Desktop crisp table */}
					<div
						className={
							embedded
								? "hidden overflow-x-auto border-border border-t md:block"
								: "hidden overflow-x-auto rounded-2xl bg-surface shadow-[var(--elevation-card)] md:block"
						}
					>
						<table className="w-full text-left text-body">
							<thead>
								<tr className="border-border border-b bg-surface-subtle/50 text-caption text-text-secondary">
									<th className="px-5 py-3 font-semibold">Senior Resident</th>
									<th className="px-3 py-3 font-semibold">Peran / Lokasi</th>
									<th className="px-3 py-3 font-semibold">Status</th>
									<th className="px-5 py-3 text-right font-semibold">Aksi</th>
								</tr>
							</thead>
							<tbody className="divide-y divide-border">
								{visible.map((target) => (
									<tr
										key={target.userId}
										className="transition-colors hover:bg-surface-hover"
									>
										<td className="px-5 py-3">
											<div className="flex items-center gap-3">
												<span
													className={`grid size-9 shrink-0 place-items-center rounded-xl font-semibold text-caption ${
														target.submission
															? "bg-[var(--success-tint)] text-success"
															: "bg-primary-tint text-primary-text"
													}`}
												>
													{initials(target.name)}
												</span>
												<div className="min-w-0">
													<p className="truncate font-semibold text-foreground">
														{target.name}
													</p>
													{target.nim && (
														<p className="font-normal text-caption text-text-secondary tabular-nums">
															{target.nim}
														</p>
													)}
												</div>
											</div>
										</td>
										<td className="px-3 py-3 font-normal text-caption text-text-secondary">
											{target.subtitle}
										</td>
										<td className="px-3 py-3">
											{target.submission ? (
												<StatusDot tone="success">
													Sudah (
													{formatScore(indicatorAverage(target.submission))})
												</StatusDot>
											) : (
												<StatusDot tone="warning">Belum dinilai</StatusDot>
											)}
										</td>
										<td className="px-5 py-3 text-right">
											<Button
												type="button"
												size="sm"
												variant={
													target.submission || !canSubmit ? "outline" : "tonal"
												}
												leftIcon={
													target.submission ? (
														<Eye className="size-3.5" aria-hidden="true" />
													) : !canSubmit ? (
														<Lock className="size-3.5" aria-hidden="true" />
													) : (
														<ClipboardEdit
															className="size-3.5"
															aria-hidden="true"
														/>
													)
												}
												onClick={() => openTarget(target.userId)}
											>
												{target.submission
													? "Lihat Nilai"
													: !canSubmit
														? "Lihat Status"
														: "Beri Nilai"}
											</Button>
										</td>
									</tr>
								))}
							</tbody>
						</table>
					</div>
				</>
			)}

			{totalPages > 1 && (
				<div
					className={
						embedded ? "border-border border-t px-4 py-3 sm:px-5" : undefined
					}
				>
					<PaginationBar
						page={safePage}
						totalPages={totalPages}
						totalItems={filtered.length}
						itemLabel="rekan SR"
						onPageChange={setPage}
					/>
				</div>
			)}

			<BottomSheet
				open={Boolean(selected)}
				onOpenChange={(open) => {
					if (!open) openTarget(null);
				}}
				title={selected?.name ?? "Penilaian Rekan SR"}
				description={
					selected
						? [selected.nim, selected.subtitle].filter(Boolean).join(" · ")
						: undefined
				}
				footer={
					selected && !selected.submission && canSubmit ? (
						confirming ? (
							<div className="grid grid-cols-2 gap-2">
								<Button
									type="button"
									size="lg"
									variant="outline"
									leftIcon={<ArrowLeft className="size-4" aria-hidden="true" />}
									disabled={isPending}
									onClick={() => setConfirming(false)}
								>
									Kembali Ubah
								</Button>
								<Button
									type="button"
									size="lg"
									leftIcon={<Send className="size-4" aria-hidden="true" />}
									loading={isPending}
									disabled={isPending || !selectedScores}
									onClick={() => void submitSelected()}
								>
									Ya, Kirim Nilai
								</Button>
							</div>
						) : (
							<Button
								type="button"
								size="lg"
								fullWidth
								leftIcon={<Send className="size-4" aria-hidden="true" />}
								disabled={!selectedScores || isPending}
								onClick={() => setConfirming(true)}
							>
								{submitLabel}
							</Button>
						)
					) : undefined
				}
			>
				{selected?.submission ? (
					<div className="space-y-4">
						<StatusDot tone="success">Nilai sudah terkirim</StatusDot>
						<DetailList
							items={[
								...INDICATOR_FIELDS.map((field) => ({
									label: field.short,
									value: (
										<span className="tabular-nums">
											{selected.submission?.[field.key]}
										</span>
									),
								})),
								{
									label: "Rata-rata",
									value: (
										<span className="tabular-nums">
											{formatScore(indicatorAverage(selected.submission))}
										</span>
									),
								},
							]}
						/>
					</div>
				) : selected && confirming && selectedScores ? (
					<div className="space-y-4">
						<PenilaianCallout tone="warning">
							Periksa kembali sebelum mengirim. Nilai tidak dapat diubah sendiri
							setelah terkirim.
						</PenilaianCallout>
						<DetailList
							items={[
								...INDICATOR_FIELDS.map((field) => ({
									label: field.short,
									value: (
										<span className="tabular-nums">
											{selectedScores[field.key]}
										</span>
									),
								})),
								{
									label: "Rata-rata",
									value: (
										<span className="tabular-nums">
											{formatScore(indicatorAverage(selectedScores))}
										</span>
									),
								},
								...(selectedScores.comment
									? [{ label: "Catatan", value: selectedScores.comment }]
									: []),
							]}
						/>
					</div>
				) : selected ? (
					<div className="space-y-4">
						{!canSubmit && (
							<PenilaianCallout tone="warning">
								{lockedMessage ?? "Penilaian ini belum dapat dikirim saat ini."}
							</PenilaianCallout>
						)}
						<p className="font-normal text-caption text-text-secondary">
							Isi bilangan bulat 0–100 untuk keempat indikator.
						</p>
						<div className="space-y-3">
							{INDICATOR_FIELDS.map((field) => {
								const id = `${idPrefix}-${selected.userId}-${field.key}`;
								const raw = selectedDraft[field.key];
								const invalid =
									raw.trim() !== "" && parseIndicatorValue(raw) === null;
								return (
									<div
										key={field.key}
										className="grid grid-cols-[1fr_5.5rem] items-center gap-3"
									>
										<label htmlFor={id} className="min-w-0">
											<span className="block text-foreground text-label">
												{field.short}
											</span>
											<span
												id={`${id}-hint`}
												className="block font-normal text-caption text-text-secondary"
											>
												{invalid ? "Harus angka bulat 0–100" : field.hint}
											</span>
										</label>
										<Input
											id={id}
											type="text"
											inputMode="numeric"
											pattern="[0-9]*"
											maxLength={3}
											placeholder="0–100"
											aria-describedby={`${id}-hint`}
											aria-invalid={invalid || undefined}
											disabled={!canSubmit || isPending}
											className="text-center tabular-nums"
											value={raw}
											onChange={(event) =>
												onDraftChange(selected.userId, {
													...selectedDraft,
													[field.key]: event.target.value.replace(/\D/g, ""),
												})
											}
										/>
									</div>
								);
							})}
						</div>
						<div
							aria-live="polite"
							className="flex items-center justify-between rounded-xl bg-surface-subtle px-3.5 py-2.5 text-body"
						>
							<span className="text-text-secondary">Rata-rata</span>
							<span className="font-semibold text-foreground tabular-nums">
								{selectedScores
									? formatScore(indicatorAverage(selectedScores))
									: "—"}
							</span>
						</div>
						<Textarea
							aria-label={`Catatan untuk ${selected.name}`}
							rows={2}
							placeholder={commentPlaceholder}
							disabled={!canSubmit || isPending}
							value={selectedDraft.comment}
							onChange={(event) =>
								onDraftChange(selected.userId, {
									...selectedDraft,
									comment: event.target.value,
								})
							}
						/>
					</div>
				) : null}
			</BottomSheet>
		</div>
	);
}
