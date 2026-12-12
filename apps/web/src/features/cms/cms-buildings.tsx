"use client";

import { BottomSheet } from "@resora/ui/components/bottom-sheet";
import { Input } from "@resora/ui/components/input";
import { Label } from "@resora/ui/components/label";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Building2, Pencil, RefreshCw } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import {
	ListGroup,
	ListMessage,
	ListRow,
	ListSkeleton,
	SectionLabel,
} from "@/components/native/list";
import { AppBarAction, Page } from "@/components/native/page";
import { Button } from "@/components/ui/button";
import { trpc, trpcClient } from "@/utils/trpc";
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
			toast.success("Metadata gedung disimpan.");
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

	return (
		<Page
			title="Metadata Gedung Website"
			subtitle="Semua gedung aktif dari Identity tampil otomatis; kelola kode kampus, nama resmi, dan urutan katalog"
			actions={
				<AppBarAction
					label="Perbarui daftar gedung"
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
				<Link
					href="/cms/senior-residents"
					className="text-body text-link underline"
				>
					Pratinjau SR Publik
				</Link>
			</div>

			<SectionLabel>
				Gedung aktif ({items.length}) — identitas & status milik Identity
			</SectionLabel>

			{buildingsQuery.isPending ? (
				<ListSkeleton rows={6} />
			) : buildingsQuery.isError ? (
				<ListMessage
					tone="danger"
					title="Gagal memuat daftar gedung"
					description={cmsErrorMessage(buildingsQuery.error)}
				/>
			) : items.length === 0 ? (
				<ListMessage
					title="Belum ada gedung aktif"
					description="Tambahkan atau aktifkan gedung melalui modul Identity."
				/>
			) : (
				<ListGroup>
					{items.map((item) => (
						<ListRow
							key={item.buildingId}
							leading={<Building2 className="h-5 w-5 text-muted-foreground" />}
							title={`${item.name} (${item.slug})`}
							supporting={[
								`Kelompok: ${item.group ?? "Belum diklasifikasi"}`,
								`Kode kampus: ${item.campusCode ?? "—"}`,
								`Nama resmi: ${item.officialName ?? "—"}`,
								`Urutan: ${item.sortOrder}`,
							].join(" · ")}
							meta={
								item.updatedAt
									? `Diubah ${formatWib(item.updatedAt)}${item.updatedByName ? ` oleh ${item.updatedByName}` : ""}`
									: "Belum ada metadata CMS"
							}
							trailing={
								<Button
									type="button"
									variant="outline"
									size="sm"
									onClick={() => openEdit(item)}
								>
									<Pencil className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
									Edit
								</Button>
							}
						/>
					))}
				</ListGroup>
			)}

			<BottomSheet
				open={Boolean(editing)}
				onOpenChange={(open) => {
					if (!open) setEditing(null);
				}}
				title={editing ? `Metadata ${editing.name}` : "Metadata Gedung"}
				description="Identitas gedung (kode, nama, status aktif, kelompok Putra/Putri) berasal dari Identity dan tidak diubah di sini."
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
							Slug publik: <strong>{editing.slug}</strong> · Kelompok:{" "}
							<strong>{editing.group ?? "—"}</strong> · Versi metadata:{" "}
							<strong>{editing.version}</strong>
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
								{saveMutation.isPending ? "Menyimpan…" : "Simpan metadata"}
							</Button>
						</div>
					</form>
				)}
			</BottomSheet>
		</Page>
	);
}
