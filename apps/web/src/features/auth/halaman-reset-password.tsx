"use client";

import { Key } from "@phosphor-icons/react";
import { Button } from "@resora/ui/components/button";
import * as React from "react";
import { AuthPillInput, AuthStage } from "@/components/auth-stage";
import Link from "@/components/tautan";
import { authClient } from "@/lib/auth-client";
import { notify } from "@/lib/notify";

const MIN_PASSWORD_LENGTH = 8;

function extractResetToken(): string | null {
	if (typeof window === "undefined") return null;
	const hashToken = new URLSearchParams(window.location.hash.slice(1)).get(
		"token",
	);
	if (hashToken) return hashToken;
	return new URLSearchParams(window.location.search).get("token");
}

export function HalamanResetPassword() {
	const [token, setToken] = React.useState<string | null>(null);
	const [tokenChecked, setTokenChecked] = React.useState(false);
	const [newPassword, setNewPassword] = React.useState("");
	const [confirmPassword, setConfirmPassword] = React.useState("");
	const [submitting, setSubmitting] = React.useState(false);
	const [completed, setCompleted] = React.useState(false);
	React.useEffect(() => {
		setToken(extractResetToken());
		setTokenChecked(true);
	}, []);
	async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (!token) {
			notify.error(
				"Tautan reset password tidak valid. Minta tautan reset baru.",
			);
			return;
		}
		if (newPassword.length < MIN_PASSWORD_LENGTH) {
			notify.error(`Password baru minimal ${MIN_PASSWORD_LENGTH} karakter.`);
			return;
		}
		if (newPassword !== confirmPassword) {
			notify.error("Dua password-nya belum kembar. Cek lagi, ya.");
			return;
		}
		setSubmitting(true);
		try {
			const result = await authClient.resetPassword({
				newPassword,
				token,
			});
			if (result.error) {
				notify.error(
					result.error.code === "INVALID_TOKEN"
						? "Tautan reset password tidak valid atau sudah kedaluwarsa. Minta tautan baru."
						: "Password belum berganti. Cek lagi isiannya, lalu coba lagi.",
				);
				return;
			}
			setCompleted(true);
			notify.success("Password baru siap dipakai!");
		} catch {
			notify.error(
				"Servernya belum bisa dihubungi. Cek koneksimu, lalu coba lagi.",
			);
		} finally {
			setSubmitting(false);
		}
	}
	return (
		<AuthStage ariaLabel="Formulir reset password">
			<h1 className="rs-text-page-title mt-7 mb-2 max-w-xs text-balance text-[var(--rs-ink)]">
				{completed ? "Password diperbarui" : "Buat password baru"}
			</h1>
			<p className="rs-text-support mb-7 max-w-xs text-[var(--rs-ink-muted)]">
				{completed
					? "Password-mu sudah ganti. Masuk lagi pakai yang baru, ya."
					: 'Bikin yang baru, minimal 8 karakter. Jangan "12345678", ya.'}
			</p>
			{completed ? (
				<div className="flex w-full max-w-85 flex-col gap-5 text-left">
					<div
						role="status"
						className="rs-text-meta rounded-rs-md border border-[var(--rs-success-ink)] bg-[var(--rs-success-bg)] px-4 py-3.5 text-[var(--rs-success-ink)]"
					>
						Seluruh sesi lama sudah dihentikan demi keamanan akun kamu.
					</div>
					<Link href="/masuk" className="w-full">
						<Button type="button" variant="primary" size="lg" block>
							Masuk ke akun
						</Button>
					</Link>
				</div>
			) : tokenChecked && !token ? (
				<div className="flex w-full max-w-85 flex-col gap-5 text-left">
					<div
						role="alert"
						className="rs-text-meta rounded-rs-md border border-[var(--rs-danger-ink)] bg-[var(--rs-danger-bg)] px-4 py-3.5 text-[var(--rs-danger-ink)]"
					>
						Token reset password tidak ditemukan atau tautan sudah tidak
						berlaku.
					</div>
					<Link href="/lupa-password" className="w-full">
						<Button type="button" variant="primary" size="lg" block>
							Minta tautan reset baru
						</Button>
					</Link>
					<div className="flex justify-center">
						<Link
							href="/masuk"
							className="rs-text-action inline-flex items-center text-[var(--rs-brand-ink)] underline-offset-4 hover:underline"
						>
							Kembali ke halaman masuk
						</Link>
					</div>
				</div>
			) : (
				<form
					onSubmit={handleSubmit}
					className="flex w-full max-w-85 flex-col text-left"
				>
					<div className="flex flex-col gap-3.5">
						<AuthPillInput
							id="reset-new-password"
							name="newPassword"
							label="Password baru"
							type="password"
							autoComplete="new-password"
							placeholder="Password baru"
							value={newPassword}
							onChange={setNewPassword}
							minLength={MIN_PASSWORD_LENGTH}
							icon={<Key size={18} weight="bold" />}
							showToggle
						/>
						<AuthPillInput
							id="reset-confirm-password"
							name="confirmPassword"
							label="Konfirmasi password baru"
							type="password"
							autoComplete="new-password"
							placeholder="Konfirmasi password baru"
							value={confirmPassword}
							onChange={setConfirmPassword}
							minLength={MIN_PASSWORD_LENGTH}
							icon={<Key size={18} weight="bold" />}
							showToggle
						/>
					</div>
					<div className="mt-6">
						<Button
							type="submit"
							variant="primary"
							size="lg"
							block
							loading={submitting}
							loadingLabel="Menyimpan…"
						>
							Simpan password baru
						</Button>
					</div>
					<div className="mt-5 flex justify-center">
						<Link
							href="/masuk"
							className="rs-text-action inline-flex items-center text-[var(--rs-brand-ink)] underline-offset-4 hover:underline"
						>
							Kembali ke halaman masuk
						</Link>
					</div>
				</form>
			)}
		</AuthStage>
	);
}
