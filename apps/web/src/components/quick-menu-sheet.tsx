"use client";

import { Check, Lock } from "@phosphor-icons/react";
import { Button } from "@resora/ui/components/button";
import { Sheet } from "@resora/ui/components/sheet";
import { cn } from "@resora/ui/lib/utils";
import type { QuickMenuCandidate } from "@/lib/rbac";
import { NavIcon } from "./nav-icon";

export interface QuickMenuSheetProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	candidates: readonly QuickMenuCandidate[];
	selectedIds: readonly string[];
	onToggle: (id: string) => void;
	onReset: () => void;
}

const MAX_QUICK_ITEMS = 4;

/**
 * EISD-exact "Atur menu" bottom/compact sheet (step_129_shot_3.png & 05 §10.5):
 * lets each user customize up to 4 RBAC-permitted pages in Menu cepat.
 */
export function QuickMenuSheet({
	open,
	onOpenChange,
	candidates,
	selectedIds,
	onToggle,
	onReset,
}: QuickMenuSheetProps) {
	const selectedSet = new Set(selectedIds);
	const reachedLimit = selectedIds.length >= MAX_QUICK_ITEMS;

	return (
		<Sheet
			open={open}
			onOpenChange={onOpenChange}
			side="compact"
			title="Menu cepat"
			description="Pilih sampai 4 halaman yang muncul saat tombol bulat ditekan."
			footer={
				<div className="flex w-full items-center justify-between gap-3">
					<span className="rs-text-meta rs-tabular text-[var(--rs-ink-muted)]">
						{selectedIds.length} dari {MAX_QUICK_ITEMS} dipilih
					</span>
					<Button variant="secondary" size="sm" onClick={onReset}>
						Kembalikan bawaan
					</Button>
				</div>
			}
		>
			<div
				className="flex flex-col gap-2"
				data-testid="quick-menu-customizer-list"
			>
				{candidates.map((item) => {
					const isSelected = selectedSet.has(item.id);
					const isLocked = Boolean(item.locked);
					const isDisabled = isLocked || (!isSelected && reachedLimit);

					return (
						// biome-ignore lint/a11y/useSemanticElements: baris kaya isi; status dibaca lewat aria-checked
						<button
							key={item.id}
							type="button"
							role="checkbox"
							aria-checked={isSelected}
							disabled={isDisabled}
							data-testid={`quick-menu-opt-${item.id}`}
							onClick={() => {
								if (!isDisabled) onToggle(item.id);
							}}
							className={cn(
								"flex min-h-13 w-full cursor-pointer items-center gap-3.5 rounded-rs-lg border px-3.5 py-2.5 text-left",
								"transition-[background-color,border-color,opacity,transform] duration-[var(--rs-dur-press)] ease-[var(--rs-ease-out)]",
								"active:scale-[0.98] disabled:cursor-not-allowed",
								isSelected
									? "border-[var(--rs-brand-tint-2)] bg-[var(--rs-brand-tint)]"
									: "border-[var(--rs-line)] bg-[var(--rs-surface)] hover:bg-[var(--rs-surface-2)]",
								!isSelected && reachedLimit && "opacity-50",
							)}
						>
							<span
								aria-hidden="true"
								className={cn(
									"inline-flex size-8.5 shrink-0 items-center justify-center rounded-rs-sm transition-colors duration-[var(--rs-dur-fast)]",
									isSelected
										? "bg-[var(--rs-brand)] text-[var(--rs-on-brand)]"
										: "bg-[var(--rs-brand-tint)] text-[var(--rs-brand-ink)]",
								)}
							>
								<NavIcon name={item.icon} size={18} active={isSelected} />
							</span>

							<span className="min-w-0 flex-1">
								<span className="rs-text-title block truncate text-[var(--rs-ink)]">
									{item.label}
								</span>
								{isLocked && (
									<span className="rs-text-caption text-[var(--rs-ink-muted)]">
										Terkunci di posisi utama
									</span>
								)}
							</span>

							<span
								aria-hidden="true"
								className={cn(
									"inline-flex size-5 shrink-0 items-center justify-center rounded-rs-xs border transition-colors duration-[var(--rs-dur-fast)]",
									isSelected
										? "border-[var(--rs-brand)] bg-[var(--rs-brand)] text-[var(--rs-on-brand)]"
										: "border-[var(--rs-line-strong)] bg-[var(--rs-surface)] text-transparent",
								)}
							>
								{isLocked ? (
									<Lock size={12} weight="bold" />
								) : (
									<Check size={13} weight="bold" />
								)}
							</span>
						</button>
					);
				})}
			</div>
		</Sheet>
	);
}
