"use client";

import {
	ArrowRight,
	Eye,
	EyeSlash,
	IdentificationCard,
	Key,
	Monitor,
	Moon,
	Sun,
} from "@phosphor-icons/react";
import { Button } from "@resora/ui/components/button";
import { cn } from "@resora/ui/lib/utils";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import * as React from "react";
import { useAccess, useThemeSettings } from "@/components/providers";
import { authClient } from "@/lib/auth-client";
import { clearClientCache } from "@/utils/trpc";

export default function MasukPage() {
	const router = useRouter();
	const { access, isLoading, refetch } = useAccess();
	const { theme, resolvedTheme, setTheme } = useThemeSettings();
	const [username, setUsername] = React.useState("");
	const [password, setPassword] = React.useState("");
	const [showPassword, setShowPassword] = React.useState(false);
	const [submitting, setSubmitting] = React.useState(false);
	const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

	React.useEffect(() => {
		if (!isLoading && access.authenticated) {
			router.replace(access.homePath as Route);
		}
	}, [access.authenticated, access.homePath, isLoading, router]);

	function handleThemeButtonClick(
		next: "light" | "dark" | "system",
		event: React.MouseEvent<HTMLButtonElement>,
	) {
		const rect = event.currentTarget.getBoundingClientRect();
		setTheme(next, {
			x: rect.left + rect.width / 2,
			y: rect.top + rect.height / 2,
		});
	}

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
		<main className="rs-ambient-shell flex min-h-dvh w-full flex-col lg:grid lg:place-items-center lg:p-7">
			{/* EISD-exact full-bleed framed login stage (`step_5.png` & live CSS §6) */}
			<div className="relative flex min-h-dvh w-full flex-col lg:grid lg:h-[min(47.5rem,calc(100dvh-3.5rem))] lg:min-h-0 lg:w-[min(73.75rem,100%)]">
				{/* Illustration canvas stage */}
				<div className="relative h-[34dvh] min-h-48 w-full overflow-hidden bg-[var(--rs-auth-stage)] lg:col-start-1 lg:row-start-1 lg:h-full lg:rounded-[var(--rs-radius-stage)] lg:border-[12px] lg:border-[var(--rs-auth-bezel)] lg:shadow-[var(--rs-shadow-3)]">
					<img
						src={
							resolvedTheme === "dark"
								? "/assets/login-scene-dark.svg"
								: "/assets/login-scene-light.svg"
						}
						alt="Ilustrasi ruang kerja asrama RESORA"
						className="absolute inset-0 size-full object-cover object-left lg:object-[10%_58%]"
					/>

					{/* EISD `.auth-theme` floating icon pill — clicked button is circular reveal origin */}
					<div
						role="group"
						aria-label="Pilih tema tampilan"
						className="rs-glass-strong absolute top-3.5 right-3.5 z-20 inline-flex items-center gap-1 rounded-rs-full p-1 lg:top-8 lg:right-auto lg:left-8"
					>
						<button
							type="button"
							aria-label="Tema terang"
							aria-pressed={theme === "light"}
							data-testid="login-theme-light"
							onClick={(e) => handleThemeButtonClick("light", e)}
							className={cn(
								"inline-flex size-9 min-h-9 min-w-9 cursor-pointer items-center justify-center rounded-rs-full transition-[background-color,color,transform] duration-[var(--rs-dur-press)] active:scale-[0.94]",
								theme === "light"
									? "bg-[var(--rs-seg-pill-bg)] text-[var(--rs-ink)] shadow-[var(--rs-seg-pill-shadow)]"
									: "text-[var(--rs-ink-muted)] hover:text-[var(--rs-ink)]",
							)}
						>
							<Sun size={18} weight="bold" aria-hidden="true" />
						</button>
						<button
							type="button"
							aria-label="Tema gelap"
							aria-pressed={theme === "dark"}
							data-testid="login-theme-dark"
							onClick={(e) => handleThemeButtonClick("dark", e)}
							className={cn(
								"inline-flex size-9 min-h-9 min-w-9 cursor-pointer items-center justify-center rounded-rs-full transition-[background-color,color,transform] duration-[var(--rs-dur-press)] active:scale-[0.94]",
								theme === "dark"
									? "bg-[var(--rs-seg-pill-bg)] text-[var(--rs-ink)] shadow-[var(--rs-seg-pill-shadow)]"
									: "text-[var(--rs-ink-muted)] hover:text-[var(--rs-ink)]",
							)}
						>
							<Moon size={18} weight="bold" aria-hidden="true" />
						</button>
						<button
							type="button"
							aria-label="Tema sistem"
							aria-pressed={theme === "system"}
							data-testid="login-theme-system"
							onClick={(e) => handleThemeButtonClick("system", e)}
							className={cn(
								"inline-flex size-9 min-h-9 min-w-9 cursor-pointer items-center justify-center rounded-rs-full transition-[background-color,color,transform] duration-[var(--rs-dur-press)] active:scale-[0.94]",
								theme === "system"
									? "bg-[var(--rs-seg-pill-bg)] text-[var(--rs-ink)] shadow-[var(--rs-seg-pill-shadow)]"
									: "text-[var(--rs-ink-muted)] hover:text-[var(--rs-ink)]",
							)}
						>
							<Monitor size={18} weight="bold" aria-hidden="true" />
						</button>
					</div>

					{/* EISD `.auth-scene-chip` bottom-left badge */}
					<div className="rs-glass-strong absolute bottom-9 left-4 z-10 inline-flex items-center gap-2 rounded-rs-full px-3.5 py-2 rs-text-footnote font-bold text-[var(--rs-ink)] lg:bottom-6 lg:left-6">
						<span>Tel-U Dormitory</span>
					</div>
				</div>

				{/* EISD `.login-panel` + `.login-form` frosted overlay card on right (or bottom sheet on mobile) */}
				<div className="relative z-10 -mt-6 flex flex-1 flex-col lg:pointer-events-none lg:col-start-1 lg:row-start-1 lg:mt-0 lg:block">
					<section
						aria-label="Formulir masuk"
						className="rs-page-enter flex flex-1 flex-col items-center rounded-t-[var(--rs-radius-compact)] border-t border-[var(--rs-line)] bg-[var(--rs-surface)] px-6 pt-7 pb-6 text-center shadow-[var(--rs-shadow-3)] lg:rs-glass-strong lg:pointer-events-auto lg:absolute lg:inset-y-8 lg:right-8 lg:w-[min(27.5rem,44%)] lg:overflow-y-auto lg:rounded-rs-panel lg:border lg:px-11 lg:pt-9 lg:pb-7"
					>
						{/* Brand wordmark with existing Tel-U Dormitory logo */}
						<div className="inline-flex items-center gap-2.5">
							<span className="inline-flex size-9 items-center justify-center overflow-hidden rounded-rs-sm bg-[var(--rs-surface)] p-1 shadow-[var(--rs-shadow-logo)]">
								<img
									src="/Logo-Teldorm.png"
									alt=""
									className="size-full object-contain"
								/>
							</span>
							<span className="rs-text-title-2 font-extrabold tracking-tight text-[var(--rs-ink)]">
								resora
								<span className="text-[var(--rs-accent)]" aria-hidden="true">
									.
								</span>
							</span>
						</div>

						<h1 className="rs-text-display mt-7 mb-2.5 max-w-xs text-balance text-[var(--rs-ink)]">
							Masuk ke ruang kerja
						</h1>
						<p className="rs-text-subhead mb-6 max-w-xs font-medium text-[var(--rs-ink-muted)]">
							Masukkan NIM atau username dan password akun asrama kamu.
						</p>

						<form
							onSubmit={handleSubmit}
							className="flex w-full max-w-85 flex-col gap-3 text-left"
						>
							{/* EISD `.auth-control` pill input */}
							<label htmlFor="login-username" className="sr-only">
								NIM atau username
							</label>
							<div className="flex h-12.5 items-center gap-2.5 rounded-rs-full border border-[var(--rs-line-strong)] bg-[var(--rs-field-bg)] pr-2 pl-4.5 text-[var(--rs-ink-muted)] transition-[border-color,box-shadow] duration-[var(--rs-dur-fast)] focus-within:border-[var(--rs-brand)] focus-within:ring-2 focus-within:ring-[var(--rs-brand-tint-2)]">
								<IdentificationCard
									size={18}
									weight="bold"
									aria-hidden="true"
									className="shrink-0"
								/>
								<input
									id="login-username"
									name="username"
									type="text"
									autoComplete="username"
									placeholder="NIM atau username"
									value={username}
									onChange={(e) => setUsername(e.target.value)}
									required
									className="h-full min-w-0 flex-1 bg-transparent rs-text-callout text-[var(--rs-ink)] placeholder:text-[var(--rs-field-placeholder)] focus:outline-none"
								/>
							</div>

							<label htmlFor="login-password" className="sr-only">
								Password
							</label>
							<div className="flex h-12.5 items-center gap-2.5 rounded-rs-full border border-[var(--rs-line-strong)] bg-[var(--rs-field-bg)] pr-2 pl-4.5 text-[var(--rs-ink-muted)] transition-[border-color,box-shadow] duration-[var(--rs-dur-fast)] focus-within:border-[var(--rs-brand)] focus-within:ring-2 focus-within:ring-[var(--rs-brand-tint-2)]">
								<Key
									size={18}
									weight="bold"
									aria-hidden="true"
									className="shrink-0"
								/>
								<input
									id="login-password"
									name="password"
									type={showPassword ? "text" : "password"}
									autoComplete="current-password"
									placeholder="Password"
									value={password}
									onChange={(e) => setPassword(e.target.value)}
									required
									className="h-full min-w-0 flex-1 bg-transparent rs-text-callout text-[var(--rs-ink)] placeholder:text-[var(--rs-field-placeholder)] focus:outline-none"
								/>
								<button
									type="button"
									aria-label={
										showPassword
											? "Sembunyikan password"
											: "Tampilkan password"
									}
									onClick={() => setShowPassword((prev) => !prev)}
									className="inline-flex size-9 min-h-9 min-w-9 shrink-0 cursor-pointer items-center justify-center rounded-rs-full text-[var(--rs-ink-muted)] hover:bg-[var(--rs-surface-2)] hover:text-[var(--rs-ink)]"
								>
									{showPassword ? <EyeSlash size={18} /> : <Eye size={18} />}
								</button>
							</div>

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
								className="mt-1"
							>
								Masuk
							</Button>
						</form>

						<p className="mt-auto pt-6 rs-text-footnote text-[var(--rs-ink-muted)]">
							Gunakan akun resmi asrama yang diberikan admin.
						</p>
					</section>
				</div>
			</div>
		</main>
	);
}
