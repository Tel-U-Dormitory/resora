"use client";

import { Eye, EyeSlash, Key, LockKey } from "@phosphor-icons/react";
import { Button } from "@resora/ui/components/button";
import { TextField } from "@resora/ui/components/field";
import { IconButton } from "@resora/ui/components/icon-button";
import { Sheet } from "@resora/ui/components/sheet";
import * as React from "react";
import { authClient } from "@/lib/auth-client";
import { notify } from "@/lib/notify";
import { queryClient } from "@/utils/trpc";

interface IsiPassword {
	lama: string;
	baru: string;
	ulang: string;
}
type GalatPassword = Partial<IsiPassword>;

const KOSONG: IsiPassword = { lama: "", baru: "", ulang: "" };

const periksa = ({ lama, baru, ulang }: IsiPassword): GalatPassword => ({
	...(!lama && { lama: "Isi password yang sekarang." }),
	...(baru.length < 8
		? { baru: "Pakai minimal 8 karakter." }
		: baru === lama && { baru: "Pakai password yang berbeda dari sekarang." }),
	...(ulang !== baru && { ulang: "Belum kembar sama password baru." }),
});

export function GantiPassword({
	open,
	onOpenChange,
}: {
	open: boolean;
	onOpenChange: (buka: boolean) => void;
}) {
	const [isi, setIsi] = React.useState(KOSONG);
	const [galat, setGalat] = React.useState<GalatPassword>({});
	const [tampak, setTampak] = React.useState<
		Partial<Record<keyof IsiPassword, boolean>>
	>({});
	const [menyimpan, setMenyimpan] = React.useState(false);
	React.useEffect(() => {
		if (!open) return;
		setIsi(KOSONG);
		setGalat({});
		setTampak({});
	}, [open]);
	const tunjuk = (baru: GalatPassword) => {
		setGalat(baru);
		document.getElementById(`password-${Object.keys(baru)[0]}`)?.focus();
	};
	const simpanBaru = async (event: React.FormEvent) => {
		event.preventDefault();
		const salah = periksa(isi);
		if (Object.keys(salah).length) return tunjuk(salah);
		setMenyimpan(true);
		// Sesi di perangkat lain ikut berakhir; aturan itu dipegang server.
		const { error } = await authClient
			.changePassword({ currentPassword: isi.lama, newPassword: isi.baru })
			.catch(() => ({ error: { code: "OFFLINE" } }));
		setMenyimpan(false);
		if (error) {
			if (error.code === "INVALID_PASSWORD")
				tunjuk({ lama: "Password sekarang belum pas." });
			else notify.error("Password belum tersimpan. Coba lagi, ya.");
			return;
		}
		onOpenChange(false);
		notify.success("Password diganti.");
		await queryClient.invalidateQueries();
	};
	const isian = (
		kunci: keyof IsiPassword,
		label: string,
		autoComplete: string,
		helper?: string,
	) => (
		<TextField
			id={`password-${kunci}`}
			label={label}
			helper={helper}
			autoComplete={autoComplete}
			type={tampak[kunci] ? "text" : "password"}
			value={isi[kunci]}
			error={galat[kunci]}
			leadingIcon={React.createElement(kunci === "lama" ? Key : LockKey, {
				size: 18,
			})}
			trailing={
				<IconButton
					tone="quiet"
					className="-mr-2.5"
					label={`${tampak[kunci] ? "Sembunyikan" : "Tampilkan"} ${label.toLowerCase()}`}
					icon={React.createElement(tampak[kunci] ? EyeSlash : Eye, {
						size: 18,
					})}
					onClick={() => setTampak({ ...tampak, [kunci]: !tampak[kunci] })}
				/>
			}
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
			description="Setelah disimpan, perangkat lain otomatis keluar."
			footer={
				<Button
					type="submit"
					form="ganti-password"
					variant="primary"
					block
					loading={menyimpan}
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
				{isian(
					"baru",
					"Password baru",
					"new-password",
					isi.baru.length < 8 ? "Minimal 8 karakter." : "Panjangnya sudah pas.",
				)}
				{isian(
					"ulang",
					"Ulangi password baru",
					"new-password",
					isi.ulang && isi.ulang === isi.baru ? "Sudah kembar." : undefined,
				)}
			</form>
		</Sheet>
	);
}
