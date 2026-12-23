"use client";

import {
	CheckCircle,
	Clock,
	ClockCountdown,
	FirstAidKit,
	HandPalm,
} from "@phosphor-icons/react";
import { cn } from "@resora/ui/lib/utils";
import type * as React from "react";

/** Kategori input manual = status kehadiran Pedoman HCO §7.4. */
export type ManualCategory =
	| "PRESENT"
	| "LATE"
	| "LATE_EXCUSED"
	| "ABSENT_5K"
	| "ABSENT_NON_5K";

export const MANUAL_CATEGORY_OPTIONS: readonly {
	value: ManualCategory;
	label: string;
	hint: string;
	icon: React.ReactNode;
	tone: "success" | "warning" | "info";
}[] = [
	{
		value: "PRESENT",
		label: "Hadir tepat waktu",
		hint: "Dicatat hadir sejak kegiatan dimulai",
		icon: <CheckCircle size={20} weight="fill" />,
		tone: "success",
	},
	{
		value: "LATE",
		label: "Terlambat",
		hint: "Tanpa izin · ≤15 atau >15 menit dihitung dari jam hadir",
		icon: <Clock size={20} weight="fill" />,
		tone: "warning",
	},
	{
		value: "LATE_EXCUSED",
		label: "Terlambat dengan izin",
		hint: "Izin terlambat langsung disetujui",
		icon: <ClockCountdown size={20} weight="fill" />,
		tone: "warning",
	},
	{
		value: "ABSENT_5K",
		label: "Izin tidak hadir · 5K",
		hint: "Kesehatan, keluarga, kemalangan, kuliah, kegiatan kampus",
		icon: <FirstAidKit size={20} weight="fill" />,
		tone: "info",
	},
	{
		value: "ABSENT_NON_5K",
		label: "Izin tidak hadir · non-5K",
		hint: "Alasan lain di luar 5K",
		icon: <HandPalm size={20} weight="fill" />,
		tone: "info",
	},
];

export const CATEGORY_5K_OPTIONS = [
	"Kesehatan / Sakit",
	"Keluarga / Kedukaan",
	"Kecelakaan / Kemalangan",
	"Kuliah / Akademik",
	"Kegiatan Kampus Resmi",
	"Kondisi Darurat",
] as const;

export const needsTime = (category: ManualCategory) =>
	category === "LATE" || category === "LATE_EXCUSED";
export const isAbsence = (category: ManualCategory) =>
	category === "ABSENT_5K" || category === "ABSENT_NON_5K";

const TONE_TILE = {
	success: "bg-[var(--rs-success-bg)] text-[var(--rs-success-ink)]",
	warning: "bg-[var(--rs-warning-bg)] text-[var(--rs-warning-ink)]",
	info: "bg-[var(--rs-brand-tint)] text-[var(--rs-brand-ink)]",
} as const;

/**
 * Pilihan kategori ala daftar iOS: satu grup kaca, tiap baris ikon bertint ·
 * judul + keterangan · tanda centang. Radiogroup dengan panah keyboard.
 */
