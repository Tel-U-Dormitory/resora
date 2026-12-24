"use client";

import { CheckCircle, PencilSimple, Prohibit } from "@phosphor-icons/react";
import { ActionMenu } from "@resora/ui/components/action-menu";
import { Badge } from "@resora/ui/components/badge";
import { Button } from "@resora/ui/components/button";
import { Card } from "@resora/ui/components/card";
import { SelectField, TextField } from "@resora/ui/components/field";
import { LoadingBar } from "@resora/ui/components/loading-bar";
import { Sheet } from "@resora/ui/components/sheet";
import { Skeleton } from "@resora/ui/components/skeleton";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as React from "react";
import type { AksiGeser } from "@/components/pola/geser-aksi";
import { GeserAksi } from "@/components/pola/geser-aksi";
import { Urutkan } from "@/components/pola/urutkan";
import { adminErrorMessage } from "@/lib/admin-errors";
import { entri } from "@/lib/entri";
import type { Keluaran } from "@/lib/tipe-api";
import { trpc } from "@/utils/trpc";

type Jabatan = Keluaran["committee"]["listPositionCatalog"][number];

type Scope = "ALL_COMMITTEE" | "OWN_DIVISION" | "PEER_DIVISION" | "NONE";

type Draft = {
	code: string;
	label: string;
	evaluationScope: Scope;
	/** Kosong untuk jabatan baru: urutannya paling akhir. */
	sortOrder?: number;
	isActive?: boolean;
	isNew: boolean;
};

export interface PositionCatalogProps {
	/** Hanya pemegang setup penilaian (KADEP HCO dst.) yang boleh mengubah. */
	canManage: boolean;
	/** Naik setiap kali header meminta "Tambah jabatan". */
	createRequest: number;
}

const SCOPE_LABEL: Record<Scope, string> = {
	ALL_COMMITTEE: "Menilai seluruh kepanitiaan",
	OWN_DIVISION: "Menilai divisi sendiri",
	PEER_DIVISION: "Menilai rekan divisi",
	NONE: "Tidak menilai",
};

const EMPTY: Draft = {
	code: "",
	label: "",
	evaluationScope: "PEER_DIVISION",
	isNew: true,
};

const SCOPE_SHORT: Record<Scope, string> = {
	ALL_COMMITTEE: "Seluruh panitia",
	OWN_DIVISION: "Divisi sendiri",
	PEER_DIVISION: "Rekan divisi",
	NONE: "Tidak menilai",
};

