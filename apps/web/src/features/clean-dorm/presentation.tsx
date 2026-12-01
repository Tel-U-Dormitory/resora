import { CalendarDays, CircleCheck, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

const periodStatuses = {
	UPCOMING: {
		label: "Akan datang",
		icon: CalendarDays,
		color: "bg-[var(--info-tint)] text-info",
	},
	OPEN: {
		label: "Berlangsung",
		icon: CircleCheck,
		color: "bg-[var(--success-tint)] text-success",
	},
	ENDED: {
		label: "Berakhir",
		icon: Clock,
		color: "bg-surface-subtle text-muted-foreground",
	},
};

export function periodStatusLabel(status: keyof typeof periodStatuses) {
	return periodStatuses[status].label;
}

export function PeriodBadge({
	status,
}: {
	status: keyof typeof periodStatuses;
}) {
	const { label, icon: Icon, color } = periodStatuses[status];
	return (
		<span
			className={cn(
				"inline-flex w-fit items-center gap-1.5 rounded-full border border-border px-2.5 py-1 font-bold text-xs",
				color,
			)}
		>
			<Icon aria-hidden="true" className="size-3.5 shrink-0" />
			{label}
		</span>
	);
}

export function CleanDormLoading({ label }: { label: string }) {
	return (
		<div role="status" className="grid gap-3">
			<span className="sr-only">{label}</span>
			<Skeleton className="h-5 w-2/5 motion-reduce:animate-none" />
			<Skeleton className="h-16 w-full motion-reduce:animate-none" />
			<Skeleton className="h-16 w-full motion-reduce:animate-none" />
		</div>
	);
}

export function CleanDormError({
	message,
	busy,
	retry,
}: {
	message: string;
	busy?: boolean;
	retry?: () => void;
}) {
	return (
		<div className="space-y-3 rounded-xl border border-border bg-[var(--danger-tint)] p-4">
			<p role="alert" className="text-danger text-sm">
				{message}
			</p>
			{retry && (
				<Button variant="outline" loading={busy} onClick={retry}>
					Coba lagi
				</Button>
			)}
		</div>
	);
}
