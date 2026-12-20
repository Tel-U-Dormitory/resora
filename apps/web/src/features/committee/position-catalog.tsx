"use client";

import {
	CheckCircle,
	IdentificationBadge,
	PencilSimple,
	Plus,
	Prohibit,
} from "@phosphor-icons/react";
import { ActionMenu } from "@resora/ui/components/action-menu";
import { Badge } from "@resora/ui/components/badge";
import { Button } from "@resora/ui/components/button";
import { SelectField, TextField } from "@resora/ui/components/field";
import { ListRow } from "@resora/ui/components/list-row";
import { SectionCard } from "@resora/ui/components/section-card";
import { Sheet } from "@resora/ui/components/sheet";
import { SkeletonRow } from "@resora/ui/components/skeleton";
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

/** Master jabatan kepanitiaan + relasi penilai (lingkup penilaian per jabatan). */
export function PositionCatalog() {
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

	return (
		<SectionCard
			as="div"
			title="Master jabatan"
			count={(query.data ?? []).length}
			meta="Jabatan panitia dan lingkup penilaiannya."
			data-testid="position-catalog"
			trailing={
				<Button
					variant="secondary"
					size="sm"
					leadingIcon={<Plus size={16} weight="bold" />}
					onClick={() => setDraft(EMPTY)}
				>
					Tambah
				</Button>
			}
		>
			{error && !draft && (
				<p
					role="alert"
					className="rs-text-meta mb-2 text-[var(--rs-danger-ink)]"
				>
					{error}
				</p>
			)}
			{query.isLoading ? (
				<>
					<SkeletonRow />
					<SkeletonRow />
				</>
			) : (
				<ul className="-mx-2 flex flex-col">
					{(query.data ?? []).map((item) => (
						<li
							key={item.code}
							className="[&+&]:border-[var(--rs-line)] [&+&]:border-t"
						>
							<ListRow
								leading={
									<span
										aria-hidden="true"
										className="inline-flex size-9 shrink-0 items-center justify-center rounded-rs-full bg-[var(--rs-brand-tint)] text-[var(--rs-brand-ink)]"
									>
										<IdentificationBadge size={18} weight="bold" />
									</span>
								}
								title={item.label}
								meta={`${item.code} · ${SCOPE_LABEL[item.evaluationScope as Scope] ?? item.evaluationScope}`}
								trailing={
									<span className="flex items-center gap-1">
										{!item.isActive && <Badge tone="neutral">Nonaktif</Badge>}
										<ActionMenu
											label={`Aksi untuk ${item.label}`}
											items={[
												{
													label: "Ubah",
													icon: <PencilSimple size={18} />,
													onSelect: () =>
														setDraft({
															code: item.code,
															label: item.label,
															evaluationScope: item.evaluationScope as Scope,
															sortOrder: String(item.sortOrder),
															isNew: false,
														}),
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
									</span>
								}
							/>
						</li>
					))}
				</ul>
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
		</SectionCard>
	);
}
