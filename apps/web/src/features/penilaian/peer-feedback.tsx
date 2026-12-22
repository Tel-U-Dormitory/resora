"use client";

import { MagnifyingGlass } from "@phosphor-icons/react";
import { Chip } from "@resora/ui/components/chip";
import { cn } from "@resora/ui/lib/utils";
import * as React from "react";

export type PeerFeedbackKind = "EVENT" | "DEPARTMENT" | "EXTERNAL";

export interface PeerFeedbackItem {
	id: string;
	sourceKind: PeerFeedbackKind;
	groupKey: string;
	groupLabel: string;
	groupDate: string | null;
	comment: string;
	createdAt: string;
}

/** Label & tinta per sumber. Makna sumber dibaca dari teks, warna hanya penegas. */
const KIND_STYLE: Record<
	PeerFeedbackKind,
	{ label: string; short: string; dot: string; ink: string }
> = {
	EVENT: {
		label: "Rekan kegiatan",
		short: "Kegiatan",
		dot: "bg-[var(--rs-brand-ink)]",
		ink: "text-[var(--rs-brand-ink)]",
	},
	DEPARTMENT: {
		label: "Penilai departemen",
		short: "Departemen",
		dot: "bg-[var(--rs-success-ink)]",
		ink: "text-[var(--rs-success-ink)]",
	},
	EXTERNAL: {
		label: "Sesama SR & eksternal",
		short: "Eksternal",
		dot: "bg-[var(--rs-info-ink)]",
		ink: "text-[var(--rs-info-ink)]",
	},
};

const FILTERS: readonly { value: PeerFeedbackKind | "ALL"; label: string }[] = [
	{ value: "ALL", label: "Semua" },
	{ value: "EVENT", label: "Kegiatan" },
	{ value: "DEPARTMENT", label: "Departemen" },
	{ value: "EXTERNAL", label: "Eksternal" },
];

/** Hanya tanggal: jam persis bisa membuka identitas penilai di kegiatan kecil. */
function formatDate(value: string | null): string | null {
	if (!value) return null;
	const d = new Date(value);
	if (Number.isNaN(d.getTime())) return null;
	return new Intl.DateTimeFormat("id-ID", {
		day: "numeric",
		month: "long",
		year: "numeric",
		timeZone: "Asia/Jakarta",
	}).format(d);
}

/**
 * Satu masukan: label sumber + isi. Sengaja bukan balon obrolan: masukan adalah
 * catatan evaluasi, dibaca per konteks, bukan percakapan.
 */
export function FeedbackEntry({ item }: { item: PeerFeedbackItem }) {
	const style = KIND_STYLE[item.sourceKind];
	return (
		<li className="flex gap-3 py-3" data-testid="peer-feedback-bubble">
			<span
				aria-hidden="true"
				className={cn("mt-1.5 size-2 shrink-0 rounded-rs-full", style.dot)}
			/>
			<div className="min-w-0 flex-1">
				<p className={cn("rs-text-label", style.ink)}>{style.label}</p>
				<p className="rs-text-body mt-0.5 whitespace-pre-line break-words text-[var(--rs-ink)]">
					{item.comment}
				</p>
			</div>
		</li>
	);
}

export interface FeedbackGroup {
	key: string;
	label: string;
	date: string | null;
	items: PeerFeedbackItem[];
}

export function groupFeedback(
	items: readonly PeerFeedbackItem[],
): FeedbackGroup[] {
	const map = new Map<string, FeedbackGroup>();
	for (const item of items) {
		const group = map.get(item.groupKey) ?? {
			key: item.groupKey,
			label: item.groupLabel,
			date: item.groupDate,
			items: [],
		};
		group.items.push(item);
		map.set(item.groupKey, group);
	}
	// Urutan: kelompok dengan masukan terbaru lebih dulu (items sudah terurut).
	return [...map.values()];
}

