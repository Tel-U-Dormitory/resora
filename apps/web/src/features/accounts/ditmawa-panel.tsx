"use client";

import { Button } from "@resora/ui/components/button";
import { TextField } from "@resora/ui/components/field";
import { Sheet } from "@resora/ui/components/sheet";
import { useMutation } from "@tanstack/react-query";
import * as React from "react";
import { adminErrorMessage } from "@/lib/admin-errors";
import { trpc } from "@/utils/trpc";
import type { Credential } from "./credential-dialog";

/** Buat akun Ditmawa (pemantau eksternal, tanpa profil SR). */
export function DitmawaSheet({
	open,
	onClose,
	onCreated,
}: {
	open: boolean;
	onClose: () => void;
	onCreated: (credential: Credential) => void;
}) {
	const create = useMutation(
		trpc.identity.createDitmawaAccount.mutationOptions(),
	);
	const [name, setName] = React.useState("");
	const [username, setUsername] = React.useState("");
	const [email, setEmail] = React.useState("");
	const [error, setError] = React.useState<string | null>(null);

	React.useEffect(() => {
		if (open) {
			setName("");
			setUsername("");
			setEmail("");
			setError(null);
		}
	}, [open]);

	async function submit(event: React.FormEvent) {
		event.preventDefault();
		if (!name.trim() || username.trim().length < 3 || !email.trim())
			return setError("Lengkapi semua isian.");
		try {
			const res = (await create.mutateAsync({
				name: name.trim(),
				username: username.trim(),
				email: email.trim(),
			})) as { name?: string; temporaryPassword: string };
			onCreated({
				name: res.name ?? name.trim(),
				nim: username.trim(),
				password: res.temporaryPassword,
			});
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
			title="Tambah akun Ditmawa"
			footer={
				<>
					<Button variant="secondary" onClick={onClose}>
						Batal
					</Button>
					<Button
						type="submit"
						form="ditmawa-form"
						variant="primary"
						loading={create.isPending}
					>
						Buat akun
					</Button>
				</>
			}
		>
			<form id="ditmawa-form" onSubmit={submit} className="flex flex-col gap-4">
				<TextField
					id="dit-name"
					label="Nama"
					value={name}
					onChange={(e) => setName(e.target.value)}
				/>
				<TextField
					id="dit-user"
					label="Nama pengguna"
					value={username}
					onChange={(e) => setUsername(e.target.value)}
				/>
				<TextField
					id="dit-email"
					type="email"
					label="Email"
					value={email}
					onChange={(e) => setEmail(e.target.value)}
				/>
				{error && (
					<p role="alert" className="rs-text-meta text-[var(--rs-danger-ink)]">
						{error}
					</p>
				)}
			</form>
		</Sheet>
	);
}
