import { cn } from "@resora/ui/lib/utils";
import type * as React from "react";

export interface EmptyStateProps extends React.HTMLAttributes<HTMLDivElement> {
	illustration?: React.ReactNode;
	title: string;
	description: string;
	action?: React.ReactNode;
}

export function EmptyState({
	illustration,
	title,
	description,
	action,
	className,
	...props
}: EmptyStateProps) {
	return (
		<div
			className={cn(
				"flex flex-col items-center justify-center rounded-[var(--rs-card-radius)] border border-[var(--rs-card-border)] bg-[var(--rs-card-bg)] px-6 py-10 text-center",
				className,
			)}
			{...props}
		>
			{illustration && (
				<div
					className="mb-4 flex size-24 items-center justify-center rounded-rs-xl bg-[var(--rs-brand-tint)] text-[var(--rs-brand-ink)]"
					aria-hidden="true"
				>
					{illustration}
				</div>
			)}
			<h3 className="rs-text-title-3 text-[var(--rs-ink)]">{title}</h3>
			<p className="rs-text-callout mt-1.5 max-w-md text-[var(--rs-ink-muted)]">
				{description}
			</p>
			{action && <div className="mt-5">{action}</div>}
		</div>
	);
}
