"use client";

import { Plus } from "@phosphor-icons/react";
import { Button } from "@resora/ui/components/button";
import { Card } from "@resora/ui/components/card";
import { EmptyState } from "@resora/ui/components/empty-state";
import { EntityCard } from "@resora/ui/components/entity-card";
import {
	SelectField,
	TextAreaField,
	TextField,
} from "@resora/ui/components/field";
import { LoadingBar } from "@resora/ui/components/loading-bar";
import { ModuleHeader } from "@resora/ui/components/module-header";
import { SearchFilterBar } from "@resora/ui/components/search-filter-bar";
import { Sheet } from "@resora/ui/components/sheet";
import { Skeleton } from "@resora/ui/components/skeleton";
import type { StatusTone } from "@resora/ui/components/status-dot";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Route } from "next";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import * as React from "react";
import { useAccess } from "@/components/providers";
import { adminErrorMessage } from "@/lib/admin-errors";
import { notify } from "@/lib/notify";
import { hasPermission } from "@/lib/rbac";
import { trpc } from "@/utils/trpc";
import {
	type BonusDraft,
	BonusField,
	CATEGORY_OPTIONS,
	type CommitteeCategory,
	parseBonus,
} from "./bonus-fields";
import { PositionCatalog } from "./position-catalog";

type Tab = "daftar" | "jabatan";

/** Daftar dengan lebih dari ini baru diberi kolom cari (16-IA-UI-Kepanitiaan §6). */
const SEARCH_THRESHOLD = 8;

type CommitteeSummary = {
	divisionCount: number;
	memberCount: number;
	inactiveCount: number;
	eventCount: number;
};

/** Status kesiapan kepanitiaan sebagai sumber peserta kegiatan. */
export function committeeStatus(row: CommitteeSummary): {
	tone: StatusTone;
	label: string;
} {
	if (row.divisionCount === 0)
		return { tone: "warning", label: "Belum ada divisi" };
	if (row.memberCount === 0)
		return { tone: "warning", label: "Belum ada anggota" };
	if (row.inactiveCount > 0)
		return { tone: "warning", label: `${row.inactiveCount} tidak aktif` };
	return { tone: "success", label: "Siap dipakai" };
}

