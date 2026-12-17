"use client";

import { ArrowRight, IdentificationCard, Key } from "@phosphor-icons/react";
import { Button } from "@resora/ui/components/button";
import { Segmented } from "@resora/ui/components/segmented";
import type { Route } from "next";
import Link from "next/link";
import { useRouter } from "next/navigation";
import * as React from "react";
import { AuthPillInput, AuthStage } from "@/components/auth-stage";
import { useAccess } from "@/components/providers";
import { authClient } from "@/lib/auth-client";
import { notify } from "@/lib/notify";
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
		description: "Masukkan NIM dan password akun kamu",
		identifierLabel: "NIM",
		identifierPlaceholder: "NIM",
		missingMessage: "Isi NIM dan password terlebih dahulu.",
		invalidMessage:
			"NIM atau password belum sesuai. Periksa kembali lalu coba lagi.",
	},
	dt: {
		label: "DT",
		description: "Masukkan NIM dan password akun Dorm Team kamu.",
		identifierLabel: "NIM",
		identifierPlaceholder: "NIM",
		missingMessage: "Isi NIM dan password terlebih dahulu.",
		invalidMessage:
			"NIM atau password belum sesuai. Periksa kembali lalu coba lagi.",
	},
	ditkka: {
		label: "Dit. KKA",
		description: "Masukkan username dan password akun Dit. KKA kamu.",
		identifierLabel: "Username",
		identifierPlaceholder: "Username",
		missingMessage: "Isi username dan password terlebih dahulu.",
		invalidMessage:
			"Username atau password belum sesuai. Periksa kembali lalu coba lagi.",
	},
};

export default function MasukPage() {
	const router = useRouter();
	const { access, isLoading, refetch } = useAccess();
	const [category, setCategory] = React.useState<LoginCategory>("sr");
	const [username, setUsername] = React.useState("");
	const [password, setPassword] = React.useState("");
	const [submitting, setSubmitting] = React.useState(false);

	const activeMeta = LOGIN_CATEGORY_META[category];

	React.useEffect(() => {
		if (!isLoading && access.authenticated) {
			router.replace(access.homePath as Route);
		}
	}, [access.authenticated, access.homePath, isLoading, router]);

	async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
		event.preventDefault();
		const trimmed = username.trim();
		if (!trimmed || !password) {
			notify.error(activeMeta.missingMessage);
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
				notify.error(activeMeta.invalidMessage);
				return;
			}
			await refetch();
		} catch {
			notify.error(
				"Layanan masuk belum dapat dijangkau. Periksa koneksi lalu coba lagi.",
			);
		} finally {
			setSubmitting(false);
		}
	}

	return (
		<AuthStage ariaLabel="Formulir masuk">
			{/* Login category switcher (frontend UX only; submits to the same auth endpoint) */}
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

			<h1 className="rs-text-display mt-6 mb-2 max-w-xs text-balance text-[var(--rs-ink)]">
				Masuk ke ruang kerja
			</h1>
			<p className="rs-text-subhead mb-7 max-w-xs font-medium text-[var(--rs-ink-muted)]">
				{activeMeta.description}
			</p>

			<form
				onSubmit={handleSubmit}
				className="flex w-full max-w-85 flex-col text-left"
			>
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
						href={"/lupa-password" as Route}
						className="rs-text-footnote text-[var(--rs-brand-ink)] underline-offset-4 hover:underline"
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
					trailingIcon={<ArrowRight size={18} />}
				>
					Masuk
				</Button>
			</form>
		</AuthStage>
	);
}
