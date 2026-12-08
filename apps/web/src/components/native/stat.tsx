import type { ReactNode } from "react";
import type { Tone } from "./list";

/**
 * Pastel statistic card (DS v2 "Statistik"): round tone icon, metric value,
 * label and an optional hint. Use in a `n-stat-grid`.
 */
export function StatCard({
	tone = "primary",
	icon,
	label,
	value,
	unit,
	hint,
}: {
	tone?: Exclude<Tone, "neutral">;
	icon: ReactNode;
	label: string;
	value: ReactNode;
	unit?: ReactNode;
	hint?: ReactNode;
}) {
	return (
		<div className="n-stat" data-tone={tone}>
			<span className="n-stat-icon" aria-hidden="true">
				{icon}
			</span>
			<p className="n-stat-value">
				<span>{value}</span>
				{unit && <span className="n-stat-unit">{unit}</span>}
			</p>
			<p className="n-stat-label">{label}</p>
			{hint && <div className="n-stat-hint">{hint}</div>}
		</div>
	);
}
