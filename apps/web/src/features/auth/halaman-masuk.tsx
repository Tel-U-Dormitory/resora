"use client";

import { IdentificationCard, Key } from "@phosphor-icons/react";
import { Segmented } from "@resora/ui/components/segmented";
import { isLiteModeActive } from "@resora/ui/motion";
import * as React from "react";
import { AuthPillInput, AuthStage } from "@/components/auth-stage";
import { useAccess } from "@/components/providers";
import Link from "@/components/tautan";
import { aturAngkaIkon } from "@/lib/angka-ikon";
import { authClient } from "@/lib/auth-client";
import { useRouter } from "@/lib/navigasi";
import { resolveAccess } from "@/lib/rbac";
import { clearClientCache } from "@/utils/trpc";
import { type StatusMasuk, TombolMasuk } from "./tombol-masuk";

type LoginCategory = "sr" | "dt" | "ditkka";

const LOGIN_CATEGORY_META: Record<
	LoginCategory,
	{
		label: string;
		identifierLabel: string;
		missingMessage: string;
		invalidMessage: string;
	}
> = {
	sr: {
		label: "SR",
		identifierLabel: "NIM",
		missingMessage: "NIM dan password-nya diisi dulu, ya.",
		invalidMessage: "NIM atau password-nya belum pas. Cek lagi, ya.",
	},
	dt: {
		label: "DT",
		identifierLabel: "NIM",
		missingMessage: "NIM dan password-nya diisi dulu, ya.",
		invalidMessage: "NIM atau password-nya belum pas. Cek lagi, ya.",
	},
	ditkka: {
		label: "Dit. KKA",
		identifierLabel: "Username",
		missingMessage: "Username dan password-nya diisi dulu, ya.",
		invalidMessage: "Username atau password-nya belum pas. Cek lagi, ya.",
	},
};

/** Waktu paling singkat tiap tahap tombol, supaya perubahan bentuknya tidak terpotong. */
const MEMUAT_MIN_MS = 700;
const SUKSES_MS = 1100;

const tunda = (ms: number) =>
	new Promise((selesai) => setTimeout(selesai, isLiteModeActive() ? 0 : ms));

export function HalamanMasuk() {
	const router = useRouter();
	const { access, isLoading, refetch } = useAccess();
	const [category, setCategory] = React.useState<LoginCategory>("sr");
	const [username, setUsername] = React.useState("");
	const [password, setPassword] = React.useState("");
	const [status, setStatus] = React.useState<StatusMasuk>("siap");
	const activeMeta = LOGIN_CATEGORY_META[category];
	const [galat, setGalat] = React.useState<string | null>(null);
	React.useEffect(() => setGalat(null), [username, password, category]);
	// Sesudah keluar akun atau sesinya habis, angka di ikon tidak boleh tertinggal.
	React.useEffect(() => aturAngkaIkon(0), []);
	function tampilkanGalat(pesan: string, id: string) {
		setGalat(pesan);
		setTimeout(() => {
			const el = document.getElementById(id) as HTMLInputElement | null;
			el?.focus();
			el?.select();
		}, 50);
	}
	React.useEffect(() => {
		if (isLoading || !access.authenticated || status === "memuat") return;
		// Yang baru masuk melihat centangnya dulu; yang sesinya masih ada langsung lewat.
		const pewaktu = setTimeout(
			() => router.replace(access.homePath),
			status === "sukses" ? SUKSES_MS : 0,
		);
		return () => clearTimeout(pewaktu);
	}, [access.authenticated, access.homePath, isLoading, router, status]);
	async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (status !== "siap") return;
		const trimmed = username.trim();
		if (!trimmed || !password) {
			tampilkanGalat(
				activeMeta.missingMessage,
				trimmed ? "login-password" : "login-username",
			);
			return;
		}
		setStatus("memuat");
		let berhasil = false;
		try {
			clearClientCache();
			const [result] = await Promise.all([
				authClient.signIn.username({ username: trimmed, password }),
				tunda(MEMUAT_MIN_MS),
			]);
			if (result.error) {
				tampilkanGalat(activeMeta.invalidMessage, "login-password");
				return;
			}
			const { data } = await refetch();
			berhasil = resolveAccess(data).authenticated;
			if (!berhasil) setGalat("Akunmu belum berhasil dibuka. Coba lagi, ya.");
		} catch {
			setGalat(
				"Servernya belum bisa dihubungi. Cek koneksimu, lalu coba lagi.",
			);
		} finally {
			setStatus(berhasil ? "sukses" : "siap");
		}
	}
	return (
		<AuthStage ariaLabel="Formulir masuk">
			<div className="mt-5 w-full max-w-85">
				<Segmented
					ariaLabel="Pilih kategori akun masuk"
					fullWidth
					value={category}
					onValueChange={(next) => {
						setCategory(next);
					}}
					options={[
						{
							value: "sr",
							label: LOGIN_CATEGORY_META.sr.label,
							testId: "login-category-sr",
						},
						{
							value: "dt",
							label: LOGIN_CATEGORY_META.dt.label,
							testId: "login-category-dt",
						},
						{
							value: "ditkka",
							label: LOGIN_CATEGORY_META.ditkka.label,
							testId: "login-category-ditkka",
						},
					]}
				/>
			</div>
			<h1 className="rs-text-page-title mt-6 mb-2 max-w-xs text-balance text-[var(--rs-ink)]">
				Masuk ke ruang kerja
			</h1>
			<div className="mb-5" />
			<form
				onSubmit={handleSubmit}
				noValidate
				className="flex w-full max-w-85 flex-col text-left"
			>
				{galat && (
					<p
						role="alert"
						className="rs-text-support mb-3.5 rounded-rs-md bg-[var(--rs-danger-bg)] px-3.5 py-2.5 text-[var(--rs-danger-ink)]"
					>
						{galat}
					</p>
				)}
				<div className="flex flex-col gap-3.5">
					<AuthPillInput
						id="login-username"
						name="username"
						label={activeMeta.identifierLabel}
						autoComplete="username"
						value={username}
						onChange={setUsername}
						icon={<IdentificationCard size={18} weight="bold" />}
					/>
					<AuthPillInput
						id="login-password"
						name="password"
						label="Password"
						type="password"
						autoComplete="current-password"
						value={password}
						onChange={setPassword}
						icon={<Key size={18} weight="bold" />}
						showToggle
					/>
				</div>
				<div className="mt-2.5 mb-5 flex justify-end">
					<Link
						href="/lupa-password"
						className="rs-text-action text-[var(--rs-brand-ink)] underline-offset-4 hover:underline"
					>
						Lupa password?
					</Link>
				</div>
				<TombolMasuk status={status} />
			</form>
		</AuthStage>
	);
}
