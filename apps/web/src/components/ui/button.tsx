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
		"bg-primary text-primary-foreground shadow-2xs hover:bg-primary-hover hover:text-primary-foreground",
	secondary: "bg-secondary text-secondary-foreground hover:opacity-90",
	outline:
		"border border-border bg-surface text-foreground shadow-2xs hover:border-border-control hover:bg-surface-subtle",
	ghost: "text-foreground hover:bg-surface-subtle",
	dark: "bg-ink text-ink-foreground shadow-sm hover:bg-slate-800",
	danger: "bg-danger text-white shadow-2xs hover:bg-red-700 hover:text-white",
	link: "text-primary underline-offset-4 hover:underline px-0 h-auto",
} as const;

const sizes = {
	sm: "h-8 px-2.5 text-xs gap-1.5 rounded-lg",
	md: "h-9 px-3.5 text-sm gap-2 rounded-lg",
	lg: "h-11 px-5 text-sm gap-2 rounded-xl",
	icon: "size-9 rounded-lg",
	"icon-sm": "size-8 rounded-lg",
} as const;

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
	return (
		<ShadcnButton
			data-resora-button=""
			variant={
				variant === "primary" || variant === "dark" || variant === "danger"
					? "default"
					: variant
			}
			size={size === "md" ? "default" : size}
			type={type}
			disabled={disabled || loading}
			aria-busy={loading || undefined}
			className={cn(
				"focus-ring inline-flex shrink-0 items-center justify-center whitespace-nowrap font-semibold transition-all duration-200 disabled:pointer-events-none disabled:opacity-50",
				variants[variant],
				sizes[size],
				fullWidth && "w-full",
				className,
			)}
			{...props}
		>
			{loading ? <Spinner /> : leftIcon}
			{children}
			{!loading && rightIcon}
		</ShadcnButton>
	);
}
