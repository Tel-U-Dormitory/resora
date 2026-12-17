import { cn } from "@resora/ui/lib/utils";
import { cva, type VariantProps } from "class-variance-authority";
import type * as React from "react";

/**
 * Unified cross-module status badge (05 §1.3 & §6).
 * Height 24px, radius full, 6px status dot + footnote label.
 */
export const badgeVariants = cva(
	"rs-text-footnote inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-rs-full px-2.5",
	{
		variants: {
			tone: {
				success: "bg-[var(--rs-success-bg)] text-[var(--rs-success-ink)]",
				danger: "bg-[var(--rs-danger-bg)] text-[var(--rs-danger-ink)]",
				warning: "bg-[var(--rs-warning-bg)] text-[var(--rs-warning-ink)]",
				info: "bg-[var(--rs-info-bg)] text-[var(--rs-info-ink)]",
				neutral: "bg-[var(--rs-neutral-bg)] text-[var(--rs-neutral-ink)]",
			},
		},
		defaultVariants: {
			tone: "neutral",
		},
	},
);

const dotVariants = cva("size-1.5 shrink-0 rounded-rs-full", {
	variants: {
		tone: {
			success: "bg-[var(--rs-success-ink)]",
			danger: "bg-[var(--rs-danger-ink)]",
			warning: "bg-[var(--rs-warning-ink)]",
			info: "bg-[var(--rs-info-ink)]",
			neutral: "bg-[var(--rs-neutral-ink)]",
		},
	},
	defaultVariants: {
		tone: "neutral",
	},
});

export interface BadgeProps
	extends React.HTMLAttributes<HTMLSpanElement>,
		VariantProps<typeof badgeVariants> {
	showDot?: boolean;
	icon?: React.ReactNode;
}

export function Badge({
	tone,
	showDot = true,
	icon,
	className,
	children,
	...props
}: BadgeProps) {
	return (
		<span className={cn(badgeVariants({ tone }), className)} {...props}>
			{icon ? (
				<span className="inline-flex shrink-0 items-center" aria-hidden="true">
					{icon}
				</span>
			) : (
				showDot && <span className={dotVariants({ tone })} aria-hidden="true" />
			)}
			<span>{children}</span>
		</span>
	);
}
