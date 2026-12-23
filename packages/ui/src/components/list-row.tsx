"use client";

import { CaretRight } from "@phosphor-icons/react";
import { cn } from "@resora/ui/lib/utils";
import { cva, type VariantProps } from "class-variance-authority";
import type * as React from "react";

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

export const listRowVariants = cva(
	[
		"k-baris flex w-full items-center gap-3 px-3 py-3 text-left",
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
					className="k-baris-ikon inline-flex size-10 shrink-0 items-center justify-center rounded-rs-md bg-[var(--rs-row-tile-bg)] text-[var(--rs-row-tile-fg)]"
					aria-hidden="true"
				>
					{leading}
				</span>
			)}
			<span className="min-w-0 flex-1">
				<span className="rs-text-item block truncate text-[var(--rs-ink)]">
					{title}
				</span>
				{meta && (
					<span className="rs-text-meta mt-0.5 block truncate text-[var(--rs-ink-muted)]">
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
				{...props}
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
				{...props}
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
