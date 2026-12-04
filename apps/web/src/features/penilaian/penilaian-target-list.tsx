"use client";

import { BottomSheet } from "@resora/ui/components/bottom-sheet";
import { Input } from "@resora/ui/components/input";
import { Textarea } from "@resora/ui/components/textarea";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
import {
	DetailList,
	ListGroup,
	ListRow,
	StatusDot,
} from "@/components/native/list";
import { Button } from "@/components/ui/button";
import { IconAction } from "@/components/ui/icon-action";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

export type IndicatorDraft = {
	commitment: number;
	teamwork: number;
	attitude: number;
	contribution: number;
	comment: string;
};

export const DEFAULT_INDICATOR_DRAFT: IndicatorDraft = {
	commitment: 85,
	teamwork: 85,
	attitude: 85,
	contribution: 85,
	comment: "",
};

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

const INDICATOR_FIELDS = [
	{ key: "commitment", label: "Komitmen (0–100)", short: "Komitmen" },
	{ key: "teamwork", label: "Teamwork (0–100)", short: "Teamwork" },
	{ key: "attitude", label: "Sikap (0–100)", short: "Sikap" },
	{ key: "contribution", label: "Kontribusi (0–100)", short: "Kontribusi" },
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
}: {
	idPrefix: string;
	targets: EvaluationTargetItem[];
	canSubmit: boolean;
	isPending: boolean;
	drafts: Record<string, IndicatorDraft>;
	onDraftChange: (userId: string, next: IndicatorDraft) => void;
	onSubmit: (userId: string, draft: IndicatorDraft) => void;
	submitLabel: string;
	commentPlaceholder: string;
	emptyMessage: string;
}) {
	const [search, setSearch] = useState("");
	const [statusFilter, setStatusFilter] = useState<"ALL" | "PENDING" | "DONE">(
		"ALL",
	);
	const [page, setPage] = useState(1);
	const [selectedId, setSelectedId] = useState<string | null>(null);
	const selected = targets.find((target) => target.userId === selectedId);
	const selectedDraft =
		(selected && drafts[selected.userId]) ?? DEFAULT_INDICATOR_DRAFT;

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
			<p role="status" className="text-muted-foreground text-sm">
				{emptyMessage}
			</p>
		);
	}

	return (
		<div className="space-y-3">
			{targets.length > 5 && (
				<div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
					<div className="min-w-0 flex-1 sm:max-w-xs">
						<Input
							aria-label="Cari nama atau NIM rekan SR"
							type="search"
							className="min-h-11"
							placeholder="Cari nama, NIM, atau departemen…"
							value={search}
							onChange={(event) => {
								setSearch(event.target.value);
								setPage(1);
							}}
						/>
					</div>
					<Tabs
						value={statusFilter}
						onValueChange={(next) => {
							setStatusFilter(next as "ALL" | "PENDING" | "DONE");
							setPage(1);
						}}
					>
						<TabsList aria-label="Filter status penilaian rekan">
							<TabsTrigger value="ALL">Semua ({targets.length})</TabsTrigger>
							<TabsTrigger value="PENDING">
								Belum dinilai ({pendingCount})
							</TabsTrigger>
							<TabsTrigger value="DONE">Sudah ({doneCount})</TabsTrigger>
						</TabsList>
					</Tabs>
				</div>
			)}

			{visible.length === 0 ? (
				<p
					role="status"
					className="py-4 text-center text-muted-foreground text-sm"
				>
					Tidak ada rekan SR yang cocok dengan filter saat ini.
				</p>
			) : (
				<ListGroup label="Daftar rekan SR yang dinilai">
					{visible.map((target) => (
						<ListRow
							key={target.userId}
							leading={
								<span className="font-semibold text-sm">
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
										Sudah
										<span className="sr-only"> dinilai</span>
									</StatusDot>
								) : (
									<StatusDot tone="warning">
										Belum
										<span className="sr-only"> dinilai</span>
									</StatusDot>
								)
							}
							chevron
							onClick={() => setSelectedId(target.userId)}
						/>
					))}
				</ListGroup>
			)}

			{totalPages > 1 && (
				<div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
					<p className="text-muted-foreground tabular-nums">
						Halaman {safePage} dari {totalPages} · {filtered.length} rekan SR
					</p>
					<div className="flex items-center gap-1">
						<IconAction
							icon={ChevronLeft}
							label="Halaman sebelumnya"
							tooltip="Sebelumnya"
							size="sm"
							disabled={safePage <= 1}
							onClick={() => setPage((p) => Math.max(1, p - 1))}
						/>
						<IconAction
							icon={ChevronRight}
							label="Halaman berikutnya"
							tooltip="Berikutnya"
							size="sm"
							disabled={safePage >= totalPages}
							onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
						/>
					</div>
				</div>
			)}
			<BottomSheet
				open={Boolean(selected)}
				onOpenChange={(open) => {
					if (!open) setSelectedId(null);
				}}
				title={selected?.name ?? "Penilaian rekan SR"}
				description={
					selected
						? [selected.nim, selected.subtitle].filter(Boolean).join(" · ")
						: undefined
				}
				footer={
					selected && !selected.submission ? (
						<Button
							type="button"
							size="lg"
							className="w-full"
							loading={isPending}
							disabled={!canSubmit || isPending}
							onClick={() => onSubmit(selected.userId, selectedDraft)}
						>
							{submitLabel}
						</Button>
					) : undefined
				}
			>
				{selected?.submission ? (
					<div className="space-y-3">
						<StatusDot tone="success">Nilai sudah terkirim</StatusDot>
						<DetailList
							items={INDICATOR_FIELDS.map((field) => ({
								label: field.short,
								value: (
									<span className="tabular-nums">
										{selected.submission?.[field.key]}
									</span>
								),
							}))}
						/>
					</div>
				) : selected ? (
					<div className="space-y-4">
						{!canSubmit && (
							<p role="status" className="text-muted-foreground text-sm">
								Penilaian ini belum dapat dikirim saat ini.
							</p>
						)}
						<div data-keep-cols="" className="grid grid-cols-2 gap-3">
							{INDICATOR_FIELDS.map((field) => {
								const id = `${idPrefix}-${selected.userId}-${field.key}`;
								return (
									<div key={field.key} className="space-y-1">
										<label
											htmlFor={id}
											className="block font-medium text-text-secondary text-xs"
										>
											{field.label}
										</label>
										<Input
											id={id}
											type="number"
											inputMode="numeric"
											min={0}
											max={100}
											step={1}
											disabled={!canSubmit || isPending}
											className="min-h-11 tabular-nums"
											value={selectedDraft[field.key]}
											onChange={(event) => {
												const parsed = Number(event.target.value);
												onDraftChange(selected.userId, {
													...selectedDraft,
													[field.key]: Number.isFinite(parsed)
														? Math.min(100, Math.max(0, Math.round(parsed)))
														: 0,
												});
											}}
										/>
									</div>
								);
							})}
						</div>
						<Textarea
							aria-label={`Catatan untuk ${selected.name}`}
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
