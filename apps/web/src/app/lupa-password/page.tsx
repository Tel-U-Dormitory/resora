"use client";

import { ArrowLeft, ArrowRight, EnvelopeSimple } from "@phosphor-icons/react";
import { Button } from "@resora/ui/components/button";
import type { Route } from "next";
import Link from "next/link";
import * as React from "react";
import { AuthPillInput, AuthStage } from "@/components/auth-stage";
import { authClient } from "@/lib/auth-client";
import { notify } from "@/lib/notify";

export default function LupaPasswordPage() {
	const [email, setEmail] = React.useState("");
	const [submitting, setSubmitting] = React.useState(false);
	const [submittedMessage, setSubmittedMessage] = React.useState<string | null>(
		null,
	);

	async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
		event.preventDefault();
		const trimmed = email.trim().toLowerCase();
		if (!trimmed) {
			notify.error("Masukkan email akun terlebih dahulu.");
			return;
		}
		setSubmitting(true);
		try {
			const result = await authClient.requestPasswordReset({
				email: trimmed,
			});
			if (result.error) {
				notify.error(
					result.error.status === 429
						? "Terlalu banyak permintaan. Tunggu sebentar lalu coba lagi."
						: "Permintaan reset password gagal diproses. Periksa email lalu coba lagi.",
				);
				return;
			}
			const message =
				"Jika email terdaftar, tautan reset password akan dikirimkan. Periksa kotak masuk atau folder spam dalam 15 menit.";
			setSubmittedMessage(message);
			notify.success("Permintaan reset password telah dikirim.");
		} catch {
			notify.error(
				"Layanan reset password belum dapat dijangkau. Periksa koneksi lalu coba lagi.",
			);
		} finally {
			setSubmitting(false);
		}
	}

	return (
		<AuthStage ariaLabel="Formulir lupa password">
			<h1 className="rs-text-display mt-7 mb-2 max-w-xs text-balance text-[var(--rs-ink)]">
				Lupa password
			</h1>
			<p className="rs-text-subhead mb-7 max-w-xs font-medium text-[var(--rs-ink-muted)]">
				Masukkan email akun RESORA kamu untuk menerima tautan reset password.
			</p>

			{submittedMessage ? (
				<div className="flex w-full max-w-85 flex-col gap-5 text-left">
					<div
						role="status"
						className="rs-text-footnote rounded-rs-md border border-[var(--rs-success-ink)] bg-[var(--rs-success-bg)] px-4 py-3.5 text-[var(--rs-success-ink)]"
					>
						{submittedMessage}
					</div>

					<Link href={"/masuk" as Route} className="w-full">
						<Button
							type="button"
							variant="primary"
							size="lg"
							block
							leadingIcon={<ArrowLeft size={18} />}
						>
							Kembali ke halaman masuk
						</Button>
					</Link>
				</div>
			) : (
				<form
					onSubmit={handleSubmit}
					className="flex w-full max-w-85 flex-col text-left"
				>
					<AuthPillInput
						id="forgot-email"
						name="email"
						label="Email"
						type="email"
						autoComplete="email"
						placeholder="Email akun RESORA"
						value={email}
						onChange={setEmail}
						icon={<EnvelopeSimple size={18} weight="bold" />}
					/>

					<div className="mt-6">
						<Button
							type="submit"
							variant="primary"
							size="lg"
							block
							loading={submitting}
							loadingLabel="Mengirim…"
							trailingIcon={<ArrowRight size={18} />}
						>
							Kirim tautan reset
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
