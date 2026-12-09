import { Button as ShadcnButton } from "@resora/ui/components/button";
import type * as React from "react";
import { cn } from "@/lib/utils";
import { Spinner } from "./spinner";

/**
 * Button — primitive aksi utama RESORA.
 *
 * @example
 * <Button>Daftar Sekarang</Button>
 * <Button variant="outline" size="sm" leftIcon={<Add size={16} />}>Tambah</Button>
 * <Button variant="danger" loading>Menghapus...</Button>
 */
const variants = {
	primary:
		"bg-primary text-primary-foreground hover:bg-primary-hover hover:text-primary-foreground",
	tonal:
		"bg-primary-tint text-primary-text hover:bg-[color-mix(in_srgb,var(--primary)_22%,var(--surface))] hover:text-primary-text",
	secondary:
		"bg-secondary text-secondary-foreground hover:bg-secondary/90 hover:text-secondary-foreground",
	outline:
		"border border-border-control bg-surface text-foreground hover:bg-surface-subtle hover:text-foreground dark:bg-surface dark:hover:bg-surface-subtle",
	ghost:
		"text-foreground hover:bg-surface-subtle hover:text-foreground dark:hover:bg-surface-subtle",
	dark: "bg-ink text-ink-foreground hover:bg-ink/90 hover:text-ink-foreground",
	danger: "bg-danger-fill text-white hover:bg-danger-fill/90 hover:text-white",
	link: "text-primary-text underline-offset-4 hover:underline hover:text-primary-text px-0 h-auto",
} as const;

/* Heights 32/40/48 (DS v2 §2); radius comes from the pill token. */
const sizes = {
	sm: "h-8 px-3.5 text-label gap-1.5",
	md: "h-10 px-5 text-action gap-2",
	lg: "h-12 px-6 text-action gap-2",
	icon: "size-10",
	"icon-sm": "size-8",
} as const;

const FILLED = new Set<string>([
	"primary",
	"tonal",
	"secondary",
	"dark",
	"danger",
]);

export type ButtonVariant = keyof typeof variants;
export type ButtonSize = keyof typeof sizes;

export interface ButtonProps
	extends React.ButtonHTMLAttributes<HTMLButtonElement> {
	variant?: ButtonVariant;
	size?: ButtonSize;
	loading?: boolean;
	leftIcon?: React.ReactNode;
	rightIcon?: React.ReactNode;
	fullWidth?: boolean;
}

export function Button({
	variant = "primary",
	size = "md",
	loading = false,
	leftIcon,
	rightIcon,
	fullWidth,
	className,
	children,
	disabled,
	type = "button",
	...props
}: ButtonProps) {
	const isIconOnly = size === "icon" || size === "icon-sm";

	return (
		<ShadcnButton
			data-resora-button=""
			data-variant={variant}
			variant={
				variant === "primary" ||
				variant === "dark" ||
				variant === "danger" ||
				variant === "tonal"
					? "default"
					: variant
			}
			size={size === "md" ? "default" : size}
			type={type}
			disabled={disabled || loading}
			aria-busy={loading || undefined}
			className={cn(
				"focus-ring inline-flex shrink-0 items-center justify-center whitespace-nowrap font-semibold transition-colors duration-150 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50",
				variants[variant],
				// A disabled filled button turns neutral grey so it never reads as
				// tappable; loading keeps its colour (spinner shows the progress).
				disabled &&
					!loading &&
					FILLED.has(variant) &&
					"bg-[var(--border)] text-text-secondary hover:bg-[var(--border)] hover:text-text-secondary disabled:opacity-100",
				sizes[size],
				fullWidth && "w-full",
				className,
			)}
			{...props}
		>
			{isIconOnly ? (
				loading ? (
					<Spinner />
				) : (
					children
				)
			) : (
				<>
					{loading ? <Spinner /> : leftIcon}
					{children}
					{!loading && rightIcon}
				</>
			)}
		</ShadcnButton>
	);
}