/** Jumlah masukan per sumber, urut tetap, hanya sumber yang ada. */
export function countFeedbackByKind(items: readonly PeerFeedbackItem[]) {
	return (["EVENT", "DEPARTMENT", "EXTERNAL"] as const)
		.map((kind) => ({
			kind,
			label: KIND_STYLE[kind].short,
			count: items.filter((i) => i.sourceKind === kind).length,
		}))
		.filter((entry) => entry.count > 0);
}

export function FeedbackGroupSection({ group }: { group: FeedbackGroup }) {
	const date = formatDate(group.date);
	return (
		<section aria-label={group.label} className="flex flex-col">
			<div className="flex items-baseline justify-between gap-3">
				<h3 className="rs-text-item min-w-0 text-[var(--rs-ink)]">
					{group.label}
				</h3>
				<span className="rs-text-meta rs-tabular shrink-0 text-[var(--rs-ink-muted)]">
					{date ? `${date} · ` : ""}
					{group.items.length} masukan
				</span>
			</div>
			<ul className="flex flex-col divide-y divide-[var(--rs-line)]">
				{group.items.map((item) => (
					<FeedbackEntry key={item.id} item={item} />
				))}
			</ul>
		</section>
	);
}

/**
 * Daftar lengkap masukan anonim, dikelompokkan per kegiatan / triwulan
 * departemen / eksternal (15-Audit-UI §4.2).
 */
export function PeerFeedbackList({
	items,
}: {
	items: readonly PeerFeedbackItem[];
}) {
	const [search, setSearch] = React.useState("");
	const [kind, setKind] = React.useState<PeerFeedbackKind | "ALL">("ALL");
	const query = search.trim().toLowerCase();
	const kindsPresent = new Set(items.map((i) => i.sourceKind));
	const showTools = items.length > 8 || query !== "" || kind !== "ALL";

	const filtered = items.filter(
		(item) =>
			(kind === "ALL" || item.sourceKind === kind) &&
			(!query ||
				item.comment.toLowerCase().includes(query) ||
				item.groupLabel.toLowerCase().includes(query)),
	);
	const groups = groupFeedback(filtered);

	return (
		<div className="flex flex-col gap-4" data-testid="peer-feedback-list">
			{showTools && (
				<div className="flex flex-col gap-3">
					<label className="flex h-11 items-center gap-2 rounded-rs-full bg-[var(--rs-surface)] px-4 shadow-[var(--rs-glass-highlight),var(--rs-shadow-1)]">
						<MagnifyingGlass
							size={18}
							className="shrink-0 text-[var(--rs-ink-muted)]"
							aria-hidden="true"
						/>
						<input
							type="search"
							value={search}
							onChange={(e) => setSearch(e.target.value)}
							placeholder="Cari isi masukan"
							aria-label="Cari isi masukan"
							className="rs-text-body min-w-0 flex-1 bg-transparent text-[var(--rs-ink)] outline-none placeholder:text-[var(--rs-ink-subtle)]"
						/>
					</label>
					<div className="flex flex-wrap gap-2">
						{FILTERS.filter(
							(f) => f.value === "ALL" || kindsPresent.has(f.value),
						).map((f) => (
							<Chip
								key={f.value}
								selected={kind === f.value}
								onClick={() => setKind(f.value)}
							>
								{f.label}
							</Chip>
						))}
					</div>
				</div>
			)}

			<p className="rs-text-meta rs-tabular text-[var(--rs-ink-muted)]">
				{filtered.length} masukan dari {groups.length} sumber · identitas
				penilai tidak ditampilkan
			</p>

			{groups.length === 0 ? (
				<p className="rs-text-support text-[var(--rs-ink-muted)]">
					Tidak ada masukan yang cocok.
				</p>
			) : (
				groups.map((group) => (
					<div
						key={group.key}
						className="border-[var(--rs-line)] border-t pt-3"
					>
						<FeedbackGroupSection group={group} />
					</div>
				))
			)}
		</div>
	);
}
