"use client";

import { Label } from "@resora/ui/components/label";
import { Select } from "@resora/ui/components/select";
import { useState } from "react";
import { Page, PageBanner } from "@/components/native/page";
import { Card, CardContent } from "@/components/ui/card";
import AccountCreateForm from "./account-create-form";
import DitmawaAccountForm from "./ditmawa-account-form";
import DtAccountCreateForm from "./dt-account-create-form";

const accountRoles = ["sr", "dt", "ditmawa"] as const;
type AccountRole = (typeof accountRoles)[number];

function parseAccountRole(value: unknown): AccountRole {
	return accountRoles.includes(value as AccountRole)
		? (value as AccountRole)
		: "sr";
}

const ROLE_OPTIONS: Record<AccountRole, { label: string; hint: string }> = {
	sr: {
		label: "Senior Resident (SR)",
		hint: "Pengurus SR dengan periode menjabat, departemen, jabatan, dan gedung.",
	},
	dt: {
		label: "Dorm Team (DT)",
		hint: "Akun DT langsung aktif sesuai masa tugas, tanpa tahap calon.",
	},
	ditmawa: {
		label: "Ditmawa",
		hint: "Akun pengawas institusi, hanya baca. Tanpa NIM, departemen, atau periode.",
	},
};

/** Halaman Tambah akun SUPERADMIN: satu dropdown role, form menyesuaikan. */
export default function AccountCreatePage({
	initialRole,
}: {
	/** Raw `?role=` value; unknown values fall back to SR. */
	initialRole?: string | string[];
}) {
	const [role, setRole] = useState<AccountRole>(() =>
		parseAccountRole(initialRole),
	);

	return (
		<Page
			title="Tambah akun"
			subtitle="Pilih jenis akun, lalu lengkapi data sesuai role"
			back="/admin/users"
			className="resora-administration mx-auto w-full max-w-3xl"
		>
			<Card>
				<CardContent className="space-y-2">
					<Label htmlFor="new-account-role">Jenis akun</Label>
					<Select
						id="new-account-role"
						value={role}
						onChange={(event) => {
							const next = parseAccountRole(event.target.value);
							setRole(next);
							// Keep the selection shareable/reload-safe without a navigation.
							window.history.replaceState(
								null,
								"",
								`/admin/users/new?role=${next}`,
							);
						}}
					>
						{accountRoles.map((value) => (
							<option key={value} value={value}>
								{ROLE_OPTIONS[value].label}
							</option>
						))}
					</Select>
					<p className="text-body text-muted-foreground">
						{ROLE_OPTIONS[role].hint}
					</p>
				</CardContent>
			</Card>
			<PageBanner tone="info">
				Password awal dihasilkan otomatis, hanya ditampilkan sekali, dan wajib
				diganti saat login pertama.
			</PageBanner>
			{role === "sr" ? (
				<AccountCreateForm key="sr" />
			) : role === "dt" ? (
				<DtAccountCreateForm key="dt" />
			) : (
				<DitmawaAccountForm key="ditmawa" />
			)}
		</Page>
	);
}
