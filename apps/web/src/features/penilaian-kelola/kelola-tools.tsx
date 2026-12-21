"use client";

import {
	CalendarCheck,
	ClipboardText,
	LockSimple,
	MedalMilitary,
	ShieldCheck,
	SlidersHorizontal,
} from "@phosphor-icons/react";
import { Badge } from "@resora/ui/components/badge";
import { Card, CardBody, CardHeader } from "@resora/ui/components/card";
import { ListRow } from "@resora/ui/components/list-row";
import { StatusDot } from "@resora/ui/components/status-dot";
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
	canManageGovernance: boolean;
	canDelegateSetup: boolean;
	canViewMonitoring: boolean;
}

interface Tool {
	id: string;
	title: string;
	meta: string;
	href: string;
	icon: React.ReactNode;
	hint?: { label: string; tone: "warning" | "success" | "neutral" | "info" };
}

/**
 * Tab Kelola: daftar alat dengan petunjuk status singkat (14-IA §3.2).
 * Satu baris = satu niat; rincian ada di halaman tujuan.
 */

export function KelolaToolsPanel({
	evaluationPeriodId,
	isLocked,
	configVersion,
	isCustomWeights,
	periodQuery,
	canManageForms,
	canReadPoints,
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
	const uncategorized = monitoringQuery.data?.uncategorizedEventCount ?? 0;
	const withPeriod = (path: string) =>
		periodQuery
			? `${path}${path.includes("?") ? "&" : "?"}${periodQuery}`
			: path;

	const routine: Tool[] = [];
	if (canManageForms) {
		routine.push({
			id: "formulir",
			title: "Formulir penilaian",
			meta: "Buat, terbitkan, dan lihat hasil formulir",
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
			meta: "Hadir dan total poin semua SR, unduh CSV",
			href: "/penilaian/poin",
			icon: <MedalMilitary size={20} />,
		});
	}

	const governance: Tool[] = [];
	if (canManageGovernance) {
		governance.push(
			{
				id: "periode",
				title: "Periode & bobot",
				meta: "Bobot komponen, ambang, dan periode aktif",
				href: withPeriod("/penilaian/kelola?bagian=periode"),
				icon: <SlidersHorizontal size={20} />,
				hint: {
					label: `Versi ${configVersion}${isCustomWeights ? " · kustom" : ""}`,
					tone: "neutral",
				},
			},
			{
				id: "kategori",
				title: "Kategori kegiatan",
				meta: "Tetapkan Tahunan, Bulanan, atau Mingguan",
				href: withPeriod("/penilaian/kelola?bagian=kategori"),
				icon: <CalendarCheck size={20} />,
				hint:
					monitoringQuery.data && uncategorized > 0
						? { label: `${uncategorized} belum berkategori`, tone: "warning" }
						: monitoringQuery.data
							? { label: "Semua berkategori", tone: "success" }
							: undefined,
			},
			{
				id: "kunci",
				title: "Kunci & koreksi",
				meta: "Kunci periode, buka revisi, koreksi skor",
				href: withPeriod("/penilaian/kelola?bagian=kunci"),
				icon: <LockSimple size={20} />,
				hint: isLocked
					? { label: "Terkunci", tone: "success" }
					: { label: "Sementara", tone: "warning" },
			},
		);
		if (canDelegateSetup) {
			governance.push({
				id: "delegasi",
				title: "Delegasi akses setup",
				meta: "Beri atau cabut hak setup penilaian",
				href: withPeriod("/penilaian/kelola?bagian=delegasi"),
				icon: <ShieldCheck size={20} />,
			});
		}
	}

	const renderGroup = (title: string, tools: Tool[], testId: string) =>
		tools.length === 0 ? null : (
			<Card as="section" aria-label={title} data-testid={testId}>
				<CardHeader title={title} />
				<CardBody className="flex flex-col pt-0">
					{tools.map((tool) => (
						<ListRow
							key={tool.id}
							leading={tool.icon}
							title={tool.title}
							meta={
								tool.hint ? (
									<>
										{/* HP: status menggantikan deskripsi agar tidak terpotong. */}
										<span className="max-sm:hidden">{tool.meta}</span>
										<StatusDot
											tone={tool.hint.tone}
											label={tool.hint.label}
											className="sm:hidden"
										/>
									</>
								) : (
									tool.meta
								)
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
				</CardBody>
			</Card>
		);

	return (
		<div
			className="grid @min-[900px]:grid-cols-2 grid-cols-1 items-start gap-4 [&>*]:min-w-0"
			data-testid="kelola-tools-panel"
		>
			{renderGroup("Operasi rutin", routine, "kelola-tools-routine")}
			{renderGroup(
				"Tata kelola periode",
				governance,
				"kelola-tools-governance",
			)}
		</div>
	);
}
