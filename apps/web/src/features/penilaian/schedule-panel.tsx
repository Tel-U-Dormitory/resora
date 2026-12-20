"use client";

import { EmptyState } from "@resora/ui/components/empty-state";
import { ProgressBar } from "@resora/ui/components/gauge";
import { SectionCard } from "@resora/ui/components/section-card";
import * as React from "react";

interface ScheduleWindow {
	startsOn: string | null;
	endsOn: string | null;
	cadenceNote: string | null;
}

interface PeriodSchedules {
	annualEvent: ScheduleWindow;
	monthlyEvent: ScheduleWindow;
	weeklyEvent: ScheduleWindow;
	department: ScheduleWindow;
	gform: ScheduleWindow;
	external: ScheduleWindow;
}

interface WeightsConfig {
	annual: number;
	monthly: number;
	weekly: number;
	department: number;
	gform: number;
}

export interface SchedulePanelProps {
	periodName: string;
	startsOn?: string | null;
	endsOn?: string | null;
	isLocked: boolean;
	isCustomWeights: boolean;
	configVersion: number;
	weightsConfig: WeightsConfig;
	schedules: PeriodSchedules;
}

const INSTRUMENTS: ReadonlyArray<{
	key: keyof PeriodSchedules;
	label: string;
	description: string;
	weightKey?: keyof WeightsConfig;
}> = [
	{
		key: "annualEvent",
		label: "Event Tahunan",
		description: "Penilaian rekan panitia untuk kegiatan besar tahunan.",
		weightKey: "annual",
	},
	{
		key: "monthlyEvent",
		label: "Event Bulanan",
		description: "Penilaian rekan panitia untuk kegiatan bulanan.",
		weightKey: "monthly",
	},
	{
		key: "weeklyEvent",
		label: "Event Mingguan",
		description: "Penilaian rekan untuk kegiatan rutin mingguan.",
		weightKey: "weekly",
	},
	{
		key: "department",
		label: "Penilaian Departemen",
		description: "Penilaian berkala anggota oleh KADEP atau INTI.",
		weightKey: "department",
	},
	{
		key: "gform",
		label: "GForm SR & Maba",
		description: "Masukan dari sesama SR dan mahasiswa baru.",
		weightKey: "gform",
	},
	{
		key: "external",
		label: "Evaluasi Eksternal",
		description: "Catatan evaluasi pendukung di luar lima komponen berbobot.",
	},
];

function formatDateId(value?: string | null): string {
	if (!value) return "Mengikuti jadwal periode";
	const parsed = new Date(`${value}T00:00:00+07:00`);
	if (Number.isNaN(parsed.getTime())) return value;
	return new Intl.DateTimeFormat("id-ID", {
		day: "numeric",
		month: "short",
		year: "numeric",
		timeZone: "Asia/Jakarta",
	}).format(parsed);
}

function formatWeightPercent(weight: number): string {
	return `${Math.round(weight * 100)}%`;
}

export function SchedulePanel({
	periodName,
	startsOn,
	endsOn,
	isLocked,
	isCustomWeights,
	configVersion,
	weightsConfig,
	schedules,
}: SchedulePanelProps) {
	const totalWeight =
		weightsConfig.annual +
		weightsConfig.monthly +
		weightsConfig.weekly +
		weightsConfig.department +
		weightsConfig.gform;

	const rows = React.useMemo(() => {
		return INSTRUMENTS.map((item) => {
			const schedule = schedules[item.key];
			const weightValue = item.weightKey ? weightsConfig[item.weightKey] : null;
			const dateLabel =
				schedule?.startsOn && schedule?.endsOn
					? `${formatDateId(schedule.startsOn)} – ${formatDateId(schedule.endsOn)}`
					: schedule?.startsOn
						? `Mulai ${formatDateId(schedule.startsOn)}`
						: startsOn && endsOn
							? `${formatDateId(startsOn)} – ${formatDateId(endsOn)}`
							: "Mengikuti jadwal periode aktif";

			return {
				key: item.key,
				label: item.label,
				description: item.description,
				weightValue,
				weightLabel:
					weightValue !== null ? formatWeightPercent(weightValue) : "Pendukung",
				dateLabel,
				cadenceNote: schedule?.cadenceNote?.trim() || null,
			};
		});
	}, [endsOn, schedules, startsOn, weightsConfig]);

	if (rows.length === 0) {
		return (
			<EmptyState
				art="/assets/tile-jadwal.svg"
				title="Jadwal penilaian belum tersedia"
				description="Komponen penilaian akan tampil saat periode aktif tersedia."
			/>
		);
	}

	const periodRange =
		startsOn && endsOn
			? `${formatDateId(startsOn)} – ${formatDateId(endsOn)}`
			: null;

	return (
		<SectionCard
			data-testid="penilaian-schedule-panel"
			aria-label="Bobot dan jadwal per instrumen"
			title="Bobot & jadwal"
			meta={[
				`Total ${formatWeightPercent(totalWeight)}`,
				isCustomWeights ? "Bobot disesuaikan" : "Bobot bawaan",
				`v${configVersion}`,
				periodRange,
			]
				.filter(Boolean)
				.join(" · ")}
		>
			<span className="sr-only">
				{periodName} · {isLocked ? "Terkunci" : "Sementara"}
			</span>
			<ul className="grid @min-[1100px]:grid-cols-3 @min-[720px]:grid-cols-2 gap-3">
				{rows.map((row) => (
					<li
						key={row.key}
						className="flex flex-col gap-2 rounded-rs-lg bg-[var(--rs-glass-bg-thick)] p-4 shadow-[var(--rs-glass-highlight),var(--rs-shadow-1)]"
					>
						<div className="flex items-baseline justify-between gap-3">
							<p className="rs-text-title text-[var(--rs-ink)]">{row.label}</p>
							<span
								className={
									row.weightValue !== null
										? "rs-text-card-title rs-tabular text-[var(--rs-brand-ink)]"
										: "rs-text-meta text-[var(--rs-ink-muted)]"
								}
							>
								{row.weightLabel}
							</span>
						</div>
						{row.weightValue !== null && (
							<ProgressBar
								value={Math.round(row.weightValue * 100)}
								ariaLabel={`Bobot ${row.label}`}
							/>
						)}
						<p className="rs-text-support text-[var(--rs-ink-muted)]">
							{row.description}
						</p>
						<p className="rs-text-meta rs-tabular mt-auto text-[var(--rs-ink-subtle)]">
							{[
								row.cadenceNote,
								row.dateLabel !== periodRange ? row.dateLabel : null,
							]
								.filter(Boolean)
								.join(" · ") || "Mengikuti rentang periode"}
						</p>
					</li>
				))}
			</ul>
		</SectionCard>
	);
}
