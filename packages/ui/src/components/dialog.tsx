"use client";

import { AlertDialog as BaseAlertDialog } from "@base-ui/react/alert-dialog";
import { cn } from "@resora/ui/lib/utils";
import type * as React from "react";
import { Button } from "./button";

export interface DialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	icon?: React.ReactNode;
	title: string;
	description?: string;
	cancelLabel?: string;
	confirmLabel: string;
	confirmTone?: "primary" | "danger";
	confirmDisabled?: boolean;
	confirmLoading?: boolean;
	onConfirm: () => void;
	children?: React.ReactNode;
	className?: string;
}

export function Dialog({
	open,
	onOpenChange,
	icon,
	title,
	description,
	cancelLabel = "Batal",
	confirmLabel,
	confirmTone = "primary",
	confirmDisabled = false,
	confirmLoading = false,
	onConfirm,
	children,
	className,
}: DialogProps) {
	return (
		<BaseAlertDialog.Root open={open} onOpenChange={onOpenChange}>
			<BaseAlertDialog.Portal>
				<BaseAlertDialog.Backdrop
					className={cn(
						"rs-scrim fixed inset-0 z-50",
						"transition-opacity duration-[var(--rs-dur-fast)] ease-[var(--rs-ease-out)]",
						"data-[ending-style]:opacity-0 data-[starting-style]:opacity-0",
					)}
				/>
				<BaseAlertDialog.Popup
					className={cn(
						"fixed top-1/2 left-1/2 z-50 w-[min(30rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2",
						"rounded-rs-xl border border-[var(--rs-dialog-border)] bg-[var(--rs-dialog-bg)] p-6 shadow-[var(--rs-dialog-shadow)]",
						"text-[var(--rs-ink)] transition-[transform,opacity] duration-[var(--rs-dur-fast)] ease-[var(--rs-ease-out)]",
						"data-[starting-style]:scale-95 data-[starting-style]:opacity-0",
						"data-[ending-style]:scale-95 data-[ending-style]:opacity-0",
						className,
					)}
				>
					{icon && (
						<div
							className="mb-3 inline-flex size-12 items-center justify-center rounded-rs-md bg-[var(--rs-brand-tint)] text-[var(--rs-brand-ink)]"
							aria-hidden="true"
						>
							{icon}
						</div>
					)}
					<BaseAlertDialog.Title className="rs-text-title-3 text-[var(--rs-ink)]">
						{title}
					</BaseAlertDialog.Title>
					{description && (
						<BaseAlertDialog.Description className="rs-text-callout mt-2 text-[var(--rs-ink-muted)]">
							{description}
						</BaseAlertDialog.Description>
					)}
					{children && <div className="mt-4">{children}</div>}
					<div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
						<BaseAlertDialog.Close
							render={<Button variant="secondary">{cancelLabel}</Button>}
						/>
						<Button
							variant={confirmTone}
							disabled={confirmDisabled}
							loading={confirmLoading}
							onClick={onConfirm}
						>
							{confirmLabel}
						</Button>
					</div>
				</BaseAlertDialog.Popup>
			</BaseAlertDialog.Portal>
		</BaseAlertDialog.Root>
	);
}
