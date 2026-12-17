"use client";

import { Toast as BaseToast } from "@base-ui/react/toast";
import { CheckCircle, Info, Warning, XCircle } from "@phosphor-icons/react";
import { cn } from "@resora/ui/lib/utils";
import { RS_DURATION_MS } from "@resora/ui/motion";
import { cva, type VariantProps } from "class-variance-authority";
import type * as React from "react";

const toastPillVariants = cva(
	[
		"inline-flex max-w-[min(28rem,calc(100vw-2rem))] items-center gap-2.5 rounded-rs-full px-4 py-3",
		"bg-[var(--rs-toast-bg)] text-[var(--rs-toast-fg)] shadow-[var(--rs-toast-shadow)]",
		"rs-text-callout transition-[transform,opacity] duration-[var(--rs-dur-base)] ease-[var(--rs-ease-out)]",
	],
	{
		variants: {
			tone: {
				neutral: "",
				success: "",
				warning: "",
				danger: "",
				info: "",
			},
		},
		defaultVariants: {
			tone: "neutral",
		},
	},
);

export type ToastTone = NonNullable<
	VariantProps<typeof toastPillVariants>["tone"]
>;

function ToastIcon({ tone }: { tone: ToastTone }) {
	switch (tone) {
		case "success":
			return (
				<CheckCircle
					size={18}
					weight="fill"
					className="shrink-0 text-[var(--rs-accent)]"
					aria-hidden="true"
				/>
			);
		case "danger":
			return (
				<XCircle
					size={18}
					weight="fill"
					className="shrink-0 text-[var(--rs-danger-ink)]"
					aria-hidden="true"
				/>
			);
		case "warning":
			return (
				<Warning
					size={18}
					weight="fill"
					className="shrink-0 text-[var(--rs-warning-ink)]"
					aria-hidden="true"
				/>
			);
		default:
			return (
				<Info
					size={18}
					weight="fill"
					className="shrink-0 text-[var(--rs-brand-ink)]"
					aria-hidden="true"
				/>
			);
	}
}

export interface ToastPillProps {
	message: string;
	tone?: ToastTone;
	actionLabel?: string;
	onAction?: () => void;
	className?: string;
}

export function ToastPill({
	message,
	tone = "neutral",
	actionLabel,
	onAction,
	className,
}: ToastPillProps) {
	return (
		<output
			aria-live="polite"
			className={cn(toastPillVariants({ tone }), className)}
		>
			<ToastIcon tone={tone} />
			<span className="min-w-0 flex-1">{message}</span>
			{actionLabel && onAction && (
				<button
					type="button"
					onClick={onAction}
					className="rs-text-footnote shrink-0 cursor-pointer font-bold text-[var(--rs-accent)] underline-offset-2 hover:underline"
				>
					{actionLabel}
				</button>
			)}
		</output>
	);
}

export const toastManager = BaseToast.createToastManager();

export function ToastProvider({ children }: { children: React.ReactNode }) {
	return (
		<BaseToast.Provider
			toastManager={toastManager}
			timeout={RS_DURATION_MS.toastAutoDismiss}
		>
			{children}
			<BaseToast.Portal>
				<BaseToast.Viewport className="fixed right-4 bottom-24 left-4 z-50 flex flex-col items-center gap-2 md:right-6 md:bottom-6 md:left-auto md:items-end">
					<ToastList />
				</BaseToast.Viewport>
			</BaseToast.Portal>
		</BaseToast.Provider>
	);
}

function ToastList() {
	const { toasts } = BaseToast.useToastManager();
	return (
		<>
			{toasts.map((item) => {
				const data = (item.data ?? {}) as {
					tone?: ToastTone;
					actionLabel?: string;
					onAction?: () => void;
				};
				return (
					<BaseToast.Root
						key={item.id}
						toast={item}
						className={cn(
							"data-[starting-style]:translate-y-3 data-[starting-style]:opacity-0",
							"data-[ending-style]:opacity-0",
						)}
					>
						<ToastPill
							message={String(item.title ?? item.description ?? "")}
							tone={data.tone ?? "neutral"}
							actionLabel={data.actionLabel}
							onAction={data.onAction}
						/>
					</BaseToast.Root>
				);
			})}
		</>
	);
}

export const useToast = BaseToast.useToastManager;
