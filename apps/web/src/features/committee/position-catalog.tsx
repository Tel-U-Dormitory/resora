"use client";

import { CheckCircle, PencilSimple, Prohibit } from "@phosphor-icons/react";
import { ActionMenu } from "@resora/ui/components/action-menu";
import { Button } from "@resora/ui/components/button";
import { Card } from "@resora/ui/components/card";
import { EntityCard } from "@resora/ui/components/entity-card";
import { SelectField, TextField } from "@resora/ui/components/field";
import { LoadingBar } from "@resora/ui/components/loading-bar";
import { Sheet } from "@resora/ui/components/sheet";
import { Skeleton } from "@resora/ui/components/skeleton";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as React from "react";
import { adminErrorMessage } from "@/lib/admin-errors";
import { trpc } from "@/utils/trpc";

type Scope = "ALL_COMMITTEE" | "OWN_DIVISION" | "PEER_DIVISION" | "NONE";

const SCOPE_LABEL: Record<Scope, string> = {
	ALL_COMMITTEE: "Menilai seluruh kepanitiaan",
	OWN_DIVISION: "Menilai divisi sendiri",
	PEER_DIVISION: "Menilai rekan divisi",
	NONE: "Tidak menilai",
};

type Draft = {
	code: string;
	label: string;
	evaluationScope: Scope;
	sortOrder: string;
	isNew: boolean;
};

const EMPTY: Draft = {
	code: "",
	label: "",
	evaluationScope: "PEER_DIVISION",
	sortOrder: "100",
	isNew: true,
};

const SCOPE_SHORT: Record<Scope, string> = {
	ALL_COMMITTEE: "Seluruh panitia",
	OWN_DIVISION: "Divisi sendiri",
	PEER_DIVISION: "Rekan divisi",
	NONE: "Tidak menilai",
};

export interface PositionCatalogProps {
	/** Hanya pemegang setup penilaian (KADEP HCO dst.) yang boleh mengubah. */
	canManage: boolean;
	/** Naik setiap kali header meminta "Tambah jabatan". */
	createRequest: number;
}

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
		const order = Number(draft.sortOrder);
		if (!draft.label.trim() || !Number.isInteger(order) || order < 0) {
			setError("Isi nama jabatan dan urutan (angka ≥ 0).");
			return;
		}
		try {
			await upsert.mutateAsync({
				code: draft.code.trim().toUpperCase(),
				label: draft.label.trim(),
				evaluationScope: draft.evaluationScope,
				sortOrder: order,
				isActive: true,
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
	const editDraft = (item: (typeof rows)[number]): Draft => ({
		code: item.code,
		label: item.label,
		evaluationScope: item.evaluationScope as Scope,
		sortOrder: String(item.sortOrder),
		isNew: false,
	});

	return (
		<div className="flex flex-col gap-3" data-testid="position-catalog">
			<p className="rs-text-meta text-[var(--rs-ink-muted)]">
				{canManage
					? "Lingkup menilai menentukan siapa dinilai oleh pemegang jabatan. Ketuk jabatan untuk mengubah."
					: "Lingkup menilai menentukan siapa dinilai oleh pemegang jabatan. Jabatan diatur oleh KADEP HCO."}
			</p>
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
				<div
					className="grid @min-[560px]:grid-cols-2 @min-[900px]:grid-cols-3 grid-cols-1 items-stretch gap-3"
					data-testid="position-cards"
				>
					{rows.map((item) => (
						<EntityCard
							key={item.code}
							title={item.label}
							meta={`${item.code} · menilai ${SCOPE_SHORT[item.evaluationScope as Scope]?.toLowerCase() ?? item.evaluationScope}`}
							status={
								item.isActive
									? { tone: "success", label: "Aktif" }
									: { tone: "neutral", label: "Nonaktif" }
							}
							onPress={canManage ? () => setDraft(editDraft(item)) : undefined}
							pressLabel={`Ubah jabatan ${item.label}`}
							trailing={
								canManage ? (
									<ActionMenu
										label={`Aksi untuk ${item.label}`}
										items={[
											{
												label: "Ubah",
												icon: <PencilSimple size={18} />,
												onSelect: () => setDraft(editDraft(item)),
											},
											item.isActive
												? {
														label: "Nonaktifkan",
														icon: <Prohibit size={18} />,
														tone: "danger" as const,
														onSelect: () => void flip(item.code, false),
													}
												: {
														label: "Aktifkan",
														icon: <CheckCircle size={18} />,
														onSelect: () => void flip(item.code, true),
													},
										]}
									/>
								) : undefined
							}
						/>
					))}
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
								setDraft({ ...draft, evaluationScope: e.target.value as Scope })
							}
							options={(Object.keys(SCOPE_LABEL) as Scope[]).map((value) => ({
								value,
								label: SCOPE_LABEL[value],
							}))}
						/>
						<TextField
							id="pos-order"
							label="Urutan tampil"
							inputMode="numeric"
							value={draft.sortOrder}
							onChange={(e) =>
								setDraft({ ...draft, sortOrder: e.target.value })
							}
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
