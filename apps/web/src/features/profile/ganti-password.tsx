"use client";

import { Eye, EyeSlash } from "@phosphor-icons/react";
import { Button } from "@resora/ui/components/button";
import { TextField } from "@resora/ui/components/field";
import { Sheet } from "@resora/ui/components/sheet";
import { useMutation } from "@tanstack/react-query";
import * as React from "react";
import { notify } from "@/lib/notify";
import { queryClient, trpc } from "@/utils/trpc";

const KOSONG = { lama: "", baru: "", ulang: "" };

const periksa = ({ lama, baru, ulang }) => ({
	...(!lama && { lama: "Isi password yang sekarang." }),
	...(baru.length < 8
		? { baru: "Pakai minimal 8 karakter." }
		: baru === lama && { baru: "Pakai password yang berbeda dari sekarang." }),
	...(ulang !== baru && { ulang: "Belum kembar sama password baru." }),
});

export function GantiPassword({ open, onOpenChange }) {
	const [isi, setIsi] = React.useState(KOSONG);
	const [galat, setGalat] = React.useState({});
	const [tampak, setTampak] = React.useState(false);
	const ganti = useMutation(trpc.profil.gantiPassword.mutationOptions());
	React.useEffect(() => {
		if (!open) return;
		setIsi(KOSONG);
		setGalat({});
		setTampak(false);
	}, [open]);
	const tunjuk = (baru) => {
		setGalat(baru);
		document.getElementById(`password-${Object.keys(baru)[0]}`)?.focus();
	};
	const simpanBaru = async (event) => {
		event.preventDefault();
		const salah = periksa(isi);
		if (Object.keys(salah).length) return tunjuk(salah);
		try {
			await ganti.mutateAsync({ lama: isi.lama, baru: isi.baru });
		} catch (e) {
			return e.message === "PASSWORD_LAMA_SALAH"
				? tunjuk({ lama: "Password sekarang belum pas." })
				: notify.error("Password belum tersimpan. Coba lagi, ya.");
		}
		onOpenChange(false);
		notify.success("Password diganti.");
		await queryClient.invalidateQueries();
	};
	const isian = (kunci, label, autoComplete, helper) => (
		<TextField
			id={`password-${kunci}`}
			label={label}
			helper={helper}
			autoComplete={autoComplete}
			type={tampak ? "text" : "password"}
			value={isi[kunci]}
			error={galat[kunci]}
			onChange={(e) => {
				setIsi({ ...isi, [kunci]: e.target.value });
				setGalat({ ...galat, [kunci]: undefined });
			}}
		/>
	);
	return (
		<Sheet
			open={open}
			onOpenChange={onOpenChange}
			side="compact"
			title="Ganti password"
			footer={
				<Button
					type="submit"
					form="ganti-password"
					variant="primary"
					block
					loading={ganti.isPending}
					loadingLabel="Menyimpan…"
				>
					Simpan password
				</Button>
			}
		>
			<form
				id="ganti-password"
				noValidate
				onSubmit={simpanBaru}
				className="flex flex-col gap-4"
			>
				{isian("lama", "Password sekarang", "current-password")}
				{isian("baru", "Password baru", "new-password", "Minimal 8 karakter.")}
				{isian("ulang", "Ulangi password baru", "new-password")}
				<Button
					type="button"
					variant="ghost"
					className="self-start"
					aria-pressed={tampak}
					leadingIcon={React.createElement(tampak ? EyeSlash : Eye, {
						size: 18,
					})}
					onClick={() => setTampak(!tampak)}
				>
					{tampak ? "Sembunyikan password" : "Tampilkan password"}
				</Button>
			</form>
		</Sheet>
	);
}
