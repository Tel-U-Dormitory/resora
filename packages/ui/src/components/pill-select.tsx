"use client";

import { CaretDown, Check } from "@phosphor-icons/react";
import { ListRow } from "@resora/ui/components/list-row";
import { Sheet } from "@resora/ui/components/sheet";
import { StatusDot } from "@resora/ui/components/status-dot";
import { cn } from "@resora/ui/lib/utils";
import * as React from "react";
import type { StatusTone } from "./status-dot";

export interface PillSelectOption {
	id: string;
	/** Nama lengkap (di lembar pilihan). */
	name: string;
	/** Nama di pil desktop. Bawaan: `name`. */
	shortName?: string;
	/** Nama di pil HP. Bawaan: `shortName`. */
	tinyName?: string;
	status: { tone: StatusTone; label: string };
	/** Keterangan tambahan di lembar pilihan, mis. "Aktif". */
	meta?: string;
}

export interface PillSelectProps {
	options: readonly PillSelectOption[];
	value: string;
	onChange: (id: string) => void;
	/** Judul lembar pilihan, mis. "Pilih periode". */
	sheetTitle: string;
	/** Kata benda untuk aria-label, mis. "Periode". */
	noun: string;
	/** Awalan testId: `${testId}-pill`, `-status`, `-options`. */
	testId?: string;
	className?: string;
}

/**
 * Pemilih konteks ringkas (periode, tahun, dsb.): pil berisi nama singkat +
 * status bertitik. Satu-satunya tempat status konteks tampil di layar. Ketuk →
 * lembar pilihan (bottom sheet di HP, kartu mengambang di desktop).
 */
export function PillSelect({
	options,
	value,
	onChange,
	sheetTitle,
	noun,
	testId = "pill-select",
	className,
}: PillSelectProps) {
	const [open, setOpen] = React.useState(false);
	const current = options.find((o) => o.id === value) ?? options[0];
	if (!current) return null;
	const interactive = options.length > 1;
	const shortName = current.shortName ?? current.name;
	const tinyName = current.tinyName ?? shortName;

	const content = (
		<>
			<StatusDot tone={current.status.tone} />
			<span className="min-w-0 truncate">
				<span className="md:hidden">{tinyName}</span>
				<span className="hidden md:inline">{shortName}</span>
			</span>
			<span
				className="shrink-0 text-[var(--rs-ink-muted)]"
				data-testid={`${testId}-status`}
			>
				· {current.status.label}
			</span>
			{interactive && (
				<CaretDown
					size={14}
					weight="bold"
					className="shrink-0 text-[var(--rs-ink-muted)]"
					aria-hidden="true"
				/>
			)}
		</>
	);

	const pillClass = cn(
		"rs-text-label inline-flex h-9 min-w-0 max-w-full items-center gap-1.5 rounded-rs-full bg-[var(--rs-surface)] px-3 text-[var(--rs-ink)] shadow-[var(--rs-glass-highlight),var(--rs-shadow-1)] md:gap-2 md:px-3.5",
		className,
	);

	if (!interactive) {
		return (
			<span className={pillClass} data-testid={`${testId}-pill`}>
				{content}
			</span>
		);
	}

	return (
		<>
			<button
				type="button"
				className={cn(
					pillClass,
					"cursor-pointer transition-transform duration-[var(--rs-dur-press)] active:scale-[0.97]",
				)}
				aria-label={`${noun}: ${current.name}, ${current.status.label}. Ganti ${noun.toLowerCase()}`}
				data-testid={`${testId}-pill`}
				onClick={() => setOpen(true)}
			>
				{content}
			</button>
			<Sheet
				open={open}
				onOpenChange={setOpen}
				side="compact"
				title={sheetTitle}
			>
				<div className="flex flex-col" data-testid={`${testId}-options`}>
					{options.map((option) => (
						<ListRow
							key={option.id}
							title={option.name}
							meta={[option.meta, option.status.label]
								.filter(Boolean)
								.join(" · ")}
							leading={<StatusDot tone={option.status.tone} />}
							trailing={
								option.id === current.id ? (
									<Check
										size={18}
										weight="bold"
										className="text-[var(--rs-brand-ink)]"
										aria-label="Terpilih"
									/>
								) : undefined
							}
							onPress={() => {
								onChange(option.id);
								setOpen(false);
							}}
						/>
					))}
				</div>
			</Sheet>
		</>
	);
}
