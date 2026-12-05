"use client";

import { Card, CardContent } from "@resora/ui/components/card";
import { Select } from "@resora/ui/components/select";
import { useQuery } from "@tanstack/react-query";
import type { LucideIcon } from "lucide-react";
import { ArrowRight, ChevronLeft, ChevronRight, Lock } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { type ReactNode, useEffect, useSyncExternalStore } from "react";
import {
	ApexChart,
	baseOptions,
	type ChartTokens,
	useChartTokens,
} from "@/components/charts/apex-chart";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { trpc } from "@/utils/trpc";

export const number = new Intl.NumberFormat("id-ID", {
	maximumFractionDigits: 2,
});
export const dateFormat = new Intl.DateTimeFormat("id-ID", {
	dateStyle: "medium",
	timeZone: "Asia/Jakarta",
});
export const dateTimeFormat = new Intl.DateTimeFormat("id-ID", {
	dateStyle: "medium",
	timeStyle: "short",
	timeZone: "Asia/Jakarta",
});

export function pct(value: number | null | undefined) {
	return value == null ? null : `${number.format(value)}%`;
}

export function ratio(part: number, whole: number) {
	return whole > 0 ? Math.round((part / whole) * 1000) / 10 : null;
}

export function readyData<T extends { state: string }>(
	section: T | undefined,
): (T extends { state: "ready"; data: infer D } ? D : never) | null {
	return section?.state === "ready"
		? ((section as { data?: unknown }).data as never)
		: null;
}

/* ---------- Period shared across Ditmawa pages (per browser tab) ---------- */

const PERIOD_KEY = "resora:ditmawa:period";
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
	listeners.add(listener);
	return () => listeners.delete(listener);
};
const noopSubscribe = () => () => {};

/**
 * The chosen SR period follows the reviewer from page to page. `ready` stays false
 * until hydration so the first request already carries the remembered period.
 */
export function useDitmawaPeriod() {
	const stored = useSyncExternalStore(
		subscribe,
		() => window.sessionStorage.getItem(PERIOD_KEY),
		() => null,
	);
	const ready = useSyncExternalStore(
		noopSubscribe,
		() => true,
		() => false,
	);
	const setPeriodId = (id: string | undefined) => {
		if (id) window.sessionStorage.setItem(PERIOD_KEY, id);
		else window.sessionStorage.removeItem(PERIOD_KEY);
		for (const listener of listeners) listener();
	};
	return { periodId: stored ?? undefined, setPeriodId, ready };
}

export function PeriodSelect() {
	const { periodId, setPeriodId, ready } = useDitmawaPeriod();
	const query = useQuery({
		...trpc.dashboard.ditmawa.periods.queryOptions(),
		enabled: ready,
		meta: { errorHandledLocally: true },
	});
	const data = readyData(query.data);
	const known = data?.available.some((period) => period.id === periodId);
	// A remembered period that no longer exists falls back to the current one.
	useEffect(() => {
		if (data && periodId && !known) setPeriodId(undefined);
	});
	if (!data) {
		return query.isLoading || !ready ? <Skeleton className="h-9 w-48" /> : null;
	}
	if (data.available.length === 0) return null;
	const value = known ? periodId : (data.current?.id ?? "");
	return (
		<div className="resora-ditmawa-period">
			<span>Periode SR</span>
			<Select
				aria-label="Periode SR"
				className="w-auto min-w-48"
				value={value}
				onChange={(event) => setPeriodId(event.target.value || undefined)}
			>
				{data.available.map((period) => (
					<option key={period.id} value={period.id}>
						{period.name}
					</option>
				))}
			</Select>
		</div>
	);
}

/* ---------- Page frame ---------- */

export function DitmawaPage({
	title,
	description,
	periodic,
	scopeNote,
	children,
}: {
	title: string;
	description: string;
	/** True when the page follows the selected SR period. */
	periodic: boolean;
	/** Shown when the page uses its own period (e.g. the active evaluation). */
	scopeNote?: string;
	children: ReactNode;
}) {
	return (
		<section className="resora-page resora-dashboard resora-mm-dashboard grid gap-[1.875rem]">
			<Card className="resora-mm-card">
				<CardContent className="resora-mm-card-body">
					<nav aria-label="Breadcrumb" className="resora-ditmawa-crumbs">
						<Link href="/dashboard" className="focus-ring">
							Beranda
						</Link>
						<ChevronRight size={14} aria-hidden="true" />
						<span aria-current="page">{title}</span>
					</nav>
					<div className="resora-ditmawa-head">
						<div className="grid gap-1">
							<h1 className="resora-ditmawa-title">{title}</h1>
							<p className="resora-mm-card-subtitle">{description}</p>
						</div>
						{periodic ? <PeriodSelect /> : null}
					</div>
					<div className="resora-ditmawa-meta">
						<span className="resora-mm-chip">
							<Lock size={12} aria-hidden="true" /> Hanya baca · data agregat
						</span>
						{scopeNote ? (
							<span className="resora-mm-card-subtitle">{scopeNote}</span>
						) : null}
					</div>
				</CardContent>
			</Card>
			{children}
		</section>
	);
}

