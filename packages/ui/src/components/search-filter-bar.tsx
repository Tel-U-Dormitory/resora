"use client";

import { FunnelSimple, MagnifyingGlass, X } from "@phosphor-icons/react";
import { Button } from "@resora/ui/components/button";
import { Sheet } from "@resora/ui/components/sheet";
import { Tooltip } from "@resora/ui/components/tooltip";
import { cn } from "@resora/ui/lib/utils";
import * as React from "react";

export interface SearchFilterConfig {
	/** Judul sheet filter. Default "Filter". */
	title?: string;
	/** Keterangan singkat di kepala sheet filter. */
	description?: string;
	/** Label tombol ikon filter (tooltip & aria-label). Default "Filter". */
	buttonLabel?: string;
	/** Jumlah filter yang sedang aktif (menampilkan penanda angka pada ikon). */
	activeCount?: number;
	/** Dipanggil saat pengguna menekan "Reset" di kaki sheet filter. */
	onReset?: () => void;
	/** Label tombol tutup/terapkan di kaki sheet. Default "Terapkan". */
	applyLabel?: string;
	/** Isi kontrol filter di dalam sheet. */
	content: React.ReactNode;
}

export interface SearchFilterBarProps {
	value: string;
	onValueChange: (value: string) => void;
	/** Label aksesibel untuk input pencarian (wajib untuk pembaca layar & uji). */
	ariaLabel: string;
	placeholder?: string;
	id?: string;
	helper?: string;
	/**
	 * Konfigurasi filter opsional. Bila tidak diisi, tombol ikon filter
	 * tidak ditampilkan sama sekali.
	 */
	filter?: SearchFilterConfig;
	className?: string;
}

/**
 * Bilah pencarian & filter reusable:
 * - Input pil kaca konsisten dengan ikon pencarian dan tombol bersihkan.
 * - Tombol filter berbentuk ikon bulat hanya tampil bila prop `filter` diberikan.
 * - Panel filter memakai `Sheet side="compact"` (HP: swipe bottom sheet dari bawah,
 *   desktop: kartu mengambang dari pojok kanan bawah, selaras sheet Akun).
 */
export function SearchFilterBar({
	value,
	onValueChange,
	ariaLabel,
	placeholder,
	id,
	helper,
	filter,
	className,
}: SearchFilterBarProps) {
	const autoId = React.useId();
	const inputId = id ?? autoId;
	const helperId = helper ? `${inputId}-helper` : undefined;
	const [filterOpen, setFilterOpen] = React.useState(false);
	const activeCount = filter?.activeCount ?? 0;
	const filterButtonLabel = filter?.buttonLabel ?? "Filter";
	const filterAriaLabel =
		activeCount > 0
			? `${filterButtonLabel}, ${activeCount} aktif`
			: filterButtonLabel;
	return (
		<div className={cn("flex flex-col gap-1.5", className)}>
			<div className="flex w-full items-center gap-2">
				<div className="relative flex-1">
					<MagnifyingGlass
						size={16}
						weight="bold"
						aria-hidden="true"
						className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[var(--rs-ink-subtle)]"
					/>
					<input
						id={inputId}
						type="search"
						enterKeyHint="search"
						autoComplete="off"
						onFocus={({ target }) => {
							if (innerWidth < 768 && !target.closest("[role=dialog]"))
								setTimeout(
									() =>
										target.scrollIntoView({
											block: "start",
											behavior: "smooth",
										}),
									250,
								);
						}}
						onKeyDown={(event) =>
							event.key === "Enter" && event.currentTarget.blur()
						}
						aria-label={ariaLabel}
						aria-describedby={helperId}
						placeholder={placeholder ?? `${ariaLabel}…`}
						value={value}
						onChange={(event) => onValueChange(event.target.value)}
						className={cn(
							"rs-text-body h-[var(--rs-field-h)] min-h-11 w-full rounded-rs-full border border-[var(--rs-line)] bg-[var(--rs-surface)] pl-9.5 text-[var(--rs-ink)]",
							"transition-[border-color,box-shadow] duration-[var(--rs-dur-fast)]",
							"placeholder:text-[var(--rs-field-placeholder)] focus:border-[var(--rs-brand)] focus:outline-none focus:ring-2 focus:ring-[var(--rs-brand-tint-2)]",
							value ? "pr-11" : "pr-4",
						)}
					/>
					{value && (
						<button
							type="button"
							aria-label="Hapus pencarian"
							onClick={() => onValueChange("")}
							className="absolute top-1/2 right-0 inline-flex size-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-rs-full text-[var(--rs-ink-subtle)] transition-colors hover:text-[var(--rs-ink)]"
						>
							<X size={15} weight="bold" aria-hidden="true" />
						</button>
					)}
				</div>
				{filter && (
					<>
						<Tooltip label={filterButtonLabel}>
							<button
								type="button"
								aria-label={filterAriaLabel}
								aria-haspopup="dialog"
								aria-expanded={filterOpen}
								data-testid="search-filter-trigger"
								onClick={() => setFilterOpen(true)}
								className={cn(
									"relative inline-flex size-11 min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center rounded-rs-full backdrop-blur-xl",
									"bg-[var(--rs-glass-bg-thick)] shadow-[var(--rs-shadow-ctl)] transition-[transform,background-color,color] duration-[var(--rs-dur-press)]",
									"hover:bg-[var(--rs-surface)] active:scale-[0.94]",
									activeCount > 0
										? "text-[var(--rs-nav-active-fg)]"
										: "text-[var(--rs-ink)]",
								)}
							>
								<FunnelSimple
									size={18}
									weight={activeCount > 0 ? "fill" : "bold"}
									aria-hidden="true"
								/>
								{activeCount > 0 && (
									<span
										aria-hidden="true"
										className="rs-tabular rs-text-label absolute -top-0.5 -right-0.5 inline-flex min-w-5 items-center justify-center rounded-rs-full bg-[var(--rs-nav-active-fg)] px-1 text-[var(--rs-on-brand)]"
									>
										{activeCount}
									</span>
								)}
							</button>
						</Tooltip>
						<Sheet
							open={filterOpen}
							onOpenChange={setFilterOpen}
							side="compact"
							title={filter.title ?? "Filter"}
							description={filter.description}
							footer={
								<>
									{filter.onReset && activeCount > 0 && (
										<Button
											variant="secondary"
											onClick={() => {
												filter.onReset?.();
											}}
										>
											Reset
										</Button>
									)}
									<Button
										variant="primary"
										onClick={() => setFilterOpen(false)}
									>
										{filter.applyLabel ?? "Terapkan"}
									</Button>
								</>
							}
						>
							<div className="flex flex-col gap-4">{filter.content}</div>
						</Sheet>
					</>
				)}
			</div>
			{helper && (
				<p
					id={helperId}
					className="rs-text-meta pl-3 text-[var(--rs-ink-muted)]"
				>
					{helper}
				</p>
			)}
		</div>
	);
}
