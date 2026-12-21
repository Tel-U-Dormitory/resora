import type * as React from "react";
import { cn } from "../lib/utils";

export interface AvatarProps extends React.HTMLAttributes<HTMLSpanElement> {
	/** Nama lengkap; dua inisial pertama ditampilkan. */
	name: string;
	size?: "sm" | "md";
}

function initials(name: string) {
	const parts = name
		.replace(/[^\p{L}\p{N}\s]/gu, " ")
		.trim()
		.split(/\s+/)
		.filter(Boolean);
	const pick = parts.length > 2 ? [parts[0], parts[parts.length - 1]] : parts;
	return pick
		.slice(0, 2)
		.map((p) => p?.[0]?.toUpperCase() ?? "")
		.join("");
}

/** Lingkaran inisial nama (dekoratif) untuk baris orang. */
export function Avatar({
	name,
	size = "md",
	className,
	...props
}: AvatarProps) {
	return (
		<span
			aria-hidden="true"
			className={cn(
				"rs-text-action inline-flex shrink-0 select-none items-center justify-center rounded-rs-full bg-[var(--rs-brand-tint)] text-[var(--rs-brand-ink)]",
				size === "md" ? "size-10" : "size-8",
				className,
			)}
			{...props}
		>
			{initials(name)}
		</span>
	);
}
