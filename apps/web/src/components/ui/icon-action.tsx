"use client";

import {
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from "@resora/ui/components/tooltip";
import Link from "next/link";
import {
	type ComponentProps,
	type ComponentType,
	isValidElement,
	type ReactNode,
} from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type IconActionTone = "default" | "danger" | "success" | "primary";
type IconActionSize = "sm" | "md";

const toneClasses: Record<IconActionTone, string> = {
	default:
		"text-muted-foreground hover:bg-surface-subtle hover:text-foreground",
	danger:
		"text-muted-foreground hover:bg-[var(--danger-tint)] hover:text-danger",
	success:
		"text-muted-foreground hover:bg-[var(--success-tint)] hover:text-success",
	primary: "text-link hover:bg-surface-subtle hover:text-foreground",
};

const linkSizeClasses: Record<IconActionSize, string> = {
	sm: "size-8 rounded-lg",
	md: "size-9 rounded-lg",
};

type IconComponent = ComponentType<{
	size?: number;
	"aria-hidden"?: boolean | "true" | "false";
}>;

/**
 * IconAction — compact enterprise icon-only button/link with an accessible
 * tooltip and optional disabled explanation.
 */
export function IconAction({
	label,
	tooltip,
	icon,
	onClick,
	disabled = false,
	disabledReason,
	loading = false,
	tone = "default",
	size = "md",
	className,
	href,
}: {
	label: string;
	tooltip?: string;
	icon: ReactNode | IconComponent;
	onClick?: () => void;
	disabled?: boolean;
	disabledReason?: string;
	loading?: boolean;
	tone?: IconActionTone;
	size?: IconActionSize;
	className?: string;
	href?: ComponentProps<typeof Link>["href"] | string;
}) {
	const isInert = disabled || loading;
	const tooltipText =
		isInert && disabledReason ? disabledReason : (tooltip ?? label);
	const renderedIcon = (() => {
		if (isValidElement(icon)) return icon;
		if (
			typeof icon === "function" ||
			(typeof icon === "object" && icon !== null && !Array.isArray(icon))
		) {
			const Icon = icon as IconComponent;
			return <Icon size={size === "sm" ? 15 : 16} aria-hidden="true" />;
		}
		return icon;
	})();

	if (href && !isInert) {
		return (
			<Tooltip>
				<TooltipTrigger
					render={
						<Link
							href={href as ComponentProps<typeof Link>["href"]}
							aria-label={label}
							data-resora-icon-action=""
							className={cn(
								"focus-ring inline-flex shrink-0 items-center justify-center transition-colors",
								linkSizeClasses[size],
								toneClasses[tone],
								className,
							)}
						/>
					}
				>
					{renderedIcon}
				</TooltipTrigger>
				<TooltipContent>{tooltipText}</TooltipContent>
			</Tooltip>
		);
	}

	const keepTooltipEnabled = Boolean(disabled && disabledReason && !loading);

	return (
		<Tooltip>
			<TooltipTrigger
				render={
					<Button
						type="button"
						variant="ghost"
						size={size === "sm" ? "icon-sm" : "icon"}
						data-resora-icon-action=""
						aria-label={label}
						aria-disabled={keepTooltipEnabled ? "true" : undefined}
						disabled={keepTooltipEnabled ? undefined : disabled}
						loading={loading}
						onClick={() => {
							if (isInert) return;
							onClick?.();
						}}
						className={cn(
							"resora-account-action",
							keepTooltipEnabled
								? "cursor-not-allowed text-muted-foreground/50 hover:bg-transparent hover:text-muted-foreground/50"
								: toneClasses[tone],
							className,
						)}
					/>
				}
			>
				{renderedIcon}
			</TooltipTrigger>
			<TooltipContent>{tooltipText}</TooltipContent>
		</Tooltip>
	);
}
