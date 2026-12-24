"use client";

import { cn } from "@resora/ui/lib/utils";
import { cva, type VariantProps } from "class-variance-authority";
import type * as React from "react";

export interface SkeletonProps
	extends React.HTMLAttributes<HTMLSpanElement>,
		VariantProps<typeof skeletonVariants> {}

export const skeletonVariants = cva("rs-skeleton block", {
	variants: {
		shape: {
			line: "h-4 w-full rounded-rs-xs",
			circle: "size-10 shrink-0 rounded-rs-full",
			pill: "h-7 w-20 rounded-rs-full",
			card: "h-28 w-full rounded-rs-xl",
		},
	},
	defaultVariants: {
		shape: "line",
	},
});

export function Skeleton({ shape, className, ...props }: SkeletonProps) {
	return (
		<span
			aria-hidden="true"
			className={cn(skeletonVariants({ shape }), className)}
			{...props}
		/>
	);
}

export function SkeletonRow({ className }: { className?: string }) {
	return (
		<div
			aria-hidden="true"
			className={cn(
				"flex min-h-16 items-center gap-3 border-[var(--rs-line)] border-b px-3 py-3 last:border-b-0",
				className,
			)}
		>
			<Skeleton shape="circle" />
			<div className="flex flex-1 flex-col gap-2">
				<Skeleton shape="line" className="w-3/5" />
				<Skeleton shape="line" className="h-3 w-2/5" />
			</div>
			<Skeleton shape="pill" />
		</div>
	);
}
