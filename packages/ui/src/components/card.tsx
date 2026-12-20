import { cn } from "@resora/ui/lib/utils";
import { cva, type VariantProps } from "class-variance-authority";
import type * as React from "react";

/**
 * EISD-aligned luminous card with directional top-left color wash (02 §6 & live EISD).
 * Automatically degrades to opaque surface in Mode ringan and reduced transparency.
 */
export const cardVariants = cva(
	[
		"rs-card-glass rounded-[var(--rs-card-radius)] text-[var(--rs-ink)]",
		"transition-[box-shadow,transform] duration-[var(--rs-dur-fast)] ease-[var(--rs-ease-standard)]",
	],
	{
		variants: {
			wash: {
				brand: "",
				amber: "rs-card-wash-amber",
				mint: "rs-card-wash-mint",
				blue: "rs-card-wash-blue",
			},
			interactive: {
				true: "hover:shadow-[var(--rs-card-shadow-hover)]",
				false: "",
			},
			padding: {
				none: "p-0",
				default:
					"p-[var(--rs-card-pad)] [--rs-card-pad:1.125rem] md:[--rs-card-pad:1.375rem]",
			},
		},
		defaultVariants: {
			wash: "brand",
			interactive: false,
			padding: "default",
		},
	},
);

export interface CardProps
	extends React.HTMLAttributes<HTMLElement>,
		VariantProps<typeof cardVariants> {
	as?: "section" | "article" | "div";
}

export function Card({
	as: Comp = "section",
	wash,
	interactive,
	padding,
	className,
	...props
}: CardProps) {
	return (
		<Comp
			className={cn(cardVariants({ wash, interactive, padding }), className)}
			{...props}
		/>
	);
}

export interface CardHeaderProps extends React.HTMLAttributes<HTMLDivElement> {
	eyebrow?: string;
	title?: string;
	action?: React.ReactNode;
}

export function CardHeader({
	eyebrow,
	title,
	action,
	className,
	children,
	...props
}: CardHeaderProps) {
	return (
		<div
			className={cn("mb-3 flex items-start justify-between gap-3", className)}
			{...props}
		>
			<div className="min-w-0 flex-1">
				{eyebrow && (
					<p className="rs-text-eyebrow mb-1 text-[var(--rs-ink-subtle)]">
						{eyebrow}
					</p>
				)}
				{title && (
					<h2 className="rs-text-card-title text-[var(--rs-ink)]">{title}</h2>
				)}
				{children}
			</div>
			{action && <div className="shrink-0">{action}</div>}
		</div>
	);
}

export function CardBody({
	className,
	...props
}: React.HTMLAttributes<HTMLDivElement>) {
	return <div className={cn("flex flex-col gap-3", className)} {...props} />;
}

export function CardFooter({
	className,
	...props
}: React.HTMLAttributes<HTMLDivElement>) {
	return (
		<div
			className={cn(
				"mt-4 flex flex-wrap items-center justify-end gap-2 border-[var(--rs-line)] border-t pt-3",
				className,
			)}
			{...props}
		/>
	);
}
