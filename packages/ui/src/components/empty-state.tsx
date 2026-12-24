"use client";

import { cn } from "@resora/ui/lib/utils";
import type * as React from "react";

export interface EmptyStateProps extends React.HTMLAttributes<HTMLDivElement> {
	illustration?: React.ReactNode;
	/** Ilustrasi SVG merek (`/assets/tile-*.svg`); menggantikan `illustration`. */
	art?: string;
	title: string;
	description: string;
	action?: React.ReactNode;
}

export function EmptyState({
	illustration,
	art,
	title,
	description,
	action,
	className,
	...props
}: EmptyStateProps) {
	return (
		<div
			className={cn(
				"flex flex-col items-center justify-center rounded-[var(--rs-card-radius)] bg-[var(--rs-card-bg)] px-6 py-10 text-center shadow-[var(--rs-card-shadow)] backdrop-blur-xl",
				className,
			)}
			{...props}
		>
			{art ? (
				<img
					src={art}
					alt=""
					aria-hidden="true"
					className="mb-3 h-28 w-auto object-contain"
				/>
			) : (
				illustration && (
					<div
						className="mb-4 flex size-24 items-center justify-center rounded-rs-xl bg-[var(--rs-brand-tint)] text-[var(--rs-brand-ink)]"
						aria-hidden="true"
					>
						{illustration}
					</div>
				)
			)}
			<h3 className="rs-text-card-title text-[var(--rs-ink)]">{title}</h3>
			<p className="rs-text-support mt-1.5 max-w-md text-[var(--rs-ink-muted)]">
				{description}
			</p>
			{action && <div className="mt-5">{action}</div>}
		</div>
	);
}
