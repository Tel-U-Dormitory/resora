"use client";

import { cn } from "@resora/ui/lib/utils";
import * as React from "react";

export interface CodeInputProps {
	value: string;
	onValueChange: (value: string) => void;
	/** Dipanggil sekali saat semua digit terisi. */
	onComplete?: (value: string) => void;
	length?: number;
	label?: string;
	disabled?: boolean;
	invalid?: boolean;
	autoFocus?: boolean;
	className?: string;
	id?: string;
}

/**
 * Input kode angka (OTP/2FA) dengan kotak kaca per digit.
 * Satu <input> sungguhan di atas kotak-kotak, jadi tempel, isi otomatis
 * (`one-time-code`) dan pembaca layar tetap bekerja seperti input biasa.
 */
export function CodeInput({
	value,
	onValueChange,
	onComplete,
	length = 6,
	label = "Kode",
	disabled = false,
	invalid = false,
	autoFocus = false,
	className,
	id,
}: CodeInputProps) {
	const autoId = React.useId();
	const inputId = id ?? autoId;
	const [focused, setFocused] = React.useState(false);
	const digits = value.padEnd(length, " ").slice(0, length).split("");
	const activeIndex = Math.min(value.length, length - 1);

	return (
		<div className={cn("relative", className)}>
			<label htmlFor={inputId} className="sr-only">
				{label}
			</label>
			<div
				aria-hidden="true"
				className="grid gap-2"
				style={{ gridTemplateColumns: `repeat(${length}, minmax(0, 1fr))` }}
			>
				{digits.map((digit, index) => {
					const active = focused && index === activeIndex;
					return (
						<span
							// biome-ignore lint/suspicious/noArrayIndexKey: posisi digit tetap.
							key={index}
							className={cn(
								"rs-text-section rs-tabular grid aspect-[4/5] max-h-16 place-items-center rounded-rs-lg bg-[var(--rs-glass-card-bg)] text-[var(--rs-ink)] shadow-[var(--rs-glass-highlight),var(--rs-shadow-1)] backdrop-blur-xl transition-[box-shadow,transform] duration-[var(--rs-dur-fast)]",
								active &&
									"-translate-y-0.5 shadow-[var(--rs-glass-highlight),0_0_0_2px_var(--rs-brand)]",
								invalid &&
									"shadow-[var(--rs-glass-highlight),0_0_0_2px_var(--rs-danger-ink)]",
								disabled && "opacity-50",
							)}
						>
							{digit.trim() ||
								(active ? (
									<span className="h-6 w-0.5 animate-pulse rounded-rs-full bg-[var(--rs-brand)]" />
								) : (
									""
								))}
						</span>
					);
				})}
			</div>
			<input
				id={inputId}
				type="text"
				inputMode="numeric"
				autoComplete="one-time-code"
				pattern="[0-9]*"
				maxLength={length}
				value={value}
				disabled={disabled}
				// biome-ignore lint/a11y/noAutofocus: opsional, dipakai saat kode satu-satunya isian
				autoFocus={autoFocus}
				aria-invalid={invalid || undefined}
				onFocus={() => setFocused(true)}
				onBlur={() => setFocused(false)}
				onChange={(event) => {
					const next = event.target.value.replace(/\D/g, "").slice(0, length);
					onValueChange(next);
					if (next.length === length && next !== value) onComplete?.(next);
				}}
				className="absolute inset-0 size-full cursor-text opacity-0"
			/>
		</div>
	);
}
