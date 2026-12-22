"use client";

import {
	CalendarCheck,
	ChatCircleText,
	ClipboardText,
	LockSimple,
	MedalMilitary,
	ShieldWarning,
	SlidersHorizontal,
	Warning,
} from "@phosphor-icons/react";
import { Badge } from "@resora/ui/components/badge";
import { Card, CardBody } from "@resora/ui/components/card";
import { ListRow } from "@resora/ui/components/list-row";
import { StatusDot } from "@resora/ui/components/status-dot";
import { cn } from "@resora/ui/lib/utils";
import { useQuery } from "@tanstack/react-query";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import type * as React from "react";
import { trpc } from "@/utils/trpc";

export interface KelolaToolsPanelProps {
	evaluationPeriodId: string;
	isLocked: boolean;
	configVersion: number;
	isCustomWeights: boolean;
	/** Diteruskan ke subhalaman agar periode tidak dipilih ulang. */
	periodQuery: string;
	canManageForms: boolean;
	canReadPoints: boolean;
	canModerateComments: boolean;
	canManageGovernance: boolean;
	canDelegateSetup: boolean;
	canViewMonitoring: boolean;
}

type Tone = "warning" | "success" | "neutral" | "info" | "danger";

interface Tool {
	id: string;
	title: string;
	href: string;
	icon: React.ReactNode;
	hint?: { label: string; tone: Tone };
	/** Tindakan berdampak luas / sulit dibatalkan. */
	sensitive?: boolean;
}

interface Attention {
	id: string;
	label: string;
	action: string;
	href: string;
}

/**
 * Tab Kelola: ruang kerja pengelola. Urutan: kondisi periode → yang perlu
 * perhatian → operasi rutin → konfigurasi → tata kelola (sensitif).
 * Satu baris = satu niat; rincian ada di halaman tujuan (14-IA §3.2).
 */
