"use client";

import { CaretRight } from "@phosphor-icons/react";
import { cn } from "@resora/ui/lib/utils";
import { cva, type VariantProps } from "class-variance-authority";
import type * as React from "react";

export const listRowVariants = cva(
	[
		"flex w-full items-center gap-3 px-3 py-3 text-left",
		"min-h-16 md:min-h-13.5",
		"border-[var(--rs-row-divider)] border-b last:border-b-0",
		"transition-[background-color,transform] duration-[var(--rs-dur-instant)] ease-[var(--rs-ease-standard)]",
	],
	{
		variants: {
			interactive: {
				true: "cursor-pointer rounded-rs-md hover:bg-[var(--rs-row-hover-bg)] active:scale-[0.99]",
				false: "",
			},
		},
		defaultVariants: {
			interactive: false,
		},
	},
);

export interface ListRowProps
	extends VariantProps<typeof listRowVariants>,
		Omit<React.HTMLAttributes<HTMLElement>, "title"> {
	leading?: React.ReactNode;
	title: React.ReactNode;
	meta?: React.ReactNode;
	trailing?: React.ReactNode;
	showChevron?: boolean;
	onPress?: () => void;
	href?: string;
}

export function ListRow({
	leading,
	title,
	meta,
	trailing,
	showChevron = false,
	interactive,
	onPress,
	href,
	className,
	...props
}: ListRowProps) {
	const isInteractive = Boolean(interactive || onPress || href);

	const content = (
		<>
			{leading && (
				<span
					className="inline-flex size-10 shrink-0 items-center justify-center rounded-rs-full bg-[var(--rs-row-tile-bg)] text-[var(--rs-row-tile-fg)]"
					aria-hidden="true"
				>
					{leading}
				</span>
			)}
			<span className="min-w-0 flex-1">
				<span className="rs-text-headline block truncate text-[var(--rs-ink)]">
					{title}
				</span>
				{meta && (
					<span className="rs-text-subhead mt-0.5 block truncate text-[var(--rs-ink-muted)]">
						{meta}
					</span>
				)}
			</span>
			{trailing && (
				<span className="inline-flex shrink-0 items-center gap-2">
					{trailing}
				</span>
			)}
			{showChevron && (
				<CaretRight
					size={16}
					weight="bold"
					className="shrink-0 text-[var(--rs-ink-subtle)]"
					aria-hidden="true"
				/>
			)}
		</>
	);

	if (href) {
		return (
			<a
				href={href}
				className={cn(listRowVariants({ interactive: true }), className)}
				{...(props as React.AnchorHTMLAttributes<HTMLAnchorElement>)}
			>
				{content}
			</a>
		);
	}

	if (onPress) {
		return (
			<button
				type="button"
				onClick={onPress}
				className={cn(listRowVariants({ interactive: true }), className)}
				{...(props as React.ButtonHTMLAttributes<HTMLButtonElement>)}
			>
				{content}
			</button>
		);
	}

	return (
		<div
			className={cn(listRowVariants({ interactive: isInteractive }), className)}
			{...props}
		>
			{content}
		</div>
	);
}
