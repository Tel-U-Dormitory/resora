"use client";

import { ChartNoAxesColumn } from "lucide-react";
import {
	ApexChart,
	baseOptions,
	type ChartTokens,
	useChartTokens,
} from "./apex-chart";

/*
 * MaterialM-style chart building blocks on ApexCharts 4.7.0. They only draw
 * numbers a source module already returns; never derive new KPIs here.
 * Every chart ships a visible text legend or labels, so identity and value
 * never rely on colour alone (several fill tokens are below 3:1 on white).
 */

export type ChartToken = keyof ChartTokens;
export type ChartSegment = { name: string; value: number; token: ChartToken };

const numberFormat = new Intl.NumberFormat("id-ID", {
	maximumFractionDigits: 2,
});
export const formatChartNumber = (value: number) => numberFormat.format(value);

const percentOf = (value: number, total: number) =>
	total > 0 ? Math.round((value / total) * 1000) / 10 : 0;

export function ChartEmpty({ message }: { message: string }) {
	return (
		<div className="resora-chart-empty">
			<ChartNoAxesColumn size={20} aria-hidden="true" />
			<p>{message}</p>
		</div>
	);
}

/** Legend with the value (and share) of every segment, always as text. */
export function ChartLegend({
	segments,
	showPercent = false,
}: {
	segments: ChartSegment[];
	showPercent?: boolean;
}) {
	const total = segments.reduce((sum, s) => sum + s.value, 0);
	return (
		<ul className="resora-mm-legend">
			{segments.map((segment) => (
				<li key={segment.name}>
					<span
						aria-hidden="true"
						style={{ background: `var(${segment.token})` }}
					/>
					{segment.name} ·{" "}
					<strong className="tabular-nums">
						{formatChartNumber(segment.value)}
					</strong>
					{showPercent && (
						<small className="text-muted-foreground tabular-nums">
							({formatChartNumber(percentOf(segment.value, total))}%)
						</small>
					)}
				</li>
			))}
		</ul>
	);
}

/** Half donut with the headline number in the middle (MaterialM "Sales"). */
export function SemiDonut({
	segments,
	total,
	label,
}: {
	segments: ChartSegment[];
	total: number;
	label: string;
}) {
	const tokens = useChartTokens();
	if (!tokens) return <div className="resora-chart-placeholder" />;
	const base = baseOptions(tokens);
	return (
		<div className="resora-mm-semidonut">
			<ApexChart
				themeKey={tokens["--heading"]}
				type="donut"
				height={240}
				label={segments.map((s) => `${s.name} ${s.value}`).join(", ")}
				series={segments.map((s) => s.value)}
				options={{
					...base,
					labels: segments.map((s) => s.name),
					colors: segments.map((s) => tokens[s.token]),
					stroke: { width: 3, colors: [tokens["--surface"]] },
					plotOptions: {
						pie: {
							startAngle: -90,
							endAngle: 90,
							offsetY: 10,
							donut: { size: "80%" },
						},
					},
					grid: { padding: { bottom: -90 } },
				}}
			/>
			<div className="resora-mm-semidonut-center">
				<strong>{total}</strong>
				<span>{label}</span>
			</div>
		</div>
	);
}

/** Full donut with a centred total; pair it with `ChartLegend`. */
export function DonutChart({
	segments,
	centerValue,
	centerLabel,
	height = 240,
}: {
	segments: ChartSegment[];
	centerValue: string;
	centerLabel: string;
	height?: number;
}) {
	const tokens = useChartTokens();
	if (!tokens) return <div className="resora-chart-placeholder" />;
	const base = baseOptions(tokens);
	return (
		<ApexChart
			themeKey={tokens["--heading"]}
			type="donut"
			height={height}
			label={`${centerLabel} ${centerValue}. ${segments
				.map((s) => `${s.name} ${formatChartNumber(s.value)}`)
				.join(", ")}`}
			series={segments.map((s) => s.value)}
			options={{
				...base,
				labels: segments.map((s) => s.name),
				colors: segments.map((s) => tokens[s.token]),
				stroke: { width: 2, colors: [tokens["--surface"]] },
				plotOptions: {
					pie: {
						donut: {
							size: "74%",
							labels: {
								show: true,
								name: {
									show: true,
									offsetY: 20,
									color: tokens["--text-secondary"],
									fontSize: "13px",
								},
								value: {
									show: true,
									offsetY: -16,
									color: tokens["--heading"],
									fontSize: "24px",
									fontWeight: 600,
								},
								total: {
									show: true,
									showAlways: true,
									label: centerLabel,
									color: tokens["--text-secondary"],
									fontSize: "13px",
									formatter: () => centerValue,
								},
							},
						},
					},
				},
				tooltip: {
					...base.tooltip,
					y: { formatter: (value) => formatChartNumber(value) },
				},
			}}
		/>
	);
}

