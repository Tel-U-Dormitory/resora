"use client";

import { Input as InputPrimitive } from "@base-ui/react/input";
import { cn } from "@resora/ui/lib/utils";
import type * as React from "react";

function InputBase({
	className,
	type,
	...props
}: React.ComponentProps<"input">) {
	return (
		<InputPrimitive
			type={type}
			data-slot="input"
			className={cn(
				"h-11 w-full min-w-0 rounded-xl border border-input bg-surface px-3 py-2 text-body outline-none transition-colors file:inline-flex file:h-7 file:border-0 file:bg-transparent file:font-medium file:text-foreground file:text-sm placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30 disabled:pointer-events-none disabled:cursor-not-allowed disabled:bg-muted disabled:opacity-60 aria-invalid:border-destructive aria-invalid:ring-2 aria-invalid:ring-destructive/20 lg:h-9 lg:rounded-lg lg:py-1.5 dark:bg-input/30 dark:aria-invalid:border-destructive/50 dark:disabled:bg-input/80",
				className,
			)}
			{...props}
		/>
	);
}

export { InputBase };