/** Master jabatan kepanitiaan + relasi penilai (lingkup penilaian per jabatan). */
export function PositionCatalog({
	canManage,
	createRequest,
}: PositionCatalogProps) {
	const queryClient = useQueryClient();
	const query = useQuery({
		...trpc.committee.listPositionCatalog.queryOptions(),
		retry: false,
	});
	const upsert = useMutation(
		trpc.committee.upsertPositionCatalog.mutationOptions(),
	);
	const toggle = useMutation(
		trpc.committee.togglePositionCatalog.mutationOptions(),
	);
	const [draft, setDraft] = React.useState<Draft | null>(null);
	const [error, setError] = React.useState<string | null>(null);
	React.useEffect(() => {
		if (createRequest > 0 && canManage) {
			setError(null);
			setDraft(EMPTY);
		}
	}, [createRequest, canManage]);
	async function save(event: React.FormEvent) {
		event.preventDefault();
		if (!draft) return;
		setError(null);
		if (!draft.label.trim()) return setError("Isi nama jabatannya.");
		// Jabatan baru masuk di urutan terakhir; letaknya diatur dengan menggeser.
		const sortOrder =
			draft.sortOrder ??
			Math.min(1000, Math.max(0, ...rows.map((r) => r.sortOrder)) + 10);
		try {
			await upsert.mutateAsync({
				code: draft.code.trim().toUpperCase(),
				label: draft.label.trim(),
				evaluationScope: draft.evaluationScope,
				sortOrder,
				isActive: draft.isActive ?? true,
			});
			await queryClient.invalidateQueries();
			setDraft(null);
		} catch (err) {
			setError(adminErrorMessage(err));
		}
	}
	async function flip(code: string, isActive: boolean) {
		try {
			await toggle.mutateAsync({ code, isActive });
			await queryClient.invalidateQueries();
		} catch (err) {
			setError(adminErrorMessage(err));
		}
	}
	const rows = query.data ?? [];
	async function susun(baru: readonly Jabatan[]) {
		setError(null);
		try {
			for (const [
				i,
				{ code, label, evaluationScope, isActive, sortOrder },
			] of baru.entries())
				if (sortOrder !== (i + 1) * 10)
					await upsert.mutateAsync({
						code,
						label,
						evaluationScope,
						isActive,
						sortOrder: (i + 1) * 10,
					});
			await queryClient.invalidateQueries();
		} catch (err) {
			setError(adminErrorMessage(err));
			return false;
		}
	}
	const editDraft = (item: (typeof rows)[number]): Draft => ({
		code: item.code,
		label: item.label,
		evaluationScope: item.evaluationScope,
		sortOrder: item.sortOrder,
		isActive: item.isActive,
		isNew: false,
	});
	const aksiJabatan = (item: Jabatan): AksiGeser[] => [
		{
			label: "Ubah",
			icon: <PencilSimple size={18} />,
			onSelect: () => setDraft(editDraft(item)),
		},
		item.isActive
			? {
					label: "Nonaktifkan",
					pendek: "Nonaktif",
					icon: <Prohibit size={18} />,
					tone: "danger",
					onSelect: () => void flip(item.code, false),
				}
			: {
					label: "Aktifkan",
					icon: <CheckCircle size={18} />,
					onSelect: () => void flip(item.code, true),
				},
	];
	return (
		<div className="flex flex-col gap-3" data-testid="position-catalog">
			{canManage && rows.length > 1 && (
				<p className="rs-text-support text-[var(--rs-ink-muted)]">
					Geser untuk mengatur urutan. Jabatan teratas tampil lebih dulu di
					daftar anggota.
				</p>
			)}
			{error && !draft && (
				<p role="alert" className="rs-text-meta text-[var(--rs-danger-ink)]">
					{error}
				</p>
			)}
			{query.isLoading ? (
				<Card className="flex flex-col gap-4">
					<LoadingBar label="Memuat jabatan" />
					<div className="grid @min-[560px]:grid-cols-2 @min-[900px]:grid-cols-3 grid-cols-1 gap-3">
						<Skeleton className="h-24" />
						<Skeleton className="h-24" />
						<Skeleton className="h-24" />
					</div>
				</Card>
			) : (
				<div data-testid="position-cards">
					<Urutkan
						items={rows}
						kunci={(item) => item.code}
						nama={(item) => item.label}
						onUbah={susun}
						label="Jabatan kepanitiaan"
						className="k-jabatan"
					>
						{(item, _i, pegangan) => (
							<GeserAksi items={aksiJabatan(item)} nama={item.label}>
								<div className="k-situs-baris">
									{canManage ? pegangan : null}
									{React.createElement(
										canManage ? "button" : "div",
										{
											...(canManage && {
												type: "button",
												onClick: () => setDraft(editDraft(item)),
												"aria-label": `Ubah jabatan ${item.label}`,
											}),
											className: "k-situs-buka",
										},
										<span className="min-w-0 flex-1">
											<span className="rs-text-item block">{item.label}</span>
											<span className="rs-text-meta block text-[var(--rs-ink-muted)]">
												{`${item.code} · menilai ${SCOPE_SHORT[item.evaluationScope]?.toLowerCase() ?? item.evaluationScope}`}
											</span>
										</span>,
										!item.isActive && <Badge tone="neutral">Nonaktif</Badge>,
									)}
									{canManage && (
										<ActionMenu
											label={`Aksi untuk ${item.label}`}
											items={aksiJabatan(item)}
										/>
									)}
								</div>
							</GeserAksi>
						)}
					</Urutkan>
				</div>
			)}
			<Sheet
				open={draft !== null}
				onOpenChange={(open) => !open && setDraft(null)}
				side="right"
				title={draft?.isNew ? "Tambah jabatan" : "Ubah jabatan"}
				description="Lingkup penilaian menentukan siapa dinilai oleh pemegang jabatan ini."
				footer={
					<>
						<Button variant="secondary" onClick={() => setDraft(null)}>
							Batal
						</Button>
						<Button
							type="submit"
							form="position-form"
							variant="primary"
							loading={upsert.isPending}
							loadingLabel="Menyimpan…"
						>
							Simpan
						</Button>
					</>
				}
			>
				{draft && (
					<form
						id="position-form"
						onSubmit={save}
						className="flex flex-col gap-4"
					>
						<TextField
							id="pos-code"
							label="Kode jabatan"
							helper="Huruf besar, angka, garis bawah. Tidak bisa diubah setelah dibuat."
							value={draft.code}
							disabled={!draft.isNew}
							onChange={(e) => setDraft({ ...draft, code: e.target.value })}
						/>
						<TextField
							id="pos-label"
							label="Nama jabatan"
							value={draft.label}
							onChange={(e) => setDraft({ ...draft, label: e.target.value })}
						/>
						<SelectField
							id="pos-scope"
							label="Lingkup penilaian"
							value={draft.evaluationScope}
							onChange={(e) =>
								setDraft({
									...draft,
									evaluationScope: e.target.value as Scope,
								})
							}
							options={entri(SCOPE_LABEL).map(([value, label]) => ({
								value,
								label,
							}))}
						/>
						{error && (
							<p
								role="alert"
								className="rs-text-meta text-[var(--rs-danger-ink)]"
							>
								{error}
							</p>
						)}
					</form>
				)}
			</Sheet>
		</div>
	);
}
