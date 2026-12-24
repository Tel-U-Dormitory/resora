"use client";

import { IdentificationCard, Plus, UsersThree } from "@phosphor-icons/react";
import { Badge } from "@resora/ui/components/badge";
import { Button } from "@resora/ui/components/button";
import {
	SelectField,
	TextAreaField,
	TextField,
} from "@resora/ui/components/field";
import { ModuleHeader } from "@resora/ui/components/module-header";
import { Sheet } from "@resora/ui/components/sheet";
import type { StatusTone } from "@resora/ui/components/status-dot";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import * as React from "react";
import { DaftarModul } from "@/components/pola/daftar-modul";
import { DuaPanel, usePilihan } from "@/components/pola/dua-panel";
import type { PilihanTab } from "@/components/pola/tab-ikon";
import { TabIkon, useArah } from "@/components/pola/tab-ikon";
import { TombolMelayang } from "@/components/pola/tombol-melayang";
import { useAccess } from "@/components/providers";
import {
	BonusField,
	CATEGORY_OPTIONS,
	parseBonus,
} from "@/features/committee/bonus-fields";
import { CommitteeDetail } from "@/features/committee/committee-detail";
import { PositionCatalog } from "@/features/committee/position-catalog";
import { adminErrorMessage } from "@/lib/admin-errors";
import { useIngatan, useRouter } from "@/lib/navigasi";
import { notify } from "@/lib/notify";
import { hasPermission } from "@/lib/rbac";
import { trpc } from "@/utils/trpc";
import type { BonusDraft, CommitteeCategory } from "./bonus-fields";

type Tab = "daftar" | "jabatan";

type CommitteeSummary = {
	divisionCount: number;
	memberCount: number;
	inactiveCount: number;
	eventCount: number;
};

/** Daftar dengan lebih dari ini baru diberi kolom cari (16-IA-UI-Kepanitiaan §6). */
const SEARCH_THRESHOLD = 8;

const DASAR = "/kelola/kepanitiaan";

const ART = "/assets/tile-jabatan.svg";

const TAB: PilihanTab<Tab>[] = [
	{ id: "daftar", label: "Kepanitiaan", Ikon: UsersThree },
	{ id: "jabatan", label: "Jabatan", Ikon: IdentificationCard },
];

/** Status kesiapan kepanitiaan sebagai sumber peserta kegiatan. */
function committeeStatus(row: CommitteeSummary): {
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

export function CommitteeList({
	onLoadedName,
}: {
	onLoadedName?: (name: string) => void;
}) {
	const router = useRouter();
	const pilihan = usePilihan(DASAR);
	const panel = React.useRef<HTMLDivElement>(null);
	const searchParams = useSearchParams();
	const queryClient = useQueryClient();
	const { access } = useAccess();
	const canManagePositions = hasPermission(
		access,
		"committee.positions_manage",
	);
	const tab: Tab =
		!pilihan.id && searchParams.get("tab") === "jabatan" ? "jabatan" : "daftar";
	const arah = useArah(TAB, tab);
	const [search, setSearch] = useIngatan("cari-kepanitiaan", "");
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
	const setTab = (next: Tab) =>
		router.replace(next === "daftar" ? DASAR : `${DASAR}?tab=${next}`, {
			scroll: false,
		});
	async function handleCreate(event: React.FormEvent) {
		event.preventDefault();
		setError(null);
		if (!name.trim()) {
			setError("Kepanitiaannya belum punya nama, nih.");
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
			notify.success("Kepanitiaan jadi! Sekarang susun divisinya.");
			if (row?.id) pilihan.buka(row.id);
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
	// Di layar lebar, kepanitiaan pertama langsung terbuka supaya panel kanan tidak kosong.
	const terpilih =
		tab === "daftar"
			? (pilihan.id ?? ((pilihan.lebar && rows[0]?.id) || null))
			: null;
	const kepala = (
		<div ref={panel} className="flex min-w-0 flex-col gap-4">
			<TabIkon
				label="Bagian kepanitiaan"
				pilihan={TAB}
				nilai={tab}
				ubah={setTab}
			/>
			<ModuleHeader
				title="Kepanitiaan"
				hero={{
					art: ART,
					eyebrow: "Kelola",
					stats: listQuery.data && [
						{ label: "Kepanitiaan", value: total },
						...(rows.length === total
							? [
									{
										label: "Divisi",
										value: rows.reduce((n, r) => n + r.divisionCount, 0),
									},
									{
										label: "Anggota",
										value: rows.reduce((n, r) => n + r.memberCount, 0),
									},
								]
							: []),
					],
				}}
				primaryAction={primaryAction}
				testId="committee-header"
			/>
		</div>
	);
	const daftar = (
		<DaftarModul
			label="Kepanitiaan"
			cari={
				showSearch
					? {
							label: "Cari kepanitiaan",
							contoh: "Cari nama kepanitiaan",
							nilai: search,
							ubah: setSearch,
						}
					: undefined
			}
			query={listQuery}
			items={rows}
			art={ART}
			terpilih={terpilih}
			onBuka={pilihan.buka}
			baris={(row) => {
				const status = committeeStatus(row);
				return {
					ikon: <UsersThree size={20} />,
					judul: row.name,
					meta: [
						`${row.divisionCount} divisi · ${row.memberCount} anggota`,
						row.eventCount > 0 && `dipakai ${row.eventCount} kegiatan`,
					]
						.filter(Boolean)
						.join(" · "),
					penanda: status.tone === "warning" && (
						<Badge tone="warning" showDot={false}>
							{status.label}
						</Badge>
					),
				};
			}}
			kosong={{
				title: "Belum ada kepanitiaan",
				description:
					"Buat kepanitiaan untuk dipakai sebagai sumber peserta kegiatan.",
				action: (
					<Button
						variant="primary"
						leadingIcon={<Plus size={18} weight="bold" />}
						onClick={() => setCreateOpen(true)}
					>
						Buat kepanitiaan
					</Button>
				),
			}}
		/>
	);
	return (
		<>
			<DuaPanel
				testId="screen-KEL-01"
				kepala={kepala}
				daftar={daftar}
				kunci={tab}
				arah={arah}
				terpilih={terpilih}
				art={ART}
				isi={
					terpilih && (
						<CommitteeDetail
							key={terpilih}
							committeeId={terpilih}
							onLoadedName={onLoadedName}
							tutup={() => {
								if (pilihan.id) pilihan.tutup();
							}}
						/>
					)
				}
				ajakan={{
					title: "Pilih kepanitiaan",
					description: "Pilih kepanitiaannya, nanti isinya muncul di sini.",
				}}
				penuh={
					tab === "jabatan" && (
						<div key={tab} className="k-dua-penuh" data-arah={arah}>
							<PositionCatalog
								canManage={canManagePositions}
								createRequest={positionRequest}
							/>
						</div>
					)
				}
			/>
			{!pilihan.lebar && !pilihan.id && primaryAction && (
				<TombolMelayang panel={panel} {...primaryAction} />
			)}
			<Sheet
				open={createOpen}
				onOpenChange={setCreateOpen}
				side="right"
				title="Buat kepanitiaan"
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
		</>
	);
}
