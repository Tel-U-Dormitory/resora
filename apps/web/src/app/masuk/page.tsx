"use client";

import { ArrowRight, Eye, EyeSlash, Lock, User } from "@phosphor-icons/react";
import { Button } from "@resora/ui/components/button";
import { Card, CardBody, CardHeader } from "@resora/ui/components/card";
import { TextField } from "@resora/ui/components/field";
import { Segmented } from "@resora/ui/components/segmented";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import * as React from "react";
import { useAccess, useThemeSettings } from "@/components/providers";
import { authClient } from "@/lib/auth-client";
import { clearClientCache } from "@/utils/trpc";

export default function MasukPage() {
	const router = useRouter();
	const { access, isLoading, refetch } = useAccess();
	const { theme, setTheme } = useThemeSettings();
	const [username, setUsername] = React.useState("");
	const [password, setPassword] = React.useState("");
	const [showPassword, setShowPassword] = React.useState(false);
	const [submitting, setSubmitting] = React.useState(false);
	const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
	const themePickerRef = React.useRef<HTMLDivElement>(null);

	function handleThemeChange(next: "light" | "dark") {
		const rect = themePickerRef.current?.getBoundingClientRect();
		const origin = rect
			? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
			: undefined;
		setTheme(next, origin);
	}

	React.useEffect(() => {
		if (!isLoading && access.authenticated) {
			router.replace(access.homePath as Route);
		}
	}, [access.authenticated, access.homePath, isLoading, router]);

	async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
		event.preventDefault();
		const trimmed = username.trim();
		if (!trimmed || !password) {
			setErrorMessage("Isi NIM atau username serta password terlebih dahulu.");
			return;
		}
		setErrorMessage(null);
		setSubmitting(true);
		try {
			clearClientCache();
			const result = await authClient.signIn.username({
				username: trimmed,
				password,
			});
			if (result.error) {
				setErrorMessage(
					"NIM, username, atau password belum sesuai. Periksa kembali lalu coba lagi.",
				);
				return;
			}
			await refetch();
		} catch {
			setErrorMessage(
				"Layanan masuk belum dapat dijangkau. Periksa koneksi lalu coba lagi.",
			);
		} finally {
			setSubmitting(false);
		}
	}

	return (
		<main className="rs-ambient-shell flex min-h-dvh items-center justify-center px-4 py-8">
			<div className="rs-page-enter w-full max-w-md">
				<div ref={themePickerRef} className="mb-4 flex justify-end">
					<Segmented
						ariaLabel="Pilih tema masuk"
						value={theme}
						onValueChange={handleThemeChange}
						options={[
							{ value: "light", label: "Terang" },
							{ value: "dark", label: "Gelap" },
						]}
					/>
				</div>
				<div className="mb-6 text-center">
					<p className="rs-text-eyebrow mb-2 text-[var(--rs-brand-ink)]">
						RESORA
					</p>
					<h1 className="rs-text-display text-[var(--rs-ink)]">
						Masuk
						<span className="text-[var(--rs-accent)]" aria-hidden="true">
							.
						</span>
					</h1>
					<p className="rs-text-callout mt-2 text-[var(--rs-ink-muted)]">
						Gunakan NIM atau username akun asrama kamu untuk melanjutkan.
					</p>
				</div>

				<Card>
					<CardHeader title="Masuk ke ruang kerja" />
					<CardBody>
						<form onSubmit={handleSubmit} className="flex flex-col gap-4">
							<TextField
								id="login-username"
								name="username"
								label="NIM atau username"
								placeholder="Masukkan NIM atau username"
								autoComplete="username"
								leadingIcon={<User size={18} />}
								value={username}
								onChange={(e) => setUsername(e.target.value)}
								required
							/>

							<TextField
								id="login-password"
								name="password"
								type={showPassword ? "text" : "password"}
								label="Password"
								placeholder="Masukkan password"
								autoComplete="current-password"
								leadingIcon={<Lock size={18} />}
								trailing={
									<button
										type="button"
										aria-label={
											showPassword
												? "Sembunyikan password"
												: "Tampilkan password"
										}
										onClick={() => setShowPassword((prev) => !prev)}
										className="inline-flex size-9 cursor-pointer items-center justify-center rounded-rs-full text-[var(--rs-ink-muted)] hover:text-[var(--rs-ink)]"
									>
										{showPassword ? <EyeSlash size={18} /> : <Eye size={18} />}
									</button>
								}
								value={password}
								onChange={(e) => setPassword(e.target.value)}
								required
							/>

							{errorMessage && (
								<div
									role="alert"
									className="rounded-rs-md border border-[var(--rs-danger-ink)] bg-[var(--rs-danger-bg)] px-3.5 py-2.5 rs-text-footnote text-[var(--rs-danger-ink)]"
								>
									{errorMessage}
								</div>
							)}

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
					</CardBody>
				</Card>
			</div>
		</main>
	);
}
