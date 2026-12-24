"use client";

import { Dialog as BaseDialog } from "@base-ui/react/dialog";
import { X } from "@phosphor-icons/react";
import { useKembali } from "@resora/ui/hooks/use-kembali";
import { cn } from "@resora/ui/lib/utils";
import {
	isLiteModeActive,
	prefersReducedMotion,
	RS_DURATION_MS,
} from "@resora/ui/motion";
import { cva, type VariantProps } from "class-variance-authority";
import * as React from "react";

export interface SheetProps extends VariantProps<typeof sheetPopupVariants> {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	title: string;
	description?: string;
	closeLabel?: string;
	footer?: React.ReactNode;
	children: React.ReactNode;
	className?: string;
	/** Lewati pertanyaan "buang isian?" saat ditutup. */
	tanpaJaga?: boolean;
}

const sheetPopupVariants = cva(
	"rs-glass-thick fixed z-50 flex flex-col overflow-hidden text-[var(--rs-ink)] outline-none",
	{
		variants: {
			side: {
				bottom:
					"inset-x-0 bottom-0 max-h-[92dvh] rounded-t-[1.75rem] pb-[env(safe-area-inset-bottom)] shadow-[var(--rs-shadow-3)]",
				/**
				 * Adaptif (pola Apple): HP = bottom sheet dengan grabber;
				 * desktop = panel kaca mengambang dari kanan, berjarak 12px dari tepi.
				 */
				right: [
					"inset-x-0 bottom-0 max-h-[92dvh] rounded-t-[1.75rem] pb-[env(safe-area-inset-bottom)] shadow-[var(--rs-shadow-3)]",
					"md:inset-x-auto md:top-3 md:right-3 md:bottom-3 md:max-h-none md:w-[min(28rem,calc(100vw-1.5rem))] md:rounded-[1.75rem] md:pb-0",
				],
				/**
				 * EISD `.sheet.compact`: slides UP from bottom on BOTH mobile (bottom sheet)
				 * and desktop (380px floating rounded-30px card at bottom-6 right-6).
				 */
				compact: [
					"inset-x-0 bottom-0 max-h-[88dvh] rounded-t-[var(--rs-radius-compact)] pb-[env(safe-area-inset-bottom)]",
					"md:inset-x-auto md:right-6 md:bottom-6 md:max-h-[calc(100dvh-3rem)] md:w-[23.75rem] md:rounded-[var(--rs-radius-compact)] md:pb-0",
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

const DISMISS_DISTANCE_PX = 84;

const DISMISS_VELOCITY_PX_MS = 0.45;

/**
 * EISD-exact Sheet with smooth slide-up/slide-down keyframe lifecycle AND
 * interactive touch/pointer drag up (rubber-band) & drag down (dismiss) on
 * bottom & compact sheets.
 */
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
	tanpaJaga = false,
}: SheetProps) {
	// Isian yang diketik tidak boleh hilang karena lembar tergeser atau tombol kembali.
	const kotor = React.useRef(false);
	const [tanya, setTanya] = React.useState(false);
	React.useEffect(() => {
		kotor.current = false;
		setTanya(false);
	}, [open]);
	const mintaTutup = () => {
		if (kotor.current && !tanpaJaga) {
			setTanya(true);
			setDragY(0);
		} else onOpenChange(false);
	};
	useKembali(open, mintaTutup);
	const [mounted, setMounted] = React.useState(open);
	const [exiting, setExiting] = React.useState(false);
	const [dragY, setDragY] = React.useState(0);
	const [dragging, setDragging] = React.useState(false);
	const [hasDragged, setHasDragged] = React.useState(false);
	const dragStartRef = React.useRef<{
		pointerId: number;
		startY: number;
		startTime: number;
	} | null>(null);
	const exitTimerRef = React.useRef<number | null>(null);
	const [isDesktop, setIsDesktop] = React.useState(false);
	React.useEffect(() => {
		const query = window.matchMedia("(min-width: 768px)");
		const sync = () => setIsDesktop(query.matches);
		sync();
		query.addEventListener("change", sync);
		return () => query.removeEventListener("change", sync);
	}, []);
	const isVertical =
		side === "bottom" || side === "compact" || (side === "right" && !isDesktop);
	React.useEffect(() => {
		if (exitTimerRef.current) {
			window.clearTimeout(exitTimerRef.current);
			exitTimerRef.current = null;
		}
		if (open) {
			setMounted(true);
			setExiting(false);
			setDragY(0);
			setDragging(false);
			setHasDragged(false);
		} else if (mounted) {
			if (isLiteModeActive() || prefersReducedMotion()) {
				setMounted(false);
				setExiting(false);
				setDragY(0);
			} else {
				setExiting(true);
				exitTimerRef.current = window.setTimeout(() => {
					setMounted(false);
					setExiting(false);
					setDragY(0);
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
	const handleDragStart = (event: React.PointerEvent<HTMLDivElement>) => {
		if (!isVertical || exiting) return;
		if (event.button !== 0 && event.pointerType === "mouse") return;
		// Do not hijack clicks on the close button
		if ((event.target as Element).closest("button")) return;
		dragStartRef.current = {
			pointerId: event.pointerId,
			startY: event.clientY,
			startTime: performance.now(),
		};
		setDragging(true);
		setHasDragged(true);
		try {
			event.currentTarget.setPointerCapture(event.pointerId);
		} catch {
			// ignore
		}
	};
	const handleDragMove = (event: React.PointerEvent<HTMLDivElement>) => {
		const meta = dragStartRef.current;
		if (!meta || meta.pointerId !== event.pointerId) return;
		const rawDy = event.clientY - meta.startY;
		if (rawDy >= 0) {
			setDragY(rawDy);
		} else {
			// Smooth elastic rubber-band resistance when pulling upward
			const resisted = -Math.min(32, (-rawDy) ** 0.72 * 1.5);
			setDragY(resisted);
		}
	};
	const handleDragEnd = (
		event: React.PointerEvent<HTMLDivElement>,
		cancelled: boolean,
	) => {
		const meta = dragStartRef.current;
		if (!meta || meta.pointerId !== event.pointerId) return;
		dragStartRef.current = null;
		setDragging(false);
		try {
			if (event.currentTarget.hasPointerCapture(event.pointerId)) {
				event.currentTarget.releasePointerCapture(event.pointerId);
			}
		} catch {
			// ignore
		}
		const rawDy = event.clientY - meta.startY;
		const dt = Math.max(1, performance.now() - meta.startTime);
		const velocity = rawDy / dt;
		if (
			!cancelled &&
			(rawDy >= DISMISS_DISTANCE_PX ||
				(rawDy > 24 && velocity >= DISMISS_VELOCITY_PX_MS))
		) {
			mintaTutup();
		} else {
			setDragY(0);
		}
	};
	if (!mounted) return null;
	const animClass = isVertical
		? exiting
			? "rs-sheet-exit-y"
			: hasDragged
				? ""
				: "rs-sheet-enter-y"
		: exiting
			? "rs-sheet-exit-x"
			: "rs-sheet-enter-x";
	const scrimOpacity =
		dragging && dragY > 0 ? Math.max(0.18, 1 - dragY / 380) : undefined;
	return (
		<BaseDialog.Root
			open={mounted}
			onOpenChange={(nextOpen) => {
				if (!nextOpen) mintaTutup();
			}}
		>
			<BaseDialog.Portal>
				<BaseDialog.Backdrop
					forceRender
					style={
						scrimOpacity !== undefined ? { opacity: scrimOpacity } : undefined
					}
					className={cn(
						"rs-scrim fixed inset-0 z-40",
						exiting ? "rs-scrim-exit" : !dragging && "rs-scrim-enter",
					)}
				/>
				<BaseDialog.Popup
					onInput={(event) => {
						if (
							(event.target as Element).matches(
								"textarea, input:not([type=search], [type=checkbox], [type=radio])",
							)
						)
							kotor.current = true;
					}}
					data-sheet-state={
						exiting ? "exiting" : dragging ? "dragging" : "open"
					}
					style={
						isVertical
							? ({
									"--rs-sheet-drag-y": `${dragY}px`,
									transform:
										dragging || dragY !== 0
											? `translateY(${dragY}px)`
											: undefined,
									transition:
										!dragging && !exiting
											? "transform var(--rs-dur-slow) var(--rs-ease-standard)"
											: undefined,
								} as React.CSSProperties)
							: undefined
					}
					className={cn(
						sheetPopupVariants({
							side,
							detent: side === "bottom" ? detent : undefined,
						}),
						animClass,
						className,
					)}
				>
					<div
						data-testid="sheet-drag-handle"
						onPointerDown={handleDragStart}
						onPointerMove={handleDragMove}
						onPointerUp={(e) => handleDragEnd(e, false)}
						onPointerCancel={(e) => handleDragEnd(e, true)}
						className={cn(
							isVertical &&
								"cursor-grab touch-none select-none active:cursor-grabbing",
						)}
					>
						{isVertical && (
							<div
								className="flex justify-center pt-2.5 pb-1"
								aria-hidden="true"
							>
								<span className="h-1.25 w-11.5 rounded-rs-full bg-[var(--rs-sheet-handle)]" />
							</div>
						)}
						<div
							className={cn(
								"flex items-start justify-between gap-3 px-5 md:px-6",
								isVertical ? "pt-2 pb-3" : "pt-5 pb-3",
							)}
						>
							<div className="min-w-0 flex-1">
								<BaseDialog.Title className="rs-text-section text-[var(--rs-ink)]">
									{title}
								</BaseDialog.Title>
								{description && (
									<BaseDialog.Description className="rs-text-support mt-1 text-[var(--rs-ink-muted)]">
										{description}
									</BaseDialog.Description>
								)}
							</div>
							<BaseDialog.Close
								aria-label={closeLabel}
								className={cn(
									"group -mt-1.5 -mr-1.5 inline-flex size-11 min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center rounded-rs-full",
									"transition-transform duration-[var(--rs-dur-press)] active:scale-[0.92]",
								)}
							>
								<span className="grid size-8 place-items-center rounded-rs-full bg-[var(--rs-surface-2)] text-[var(--rs-ink-muted)] transition-colors group-hover:bg-[var(--rs-line)] group-hover:text-[var(--rs-ink)]">
									<X size={15} weight="bold" aria-hidden="true" />
								</span>
							</BaseDialog.Close>
						</div>
					</div>
					<div
						// biome-ignore lint/a11y/noNoninteractiveTabindex: digeser atau digulir dengan tombol panah
						tabIndex={0}
						className="flex-1 overflow-y-auto overflow-x-hidden overscroll-contain px-5 pt-1 pb-5 outline-none md:px-6"
					>
						{children}
					</div>
					{tanya ? (
						<div
							role="alertdialog"
							aria-label="Eits, belum disimpan"
							className="k-lembar-tanya"
						>
							<p className="rs-text-item">
								Yakin mau dibuang? Belum disimpan, lho.
							</p>
							<div className="grid grid-cols-2 gap-2">
								<button
									type="button"
									className="k-tombol-kaca"
									onClick={() => {
										kotor.current = false;
										onOpenChange(false);
									}}
								>
									Buang
								</button>
								<button
									type="button"
									// biome-ignore lint/a11y/noAutofocus: fokus awal dialog jatuh ke pilihan yang aman
									autoFocus
									className="k-tombol-kaca k-utama"
									onClick={() => setTanya(false)}
								>
									Lanjut mengisi
								</button>
							</div>
						</div>
					) : (
						footer && (
							<div className="sticky bottom-0 grid auto-cols-fr grid-flow-col gap-2 px-5 pt-2 pb-4 md:px-6 md:pb-5">
								{footer}
							</div>
						)
					)}
				</BaseDialog.Popup>
			</BaseDialog.Portal>
		</BaseDialog.Root>
	);
}
