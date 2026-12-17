"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

// Base UI tab values cannot be an empty string; "" ("Semua") maps to a sentinel.
const EMPTY = "__empty__";
const toInternal = (value: string) => (value === "" ? EMPTY : value);
const fromInternal = (value: unknown) => (value === EMPTY ? "" : String(value));

export type ChipTabOption<T extends string> = {
	value: T;
	label: ReactNode;
	icon?: ReactNode;
	disabled?: boolean;
};

/**
 * The app's tab / single-choice switcher (shadcn tabs with a sliding highlight).
 * Controlled and synchronous: the highlight moves on click, never after data
 * arrives. Render the selected view's content outside this component.
 * `fullWidth` stretches the track on phones for 2-4 peer views; leave it off for
 * filter rows that may scroll sideways.
 */
export function ChipTabs<T extends string>({
	value,
	onValueChange,
	options,
	label,
	disabled,
	fullWidth,
	className,
}: {
	value: T;
	onValueChange: (value: T) => void;
	options: readonly ChipTabOption<T>[];
	label: string;
	disabled?: boolean;
	fullWidth?: boolean;
	className?: string;
}) {
	return (
		<Tabs
			value={toInternal(value)}
			onValueChange={(next) => onValueChange(fromInternal(next) as T)}
			className={className}
		>
			<TabsList
				aria-label={label}
				className={cn(fullWidth && "w-full min-[1200px]:w-fit")}
			>
				{options.map((option) => (
					<TabsTrigger
						key={option.value || EMPTY}
						value={toInternal(option.value)}
						disabled={disabled || option.disabled}
					>
						{option.icon}
						{option.label}
					</TabsTrigger>
				))}
			</TabsList>
		</Tabs>
	);
}

/** Same look for links between sibling routes; `current` is the active href. */
export function NavTabs({
	current,
	items,
	label,
	className,
}: {
	current: string | undefined;
	items: readonly { href: string; label: ReactNode }[];
	label: string;
	className?: string;
}) {
	return (
		<Tabs value={current ?? ""} className={className}>
			<TabsList aria-label={label}>
				{items.map((item) => (
					<TabsTrigger
						key={item.href}
						value={item.href}
						nativeButton={false}
						render={<Link href={item.href as never} />}
					>
						{item.label}
					</TabsTrigger>
				))}
			</TabsList>
		</Tabs>
	);
}