export function KelolaToolsPanel({
	evaluationPeriodId,
	isLocked,
	configVersion,
	isCustomWeights,
	periodQuery,
	canManageForms,
	canReadPoints,
	canModerateComments,
	canManageGovernance,
	canDelegateSetup,
	canViewMonitoring,
}: KelolaToolsPanelProps) {
	const router = useRouter();

	const formsQuery = useQuery({
		...trpc.penilaian.forms.list.queryOptions({ evaluationPeriodId }),
		enabled: canManageForms && Boolean(evaluationPeriodId),
		retry: false,
	});

	const monitoringQuery = useQuery({
		...trpc.penilaian.monitoring.queryOptions({ evaluationPeriodId }),
		enabled: canViewMonitoring && Boolean(evaluationPeriodId),
		retry: false,
	});

	const forms = formsQuery.data ?? [];
	const openForms = forms.filter((f) => f.status === "PUBLISHED").length;
	const draftForms = forms.filter((f) => f.status === "DRAFT").length;
	const mon = monitoringQuery.data;
	const uncategorized = mon?.uncategorizedEventCount ?? 0;
	const incomplete = mon ? mon.totalRosterCount - mon.assessedCount : 0;
	const withPeriod = (path: string) =>
		periodQuery
			? `${path}${path.includes("?") ? "&" : "?"}${periodQuery}`
			: path;

	// Hanya hal yang benar-benar terdeteksi dari data; tanpa data = tanpa baris.
	const attention: Attention[] = [];
	if (canManageGovernance && uncategorized > 0) {
		attention.push({
			id: "uncategorized",
			label: `${uncategorized} kegiatan belum berkategori sehingga belum masuk hitungan nilai`,
			action: "Tetapkan kategori",
			href: withPeriod("/penilaian/kelola?bagian=kategori"),
		});
	}
	if (canViewMonitoring && mon && incomplete > 0) {
		attention.push({
			id: "incomplete",
			label: `${incomplete} dari ${mon.totalRosterCount} SR belum lengkap penilaiannya`,
			action: "Buka rekap SR",
			href: withPeriod("/penilaian?tab=rekap-sr"),
		});
	}
	if (canManageForms && draftForms > 0) {
		attention.push({
			id: "draft-forms",
			label: `${draftForms} formulir masih draf dan belum diterbitkan`,
			action: "Buka formulir",
			href: withPeriod("/penilaian/formulir"),
		});
	}

	const routine: Tool[] = [];
	if (canManageForms) {
		routine.push({
			id: "formulir",
			title: "Formulir penilaian",
			href: withPeriod("/penilaian/formulir"),
			icon: <ClipboardText size={20} />,
			hint: formsQuery.data
				? {
						label: `${openForms} terbuka · ${draftForms} draf`,
						tone: openForms > 0 ? "info" : "neutral",
					}
				: undefined,
		});
	}
	if (canReadPoints) {
		routine.push({
			id: "poin",
			title: "Poin kehadiran SR",
			href: "/penilaian/poin",
			icon: <MedalMilitary size={20} />,
		});
	}

	if (canModerateComments) {
		routine.push({
			id: "komentar",
			title: "Komentar penilaian",
			href: withPeriod("/penilaian/kelola?bagian=komentar"),
			icon: <ChatCircleText size={20} />,
		});
	}

	const config: Tool[] = [];
	const governance: Tool[] = [];
	if (canManageGovernance) {
		config.push(
			{
				id: "periode",
				title: "Periode & bobot",
				href: withPeriod("/penilaian/kelola?bagian=periode"),
				icon: <SlidersHorizontal size={20} />,
				hint: {
					label: isLocked
						? `Terkunci · v${configVersion}`
						: `v${configVersion}${isCustomWeights ? " · bobot kustom" : ""}`,
					tone: isLocked ? "success" : "neutral",
				},
			},
			{
				id: "kategori",
				title: "Kategori kegiatan",
				href: withPeriod("/penilaian/kelola?bagian=kategori"),
				icon: <CalendarCheck size={20} />,
				hint: mon
					? uncategorized > 0
						? { label: `${uncategorized} belum berkategori`, tone: "warning" }
						: { label: "Semua berkategori", tone: "success" }
					: undefined,
			},
		);
		governance.push({
			id: "kunci",
			title: "Kunci & koreksi",
			href: withPeriod("/penilaian/kelola?bagian=kunci"),
			icon: <LockSimple size={20} />,
			sensitive: true,
			hint: isLocked
				? { label: "Terkunci", tone: "success" }
				: { label: "Sementara", tone: "warning" },
		});
		if (canDelegateSetup) {
			governance.push({
				id: "delegasi",
				title: "Delegasi akses",
				href: withPeriod("/penilaian/kelola?bagian=delegasi"),
				icon: <ShieldWarning size={20} />,
				sensitive: true,
			});
		}
	}

	const renderGroup = (
		title: string,
		note: string | null,
		tools: Tool[],
		testId: string,
	) =>
		tools.length === 0 ? null : (
			<section
				aria-label={title}
				className="flex flex-col gap-2"
				data-testid={testId}
			>
				<div>
					<h2 className="rs-text-section text-[var(--rs-ink)]">{title}</h2>
					{note && (
						<p className="rs-text-meta text-[var(--rs-ink-muted)]">{note}</p>
					)}
				</div>
				<Card padding="none">
					<div className="flex flex-col p-1.5">
						{tools.map((tool) => (
							<ListRow
								key={tool.id}
								leading={
									<span
										className={cn(
											"grid size-10 shrink-0 place-items-center rounded-rs-md",
											tool.sensitive
												? "bg-[var(--rs-warning-bg)] text-[var(--rs-warning-ink)]"
												: "bg-[var(--rs-brand-tint)] text-[var(--rs-brand-ink)]",
										)}
									>
										{tool.icon}
									</span>
								}
								title={tool.title}
								meta={
									tool.hint ? (
										<StatusDot
											tone={tool.hint.tone}
											label={tool.hint.label}
											className="sm:hidden"
										/>
									) : undefined
								}
								showChevron
								data-testid={`kelola-tool-${tool.id}`}
								onPress={() => router.push(tool.href as Route)}
								trailing={
									tool.hint ? (
										<Badge tone={tool.hint.tone} className="max-sm:hidden">
											<span className="rs-tabular">{tool.hint.label}</span>
										</Badge>
									) : undefined
								}
							/>
						))}
					</div>
				</Card>
			</section>
		);

	const statusItems = [
		{
			label: "Status periode",
			value: isLocked ? "Terkunci" : "Sementara",
			tone: (isLocked ? "success" : "warning") as Tone,
		},
		{
			label: "Konfigurasi",
			value: `v${configVersion}${isCustomWeights ? " · kustom" : ""}`,
			tone: "neutral" as Tone,
		},
		...(mon
			? [
					{
						label: "SR lengkap",
						value: `${mon.assessedCount}/${mon.totalRosterCount}`,
						tone: (incomplete > 0 ? "warning" : "success") as Tone,
					},
				]
			: []),
		...(formsQuery.data
			? [
					{
						label: "Formulir terbuka",
						value: String(openForms),
						tone: "neutral" as Tone,
					},
				]
			: []),
	];

	return (
		<div
			className="flex flex-col @min-[720px]:gap-5 gap-4"
			data-testid="kelola-tools-panel"
		>
			{/* Kondisi periode terpilih. */}
			<Card as="section" aria-label="Kondisi periode" wash="amber">
				<CardBody className="flex flex-col gap-3">
					<dl className="grid @min-[720px]:grid-cols-4 grid-cols-2 gap-x-4 gap-y-3">
						{statusItems.map((item) => (
							<div key={item.label} className="min-w-0">
								<dt className="rs-text-caption text-[var(--rs-ink-muted)]">
									{item.label}
								</dt>
								<dd className="rs-text-card-title rs-tabular mt-0.5 flex items-center gap-2 text-[var(--rs-ink)]">
									<StatusDot tone={item.tone} label={item.value} />
								</dd>
							</div>
						))}
					</dl>
					{isLocked && (
						<p className="rs-text-meta text-[var(--rs-ink-muted)]">
							Periode terkunci: bobot dan kategori tidak bisa diubah. Untuk
							mengubahnya, buka revisi di Kunci & koreksi.
						</p>
					)}
				</CardBody>
			</Card>

			{attention.length > 0 && (
				<section
					aria-label="Perlu perhatian"
					className="flex flex-col gap-2"
					data-testid="kelola-attention"
				>
					<h2 className="rs-text-section flex items-center gap-2 text-[var(--rs-ink)]">
						<Warning
							size={18}
							weight="fill"
							className="text-[var(--rs-warning-ink)]"
							aria-hidden="true"
						/>
						Perlu perhatian
					</h2>
					<Card padding="none">
						<div className="flex flex-col p-1.5">
							{attention.map((item) => (
								<ListRow
									key={item.id}
									title={item.label}
									meta={item.action}
									showChevron
									onPress={() => router.push(item.href as Route)}
								/>
							))}
						</div>
					</Card>
				</section>
			)}

			<div className="grid @min-[900px]:grid-cols-2 grid-cols-1 items-start @min-[720px]:gap-5 gap-4 [&>*]:min-w-0">
				{renderGroup("Operasi rutin", null, routine, "kelola-tools-routine")}
				{renderGroup(
					"Konfigurasi periode",
					null,
					config,
					"kelola-tools-config",
				)}
				{renderGroup(
					"Tata kelola & akses",
					"Berdampak ke banyak SR.",
					governance,
					"kelola-tools-governance",
				)}
			</div>
		</div>
	);
}
