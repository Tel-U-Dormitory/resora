"use client";

import { IdentificationCard, Key } from "@phosphor-icons/react";
import { Button } from "@resora/ui/components/button";
import { Segmented } from "@resora/ui/components/segmented";
import * as React from "react";
import { AuthPillInput, AuthStage } from "@/components/auth-stage";
import { useAccess } from "@/components/providers";
import Link from "@/components/tautan";
import { authClient } from "@/lib/auth-client";
import { useRouter } from "@/lib/navigasi";
import { clearClientCache } from "@/utils/trpc";

type LoginCategory = "sr" | "dt" | "ditkka";

const LOGIN_CATEGORY_META: Record<
	LoginCategory,
	{
		label: string;
		description: string;
		identifierLabel: string;
		identifierPlaceholder: string;
		missingMessage: string;
		invalidMessage: string;
	}
> = {
	sr: {
		label: "SR",
		description: null,
		identifierLabel: "NIM",
		identifierPlaceholder: "NIM",
		missingMessage: "NIM dan password-nya diisi dulu, ya.",
		invalidMessage: "NIM atau password-nya belum pas. Cek lagi, ya.",
	},
	dt: {
		label: "DT",
		description: null,
		identifierLabel: "NIM",
		identifierPlaceholder: "NIM",
		missingMessage: "NIM dan password-nya diisi dulu, ya.",
		invalidMessage: "NIM atau password-nya belum pas. Cek lagi, ya.",
	},
	ditkka: {
		label: "Dit. KKA",
		description: null,
		identifierLabel: "Username",
		identifierPlaceholder: "Username",
		missingMessage: "Username dan password-nya diisi dulu, ya.",
		invalidMessage: "Username atau password-nya belum pas. Cek lagi, ya.",
	},
};

export function HalamanMasuk() {
	const router = useRouter();
	const { access, isLoading, refetch } = useAccess();
	const [category, setCategory] = React.useState<LoginCategory>("sr");
	const [username, setUsername] = React.useState("");
	const [password, setPassword] = React.useState("");
	const [submitting, setSubmitting] = React.useState(false);
	const activeMeta = LOGIN_CATEGORY_META[category];
	const [galat, setGalat] = React.useState(null);
	React.useEffect(() => setGalat(null), [username, password, category]);
	function tampilkanGalat(pesan, id) {
		setGalat(pesan);
		setTimeout(() => {
			const el = document.getElementById(id);
			el?.focus();
			el?.select();
		}, 50);
	}
	React.useEffect(() => {
		if (!isLoading && access.authenticated) {
			router.replace(access.homePath);
		}
	}, [access.authenticated, access.homePath, isLoading, router]);
	async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
		event.preventDefault();
		const trimmed = username.trim();
		if (!trimmed || !password) {
			tampilkanGalat(
				activeMeta.missingMessage,
				trimmed ? "login-password" : "login-username",
			);
			return;
		}
		setSubmitting(true);
		try {
			clearClientCache();
			const result = await authClient.signIn.username({
				username: trimmed,
				password,
			});
			if (result.error) {
				tampilkanGalat(activeMeta.invalidMessage, "login-password");
				return;
			}
			await refetch();
		} catch {
			setGalat(
				"Servernya belum bisa dihubungi. Cek koneksimu, lalu coba lagi.",
			);
		} finally {
			setSubmitting(false);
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
						placeholder={activeMeta.identifierPlaceholder}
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
						placeholder="Password"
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
				<Button
					type="submit"
					variant="primary"
					size="lg"
					block
					loading={submitting}
					loadingLabel="Memeriksa…"
				>
					Masuk
				</Button>
			</form>
		</AuthStage>
	);
}