/** Single-value ring (MaterialM radial bar). */
export function RadialProgress({
	percent,
	label,
	token = "--chart-1",
	height = 260,
}: {
	percent: number;
	label: string;
	token?: ChartToken;
	height?: number;
}) {
	const tokens = useChartTokens();
	if (!tokens) return <div className="resora-chart-placeholder" />;
	const base = baseOptions(tokens);
	return (
		<ApexChart
			themeKey={tokens["--heading"]}
			type="radialBar"
			height={height}
			label={`${label} ${formatChartNumber(percent)}%`}
			series={[Math.round(percent * 10) / 10]}
			options={{
				...base,
				colors: [tokens[token]],
				labels: [label],
				plotOptions: {
					radialBar: {
						hollow: { size: "62%" },
						track: { background: tokens["--chart-track"] },
						dataLabels: {
							name: { color: tokens["--text-secondary"], fontSize: "13px" },
							value: {
								color: tokens["--heading"],
								fontSize: "26px",
								fontWeight: 600,
								formatter: (value) => `${formatChartNumber(value)}%`,
							},
						},
					},
				},
				stroke: { lineCap: "round" },
			}}
		/>
	);
}

/**
 * Single-series bar chart. `horizontal` suits long category names (e.g.
 * departments); columns suit ordered buckets. One hue: the title names it.
 */
export function BarChart({
	categories,
	values,
	seriesName,
	label,
	horizontal = false,
	token = "--chart-1",
	height,
	valueSuffix = "",
	showValues = false,
}: {
	categories: string[];
	values: number[];
	seriesName: string;
	label: string;
	horizontal?: boolean;
	token?: ChartToken;
	height?: number;
	valueSuffix?: string;
	/** Direct value labels at the bar end (use for ≤ ~10 bars). */
	showValues?: boolean;
}) {
	const tokens = useChartTokens();
	if (!tokens) return <div className="resora-chart-placeholder" />;
	const base = baseOptions(tokens);
	const format = (value: number) => `${formatChartNumber(value)}${valueSuffix}`;
	// Horizontal bars carry their value in the category label ("HCO · 104");
	// ApexCharts draws end-of-bar labels inside the bar, where they collide.
	const inlineValues = horizontal && showValues;
	const axisCategories = inlineValues
		? categories.map((name, index) => `${name} · ${format(values[index] ?? 0)}`)
		: categories;
	return (
		<ApexChart
			themeKey={tokens["--heading"]}
			type="bar"
			height={height ?? (horizontal ? 44 + categories.length * 36 : 280)}
			label={`${label}: ${categories
				.map((name, index) => `${name} ${format(values[index] ?? 0)}`)
				.join(", ")}`}
			series={[{ name: seriesName, data: values }]}
			options={{
				...base,
				colors: [tokens[token]],
				plotOptions: {
					bar: {
						horizontal,
						columnWidth: "40%",
						barHeight: "56%",
						borderRadius: 4,
						borderRadiusApplication: "end",
						dataLabels: { position: "top" },
					},
				},
				dataLabels: {
					enabled: showValues && !horizontal,
					formatter: (value) => format(Number(value)),
					offsetY: -20,
					style: {
						fontSize: "12px",
						fontWeight: 600,
						colors: [tokens["--heading"]],
					},
				},
				grid: {
					...base.grid,
					xaxis: { lines: { show: horizontal && !showValues } },
					yaxis: { lines: { show: !horizontal } },
					padding: { left: 4, right: 8 },
				},
				xaxis: {
					categories: axisCategories,
					axisBorder: { show: false },
					axisTicks: { show: false },
					labels: horizontal
						? {
								show: !inlineValues,
								formatter: (value) => formatChartNumber(Number(value)),
							}
						: { hideOverlappingLabels: false, trim: false },
				},
				yaxis: {
					...(horizontal ? {} : { min: 0, forceNiceScale: true }),
					labels: horizontal
						? {
								maxWidth: 160,
								style: {
									fontSize: "12px",
									colors: axisCategories.map(() => tokens["--heading"]),
								},
							}
						: { formatter: (value) => formatChartNumber(value) },
				},
				tooltip: {
					...base.tooltip,
					y: { formatter: (value) => format(value) },
				},
			}}
		/>
	);
}

