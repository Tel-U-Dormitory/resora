"use client";

import { Dialog as BaseDialog } from "@base-ui/react/dialog";
import { X } from "@phosphor-icons/react";
import { cn } from "@resora/ui/lib/utils";
import { cva, type VariantProps } from "class-variance-authority";
import type * as React from "react";

const sheetPopupVariants = cva(
	[
		"rs-glass fixed z-50 flex flex-col overflow-hidden text-[var(--rs-ink)]",
		"transition-[transform,opacity] duration-[var(--rs-dur-slow)] ease-[var(--rs-ease-out)]",
		"data-[ending-style]:opacity-0 data-[starting-style]:opacity-0",
	],
	{
		variants: {
			side: {
				bottom: [
					"inset-x-0 bottom-0 max-h-[90dvh] rounded-t-rs-2xl",
					"pb-[env(safe-area-inset-bottom)]",
					"data-[ending-style]:translate-y-full data-[starting-style]:translate-y-full",
				],
				right: [
					"inset-y-4 right-4 w-[min(30rem,calc(100vw-2rem))] rounded-rs-2xl",
					"data-[ending-style]:translate-x-full data-[starting-style]:translate-x-full",
				],
			},
			detent: {
				half: "max-h-[55dvh]",
				full: "max-h-[90dvh]",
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
						"data-[ending-style]:opacity-0 data-[starting-style]:opacity-0",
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
					{side === "bottom" && (
						<div className="flex justify-center pt-2.5 pb-1" aria-hidden="true">
							<span className="h-1.25 w-10 rounded-rs-full bg-[var(--rs-sheet-handle)]" />
						</div>
					)}
					<div className="flex items-start justify-between gap-3 border-[var(--rs-line)] border-b px-5 py-4">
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
								"transition-colors duration-[var(--rs-dur-instant)] ease-[var(--rs-ease-standard)]",
							)}
						>
							<X size={20} weight="bold" aria-hidden="true" />
						</BaseDialog.Close>
					</div>
					<div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
					{footer && (
						<div className="sticky bottom-0 flex items-center justify-end gap-2 border-[var(--rs-line)] border-t bg-[var(--rs-surface)] px-5 py-3.5">
							{footer}
						</div>
					)}
				</BaseDialog.Popup>
			</BaseDialog.Portal>
		</BaseDialog.Root>
	);
}
