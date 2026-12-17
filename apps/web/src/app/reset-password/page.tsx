"use client";

import { ArrowLeft, ArrowRight, Key } from "@phosphor-icons/react";
import { Button } from "@resora/ui/components/button";
import type { Route } from "next";
import Link from "next/link";
import * as React from "react";
import { AuthPillInput, AuthStage } from "@/components/auth-stage";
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

export default function ResetPasswordPage() {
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
			notify.error("Konfirmasi password tidak cocok.");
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
						: "Password belum dapat diperbarui. Periksa kembali lalu coba lagi.",
				);
				return;
			}
			setCompleted(true);
			notify.success("Password berhasil diperbarui.");
		} catch {
			notify.error(
				"Layanan reset password belum dapat dijangkau. Periksa koneksi lalu coba lagi.",
			);
		} finally {
			setSubmitting(false);
		}
	}

	return (
		<AuthStage ariaLabel="Formulir reset password">
			<h1 className="rs-text-display mt-7 mb-2 max-w-xs text-balance text-[var(--rs-ink)]">
				{completed ? "Password diperbarui" : "Buat password baru"}
			</h1>
			<p className="rs-text-subhead mb-7 max-w-xs font-medium text-[var(--rs-ink-muted)]">
				{completed
					? "Password akun kamu berhasil diubah. Masuk kembali menggunakan password baru."
					: "Masukkan password baru minimal 8 karakter untuk akun RESORA kamu."}
			</p>

			{completed ? (
				<div className="flex w-full max-w-85 flex-col gap-5 text-left">
					<div
						role="status"
						className="rs-text-footnote rounded-rs-md border border-[var(--rs-success-ink)] bg-[var(--rs-success-bg)] px-4 py-3.5 text-[var(--rs-success-ink)]"
					>
						Seluruh sesi lama telah dihentikan demi keamanan akun kamu.
					</div>
					<Link href={"/masuk" as Route} className="w-full">
						<Button
							type="button"
							variant="primary"
							size="lg"
							block
							trailingIcon={<ArrowRight size={18} />}
						>
							Masuk ke akun
						</Button>
					</Link>
				</div>
			) : tokenChecked && !token ? (
				<div className="flex w-full max-w-85 flex-col gap-5 text-left">
					<div
						role="alert"
						className="rs-text-footnote rounded-rs-md border border-[var(--rs-danger-ink)] bg-[var(--rs-danger-bg)] px-4 py-3.5 text-[var(--rs-danger-ink)]"
					>
						Token reset password tidak ditemukan atau tautan sudah tidak
						berlaku.
					</div>
					<Link href={"/lupa-password" as Route} className="w-full">
						<Button
							type="button"
							variant="primary"
							size="lg"
							block
							trailingIcon={<ArrowRight size={18} />}
						>
							Minta tautan reset baru
						</Button>
					</Link>
					<div className="flex justify-center">
						<Link
							href={"/masuk" as Route}
							className="rs-text-footnote inline-flex items-center gap-1.5 text-[var(--rs-brand-ink)] underline-offset-4 hover:underline"
						>
							<ArrowLeft size={14} weight="bold" aria-hidden="true" />
							<span>Kembali ke halaman masuk</span>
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
							trailingIcon={<ArrowRight size={18} />}
						>
							Simpan password baru
						</Button>
					</div>

					<div className="mt-5 flex justify-center">
						<Link
							href={"/masuk" as Route}
							className="rs-text-footnote inline-flex items-center gap-1.5 text-[var(--rs-brand-ink)] underline-offset-4 hover:underline"
						>
							<ArrowLeft size={14} weight="bold" aria-hidden="true" />
							<span>Kembali ke halaman masuk</span>
						</Link>
					</div>
				</form>
			)}
		</AuthStage>
	);
}