export function CommitteeList() {
	const router = useRouter();
	const pathname = usePathname();
	const searchParams = useSearchParams();
	const queryClient = useQueryClient();
	const { access } = useAccess();
	const canManagePositions = hasPermission(
		access,
		"committee.positions_manage",
	);
	const tab: Tab = searchParams.get("tab") === "jabatan" ? "jabatan" : "daftar";
	const [search, setSearch] = React.useState("");
	const [createOpen, setCreateOpen] = React.useState(false);
	const [positionRequest, setPositionRequest] = React.useState(0);
	const [name, setName] = React.useState("");
	const [description, setDescription] = React.useState("");
	const [category, setCategory] = React.useState<CommitteeCategory | null>(
		null,
	);
	const [picBonus, setPicBonus] = React.useState<BonusDraft>(null);
	const [categoryError, setCategoryError] = React.useState<string | null>(null);
	const [error, setError] = React.useState<string | null>(null);

	const listQuery = useQuery({
		...trpc.committee.list.queryOptions({ search, limit: 50, offset: 0 }),
		retry: false,
		placeholderData: (previous) => previous,
	});
	const canSetBonus = hasPermission(access, "penilaian.setup");
	const bonusDefaults = useQuery({
		...trpc.committee.bonusDefaults.queryOptions(),
		enabled: createOpen && canSetBonus,
		retry: false,
	});
	const defaultPic = category ? (bonusDefaults.data?.[category].PIC ?? 0) : 0;
	const create = useMutation(trpc.committee.create.mutationOptions());

	function setTab(next: Tab) {
		const params = new URLSearchParams(searchParams.toString());
		if (next === "daftar") params.delete("tab");
		else params.set("tab", next);
		const qs = params.toString();
		router.replace((qs ? `${pathname}?${qs}` : pathname) as Route, {
			scroll: false,
		});
	}

	async function handleCreate(event: React.FormEvent) {
		event.preventDefault();
		setError(null);
		if (!name.trim()) {
			setError("Nama kepanitiaan wajib diisi.");
			return;
		}
		if (!category) {
			setCategoryError("Pilih kategori event utamanya.");
			return;
		}
		const bonus = parseBonus(picBonus, defaultPic);
		if (!bonus.ok) return;
		try {
			const row = await create.mutateAsync({
				name: name.trim(),
				description: description.trim(),
				eventCategory: category,
				...(bonus.value !== null ? { picBonus: bonus.value } : {}),
			});
			await queryClient.invalidateQueries();
			setCreateOpen(false);
			setName("");
			setDescription("");
			setCategory(null);
			setPicBonus(null);
			notify.success("Kepanitiaan dibuat. Tambahkan divisinya.");
			if (row?.id) router.push(`/kelola/kepanitiaan/${row.id}` as Route);
		} catch (err) {
			setError(adminErrorMessage(err));
		}
	}

	const rows = listQuery.data?.committees ?? [];
	const total = listQuery.data?.total ?? 0;
	const showSearch = total > SEARCH_THRESHOLD || search.length > 0;

	const primaryAction =
		tab === "daftar"
			? {
					label: "Buat kepanitiaan",
					icon: <Plus size={18} weight="bold" />,
					onClick: () => setCreateOpen(true),
					testId: "committee-create-open",
				}
			: canManagePositions
				? {
						label: "Tambah jabatan",
						icon: <Plus size={18} weight="bold" />,
						onClick: () => setPositionRequest((n) => n + 1),
						testId: "position-create-open",
					}
				: undefined;

	return (
		<div
			className="@container flex flex-col @min-[720px]:gap-6 gap-4"
			data-testid="screen-KEL-01"
		>
			<ModuleHeader
				title="Kepanitiaan"
				tabs={[
					{ value: "daftar", label: "Daftar" },
					{ value: "jabatan", label: "Jabatan" },
				]}
				activeTab={tab}
				onTabChange={setTab}
				tabsLabel="Bagian kepanitiaan"
				primaryAction={primaryAction}
				testId="committee-header"
			/>

			{tab === "jabatan" ? (
				<PositionCatalog
					canManage={canManagePositions}
					createRequest={positionRequest}
				/>
			) : listQuery.isLoading ? (
				<Card className="flex flex-col gap-4">
					<LoadingBar label="Memuat daftar kepanitiaan" />
					<div className="grid @min-[560px]:grid-cols-2 @min-[900px]:grid-cols-3 grid-cols-1 gap-3">
						<Skeleton className="h-28" />
						<Skeleton className="h-28" />
						<Skeleton className="h-28" />
					</div>
				</Card>
			) : (
				<div className="flex flex-col gap-3">
					{showSearch && (
						<SearchFilterBar
							id="committee-search"
							ariaLabel="Cari kepanitiaan"
							placeholder="Cari nama kepanitiaan…"
							value={search}
							onValueChange={setSearch}
						/>
					)}
					{rows.length === 0 ? (
						<Card>
							<EmptyState
								art="/assets/tile-jabatan.svg"
								title={
									search ? "Tidak ada yang cocok" : "Belum ada kepanitiaan"
								}
								description={
									search
										? "Coba kata kunci lain."
										: "Buat kepanitiaan untuk dipakai sebagai sumber peserta kegiatan."
								}
								action={
									search ? undefined : (
										<Button
											variant="primary"
											leadingIcon={<Plus size={18} weight="bold" />}
											onClick={() => setCreateOpen(true)}
										>
											Buat kepanitiaan
										</Button>
									)
								}
							/>
						</Card>
					) : (
						<div
							className="grid @min-[560px]:grid-cols-2 @min-[900px]:grid-cols-3 grid-cols-1 items-stretch gap-3"
							data-testid="committee-rows"
						>
							{rows.map((row) => (
								<EntityCard
									key={row.id}
									title={row.name}
									meta={[
										`${row.divisionCount} divisi · ${row.memberCount} anggota`,
										row.eventCount > 0
											? `dipakai ${row.eventCount} kegiatan`
											: null,
									]
										.filter(Boolean)
										.join(" · ")}
									status={committeeStatus(row)}
									onPress={() =>
										router.push(`/kelola/kepanitiaan/${row.id}` as Route)
									}
									pressLabel={`Buka ${row.name}`}
									data-testid="committee-card"
								/>
							))}
						</div>
					)}
				</div>
			)}

			<Sheet
				open={createOpen}
				onOpenChange={setCreateOpen}
				side="right"
				title="Buat kepanitiaan"
				description="Divisi dan anggota ditambahkan setelah dibuat."
				footer={
					<>
						<Button variant="secondary" onClick={() => setCreateOpen(false)}>
							Batal
						</Button>
						<Button
							type="submit"
							form="committee-create-form"
							variant="primary"
							loading={create.isPending}
							loadingLabel="Menyimpan…"
						>
							Buat
						</Button>
					</>
				}
			>
				<form
					id="committee-create-form"
					onSubmit={handleCreate}
					className="flex flex-col gap-4"
				>
					<TextField
						id="committee-name"
						label="Nama kepanitiaan"
						value={name}
						onChange={(e) => setName(e.target.value)}
						error={error ?? undefined}
					/>
					<TextAreaField
						id="committee-desc"
						label="Deskripsi (opsional)"
						value={description}
						onChange={(e) => setDescription(e.target.value)}
					/>
					<SelectField
						id="committee-category"
						label="Kategori event utama"
						required
						value={category ?? ""}
						error={categoryError ?? undefined}
						helper="Menentukan bonus bawaan untuk PIC dan Kadiv."
						onChange={(e) => {
							setCategory(e.target.value as CommitteeCategory);
							setCategoryError(null);
						}}
						options={CATEGORY_OPTIONS}
					/>
					{canSetBonus && category && bonusDefaults.data && (
						<BonusField
							label="Bonus PIC"
							draft={picBonus}
							fallback={defaultPic}
							onChange={setPicBonus}
							testId="committee-pic-bonus"
						/>
					)}
				</form>
			</Sheet>
		</div>
	);
}