/* ---------- Building blocks ---------- */

const stateLabel: Record<string, string> = {
	empty: "Belum ada data",
	unavailable: "Tidak tersedia",
	coming_soon: "Segera hadir",
	error: "Gagal memuat",
};

// Non-ready sections explain themselves; they never render as zero or sample data.
export function SectionNotice({
	section,
	loading,
}: {
	section: { state: string; message?: string } | undefined;
	loading: boolean;
}) {
	if (loading || !section) return <Skeleton className="h-24 w-full" />;
	return (
		<div
			className="resora-ditmawa-notice"
			role={section.state === "error" ? "alert" : "status"}
		>
			<strong>{stateLabel[section.state] ?? section.state}</strong>
			{section.message ? <span>{section.message}</span> : null}
		</div>
	);
}

export function Panel({
	title,
	subtitle,
	href,
	actionLabel = "Lihat detail",
	children,
}: {
	title: string;
	subtitle?: string;
	href?: string;
	actionLabel?: string;
	children: ReactNode;
}) {
	return (
		<Card className="resora-mm-card">
			<CardContent className="resora-mm-card-body">
				<div className="resora-mm-card-head">
					<div>
						<h2 className="resora-mm-card-title">{title}</h2>
						{subtitle ? (
							<p className="resora-mm-card-subtitle">{subtitle}</p>
						) : null}
					</div>
					{href ? (
						<Link
							href={href as Route}
							className="resora-ditmawa-more focus-ring"
							aria-label={`${actionLabel}: ${title}`}
						>
							{actionLabel}
							<ArrowRight size={14} aria-hidden="true" />
						</Link>
					) : null}
				</div>
				{children}
			</CardContent>
		</Card>
	);
}

export type Tone = "primary" | "accent" | "success" | "warning";

export function StatTile({
	tone,
	icon: Icon,
	label,
	value,
	chip,
	loading,
	href,
}: {
	tone: Tone;
	icon: LucideIcon;
	label: string;
	value: string | null;
	chip?: string;
	loading: boolean;
	/** When set, the whole tile opens the detail page. */
	href?: string;
}) {
	const body = (
		<>
			<span className="resora-mm-tile-icon" aria-hidden="true">
				<Icon size={22} strokeWidth={1.75} />
			</span>
			<span className="resora-mm-tile-value">
				{loading ? (
					<Skeleton className="h-6 w-14" />
				) : (
					<span>{value ?? "—"}</span>
				)}
				{!loading && chip ? (
					<span className="resora-mm-tile-chip">{chip}</span>
				) : null}
			</span>
			<span className="resora-mm-tile-label">{label}</span>
			{href ? (
				<span className="resora-ditmawa-tile-more" aria-hidden="true">
					Lihat detail <ArrowRight size={14} />
				</span>
			) : null}
		</>
	);
	return href ? (
		<Link
			href={href as Route}
			className="resora-mm-tile focus-ring"
			data-tone={tone}
		>
			{body}
		</Link>
	) : (
		<div className="resora-mm-tile" data-tone={tone}>
			{body}
		</div>
	);
}

export type Column<Row> = {
	header: string;
	align?: "left" | "right";
	cell: (row: Row) => ReactNode;
};

export function DataTable<Row>({
	caption,
	columns,
	rows,
	rowKey,
}: {
	caption: string;
	columns: Column<Row>[];
	rows: Row[];
	rowKey: (row: Row) => string;
}) {
	return (
		<div className="overflow-x-auto">
			<table className="w-full text-left text-body">
				<caption className="sr-only">{caption}</caption>
				<thead>
					<tr className="border-border border-b font-normal text-caption">
						{columns.map((column) => (
							<th
								key={column.header}
								scope="col"
								className={`px-3 py-2 font-semibold ${column.align === "right" ? "text-right" : ""}`}
							>
								{column.header}
							</th>
						))}
					</tr>
				</thead>
				<tbody className="divide-y divide-border">
					{rows.map((row) => (
						<tr key={rowKey(row)}>
							{columns.map((column) => (
								<td
									key={column.header}
									className={`px-3 py-2.5 ${column.align === "right" ? "text-right tabular-nums" : ""}`}
								>
									{column.cell(row)}
								</td>
							))}
						</tr>
					))}
				</tbody>
			</table>
		</div>
	);
}

