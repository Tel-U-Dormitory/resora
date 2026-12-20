"use client";

import { Plus, UsersThree } from "@phosphor-icons/react";
import { Button } from "@resora/ui/components/button";
import { EmptyState } from "@resora/ui/components/empty-state";
import { TextAreaField, TextField } from "@resora/ui/components/field";
import { HeroPanel } from "@resora/ui/components/hero-panel";
import { ListRow } from "@resora/ui/components/list-row";
import { SearchFilterBar } from "@resora/ui/components/search-filter-bar";
import { SectionCard } from "@resora/ui/components/section-card";
import { Segmented } from "@resora/ui/components/segmented";
import { Sheet } from "@resora/ui/components/sheet";
import { SkeletonRow } from "@resora/ui/components/skeleton";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import * as React from "react";
import { adminErrorMessage } from "@/lib/admin-errors";
import { trpc } from "@/utils/trpc";
import { PositionCatalog } from "./position-catalog";

type Tab = "kepanitiaan" | "jabatan";

export function CommitteeList() {
	const router = useRouter();
	const queryClient = useQueryClient();
	const [tab, setTab] = React.useState<Tab>("kepanitiaan");
	const [search, setSearch] = React.useState("");
	const [createOpen, setCreateOpen] = React.useState(false);
	const [name, setName] = React.useState("");
	const [description, setDescription] = React.useState("");
	const [error, setError] = React.useState<string | null>(null);

	const listQuery = useQuery({
		...trpc.committee.list.queryOptions({ search, limit: 50, offset: 0 }),
		retry: false,
	});
	const create = useMutation(trpc.committee.create.mutationOptions());

	async function handleCreate(event: React.FormEvent) {
		event.preventDefault();
		setError(null);
		if (!name.trim()) {
			setError("Nama kepanitiaan wajib diisi.");
			return;
		}
		try {
			const row = await create.mutateAsync({
				name: name.trim(),
				description: description.trim(),
			});
			await queryClient.invalidateQueries();
			setCreateOpen(false);
			setName("");
			setDescription("");
			if (row?.id) router.push(`/kelola/kepanitiaan/${row.id}` as Route);
		} catch (err) {
			setError(adminErrorMessage(err));
		}
	}

	const rows = listQuery.data?.committees ?? [];
	return (
		<div
			className="@container flex flex-col @min-[720px]:gap-6 gap-4"
			data-testid="screen-KEL-01"
		>
			<HeroPanel
				title="Kepanitiaan"
				note="Susun kepanitiaan dan jabatannya sebagai sumber peserta kegiatan."
				art="/assets/tile-jabatan.svg"
				actions={
					tab === "kepanitiaan" ? (
						<Button
							variant="secondary"
							leadingIcon={<Plus size={18} weight="bold" />}
							onClick={() => setCreateOpen(true)}
						>
							Buat kepanitiaan
						</Button>
					) : undefined
				}
			/>
			<Segmented
				ariaLabel="Bagian kepanitiaan"
				value={tab}
				onValueChange={setTab}
				options={[
					{ value: "kepanitiaan", label: "Kepanitiaan" },
					{ value: "jabatan", label: "Master jabatan" },
				]}
			/>

			{tab === "jabatan" ? (
				<PositionCatalog />
			) : (
				<SectionCard as="div" title="Daftar kepanitiaan" count={rows.length}>
					<SearchFilterBar
						id="committee-search"
						ariaLabel="Cari kepanitiaan"
						placeholder="Cari nama kepanitiaan…"
						value={search}
						onValueChange={setSearch}
						className="mb-3"
					/>
					{listQuery.isLoading ? (
						<>
							<SkeletonRow />
							<SkeletonRow />
						</>
					) : rows.length === 0 ? (
						<EmptyState
							art="/assets/tile-jabatan.svg"
							title={search ? "Tidak ada yang cocok" : "Belum ada kepanitiaan"}
							description={
								search
									? "Coba kata kunci lain."
									: "Buat kepanitiaan untuk dipakai sebagai sumber peserta kegiatan."
							}
						/>
					) : (
						<ul
							className="-mx-2 grid @min-[900px]:grid-cols-2 @min-[900px]:gap-x-4"
							data-testid="committee-rows"
						>
							{rows.map((row) => (
								<li
									key={row.id}
									className="border-[var(--rs-line)] border-t first:border-t-0 @min-[900px]:[&:nth-child(2)]:border-t-0"
								>
									<ListRow
										leading={
											<span
												aria-hidden="true"
												className="inline-flex size-9 shrink-0 items-center justify-center rounded-rs-full bg-[var(--rs-brand-tint)] text-[var(--rs-brand-ink)]"
											>
												<UsersThree size={18} weight="bold" />
											</span>
										}
										title={row.name}
										meta={`${row.divisionCount} divisi · ${row.memberCount} anggota`}
										showChevron
										onPress={() =>
											router.push(`/kelola/kepanitiaan/${row.id}` as Route)
										}
									/>
								</li>
							))}
						</ul>
					)}
				</SectionCard>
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
				</form>
			</Sheet>
		</div>
	);
}
