"use client";

import { Dialog as BaseDialog } from "@base-ui/react/dialog";
import { X } from "@phosphor-icons/react";
import { cn } from "@resora/ui/lib/utils";
import { cva, type VariantProps } from "class-variance-authority";
import type * as React from "react";

const sheetPopupVariants = cva(
	[
		"rs-glass-thick fixed z-50 flex flex-col overflow-hidden text-[var(--rs-ink)]",
		"transition-[transform,opacity] duration-[var(--rs-dur-slow)] ease-[var(--rs-ease-standard)]",
		"data-[starting-style]:opacity-0 data-[ending-style]:opacity-0",
		"data-[ending-style]:duration-[var(--rs-dur-exit)] data-[ending-style]:ease-[var(--rs-ease-exit)]",
	],
	{
		variants: {
			side: {
				bottom: [
					"inset-x-0 bottom-0 max-h-[88dvh] rounded-t-rs-2xl",
					"pb-[env(safe-area-inset-bottom)]",
					"data-[starting-style]:translate-y-full data-[ending-style]:translate-y-full",
				],
				right: [
					"inset-y-0 right-0 w-[min(30rem,100vw)] rounded-l-rs-panel",
					"data-[starting-style]:translate-x-full data-[ending-style]:translate-x-full",
				],
				/**
				 * EISD `.sheet.compact`: slides UP from bottom on BOTH mobile (bottom sheet)
				 * and desktop (380px floating rounded-30px card at bottom-6 right-6).
				 */
				compact: [
					"inset-x-0 bottom-0 max-h-[88dvh] rounded-t-[var(--rs-radius-compact)] pb-[env(safe-area-inset-bottom)]",
					"md:inset-x-auto md:right-6 md:bottom-6 md:w-[23.75rem] md:max-h-[calc(100dvh-3rem)] md:rounded-[var(--rs-radius-compact)] md:pb-0",
					"data-[starting-style]:translate-y-full data-[ending-style]:translate-y-full",
				],
			},
			detent: {
				half: "max-h-[55dvh]",
				full: "max-h-[88dvh]",
			},
		},
		defaultVariants: {
			side: "bottom",
			detent: "full",
		},
	},
);

export interface SheetProps extends VariantProps<typeof sheetPopupVariants> {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	title: string;
	description?: string;
	closeLabel?: string;
	footer?: React.ReactNode;
	children: React.ReactNode;
	className?: string;
}

export function Sheet({
	open,
	onOpenChange,
	side = "bottom",
	detent = "full",
	title,
	description,
	closeLabel = "Tutup panel",
	footer,
	children,
	className,
}: SheetProps) {
	return (
		<BaseDialog.Root open={open} onOpenChange={onOpenChange}>
			<BaseDialog.Portal>
				<BaseDialog.Backdrop
					className={cn(
						"rs-scrim fixed inset-0 z-40",
						"transition-opacity duration-[var(--rs-dur-scrim)] ease-[var(--rs-ease-out)]",
						"data-[starting-style]:opacity-0 data-[ending-style]:opacity-0",
					)}
				/>
				<BaseDialog.Popup
					className={cn(
						sheetPopupVariants({
							side,
							detent: side === "bottom" ? detent : undefined,
						}),
						className,
					)}
				>
					{(side === "bottom" || side === "compact") && (
						<div
							className={cn(
								"flex justify-center pt-2.5 pb-1",
								side === "compact" && "md:hidden",
							)}
							aria-hidden="true"
						>
							<span className="h-1.25 w-11.5 rounded-rs-full bg-[var(--rs-sheet-handle)]" />
						</div>
					)}
					<div
						className={cn(
							"flex items-start justify-between gap-3 px-6",
							side === "compact"
								? "pt-5 pb-3"
								: "border-b border-[var(--rs-line)] py-4.5",
						)}
					>
						<div className="min-w-0 flex-1">
							<BaseDialog.Title className="rs-text-title-3 text-[var(--rs-ink)]">
								{title}
							</BaseDialog.Title>
							{description && (
								<BaseDialog.Description className="rs-text-callout mt-1 text-[var(--rs-ink-muted)]">
									{description}
								</BaseDialog.Description>
							)}
						</div>
						<BaseDialog.Close
							aria-label={closeLabel}
							className={cn(
								"inline-flex size-11 min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center rounded-rs-full",
								"text-[var(--rs-ink-muted)] hover:bg-[var(--rs-brand-tint-2)] hover:text-[var(--rs-ink)]",
								"transition-[background-color,color,transform] duration-[var(--rs-dur-press)] active:scale-[0.96]",
							)}
						>
							<X size={20} weight="bold" aria-hidden="true" />
						</BaseDialog.Close>
					</div>
					<div className="flex-1 overflow-y-auto overscroll-contain px-6 py-5">
						{children}
					</div>
					{footer && (
						<div className="sticky bottom-0 flex items-center justify-end gap-2 border-t border-[var(--rs-line)] bg-[var(--rs-sheet-bg)] px-6 py-3.5">
							{footer}
						</div>
					)}
				</BaseDialog.Popup>
			</BaseDialog.Portal>
		</BaseDialog.Root>
	);
}