/**
 * Donut beside its legend (stacked on phones). The legend lists every
 * segment's value and share as text, so status fills never carry meaning alone.
 */
export function DonutWithLegend({
	segments,
	centerValue,
	centerLabel,
	caption,
}: {
	segments: ChartSegment[];
	centerValue: string;
	centerLabel: string;
	caption?: string;
}) {
	const total = segments.reduce((sum, s) => sum + s.value, 0);
	if (total === 0)
		return <ChartEmpty message="Belum ada data untuk dirangkum." />;
	return (
		<div className="grid items-center gap-2 sm:grid-cols-[minmax(0,15rem)_minmax(0,1fr)] sm:gap-6">
			<DonutChart
				segments={segments}
				centerValue={centerValue}
				centerLabel={centerLabel}
				height={220}
			/>
			<div className="space-y-3">
				<ul className="grid gap-2">
					{segments.map((segment) => (
						<li
							key={segment.name}
							className="flex items-center justify-between gap-3 rounded-lg bg-surface-subtle px-3 py-2 text-sm"
						>
							<span className="flex min-w-0 items-center gap-2">
								<span
									aria-hidden="true"
									className="size-2.5 shrink-0 rounded-full"
									style={{ background: `var(${segment.token})` }}
								/>
								<span className="truncate text-foreground">{segment.name}</span>
							</span>
							<span className="shrink-0 tabular-nums">
								<strong className="font-semibold text-foreground">
									{formatChartNumber(segment.value)}
								</strong>{" "}
								<span className="text-muted-foreground text-xs">
									({formatChartNumber(percentOf(segment.value, total))}%)
								</span>
							</span>
						</li>
					))}
				</ul>
				{caption && <p className="text-muted-foreground text-xs">{caption}</p>}
			</div>
		</div>
	);
}

/** Single-series smooth area with gradient fill (MaterialM time series). */
export function AreaChart({
	categories,
	values,
	seriesName,
	label,
	token = "--chart-1",
	height = 260,
}: {
	categories: string[];
	values: number[];
	seriesName: string;
	label: string;
	token?: ChartToken;
	height?: number;
}) {
	const tokens = useChartTokens();
	if (!tokens) return <div className="resora-chart-placeholder" />;
	const base = baseOptions(tokens);
	return (
		<ApexChart
			themeKey={tokens["--heading"]}
			type="area"
			height={height}
			label={`${label}: total ${formatChartNumber(
				values.reduce((sum, value) => sum + value, 0),
			)} dalam ${categories.length} hari`}
			series={[{ name: seriesName, data: values }]}
			options={{
				...base,
				colors: [tokens[token]],
				stroke: { curve: "smooth", width: 2 },
				fill: {
					type: "gradient",
					gradient: {
						shadeIntensity: 0,
						opacityFrom: 0.3,
						opacityTo: 0,
						stops: [0, 95],
					},
				},
				markers: { size: 0, hover: { size: 6 } },
				responsive: [
					{
						breakpoint: 640,
						options: {
							xaxis: {
								tickAmount: Math.min(3, Math.max(1, categories.length - 1)),
							},
						},
					},
				],
				xaxis: {
					categories,
					tickAmount: Math.min(6, Math.max(1, categories.length - 1)),
					axisBorder: { show: false },
					axisTicks: { show: false },
					crosshairs: { show: true },
					labels: { rotate: 0, hideOverlappingLabels: true },
					tooltip: { enabled: false },
				},
				yaxis: {
					min: 0,
					forceNiceScale: true,
					labels: {
						formatter: (value) => formatChartNumber(Math.round(value)),
					},
				},
				tooltip: {
					...base.tooltip,
					y: { formatter: (value) => formatChartNumber(value) },
				},
			}}
		/>
	);
}
