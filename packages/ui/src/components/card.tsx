import { cn } from "@resora/ui/lib/utils";
import { cva, type VariantProps } from "class-variance-authority";
import type * as React from "react";

/**
 * Opaque content card per 05 §1.4 & §6 (glass is reserved for functional layers).
 */
export const cardVariants = cva(
	[
		"rounded-[var(--rs-card-radius)] border border-[var(--rs-card-border)]",
		"bg-[var(--rs-card-bg)] text-[var(--rs-ink)] shadow-[var(--rs-card-shadow)]",
		"transition-[box-shadow,border-color] duration-[var(--rs-dur-fast)] ease-[var(--rs-ease-standard)]",
	],
	{
		variants: {
			interactive: {
				true: "hover:shadow-[var(--rs-card-shadow-hover)]",
				false: "",
			},
			padding: {
				none: "p-0",
				default: "p-4.5 md:p-5.5",
			},
		},
		defaultVariants: {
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
	interactive,
	padding,
	className,
	...props
}: CardProps) {
	return (
		<Comp
			className={cn(cardVariants({ interactive, padding }), className)}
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
					<h2 className="rs-text-title-3 text-[var(--rs-ink)]">{title}</h2>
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
				"mt-4 flex items-center justify-end gap-2 border-[var(--rs-line)] border-t pt-3",
				className,
			)}
			{...props}
		/>
	);
}
