"use client";

import { Button as BaseButton } from "@base-ui/react/button";
import { Check, CircleNotch } from "@phosphor-icons/react";
import { cn } from "@resora/ui/lib/utils";
import { cva, type VariantProps } from "class-variance-authority";
import type * as React from "react";

export const buttonVariants = cva(
	[
		"relative inline-flex select-none items-center justify-center gap-2",
		"rounded-rs-full transition-[background-color,color,border-color,box-shadow,transform]",
		"duration-[var(--rs-dur-press)] ease-[var(--rs-ease-standard)]",
		"active:scale-[0.97] disabled:pointer-events-none disabled:opacity-45",
		"aria-disabled:pointer-events-none aria-disabled:opacity-45",
		"cursor-pointer whitespace-nowrap",
	],
	{
		variants: {
			variant: {
				primary: [
					"bg-[var(--rs-btn-primary-bg)] text-[var(--rs-btn-primary-fg)] shadow-[var(--rs-glass-highlight),var(--rs-shadow-logo)]",
					"hover:-translate-y-px hover:bg-[var(--rs-btn-primary-hover)]",
				],
				secondary: [
					"bg-[var(--rs-btn-secondary-bg)] text-[var(--rs-btn-secondary-fg)] shadow-[var(--rs-shadow-ctl)] backdrop-blur-xl backdrop-saturate-150",
					"hover:bg-[var(--rs-surface)]",
				],
				tonal: [
					"bg-[var(--rs-btn-tonal-bg)] text-[var(--rs-btn-tonal-fg)] shadow-[var(--rs-shadow-ctl)] backdrop-blur-xl",
					"hover:bg-[var(--rs-btn-tonal-hover)]",
				],
				ghost: [
					"bg-transparent text-[var(--rs-btn-ghost-fg)]",
					"hover:bg-[var(--rs-btn-ghost-hover)]",
				],
				danger: [
					"bg-[var(--rs-glass-bg-thick)] text-[var(--rs-btn-danger-fg)] shadow-[var(--rs-shadow-ctl)] backdrop-blur-xl backdrop-saturate-150",
					"hover:bg-[var(--rs-surface)]",
				],
				icon: [
					"size-11 min-h-11 min-w-11 p-0",
					"bg-[var(--rs-glass-bg-thick)] text-[var(--rs-ink)] shadow-[var(--rs-shadow-ctl)] backdrop-blur-xl backdrop-saturate-150",
					"hover:bg-[var(--rs-surface)]",
				],
			},
			size: {
				sm: [
					"rs-text-action h-9 px-3.5",
					/* 44x44px accessible hit area for sm buttons (05 §3 & 11 F-2) */
					"before:absolute before:inset-x-0 before:-inset-y-1 before:content-['']",
				],
				md: "rs-text-button h-11.5 min-h-11 px-5.5",
				lg: "rs-text-title h-13 min-h-13 px-6",
			},
			block: {
				true: "w-full",
				false: "",
			},
		},
		defaultVariants: {
			variant: "primary",
			size: "md",
			block: false,
		},
	},
);

export interface ButtonProps
	extends Omit<React.ComponentPropsWithoutRef<typeof BaseButton>, "className">,
		VariantProps<typeof buttonVariants> {
	className?: string;
	leadingIcon?: React.ReactNode;
	trailingIcon?: React.ReactNode;
	loading?: boolean;
	loadingLabel?: string;
	success?: boolean;
	successLabel?: string;
}

export function Button({
	className,
	variant,
	size,
	block,
	leadingIcon,
	trailingIcon,
	loading = false,
	loadingLabel,
	success = false,
	successLabel,
	disabled,
	children,
	...props
}: ButtonProps) {
	const isIconOnly = variant === "icon";
	const isDisabled = Boolean(disabled || loading);

	return (
		<BaseButton
			className={cn(
				buttonVariants({
					variant,
					size: isIconOnly ? undefined : size,
					block,
				}),
				className,
			)}
			disabled={isDisabled}
			aria-busy={loading || undefined}
			{...props}
		>
			{loading ? (
				<CircleNotch
					size={16}
					weight="bold"
					className="shrink-0 animate-spin"
					aria-hidden="true"
				/>
			) : success ? (
				<Check
					size={16}
					weight="bold"
					className="shrink-0"
					aria-hidden="true"
				/>
			) : (
				leadingIcon && (
					<span
						className="inline-flex shrink-0 items-center"
						aria-hidden="true"
					>
						{leadingIcon}
					</span>
				)
			)}
			{!isIconOnly && (
				<span>
					{loading && loadingLabel
						? loadingLabel
						: success && successLabel
							? successLabel
							: children}
				</span>
			)}
			{isIconOnly && !loading && !success ? children : null}
			{!isIconOnly && !loading && !success && trailingIcon && (
				<span className="inline-flex shrink-0 items-center" aria-hidden="true">
					{trailingIcon}
				</span>
			)}
		</BaseButton>
	);
}
