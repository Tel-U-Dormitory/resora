"use client";

import { useFotoOrang } from "@resora/ui/components/foto-orang";
import { cn } from "@resora/ui/lib/utils";
import type * as React from "react";

export interface AvatarProps extends React.HTMLAttributes<HTMLElement> {
	/** Nama lengkap; dua inisial pertama ditampilkan. */
	name: string;
	/** Tanpa nilai: dicari menurut nama. `null`: tampilkan inisial. */
	foto?: string | null;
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

/** Foto profil atau inisial nama (dekoratif) untuk baris orang. Foto dicari menurut nama, kecuali diberi langsung lewat `foto` (null: tanpa foto). */
export function Avatar({
	name,
	foto,
	size = "md",
	className,
	...props
}: AvatarProps) {
	const kumpulan = useFotoOrang();
	const url = foto === undefined ? kumpulan[name] : foto;
	if (url)
		return (
			<img
				src={url}
				alt=""
				aria-hidden="true"
				className={cn(
					"k-foto-orang inline-flex shrink-0 select-none rounded-rs-full",
					size === "md" ? "size-10" : "size-8",
					className,
				)}
				{...props}
			/>
		);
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
