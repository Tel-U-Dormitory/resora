"use client";

import { BottomSheet } from "@resora/ui/components/bottom-sheet";
import { Input } from "@resora/ui/components/input";
import { Label } from "@resora/ui/components/label";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Building2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import {
	ListGroup,
	ListMessage,
	ListRow,
	ListSkeleton,
	SectionLabel,
	StatusDot,
} from "@/components/native/list";
import { Page, RefreshButton } from "@/components/native/page";
import { Button } from "@/components/ui/button";
import { trpc, trpcClient } from "@/utils/trpc";
import { CmsNav, SearchField } from "./cms-shared";
import { cmsErrorMessage, formatWib } from "./cms-ui";

type BuildingRow = {
	buildingId: string;
	code: string;
	slug: string;
	name: string;
	group: "Putra" | "Putri" | null;
	campusCode: string | null;
	officialName: string | null;
	sortOrder: number;
	hasMetadata: boolean;
	version: number;
	updatedAt: Date | string | null;
	updatedByName: string | null;
};

export function CmsBuildingsManager() {
	const queryClient = useQueryClient();
	const [editing, setEditing] = useState<BuildingRow | null>(null);
	const [campusCode, setCampusCode] = useState("");
	const [officialName, setOfficialName] = useState("");
	const [sortOrder, setSortOrder] = useState("0");
	const [search, setSearch] = useState("");

	const buildingsQuery = useQuery({
		...trpc.cms.buildings.queryOptions(),
		meta: { errorHandledLocally: true },
	});

	const saveMutation = useMutation({
		mutationFn: async () => {
			if (!editing) return null;
			const parsedOrder = Number.parseInt(sortOrder, 10);
			if (Number.isNaN(parsedOrder) || parsedOrder < 0) {
				throw new Error("Urutan katalog harus angka 0 atau lebih.");
			}
			return trpcClient.cms.upsertBuildingMetadata.mutate({
				buildingId: editing.buildingId,
				expectedVersion: editing.version,
				campusCode: campusCode.trim() || null,
				officialName: officialName.trim() || null,
				sortOrder: parsedOrder,
			});
		},
		onSuccess: async (result) => {
			if (!result) return;
			toast.success("Data gedung disimpan.");
			setEditing(null);
			await queryClient.invalidateQueries({ queryKey: trpc.cms.pathKey() });
		},
		onError: (error) => toast.error(cmsErrorMessage(error)),
	});

	function openEdit(item: BuildingRow) {
		setEditing(item);
		setCampusCode(item.campusCode ?? "");
		setOfficialName(item.officialName ?? "");
		setSortOrder(String(item.sortOrder));
	}

	const items = buildingsQuery.data?.items ?? [];
	const term = search.trim().toLowerCase();
	const visible = items.filter((item) =>
		[item.name, item.slug, item.officialName, item.campusCode]
			.join(" ")
			.toLowerCase()
			.includes(term),
	);
	const missingMetadata = items.filter((item) => !item.hasMetadata).length;

	return (
		<Page
			title="Gedung"
			subtitle="Lengkapi kode kampus, nama resmi, dan urutan tampil gedung di website"
			toolbar={<CmsNav />}
			actions={
				<RefreshButton
					label="Refresh daftar gedung"
					onClick={() =>
						void queryClient.invalidateQueries({
							queryKey: trpc.cms.pathKey(),
						})
					}
				/>
			}
		>
			<SearchField
				className="flex-none"
				label="Cari gedung"
				placeholder="Cari nama, kode, atau slug gedung…"
				value={search}
				onChange={setSearch}
			/>

			{buildingsQuery.isPending ? (
				<ListSkeleton rows={6} label="Memuat gedung…" />
			) : buildingsQuery.isError ? (
				<ListMessage
					alert
					title="Daftar gedung belum bisa dimuat"
					description={cmsErrorMessage(buildingsQuery.error)}
					action={
						<Button
							variant="outline"
							onClick={() => void buildingsQuery.refetch()}
						>
							Coba lagi
						</Button>
					}
				/>
			) : visible.length === 0 ? (
				<ListMessage
					title={term ? "Gedung tidak ditemukan" : "Belum ada gedung aktif"}
					description={
						term
							? "Coba kata kunci lain."
							: "Gedung ditambahkan atau diaktifkan melalui data organisasi."
					}
				/>
			) : (
				<section aria-labelledby="cms-building-label" className="space-y-2">
					<SectionLabel id="cms-building-label">
						{visible.length} gedung · {missingMetadata} belum dilengkapi
					</SectionLabel>
					<ListGroup label="Daftar gedung">
						{visible.map((item) => (
							<ListRow
								key={item.buildingId}
								onClick={() => openEdit(item)}
								leading={<Building2 />}
								tone={item.hasMetadata ? "primary" : "neutral"}
								overline={item.group ?? "Kelompok belum diklasifikasi"}
								title={item.officialName ?? item.name}
								supporting={[
									item.name,
									item.campusCode ? `Kode ${item.campusCode}` : null,
									`Urutan ${item.sortOrder}`,
								]
									.filter(Boolean)
									.join(" · ")}
								trailing={
									<StatusDot tone={item.hasMetadata ? "success" : "warning"}>
										{item.hasMetadata ? "Lengkap" : "Belum diisi"}
									</StatusDot>
								}
								chevron
							/>
						))}
					</ListGroup>
				</section>
			)}

			<BottomSheet
				open={Boolean(editing)}
				onOpenChange={(open) => {
					if (!open) setEditing(null);
				}}
				title={editing ? `Ubah ${editing.name}` : "Ubah gedung"}
				description="Nama, status aktif, dan kelompok Putra/Putri berasal dari data organisasi dan tidak diubah di sini."
			>
				{editing && (
					<form
						className="space-y-4"
						onSubmit={(event) => {
							event.preventDefault();
							saveMutation.mutate();
						}}
					>
						<div className="rounded-xl border border-border bg-surface-subtle p-3 text-caption text-text-secondary">
							Alamat publik: <strong>{editing.slug}</strong> · Kelompok:{" "}
							<strong>{editing.group ?? "—"}</strong>
							{editing.updatedAt && (
								<p className="mt-1">
									Diubah {formatWib(editing.updatedAt)}
									{editing.updatedByName
										? ` oleh ${editing.updatedByName}`
										: ""}
								</p>
							)}
						</div>

						<div className="space-y-1.5">
							<Label htmlFor="cms-building-campus-code">
								Kode kampus (opsional)
							</Label>
							<Input
								id="cms-building-campus-code"
								value={campusCode}
								onChange={(e) => setCampusCode(e.target.value)}
								placeholder="Contoh: B01 atau A01"
								maxLength={32}
							/>
						</div>

						<div className="space-y-1.5">
							<Label htmlFor="cms-building-official-name">
								Nama resmi gedung (opsional)
							</Label>
							<Input
								id="cms-building-official-name"
								value={officialName}
								onChange={(e) => setOfficialName(e.target.value)}
								placeholder="Contoh: Dana atau Laag"
								maxLength={120}
							/>
						</div>

						<div className="space-y-1.5">
							<Label htmlFor="cms-building-sort-order">Urutan katalog</Label>
							<Input
								id="cms-building-sort-order"
								type="number"
								min={0}
								max={100000}
								value={sortOrder}
								onChange={(e) => setSortOrder(e.target.value)}
								required
							/>
						</div>

						<div className="flex justify-end gap-2 pt-2">
							<Button
								type="button"
								variant="outline"
								onClick={() => setEditing(null)}
								disabled={saveMutation.isPending}
							>
								Batal
							</Button>
							<Button type="submit" disabled={saveMutation.isPending}>
								{saveMutation.isPending ? "Menyimpan…" : "Simpan"}
							</Button>
						</div>
					</form>
				)}
			</BottomSheet>
		</Page>
	);
}
