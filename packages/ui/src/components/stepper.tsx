"use client";

import { Check } from "@phosphor-icons/react";
import { cn } from "@resora/ui/lib/utils";
import { cva, type VariantProps } from "class-variance-authority";

export type StepStatus = NonNullable<
	VariantProps<typeof stepCircleVariants>["status"]
>;

export interface StepItem {
	id: string;
	label: string;
	description?: string;
	status: StepStatus;
}

export interface StepperProps {
	steps: readonly StepItem[];
	orientation?: "horizontal" | "vertical";
	/** Dipanggil saat pengguna mengklik langkah selesai untuk kembali ke langkah tersebut. */
	onStepSelect?: (stepId: string) => void;
	ariaLabel?: string;
	className?: string;
}

const stepCircleVariants = cva(
	"rs-text-action rs-tabular inline-flex size-8 shrink-0 items-center justify-center rounded-rs-full transition-colors duration-[var(--rs-dur-fast)] ease-[var(--rs-ease-standard)]",
	{
		variants: {
			status: {
				idle: "bg-[var(--rs-stepper-idle-bg)] text-[var(--rs-stepper-idle-fg)]",
				active:
					"bg-[var(--rs-stepper-active-bg)] text-[var(--rs-stepper-active-fg)]",
				done: "bg-[var(--rs-stepper-done-bg)] text-[var(--rs-stepper-done-fg)]",
			},
		},
		defaultVariants: {
			status: "idle",
		},
	},
);

export function Stepper({
	steps,
	orientation = "horizontal",
	onStepSelect,
	ariaLabel = "Tahapan",
	className,
}: StepperProps) {
	return (
		<ol
			aria-label={ariaLabel}
			className={cn(
				"m-0 list-none p-0",
				orientation === "vertical"
					? "flex flex-col gap-4"
					: "grid grid-cols-2 gap-3 sm:flex sm:flex-row sm:items-center",
				className,
			)}
		>
			{steps.map((step, index) => {
				const clickable = Boolean(onStepSelect && step.status === "done");
				const body = (
					<>
						<span className={stepCircleVariants({ status: step.status })}>
							{step.status === "done" ? (
								<Check size={16} weight="bold" aria-hidden="true" />
							) : (
								index + 1
							)}
						</span>
						<span className="min-w-0">
							<span
								className={cn(
									"rs-text-item block",
									step.status === "active"
										? "text-[var(--rs-ink)]"
										: clickable
											? "text-[var(--rs-ink-muted)] group-hover:text-[var(--rs-ink)]"
											: "text-[var(--rs-ink-muted)]",
								)}
							>
								{step.label}
							</span>
							{step.description && (
								<span className="rs-text-meta block text-[var(--rs-ink-subtle)]">
									{step.description}
								</span>
							)}
						</span>
					</>
				);
				return (
					<li
						key={step.id}
						aria-current={step.status === "active" ? "step" : undefined}
						className={cn(
							"flex items-center gap-2.5",
							orientation === "horizontal" &&
								index < steps.length - 1 &&
								"flex-1",
						)}
					>
						{clickable ? (
							<button
								type="button"
								onClick={() => onStepSelect?.(step.id)}
								className="group -m-1 inline-flex min-h-11 cursor-pointer items-center gap-2.5 rounded-rs-md p-1 text-left transition-[opacity,transform] duration-[var(--rs-dur-press)] hover:opacity-90 active:scale-[0.98]"
							>
								{body}
							</button>
						) : (
							<div className="inline-flex items-center gap-2.5">{body}</div>
						)}
						{orientation === "horizontal" && index < steps.length - 1 && (
							<span
								aria-hidden="true"
								className="hidden h-px flex-1 bg-[var(--rs-stepper-line)] sm:block"
							/>
						)}
					</li>
				);
			})}
		</ol>
	);
}
