"use client";

import type { ApexOptions } from "apexcharts";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";

// ApexCharts touches `window`; load it only in the browser and only on pages
// that render a chart. Pinned to the MIT-licensed 4.7.0 release.
const ReactApexChart = dynamic(() => import("react-apexcharts"), {
	ssr: false,
	loading: () => <div className="resora-chart-placeholder" />,
});

const tokenNames = [
	"--chart-1",
	"--chart-2",
	"--chart-3",
	"--chart-4",
	"--chart-5",
	"--chart-other",
	"--success-fill",
	"--warning-fill",
	"--danger-fill",
	"--chart-track",
	"--chart-grid",
	"--text-secondary",
	"--heading",
	"--surface",
	"--workspace-font",
] as const;
export type ChartTokens = Record<(typeof tokenNames)[number], string>;

function readTokens(): ChartTokens {
	const style = getComputedStyle(document.documentElement);
	return Object.fromEntries(
		tokenNames.map((name) => [name, style.getPropertyValue(name).trim()]),
	) as ChartTokens;
}

// Re-read the design tokens whenever the theme class on <html> changes.
export function useChartTokens(): ChartTokens | null {
	const [tokens, setTokens] = useState<ChartTokens | null>(null);
	useEffect(() => {
		setTokens(readTokens());
		// Wait a frame so the new theme's custom properties have been applied.
		const observer = new MutationObserver(() =>
			requestAnimationFrame(() => setTokens(readTokens())),
		);
		observer.observe(document.documentElement, {
			attributes: true,
			attributeFilter: ["class"],
		});
		return () => observer.disconnect();
	}, []);
	return tokens;
}

export function baseOptions(tokens: ChartTokens): ApexOptions {
	const reduced =
		typeof window !== "undefined" &&
		window.matchMedia("(prefers-reduced-motion: reduce)").matches;
	return {
		chart: {
			fontFamily: "inherit",
			foreColor: tokens["--text-secondary"],
			toolbar: { show: false },
			zoom: { enabled: false },
			animations: { enabled: !reduced, speed: 600 },
			parentHeightOffset: 0,
		},
		grid: {
			borderColor: tokens["--chart-grid"],
			strokeDashArray: 4,
			padding: { left: 4, right: 4 },
		},
		dataLabels: { enabled: false },
		legend: { show: false },
		tooltip: { theme: "dark", fillSeriesColor: false },
		states: { active: { filter: { type: "none" } } },
	};
}

export function ApexChart({
	type,
	series,
	options,
	height,
	label,
	themeKey,
}: {
	type: "bar" | "donut" | "radialBar" | "area" | "line";
	series: ApexOptions["series"];
	options: ApexOptions;
	height: number;
	label: string;
	/** Remounts the chart when the theme changes so every label recolors. */
	themeKey?: string;
}) {
	return (
		<div className="resora-apex" role="img" aria-label={label}>
			<ReactApexChart
				key={themeKey}
				type={type}
				series={series}
				options={options}
				height={height}
				width="100%"
			/>
		</div>
	);
}