export function ManualCategoryPicker({
	value,
	onValueChange,
}: {
	value: ManualCategory;
	onValueChange: (value: ManualCategory) => void;
}) {
	const move = (delta: number) => {
		const index = MANUAL_CATEGORY_OPTIONS.findIndex((o) => o.value === value);
		const next =
			MANUAL_CATEGORY_OPTIONS[
				(index + delta + MANUAL_CATEGORY_OPTIONS.length) %
					MANUAL_CATEGORY_OPTIONS.length
			];
		if (next) onValueChange(next.value);
	};
	return (
		<div
			role="radiogroup"
			aria-label="Kategori kehadiran"
			className="overflow-hidden rounded-rs-lg bg-[var(--rs-glass-card-bg)] shadow-[var(--rs-glass-highlight),var(--rs-shadow-1)]"
		>
			{MANUAL_CATEGORY_OPTIONS.map((option) => {
				const selected = option.value === value;
				return (
					// biome-ignore lint/a11y/useSemanticElements: baris kaya isi dengan navigasi panah sendiri
					<button
						key={option.value}
						type="button"
						role="radio"
						aria-checked={selected}
						tabIndex={selected ? 0 : -1}
						onClick={() => onValueChange(option.value)}
						onKeyDown={(event) => {
							if (event.key === "ArrowDown" || event.key === "ArrowRight") {
								event.preventDefault();
								move(1);
							} else if (event.key === "ArrowUp" || event.key === "ArrowLeft") {
								event.preventDefault();
								move(-1);
							}
						}}
						className={cn(
							"flex w-full cursor-pointer items-center gap-3 px-3.5 py-3 text-left transition-colors [&+&]:border-[var(--rs-line)] [&+&]:border-t",
							selected
								? "bg-[var(--rs-surface)]"
								: "hover:bg-[var(--rs-surface)]/60",
						)}
					>
						<span
							aria-hidden="true"
							className={cn(
								"grid size-9 shrink-0 place-items-center rounded-rs-md",
								TONE_TILE[option.tone],
							)}
						>
							{option.icon}
						</span>
						<span className="grid min-w-0 flex-1">
							<span className="rs-text-item text-[var(--rs-ink)]">
								{option.label}
							</span>
							<span className="rs-text-meta text-[var(--rs-ink-muted)]">
								{option.hint}
							</span>
						</span>
						<span
							aria-hidden="true"
							className={cn(
								"grid size-5.5 shrink-0 place-items-center rounded-full transition-colors",
								selected
									? "bg-[var(--rs-btn-primary-bg)] text-[var(--rs-btn-primary-fg)]"
									: "shadow-[inset_0_0_0_1.5px_var(--rs-line-strong)]",
							)}
						>
							{selected && (
								<svg viewBox="0 0 12 12" className="size-3" aria-hidden="true">
									<path
										d="M2.5 6.2 5 8.6 9.5 3.6"
										fill="none"
										stroke="currentColor"
										strokeWidth="1.8"
										strokeLinecap="round"
										strokeLinejoin="round"
									/>
								</svg>
							)}
						</span>
					</button>
				);
			})}
		</div>
	);
}

/** Pesan error server → kalimat untuk HCO. */
export function manualErrorMessage(message: string | undefined) {
	switch (message) {
		case "CATEGORY_TIME_MISMATCH":
			return "Jam hadir tidak cocok dengan kategori. Terlambat harus lewat batas toleransi; hadir tepat waktu harus sebelum batas.";
		case "ATTENDANCE_ALREADY_RECORDED":
			return "Peserta ini sudah tercatat hadir. Koreksi lewat Lihat audit.";
		case "ATTENDANCE_TIME_INVALID":
			return "Jam hadir tidak boleh melewati waktu sekarang atau penutupan kegiatan.";
		case "CLOSED_EFFECTIVE_TIME_REQUIRED":
			return "Kegiatan sudah ditutup. Isi jam hadir.";
		case "MANUAL_LIFECYCLE_INVALID":
			return "Kehadiran kegiatan ini belum atau tidak lagi bisa diisi manual.";
		case "SELF_ATTENDANCE_EDIT_NOT_ALLOWED":
			return "Kamu tidak bisa mengubah kehadiran atau poinmu sendiri. Minta HCO lain.";
		case "EVALUATION_PERIOD_FINALIZED":
			return "Periode penilaian kegiatan ini sudah dikunci. Buka revisi dulu untuk mengubahnya.";
		case "MANUAL_ACCESS_REQUIRED":
			return "Akun ini tidak berhak mengubah kehadiran atau poin.";
		case "POINTS_ABOVE_MAXIMUM":
			return "Poin melebihi batas kegiatan ini.";
		case "POINTS_CELL_NOT_SCORED":
			return "Kegiatan ini tidak dihitung poinnya untuk SR tersebut.";
		case "POINTS_NOT_CORRECTED":
			return "Poin ini sudah mengikuti aturan.";
		case "NOT_INVITED":
			return "Peserta tidak terdaftar di kegiatan ini.";
		default:
			return "Gagal menyimpan. Periksa isian lalu coba lagi.";
	}
}
