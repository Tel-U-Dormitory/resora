"use client";

import type * as React from "react";
import { cn } from "../lib/utils";
import { ActionMenu, type ActionMenuItem } from "./action-menu";

export interface PageHeaderProps
	extends Omit<React.HTMLAttributes<HTMLElement>, "title"> {
	title: string;
	/** Satu kalimat pengantar. Kosongkan bila judul sudah cukup jelas. */
	description?: string;
	/** Satu aksi utama (biasanya `Button variant="primary"`). Di HP selebar layar. */
	action?: React.ReactNode;
	/** Aksi sekunder & tautan ke subhalaman. Tampil sebagai menu ⋯ di samping judul. */
	menu?: readonly ActionMenuItem[];
	menuLabel?: string;
}

/**
 * Kepala halaman ala judul besar iOS: judul + titik aksen, menu ⋯ sejajar judul,
 * pengantar opsional, lalu satu aksi utama. Aksi lain masuk menu ⋯, bukan deretan tombol.
 */
export function PageHeader({
	title,
	description,
	action,
	menu,
	menuLabel = "Aksi lain",
	className,
	...props
}: PageHeaderProps) {
	const hasMenu = Boolean(menu && menu.length > 0);
	return (
		<header
			className={cn(
				"flex flex-col gap-3 md:flex-row md:items-end md:justify-between print:hidden",
				className,
			)}
			{...props}
		>
			<div className="min-w-0 flex-1">
				<div className="flex items-start justify-between gap-2">
					<h1 className="rs-text-page-title min-w-0 text-[var(--rs-ink)]">
						{title}
						<span className="rs-heading-dot" aria-hidden="true">
							.
						</span>
					</h1>
					{hasMenu && (
						<ActionMenu
							items={menu ?? []}
							label={menuLabel}
							className="mt-0.5 md:hidden"
						/>
					)}
				</div>
				{description && (
					<p className="rs-text-support mt-1 max-w-2xl text-[var(--rs-ink-muted)]">
						{description}
					</p>
				)}
			</div>
			{(action || hasMenu) && (
				<div className="flex items-center gap-2 max-md:[&>*:first-child]:w-full">
					{action}
					{hasMenu && (
						<ActionMenu
							items={menu ?? []}
							label={menuLabel}
							className="hidden md:inline-flex"
						/>
					)}
				</div>
			)}
		</header>
	);
}
