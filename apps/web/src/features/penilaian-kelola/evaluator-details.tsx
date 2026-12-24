"use client";

import { Buildings, CalendarBlank } from "@phosphor-icons/react";
import { Avatar } from "@resora/ui/components/avatar";
import { SearchFilterBar } from "@resora/ui/components/search-filter-bar";
import * as React from "react";
import {
	PreviewList,
	SheetSection,
	useOpenSections,
} from "@/features/penilaian-kelola/sheet-section";
import { matchesSearch } from "@/lib/text-search";

interface EvaluatorScore {
	id: string;
	evaluatorName: string;
	averageScore: number | null;
	comment?: string | null;
}

export interface EvaluatorDetailsData {
	departmentScores: readonly (EvaluatorScore & {
		quarterNumber: number;
		commitment: number;
		teamwork: number;
		communication: number;
		contribution: number;
	})[];
	eventScores: readonly (EvaluatorScore & { eventTitle: string })[];
}

export interface EvaluatorDetailsProps {
	data: EvaluatorDetailsData;
	formatScore: (value: number | null) => string;
}

interface Entry {
	id: string;
	evaluator: string;
	context: string;
	score: number | null;
	aspects: readonly (readonly [string, number])[] | null;
	comment?: string | null;
}

interface Group {
	context: string;
	department: boolean;
	entries: Entry[];
	average: number | null;
	commentCount: number;
}

/** Daftar pendek cukup dibaca; pencarian baru tampil di atas jumlah ini. */
const SEARCH_THRESHOLD = 3;

function toEntries(data: EvaluatorDetailsData): Entry[] {
	return [
		...data.departmentScores.map((item) => ({
			id: item.id,
			evaluator: item.evaluatorName,
			context: `Departemen TW ${item.quarterNumber}`,
			score: item.averageScore,
			aspects: [
				["Komitmen", item.commitment],
				["Teamwork", item.teamwork],
				["Komunikasi", item.communication],
				["Kontribusi", item.contribution],
			] as const,
			comment: item.comment,
		})),
		...data.eventScores.map((item) => ({
			id: item.id,
			evaluator: item.evaluatorName,
			context: item.eventTitle,
			score: item.averageScore,
			aspects: null,
			comment: item.comment,
		})),
	];
}

/** Kelompok per triwulan/kegiatan; penilai yang menulis komentar didahulukan. */
function toGroups(entries: readonly Entry[]): Group[] {
	const byContext = new Map<string, Entry[]>();
	for (const entry of entries) {
		const list = byContext.get(entry.context);
		if (list) list.push(entry);
		else byContext.set(entry.context, [entry]);
	}
	return [...byContext].map(([context, list]) => {
		const scores = list.flatMap((entry) =>
			entry.score === null ? [] : [entry.score],
		);
		return {
			context,
			department: list.some((entry) => entry.aspects !== null),
			entries: list.toSorted(
				(a, b) => Number(Boolean(b.comment)) - Number(Boolean(a.comment)),
			),
			average:
				scores.length > 0
					? scores.reduce((sum, score) => sum + score, 0) / scores.length
					: null,
			commentCount: list.filter((entry) => entry.comment).length,
		};
	});
}

function EvaluatorRow({
	entry,
	formatScore,
}: {
	entry: Entry;
	formatScore: (value: number | null) => string;
}) {
	return (
		<li className="flex items-start gap-3 py-2.5">
			<Avatar name={entry.evaluator} size="sm" />
			<div className="flex min-w-0 flex-1 flex-col gap-2">
				<div className="flex min-h-8 items-center justify-between gap-3">
					<p className="rs-text-body min-w-0 text-[var(--rs-ink)]">
						{entry.evaluator}
					</p>
					<p className="rs-text-chip rs-tabular shrink-0 rounded-rs-full bg-[var(--rs-brand-tint)] px-3 py-1.5 text-[var(--rs-ink)]">
						<span className="sr-only">Rata-rata </span>
						{formatScore(entry.score)}
					</p>
				</div>
				{entry.aspects && (
					<dl className="grid grid-cols-2 gap-x-6 gap-y-1">
						{entry.aspects.map(([label, value]) => (
							<div key={label} className="flex justify-between gap-2">
								<dt className="rs-text-meta text-[var(--rs-ink-muted)]">
									{label}
								</dt>
								<dd className="rs-text-meta rs-tabular text-[var(--rs-ink)]">
									{value}
								</dd>
							</div>
						))}
					</dl>
				)}
				{entry.comment && (
					<p className="rs-text-support rounded-rs-md bg-[var(--rs-brand-tint)] px-3 py-2.5 text-[var(--rs-ink)]">
						{entry.comment}
					</p>
				)}
			</div>
		</li>
	);
}

/** Penilai & komentar satu SR (hanya HCO/Superadmin; dibatasi backend). */
export function EvaluatorDetails({ data, formatScore }: EvaluatorDetailsProps) {
	const [search, setSearch] = React.useState("");
	const entries = toEntries(data);
	const groups = toGroups(entries);
	const sections = useOpenSections(groups[0]?.context);
	const searching = search.trim() !== "";
	const visibleGroups = groups
		.map((group) => ({
			...group,
			entries: group.entries.filter((entry) =>
				matchesSearch(search, [entry.evaluator, entry.context, entry.comment]),
			),
		}))
		.filter((group) => group.entries.length > 0);

	return (
		<div
			className="flex flex-col gap-3"
			data-testid="kelola-sensitive-evaluator-details"
		>
			{entries.length > SEARCH_THRESHOLD && (
				<SearchFilterBar
					value={search}
					onValueChange={setSearch}
					ariaLabel="Cari penilai atau komentar"
					placeholder="Cari penilai atau komentar"
				/>
			)}
			{visibleGroups.length === 0 && (
				<p
					className="rs-text-support py-6 text-center text-[var(--rs-ink-muted)]"
					role="status"
				>
					{entries.length === 0
						? "Belum ada penilaian masuk untuk SR ini."
						: `Tidak ada hasil untuk "${search.trim()}".`}
				</p>
			)}
			<div>
				{visibleGroups.map((group) => (
					<SheetSection
						key={group.context}
						icon={
							group.department ? (
								<Buildings size={20} />
							) : (
								<CalendarBlank size={20} />
							)
						}
						title={group.context}
						meta={
							searching
								? `${group.entries.length} cocok`
								: `${group.entries.length} penilai${group.commentCount > 0 ? ` · ${group.commentCount} komentar` : ""}`
						}
						value={
							<>
								<span className="sr-only">Rata-rata </span>
								{formatScore(group.average)}
							</>
						}
						open={searching || sections.isOpen(group.context)}
						onToggle={() => sections.toggle(group.context)}
					>
						<PreviewList
							items={group.entries}
							showAll={searching}
							renderItem={(entry) => (
								<EvaluatorRow
									key={entry.id}
									entry={entry}
									formatScore={formatScore}
								/>
							)}
						/>
					</SheetSection>
				))}
			</div>
		</div>
	);
}
