"use client";

import { Button } from "@resora/ui/components/button";
import { SelectField, TextField } from "@resora/ui/components/field";
import { Segmented } from "@resora/ui/components/segmented";
import { Sheet } from "@resora/ui/components/sheet";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import * as React from "react";
import { adminErrorMessage } from "@/lib/admin-errors";
import { notify } from "@/lib/notify";
import { trpc } from "@/utils/trpc";
import type { Credential } from "./credential-dialog";

export type AccountRow = {
	userId: string;
	updatedAt: string | Date;
	nim: string;
	name: string;
	email: string;
	departmentCode: string;
	positionCode: string;
	buildingCode: string | null;
	isActive: boolean;
};

export type References = {
	departments: { code: string; name: string }[];
	positions: { code: string; name: string; departmentCodes: string[] }[];
	buildings: { code: string; name: string }[];
};

type Form = {
	name: string;
	nim: string;
	email: string;
	departmentCode: string;
	positionCode: string;
	buildingCode: string;
	isActive: boolean;
};

const BLANK: Form = {
	name: "",
	nim: "",
	email: "",
	departmentCode: "",
	positionCode: "",
	buildingCode: "",
	isActive: true,
};

/** Tambah akun (account == null) atau ubah akun yang ada. */
export function AccountFormSheet({
	open,
	account,
	references,
	onClose,
	onCreated,
}: {
	open: boolean;
	account: AccountRow | null;
	references: References;
	onClose: () => void;
	onCreated: (credential: Credential) => void;
}) {
	const queryClient = useQueryClient();
	const create = useMutation(trpc.identity.createAccount.mutationOptions());
	const edit = useMutation(trpc.identity.updateAccount.mutationOptions());
	const [form, setForm] = React.useState<Form>(BLANK);
	const [error, setError] = React.useState<string | null>(null);

	React.useEffect(() => {
		if (!open) return;
		setError(null);
		setForm(
			account
				? {
						name: account.name,
						nim: account.nim,
						email: account.email,
						departmentCode: account.departmentCode,
						positionCode: account.positionCode,
						buildingCode: account.buildingCode ?? "",
						isActive: account.isActive,
					}
				: BLANK,
		);
	}, [open, account]);

	const positions = references.positions.filter(
		(p) =>
			!form.departmentCode || p.departmentCodes.includes(form.departmentCode),
	);
	const patch = (next: Partial<Form>) =>
		setForm((cur) => ({ ...cur, ...next }));

	async function submit(event: React.FormEvent) {
		event.preventDefault();
		setError(null);
		if (
			!form.name.trim() ||
			!form.email.trim() ||
			!form.departmentCode ||
			!form.positionCode ||
			!form.buildingCode ||
			(!account && form.nim.trim().length < 3)
		) {
			setError("Lengkapi semua isian bertanda wajib.");
			return;
		}
		try {
			if (account) {
				await edit.mutateAsync({
					userId: account.userId,
					name: form.name.trim(),
					email: form.email.trim(),
					departmentCode: form.departmentCode,
					positionCode: form.positionCode,
					buildingCode: form.buildingCode,
					isActive: form.isActive,
					expectedUpdatedAt: new Date(account.updatedAt).toISOString(),
				});
				notify.success("Akun diperbarui.");
			} else {
				const created = await create.mutateAsync({
					name: form.name.trim(),
					nim: form.nim.trim(),
					email: form.email.trim(),
					departmentCode: form.departmentCode,
					positionCode: form.positionCode,
					buildingCode: form.buildingCode,
				});
				onCreated({
					name: created.name,
					nim: created.nim,
					password: created.temporaryPassword,
				});
			}
			await queryClient.invalidateQueries();
			onClose();
		} catch (err) {
			setError(adminErrorMessage(err));
		}
	}

	return (
		<Sheet
			open={open}
			onOpenChange={(next) => !next && onClose()}
			side="right"
			title={account ? "Ubah akun" : "Tambah akun"}
			description={
				account
					? "NIM tidak bisa diubah."
					: "Kata sandi sementara dibuat otomatis dan tampil sekali."
			}
			footer={
				<>
					<Button variant="secondary" onClick={onClose}>
						Batal
					</Button>
					<Button
						type="submit"
						form="account-form"
						variant="primary"
						loading={create.isPending || edit.isPending}
						loadingLabel="Menyimpan…"
					>
						Simpan
					</Button>
				</>
			}
		>
			<form id="account-form" onSubmit={submit} className="flex flex-col gap-4">
				<TextField
					id="acc-name"
					label="Nama lengkap"
					value={form.name}
					onChange={(e) => patch({ name: e.target.value })}
				/>
				<TextField
					id="acc-nim"
					label="NIM"
					value={form.nim}
					disabled={account !== null}
					onChange={(e) => patch({ nim: e.target.value })}
				/>
				<TextField
					id="acc-email"
					type="email"
					label="Email"
					value={form.email}
					onChange={(e) => patch({ email: e.target.value })}
				/>
				<SelectField
					id="acc-dept"
					label="Departemen"
					placeholder="Pilih departemen"
					value={form.departmentCode}
					onChange={(e) =>
						patch({ departmentCode: e.target.value, positionCode: "" })
					}
					options={references.departments.map((d) => ({
						value: d.code,
						label: d.name,
					}))}
				/>
				<SelectField
					id="acc-pos"
					label="Jabatan"
					placeholder="Pilih jabatan"
					value={form.positionCode}
					onChange={(e) => patch({ positionCode: e.target.value })}
					options={positions.map((p) => ({ value: p.code, label: p.name }))}
				/>
				<SelectField
					id="acc-building"
					label="Gedung"
					placeholder="Pilih gedung"
					value={form.buildingCode}
					onChange={(e) => patch({ buildingCode: e.target.value })}
					options={references.buildings.map((b) => ({
						value: b.code,
						label: b.name,
					}))}
				/>
				{account && (
					<Segmented
						ariaLabel="Status akun"
						fullWidth
						value={form.isActive ? "on" : "off"}
						onValueChange={(v) => patch({ isActive: v === "on" })}
						options={[
							{ value: "on", label: "Aktif" },
							{ value: "off", label: "Nonaktif" },
						]}
					/>
				)}
				{error && (
					<p role="alert" className="rs-text-meta text-[var(--rs-danger-ink)]">
						{error}
					</p>
				)}
			</form>
		</Sheet>
	);
}
