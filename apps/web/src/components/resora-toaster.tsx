"use client";

import { CheckCircle, Info, Warning, XCircle } from "@phosphor-icons/react";
import { RS_DURATION_MS } from "@resora/ui/motion";
import { Toaster } from "sonner";
import { useThemeSettings } from "@/components/providers";

/**
 * Global RESORA-styled Sonner toaster shared across the application.
 * Default auto-dismiss is 10 s; actionable toasts via `notify` stay 20 s.
 */
export function ResoraToaster() {
	const { resolvedTheme } = useThemeSettings();

	return (
		<Toaster
			theme={resolvedTheme}
			position="top-center"
			offset={{ top: 16, left: 16, right: 16 }}
			mobileOffset={{ top: 16, left: 16, right: 16 }}
			duration={RS_DURATION_MS.toastAutoDismiss}
			toastOptions={{
				unstyled: true,
				classNames: {
					toast:
						"flex w-[min(26rem,calc(100vw-2rem))] items-center gap-3 rounded-rs-xl border border-[var(--rs-glass-edge)] bg-[var(--rs-glass-bg-thick)] px-4 py-3 text-[var(--rs-ink)] shadow-[var(--rs-glass-shadow-strong)] backdrop-blur-xl",
					icon: "m-0 flex size-8 shrink-0 items-center justify-center",
					content: "min-w-0 flex-1",
					title: "rs-text-footnote leading-snug text-[var(--rs-ink)]",
					description:
						"rs-text-footnote mt-0.5 font-normal text-[var(--rs-ink-muted)]",
					actionButton:
						"rs-text-footnote inline-flex min-h-8 shrink-0 cursor-pointer items-center justify-center rounded-rs-full bg-[var(--rs-brand)] px-3 font-bold text-[var(--rs-on-brand)] transition-opacity duration-[var(--rs-dur-press)] hover:opacity-90",
					cancelButton:
						"rs-text-footnote inline-flex min-h-8 shrink-0 cursor-pointer items-center justify-center rounded-rs-full border border-[var(--rs-line-strong)] bg-[var(--rs-surface-2)] px-3 font-semibold text-[var(--rs-ink-muted)] transition-colors duration-[var(--rs-dur-press)] hover:text-[var(--rs-ink)]",
				},
			}}
			icons={{
				error: (
					<span className="inline-flex size-8 items-center justify-center rounded-rs-full bg-[var(--rs-danger-bg)] text-[var(--rs-danger-ink)]">
						<XCircle size={18} weight="fill" aria-hidden="true" />
					</span>
				),
				success: (
					<span className="inline-flex size-8 items-center justify-center rounded-rs-full bg-[var(--rs-success-bg)] text-[var(--rs-accent)]">
						<CheckCircle size={18} weight="fill" aria-hidden="true" />
					</span>
				),
				warning: (
					<span className="inline-flex size-8 items-center justify-center rounded-rs-full bg-[var(--rs-warning-bg)] text-[var(--rs-warning-ink)]">
						<Warning size={18} weight="fill" aria-hidden="true" />
					</span>
				),
				info: (
					<span className="inline-flex size-8 items-center justify-center rounded-rs-full bg-[var(--rs-brand-tint)] text-[var(--rs-brand-ink)]">
						<Info size={18} weight="fill" aria-hidden="true" />
					</span>
				),
			}}
		/>
	);
}
