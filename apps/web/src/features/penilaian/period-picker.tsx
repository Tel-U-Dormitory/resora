"use client";

import { Badge } from "@resora/ui/components/badge";
import { SelectField } from "@resora/ui/components/field";

export interface PeriodOption {
	id: string;
	name: string;
	isActive: boolean;
	isLocked: boolean;
}

interface PeriodPickerProps {
	id: string;
	periods: readonly PeriodOption[];
	value: PeriodOption;
	onChange: (periodId: string) => void;
	/** Sembunyikan status bila panel di bawahnya sudah menampilkannya. */
	showStatus?: boolean;
}

/**
 * Pemilih periode penilaian bersama untuk /penilaian, /penilaian/kelola, dan
 * /penilaian/formulir. Satu periode → hanya status; lebih dari satu → pilihan.
 */
export function PeriodPicker({
	id,
	periods,
	value,
	onChange,
	showStatus = true,
}: PeriodPickerProps) {
	const status = showStatus ? (
		<Badge tone={value.isLocked ? "success" : "warning"}>
			{value.isLocked ? "Terkunci" : "Sementara"}
		</Badge>
	) : null;

	if (periods.length <= 1) {
		return (
			<div className="flex min-w-0 items-center gap-2">
				<p className="rs-text-item min-w-0 truncate text-[var(--rs-ink)]">
					{value.name}
				</p>
				{status}
			</div>
		);
	}

	return (
		<div className="flex w-full items-end gap-2 md:w-auto md:min-w-[18rem]">
			<div className="min-w-0 flex-1">
				<SelectField
					id={id}
					label="Periode"
					value={value.id}
					onChange={(e) => onChange(e.target.value)}
					options={periods.map((period) => ({
						value: period.id,
						label: period.isActive ? `${period.name} · aktif` : period.name,
					}))}
				/>
			</div>
			{status && (
				<div className="flex h-[var(--rs-field-h)] items-center">{status}</div>
			)}
		</div>
	);
}
