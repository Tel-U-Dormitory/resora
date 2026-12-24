"use client";

import {
	Buildings,
	CalendarBlank,
	ChartBar,
	CheckCircle,
	ClipboardText,
	HourglassMedium,
	UserCircleMinus,
	Warning,
} from "@phosphor-icons/react";
import { Avatar } from "@resora/ui/components/avatar";
import { Badge } from "@resora/ui/components/badge";
import { EmptyState } from "@resora/ui/components/empty-state";
import { CircularGauge, ProgressBar } from "@resora/ui/components/gauge";
import { LoadingBar } from "@resora/ui/components/loading-bar";
import { SearchFilterBar } from "@resora/ui/components/search-filter-bar";
import { SkeletonRow } from "@resora/ui/components/skeleton";
import { useQuery } from "@tanstack/react-query";
import * as React from "react";
import {
	PreviewList,
	SheetSection,
	useOpenSections,
} from "@/features/penilaian-kelola/sheet-section";
import { matchesSearch } from "@/lib/text-search";
import { trpc } from "@/utils/trpc";

export interface MonitoringPanelProps {
	evaluationPeriodId: string;
}

/** Daftar pendek cukup dibaca; pencarian baru tampil di atas jumlah ini. */
const SEARCH_THRESHOLD = 3;

export const READINESS: Record<
	string,
	{ label: string; tone: "success" | "warning" | "neutral" }
> = {
	FINAL: { label: "Periode dikunci", tone: "success" },
	SIAP_DIFINALISASI: { label: "Siap dikunci", tone: "success" },
	BELUM_LENGKAP: { label: "Belum siap dikunci", tone: "warning" },
	BELUM_TERSEDIA: { label: "Data belum tersedia", tone: "neutral" },
};

/** "Impor GForm SR & Maba (50%)" → "GForm SR & Maba": bobot tak perlu diulang per baris. */
function shortComponent(name: string): string {
	return name
		.replace(/^(?:Impor |Event [A-Z]+: )/, "")
		.replace(/\s*\(\d+(?:[.,]\d+)?%\)$/, "");
}

function percent(done: number, total: number): number {
	return total > 0 ? Math.min(100, Math.floor((done / total) * 100)) : 0;
}

function DoneIcon() {
	return (
		<CheckCircle
			size={18}
			weight="fill"
			className="shrink-0 text-[var(--rs-success-ink)]"
			role="img"
			aria-label="Selesai"
		/>
	);
}

/** Ubin satu komponen nilai: ikon, hitungan besar, batang bila belum selesai. */
function ComponentTile({
	icon,
	label,
	done,
	total,
}: {
	icon: React.ReactNode;
	label: string;
	done: number;
	total: number;
}) {
	const complete = total > 0 && done >= total;
	return (
		<div className="flex flex-col gap-2 rounded-rs-md bg-[var(--rs-glass-bg-thick)] p-3.5 shadow-[var(--rs-glass-highlight),var(--rs-shadow-1)]">
			<div className="flex items-center gap-2 text-[var(--rs-brand-ink)]">
				{icon}
				<p className="rs-text-meta min-w-0 text-[var(--rs-ink-muted)]">
					{label}
				</p>
			</div>
			<p className="rs-text-section rs-tabular flex items-center justify-between gap-2 text-[var(--rs-ink)]">
				{total > 0 ? `${done}/${total}` : "—"}
				{complete && <DoneIcon />}
			</p>
			{!complete && (
				<ProgressBar value={percent(done, total)} ariaLabel={label} />
			)}
		</div>
	);
}

/** Selesai = centang + hitungan; batang hanya untuk yang masih berjalan. */
function EventRow({
	title,
	done,
	total,
}: {
	title: string;
	done: number;
	total: number;
}) {
	const complete = total > 0 && done >= total;
	return (
		<li className="flex flex-col gap-2 py-2.5">
			<div className="flex items-center justify-between gap-3">
				<span className="rs-text-body min-w-0 text-[var(--rs-ink)]">
					{title}
				</span>
				<span className="rs-text-meta rs-tabular inline-flex shrink-0 items-center gap-1.5 text-[var(--rs-ink-muted)]">
					{total > 0 ? `${done}/${total}` : "Belum ada target"}
					{complete && <DoneIcon />}
				</span>
			</div>
			{total > 0 && !complete && (
				<ProgressBar value={percent(done, total)} ariaLabel={title} />
			)}
		</li>
	);
}

