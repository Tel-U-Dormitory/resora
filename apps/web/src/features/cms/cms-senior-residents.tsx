"use client";

import { Select } from "@resora/ui/components/select";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { TriangleAlert, Users } from "lucide-react";
import { useMemo, useState } from "react";
import {
	ListGroup,
	ListMessage,
	ListRow,
	ListSkeleton,
	SectionLabel,
} from "@/components/native/list";
import { Page, RefreshButton } from "@/components/native/page";
import { trpc } from "@/utils/trpc";
import { CmsNav, SearchField } from "./cms-shared";
import { cmsErrorMessage } from "./cms-ui";

export function CmsSeniorResidentsPreview() {
	const queryClient = useQueryClient();
	const [buildingFilter, setBuildingFilter] = useState("");
	const [search, setSearch] = useState("");

	const previewQuery = useQuery({
		...trpc.cms.seniorResidentsPreview.queryOptions(),
		meta: { errorHandledLocally: true },
	});

	const data = previewQuery.data;
	const filtered = useMemo(() => {
		const items = data?.items ?? [];
		const term = search.trim().toLowerCase();
		return items.filter(
			(item) =>
				(!buildingFilter || item.buildingSlug === buildingFilter) &&
				item.name.toLowerCase().includes(term),
		);
	}, [data?.items, buildingFilter, search]);

	return (
		<Page
			title="Senior Resident"
			subtitle="Pratinjau daftar SR yang tampil di website (hanya baca)"
			toolbar={<CmsNav />}
			actions={
				<RefreshButton
					label="Refresh pratinjau SR"
					onClick={() =>
						void queryClient.invalidateQueries({
							queryKey: trpc.cms.pathKey(),
						})
					}
				/>
			}
		>
			{data && data.overlappingPeriodCount > 1 && (
				<div
					role="status"
					className="flex items-start gap-2 rounded-2xl bg-[var(--warning-tint)] px-4 py-3 text-body text-foreground"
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

			<div className="flex flex-col gap-3 sm:flex-row sm:items-center">
				<SearchField
					label="Cari nama Senior Resident"
					placeholder="Cari nama…"
					value={search}
					onChange={setSearch}
				/>
				<Select
					aria-label="Filter gedung"
					className="sm:max-w-56"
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
			<p className="text-caption text-muted-foreground">
				Data berasal dari periode aktif. NIM, kontak, kamar, dan akun tidak
				pernah dikirim ke website.
			</p>

			<SectionLabel>
				{filtered.length} Senior Resident ·{" "}
				{data?.periodLabel ?? "Tidak ada periode aktif"}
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
							? "Tidak ada SR aktif yang cocok dengan pencarian atau gedung ini."
							: "Belum ada periode SR aktif pada tanggal hari ini (WIB)."
					}
				/>
			) : (
				<ListGroup>
					{filtered.map((item) => (
						<ListRow
							key={item.slug}
							leading={<Users />}
							title={item.name}
							supporting={`${item.role} · ${item.buildingName}`}
						/>
					))}
				</ListGroup>
			)}
		</Page>
	);
}
