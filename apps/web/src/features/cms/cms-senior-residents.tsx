"use client";

import { Label } from "@resora/ui/components/label";
import { Select } from "@resora/ui/components/select";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, RefreshCw, TriangleAlert, Users } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import {
	ListGroup,
	ListMessage,
	ListRow,
	ListSkeleton,
	SectionLabel,
} from "@/components/native/list";
import { AppBarAction, Page } from "@/components/native/page";
import { trpc } from "@/utils/trpc";
import { cmsErrorMessage } from "./cms-ui";

export function CmsSeniorResidentsPreview() {
	const queryClient = useQueryClient();
	const [buildingFilter, setBuildingFilter] = useState("");

	const previewQuery = useQuery({
		...trpc.cms.seniorResidentsPreview.queryOptions(),
		meta: { errorHandledLocally: true },
	});

	const data = previewQuery.data;
	const filtered = useMemo(() => {
		const items = data?.items ?? [];
		if (!buildingFilter) return items;
		return items.filter((item) => item.buildingSlug === buildingFilter);
	}, [data?.items, buildingFilter]);

	return (
		<Page
			title="Pratinjau Senior Resident Publik"
			subtitle="Read-only: menampilkan tepat 6 field publik yang dikirim ke landing page dari roster periode berjalan Identity"
			actions={
				<AppBarAction
					label="Perbarui pratinjau SR"
					icon={<RefreshCw aria-hidden="true" />}
					onClick={() =>
						void queryClient.invalidateQueries({
							queryKey: trpc.cms.pathKey(),
						})
					}
				/>
			}
		>
			<div className="mb-4 flex flex-wrap items-center gap-3">
				<Link
					href="/cms"
					className="inline-flex items-center gap-1.5 text-body text-link underline"
				>
					<ArrowLeft className="h-4 w-4" aria-hidden="true" />
					Kembali ke CMS
				</Link>
				<Link href="/cms/buildings" className="text-body text-link underline">
					Kelola Metadata Gedung
				</Link>
			</div>

			{data && data.overlappingPeriodCount > 1 && (
				<div
					role="status"
					className="mb-4 flex items-start gap-2 rounded-2xl bg-[var(--warning-tint)] px-4 py-3 text-body text-foreground"
				>
					<TriangleAlert
						className="mt-0.5 h-4 w-4 shrink-0 text-warning"
						aria-hidden="true"
					/>
					<p>
						Terdapat {data.overlappingPeriodCount} periode SR aktif yang
						bertumpuk. Sistem memilih periode otoritatif{" "}
						<strong>{data.periodLabel}</strong> secara deterministik.
					</p>
				</div>
			)}

			<div className="mb-4 flex flex-wrap items-end justify-between gap-3">
				<div className="text-caption text-text-secondary">
					Periode aktif:{" "}
					<strong>{data?.periodLabel ?? "Tidak ada periode aktif"}</strong> ·
					Data NIM, kontak, kamar, dan akun tidak pernah diekspos ke API publik.
				</div>
				<div className="w-full max-w-xs space-y-1">
					<Label htmlFor="cms-sr-building-filter">Filter gedung</Label>
					<Select
						id="cms-sr-building-filter"
						value={buildingFilter}
						onChange={(e) => setBuildingFilter(e.target.value)}
					>
						<option value="">Semua gedung</option>
						{(data?.buildings ?? []).map((building) => (
							<option key={building.slug} value={building.slug}>
								{building.name}
							</option>
						))}
					</Select>
				</div>
			</div>

			<SectionLabel>
				Senior Resident publik ({filtered.length}) — otomatis dari Identity
			</SectionLabel>

			{previewQuery.isPending ? (
				<ListSkeleton rows={6} />
			) : previewQuery.isError ? (
				<ListMessage
					tone="danger"
					title="Gagal memuat pratinjau SR"
					description={cmsErrorMessage(previewQuery.error)}
				/>
			) : filtered.length === 0 ? (
				<ListMessage
					title="Tidak ada Senior Resident tampil"
					description={
						data?.periodLabel
							? "Tidak ada SR aktif yang cocok dengan filter gedung ini."
							: "Belum ada periode SR aktif pada tanggal hari ini (WIB)."
					}
				/>
			) : (
				<ListGroup>
					{filtered.map((item) => (
						<ListRow
							key={item.slug}
							leading={<Users className="h-5 w-5 text-muted-foreground" />}
							title={item.name}
							supporting={`${item.role} · ${item.buildingName} (${item.buildingSlug})`}
							meta={`Periode: ${item.periodLabel} · Slug publik: ${item.slug}`}
						/>
					))}
				</ListGroup>
			)}
		</Page>
	);
}