function PersonRow({
	name,
	meta,
	value,
}: {
	name: string;
	meta: string;
	value: string;
}) {
	return (
		<li className="flex min-h-14 items-center gap-3 py-2">
			<Avatar name={name} />
			<div className="min-w-0 flex-1">
				<p className="rs-text-body text-[var(--rs-ink)]">{name}</p>
				<p className="rs-text-meta text-[var(--rs-ink-muted)]">{meta}</p>
			</div>
			<Badge tone="warning">{value}</Badge>
		</li>
	);
}

export function MonitoringPanel({ evaluationPeriodId }: MonitoringPanelProps) {
	const [search, setSearch] = React.useState("");
	const sections = useOpenSections("penilai");
	const monitoringQuery = useQuery({
		...trpc.penilaian.monitoring.queryOptions({ evaluationPeriodId }),
		enabled: Boolean(evaluationPeriodId),
		retry: false,
	});

	const completenessQuery = useQuery({
		...trpc.penilaian.completenessStatus.queryOptions({ evaluationPeriodId }),
		enabled: Boolean(evaluationPeriodId),
		retry: false,
	});

	if (monitoringQuery.isLoading || completenessQuery.isLoading) {
		return (
			<div className="flex flex-col gap-3">
				<LoadingBar label="Memuat progres pengisian" />
				<SkeletonRow />
				<SkeletonRow />
				<SkeletonRow />
			</div>
		);
	}

	const mon = monitoringQuery.data;
	const comp = completenessQuery.data;

	if (!mon || !comp) {
		return (
			<EmptyState
				illustration={<ChartBar size={40} />}
				title="Data monitoring belum tersedia"
				description="Progres pengisian penilaian akan muncul saat periode aktif memiliki roster SR."
			/>
		);
	}

	const readiness = READINESS[mon.readinessStatus] ?? {
		label: mon.readinessStatus,
		tone: "neutral" as const,
	};
	// Saat mencari, ringkasan disembunyikan dan hanya bagian yang cocok tampil.
	const searching = search.trim() !== "";
	const searchable =
		mon.department.pendingEvaluators.length +
		mon.events.length +
		comp.incompleteMembers.length;
	const pendingEvaluators = mon.department.pendingEvaluators.filter((ev) =>
		matchesSearch(search, [ev.name, ev.departmentCode, ev.positionCode]),
	);
	const events = mon.events.filter((evt) => matchesSearch(search, [evt.title]));
	const incompleteMembers = comp.incompleteMembers.filter((member) =>
		matchesSearch(search, [
			member.name,
			member.departmentCode,
			...member.missingComponents,
		]),
	);
	// Kekurangan yang sama pada semua SR cukup disebut sekali di judul bagian.
	const sharedMissing =
		comp.incompleteMembers.length > 1
			? (comp.incompleteMembers[0]?.missingComponents ?? []).filter((name) =>
					comp.incompleteMembers.every((member) =>
						member.missingComponents.includes(name),
					),
				)
			: [];
	const noResults =
		searching &&
		pendingEvaluators.length + events.length + incompleteMembers.length === 0;

	return (
		<div
			className="flex min-h-[60dvh] flex-col gap-4"
			data-testid="kelola-monitoring-panel"
		>
			{searchable > SEARCH_THRESHOLD && (
				<SearchFilterBar
					value={search}
					onValueChange={setSearch}
					ariaLabel="Cari pada progres pengisian"
					placeholder="Cari SR atau kegiatan"
				/>
			)}

			{noResults && (
				<p
					className="rs-text-support py-6 text-center text-[var(--rs-ink-muted)]"
					role="status"
				>
					Tidak ada hasil untuk "{search.trim()}". SR yang sudah lengkap tidak
					ada di daftar ini.
				</p>
			)}

			{!searching && (
				<div className="flex flex-col gap-3">
					<div className="flex items-center gap-4 rounded-rs-lg bg-[var(--rs-brand-tint)] p-4">
						<CircularGauge
							value={percent(mon.assessedCount, mon.totalRosterCount)}
							ariaLabel="Kelengkapan SR"
							on="tint"
						/>
						<div className="flex min-w-0 flex-col items-start gap-2">
							<p className="rs-text-section rs-tabular text-[var(--rs-ink)]">
								{mon.assessedCount} dari {mon.totalRosterCount} SR lengkap
							</p>
							<Badge tone={readiness.tone}>{readiness.label}</Badge>
						</div>
					</div>
					<div className="grid grid-cols-2 gap-3">
						<ComponentTile
							icon={<Buildings size={18} aria-hidden="true" />}
							label="Departemen"
							done={mon.department.evaluatedCount}
							total={mon.department.targetCount}
						/>
						<ComponentTile
							icon={<ClipboardText size={18} aria-hidden="true" />}
							label="GForm"
							done={mon.gform.evaluatedCount}
							total={mon.gform.targetCount}
						/>
					</div>
					{mon.uncategorizedEventCount > 0 && (
						<p className="rs-text-support flex items-center gap-2 text-[var(--rs-warning-ink)]">
							<Warning
								size={18}
								weight="fill"
								className="shrink-0"
								aria-hidden="true"
							/>
							{mon.uncategorizedEventCount} kegiatan belum berkategori
						</p>
					)}
				</div>
			)}

			<div>
				{pendingEvaluators.length > 0 && (
					<SheetSection
						icon={<HourglassMedium size={20} />}
						title="Penilai yang ditunggu"
						meta="Penilaian departemen"
						value={pendingEvaluators.length}
						open={searching || sections.isOpen("penilai")}
						onToggle={() => sections.toggle("penilai")}
					>
						<PreviewList
							items={pendingEvaluators}
							showAll={searching}
							renderItem={(ev) => (
								<PersonRow
									key={ev.userId}
									name={ev.name}
									meta={`${ev.departmentCode} · ${ev.positionCode}`}
									value={`${ev.remaining} belum`}
								/>
							)}
						/>
					</SheetSection>
				)}

				{events.length > 0 && (
					<SheetSection
						icon={<CalendarBlank size={20} />}
						title="Kegiatan"
						meta="Selesai dinilai"
						value={`${events.filter((evt) => evt.expectedPairs > 0 && evt.submittedPairs >= evt.expectedPairs).length}/${events.length}`}
						open={searching || sections.isOpen("kegiatan")}
						onToggle={() => sections.toggle("kegiatan")}
					>
						<PreviewList
							items={events}
							showAll={searching}
							renderItem={(evt) => (
								<EventRow
									key={evt.periodEventId}
									title={evt.title}
									done={evt.submittedPairs}
									total={evt.expectedPairs}
								/>
							)}
						/>
					</SheetSection>
				)}

				{incompleteMembers.length > 0 && (
					<SheetSection
						icon={<UserCircleMinus size={20} />}
						title="SR belum lengkap"
						meta={
							sharedMissing.length > 0
								? `Semua kurang ${sharedMissing.map(shortComponent).join(", ")}`
								: undefined
						}
						value={incompleteMembers.length}
						open={searching || sections.isOpen("sr")}
						onToggle={() => sections.toggle("sr")}
					>
						<PreviewList
							items={incompleteMembers}
							showAll={searching}
							renderItem={(member) => {
								const missing = member.missingComponents
									.filter((name) => !sharedMissing.includes(name))
									.map(shortComponent)
									.join(", ");
								return (
									<PersonRow
										key={member.userId}
										name={member.name}
										meta={
											missing
												? `${member.departmentCode} · Kurang ${missing}`
												: member.departmentCode
										}
										value={`${Math.round(member.completionPercentage)}%`}
									/>
								);
							}}
						/>
					</SheetSection>
				)}
			</div>
		</div>
	);
}