export function Pager({
	page,
	pageSize,
	total,
	onPage,
	busy,
}: {
	page: number;
	pageSize: number;
	total: number;
	onPage: (page: number) => void;
	busy: boolean;
}) {
	const pages = Math.max(1, Math.ceil(total / pageSize));
	if (pages <= 1) return null;
	return (
		<nav aria-label="Halaman" className="resora-ditmawa-pager">
			<Button
				variant="outline"
				size="sm"
				disabled={page <= 1 || busy}
				onClick={() => onPage(page - 1)}
				leftIcon={<ChevronLeft size={16} />}
			>
				Sebelumnya
			</Button>
			<span aria-live="polite">
				Halaman {page} dari {pages}
			</span>
			<Button
				variant="outline"
				size="sm"
				disabled={page >= pages || busy}
				onClick={() => onPage(page + 1)}
			>
				Berikutnya
				<ChevronRight size={16} aria-hidden="true" />
			</Button>
		</nav>
	);
}

/* ---------- Charts ---------- */

export function BarChart({
	label,
	categories,
	series,
	horizontal = false,
	max,
	integer = false,
}: {
	label: string;
	categories: string[];
	series: { name: string; data: number[] }[];
	horizontal?: boolean;
	max?: number;
	/** Counts: hide fractional ticks such as 0,2. */
	integer?: boolean;
}) {
	const tokens = useChartTokens();
	if (!tokens) return <div className="resora-chart-placeholder" />;
	const base = baseOptions(tokens);
	return (
		<ApexChart
			themeKey={tokens["--heading"]}
			type="bar"
			height={Math.max(260, horizontal ? categories.length * 44 : 280)}
			label={`${label}: ${categories
				.map(
					(c, i) =>
						`${c} ${series.map((s) => number.format(s.data[i] ?? 0)).join("/")}`,
				)
				.join(", ")}`}
			series={series}
			options={{
				...base,
				colors: [tokens["--chart-1"], tokens["--chart-2"]],
				legend: { ...base.legend, show: series.length > 1, position: "top" },
				plotOptions: {
					bar: {
						horizontal,
						columnWidth: "36%",
						borderRadius: 6,
						borderRadiusApplication: "end",
					},
				},
				xaxis: {
					categories,
					axisBorder: { show: false },
					axisTicks: { show: false },
					// Horizontal bars: categories are on y, so format the value axis instead.
					...(horizontal
						? {
								max,
								labels: {
									formatter: (v: string) =>
										integer && !Number.isInteger(Number(v))
											? ""
											: number.format(Number(v)),
								},
							}
						: {}),
				},
				yaxis: horizontal
					? {}
					: { max, labels: { formatter: (v) => number.format(v) } },
			}}
		/>
	);
}

export function DonutChart({
	label,
	segments,
}: {
	label: string;
	/** `token` pins a segment's colour to its entity (e.g. violation type). */
	segments: { name: string; value: number; token?: keyof ChartTokens }[];
}) {
	const tokens = useChartTokens();
	if (!tokens) return <div className="resora-chart-placeholder" />;
	const base = baseOptions(tokens);
	const palette = [
		tokens["--chart-1"],
		tokens["--chart-2"],
		tokens["--chart-3"],
		tokens["--chart-4"],
		tokens["--chart-5"],
	];
	return (
		<ApexChart
			themeKey={tokens["--heading"]}
			type="donut"
			height={280}
			label={`${label}: ${segments.map((s) => `${s.name} ${s.value}`).join(", ")}`}
			series={segments.map((s) => s.value)}
			options={{
				...base,
				labels: segments.map((s) => s.name),
				colors: segments.map(
					(s, i) =>
						(s.token ? tokens[s.token] : palette[i]) ?? tokens["--chart-other"],
				),
				legend: { ...base.legend, show: true, position: "bottom" },
				stroke: { width: 3, colors: [tokens["--surface"]] },
				plotOptions: { pie: { donut: { size: "72%" } } },
			}}
		/>
	);
}
