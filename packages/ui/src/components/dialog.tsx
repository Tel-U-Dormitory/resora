"use client";

import { AlertDialog as BaseAlertDialog } from "@base-ui/react/alert-dialog";
import { cn } from "@resora/ui/lib/utils";
import {
	isLiteModeActive,
	prefersReducedMotion,
	RS_DURATION_MS,
} from "@resora/ui/motion";
import * as React from "react";
import { Button } from "./button";

export type DialogPhase = "confirm" | "loading" | "done";

export interface DialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	icon?: React.ReactNode;
	mascotSrc?: string;
	mascotAlt?: string;
	tag?: string;
	title: string;
	description?: string;
	cancelLabel?: string;
	confirmLabel: string;
	confirmTone?: "primary" | "danger";
	confirmDisabled?: boolean;
	confirmLoading?: boolean;
	closeDisabled?: boolean;
	phase?: DialogPhase;
	loadingTitle?: string;
	doneTag?: string;
	doneTitle?: string;
	doneDescription?: string;
	onConfirm: () => void;
	children?: React.ReactNode;
	className?: string;
}

export function Dialog({
	open,
	onOpenChange,
	icon,
	mascotSrc,
	mascotAlt = "",
	tag,
	title,
	description,
	cancelLabel = "Batal",
	confirmLabel,
	confirmTone = "primary",
	confirmDisabled = false,
	confirmLoading = false,
	closeDisabled = false,
	phase = "confirm",
	loadingTitle = "Memproses…",
	doneTag = "Selesai",
	doneTitle = "Berhasil.",
	doneDescription,
	onConfirm,
	children,
	className,
}: DialogProps) {
	const [mounted, setMounted] = React.useState(open);
	const [exiting, setExiting] = React.useState(false);
	const exitTimerRef = React.useRef<number | null>(null);

	React.useEffect(() => {
		if (exitTimerRef.current) {
			window.clearTimeout(exitTimerRef.current);
			exitTimerRef.current = null;
		}
		if (open) {
			setMounted(true);
			setExiting(false);
		} else if (mounted) {
			if (isLiteModeActive() || prefersReducedMotion()) {
				setMounted(false);
				setExiting(false);
			} else {
				setExiting(true);
				exitTimerRef.current = window.setTimeout(() => {
					setMounted(false);
					setExiting(false);
				}, RS_DURATION_MS.exit);
			}
		}
		return () => {
			if (exitTimerRef.current) {
				window.clearTimeout(exitTimerRef.current);
				exitTimerRef.current = null;
			}
		};
	}, [open, mounted]);

	if (!mounted) return null;

	const isMascot = Boolean(mascotSrc);
	const blockClose = closeDisabled || phase === "loading" || phase === "done";

	return (
		<BaseAlertDialog.Root
			open={mounted}
			onOpenChange={(next) => {
				if (!next && blockClose) return;
				onOpenChange(next);
			}}
		>
			<BaseAlertDialog.Portal keepMounted>
				<BaseAlertDialog.Backdrop
					className={cn(
						"rs-scrim fixed inset-0 z-50",
						exiting ? "rs-scrim-exit" : "rs-scrim-enter",
					)}
				/>
				<BaseAlertDialog.Popup
					className={cn(
						"fixed inset-0 z-50 flex items-center justify-center p-4 outline-none",
						isMascot && "pt-[clamp(5.5rem,16dvh,8.5rem)]",
						exiting && "pointer-events-none",
					)}
				>
					<div
						className={cn(
							"relative text-[var(--rs-ink)]",
							isMascot
								? "rs-glass-thick w-[min(25.375rem,calc(100vw-2rem))] rounded-[var(--rs-radius-compact)] text-center"
								: "w-[min(30rem,calc(100vw-2rem))] rounded-rs-xl border border-[var(--rs-dialog-border)] bg-[var(--rs-dialog-bg)] p-6 shadow-[var(--rs-dialog-shadow)]",
							exiting ? "rs-dialog-exit" : "rs-dialog-enter",
							className,
						)}
					>
						{isMascot && mascotSrc && (
							<div
								aria-hidden={mascotAlt ? undefined : "true"}
								className="pointer-events-none absolute bottom-[calc(100%-14px)] left-1/2 z-10 flex h-[clamp(6.75rem,19dvh,9.5rem)] -translate-x-1/2 items-end justify-center overflow-visible"
							>
								<img
									src={mascotSrc}
									alt={mascotAlt}
									className={cn(
										"h-full w-auto max-w-none select-none drop-shadow-[var(--rs-shadow-2)]",
										exiting ? "rs-mascot-exit" : "rs-mascot-enter",
									)}
								/>
							</div>
						)}

						<div
							className={cn(
								isMascot &&
									"relative z-20 max-h-[calc(100dvh-10rem)] overflow-y-auto px-6 pt-8 pb-6",
							)}
						>
							{!isMascot && icon && (
								<div
									className="mb-3 inline-flex size-12 items-center justify-center rounded-rs-md bg-[var(--rs-brand-tint)] text-[var(--rs-brand-ink)]"
									aria-hidden="true"
								>
									{icon}
								</div>
							)}

							{phase === "loading" ? (
								<div
									key="loading"
									className="rs-popup-appear flex flex-col items-center gap-4 py-2"
								>
									{tag && (
										<span className="rs-text-caption inline-flex items-center rounded-rs-full bg-[var(--rs-brand-tint)] px-3 py-1 font-bold text-[var(--rs-brand-ink)]">
											{tag}
										</span>
									)}
									<BaseAlertDialog.Title className="rs-text-title-2 font-extrabold text-[var(--rs-ink)]">
										{loadingTitle}
									</BaseAlertDialog.Title>
									<div
										role="progressbar"
										aria-label={loadingTitle}
										className="relative mt-2 h-11.5 w-full overflow-hidden rounded-rs-full bg-[var(--rs-brand-tint)]"
									>
										<span className="rs-popup-wait block h-full w-[44%] rounded-rs-full bg-[var(--rs-brand)]" />
									</div>
								</div>
							) : phase === "done" ? (
								<div
									key="done"
									className="rs-popup-appear flex flex-col items-center gap-2 py-2"
								>
									<span className="rs-text-caption inline-flex items-center rounded-rs-full bg-[var(--rs-success-bg)] px-3 py-1 font-bold text-[var(--rs-success-ink)]">
										{doneTag}
									</span>
									<BaseAlertDialog.Title className="rs-text-title-2 mt-1 font-extrabold text-[var(--rs-ink)]">
										{doneTitle}
									</BaseAlertDialog.Title>
									{doneDescription && (
										<BaseAlertDialog.Description className="rs-text-callout text-[var(--rs-ink-muted)]">
											{doneDescription}
										</BaseAlertDialog.Description>
									)}
								</div>
							) : (
								<>
									{tag && (
										<div className="mb-3">
											<span className="rs-text-caption inline-flex items-center rounded-rs-full bg-[var(--rs-brand-tint)] px-3 py-1 font-bold text-[var(--rs-brand-ink)]">
												{tag}
											</span>
										</div>
									)}
									<BaseAlertDialog.Title
										className={cn(
											isMascot
												? "rs-text-title-2 font-extrabold text-[var(--rs-ink)]"
												: "rs-text-title-3 text-[var(--rs-ink)]",
										)}
									>
										{title}
									</BaseAlertDialog.Title>
									{description && (
										<BaseAlertDialog.Description className="rs-text-callout mt-2 text-[var(--rs-ink-muted)]">
											{description}
										</BaseAlertDialog.Description>
									)}
									{children && <div className="mt-4">{children}</div>}
									<div
										className={cn(
											"mt-6",
											isMascot
												? "grid grid-cols-2 gap-2.5"
												: "flex flex-col-reverse gap-2 sm:flex-row sm:justify-end",
										)}
									>
										<BaseAlertDialog.Close
											render={
												<Button variant="secondary" block={isMascot}>
													{cancelLabel}
												</Button>
											}
										/>
										<Button
											variant={confirmTone}
											block={isMascot}
											disabled={confirmDisabled}
											loading={confirmLoading}
											onClick={onConfirm}
										>
											{confirmLabel}
										</Button>
									</div>
								</>
							)}
						</div>
					</div>
				</BaseAlertDialog.Popup>
			</BaseAlertDialog.Portal>
		</BaseAlertDialog.Root>
	);
}
