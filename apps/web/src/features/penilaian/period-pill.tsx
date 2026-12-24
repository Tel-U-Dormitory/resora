"use client";

import { PillSelect } from "@resora/ui/components/pill-select";

export interface PeriodOption {
	id: string;
	name: string;
	isActive: boolean;
	isLocked: boolean;
}

export interface PeriodPillProps {
	periods: readonly PeriodOption[];
	value: PeriodOption;
	onChange: (periodId: string) => void;
	className?: string;
}

/** "Evaluasi Triwulan I SR 14 (Final)" → "Triwulan I SR 14 (Final)". */
function shortName(name: string) {
	return name.replace(/^Evaluasi\s+/i, "");
}

/** HP: "Evaluasi Triwulan I SR 14 (Final)" → "TW I" (status sudah di sebelahnya). */
function tinyName(name: string) {
	const tiny = shortName(name)
		.replace(/\s*\([^)]*\)/g, "")
		.replace(/\s+SR\s+\d+/i, "")
		.replace(/Triwulan/i, "TW")
		.trim();
	return tiny || shortName(name);
}

/** Pil periode penilaian: adaptor periode → `PillSelect` bersama. */
export function PeriodPill({
	periods,
	value,
	onChange,
	className,
}: PeriodPillProps) {
	return (
		<PillSelect
			options={periods.map((period) => ({
				id: period.id,
				name: period.name,
				shortName: shortName(period.name),
				tinyName: tinyName(period.name),
				status: period.isLocked
					? { tone: "success", label: "Terkunci" }
					: { tone: "warning", label: "Sementara" },
				meta: period.isActive ? "Aktif" : undefined,
			}))}
			value={value.id}
			onChange={onChange}
			sheetTitle="Pilih periode"
			noun="Periode"
			testId="penilaian-period"
			className={className}
		/>
	);
}
