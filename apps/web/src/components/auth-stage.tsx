"use client";

import { Eye, EyeSlash, Monitor, Moon, Sun } from "@phosphor-icons/react";
import { Segmented } from "@resora/ui/components/segmented";
import * as React from "react";
import { useThemeSettings } from "@/components/providers";

export interface AuthStageProps {
	ariaLabel: string;
	children: React.ReactNode;
}

/**
 * Shared framed authentication stage for login, forgot-password, and reset-password routes.
 * Renders the RESORA mascot illustration, theme switcher, desktop-only Tel-U Dormitory badge,
 * frosted card / mobile bottom sheet, and non-bold copyright footer.
 */
export function AuthStage({ ariaLabel, children }: AuthStageProps) {
	const { theme, resolvedTheme, setTheme } = useThemeSettings();

	return (
		<main className="rs-ambient-shell flex min-h-dvh w-full flex-col lg:grid lg:place-items-center lg:p-7">
			<div className="relative flex min-h-dvh w-full flex-col lg:grid lg:h-[min(47.5rem,calc(100dvh-3.5rem))] lg:min-h-0 lg:w-[min(73.75rem,100%)]">
				{/* Illustration canvas stage */}
				<div className="relative h-[34dvh] min-h-48 w-full overflow-hidden bg-[var(--rs-auth-stage)] lg:col-start-1 lg:row-start-1 lg:h-full lg:rounded-[var(--rs-radius-stage)] lg:border-[12px] lg:border-[var(--rs-auth-bezel)] lg:shadow-[var(--rs-shadow-3)]">
					<img
						src="/assets/login-asset.jpeg"
						alt="Ilustrasi ruang kerja asrama RESORA"
						className={
							resolvedTheme === "dark"
								? "absolute inset-0 size-full object-cover object-left brightness-[0.84] contrast-[1.04] lg:object-[10%_58%]"
								: "absolute inset-0 size-full object-cover object-left lg:object-[10%_58%]"
						}
					/>

					{/* Theme selector */}
					<div className="absolute top-3.5 right-3.5 z-20 lg:top-8 lg:right-auto lg:left-8">
						<Segmented
							ariaLabel="Pilih tema tampilan"
							size="icon"
							listClassName="rs-glass-strong bg-transparent"
							value={theme}
							onValueChange={(next, origin) => setTheme(next, origin)}
							options={[
								{
									value: "light",
									label: "Tema terang",
									icon: <Sun size={18} weight="bold" />,
									testId: "login-theme-light",
								},
								{
									value: "dark",
									label: "Tema gelap",
									icon: <Moon size={18} weight="bold" />,
									testId: "login-theme-dark",
								},
								{
									value: "system",
									label: "Tema sistem",
									icon: <Monitor size={18} weight="bold" />,
									testId: "login-theme-system",
								},
							]}
						/>
					</div>

					{/* Desktop-only scene badge (hidden on mobile per layout spec) */}
					<div className="rs-glass-strong rs-text-footnote absolute bottom-6 left-6 z-10 hidden items-center gap-2 rounded-rs-full px-3.5 py-2 font-bold text-[var(--rs-ink)] lg:inline-flex">
						<span>Tel-U Dormitory</span>
					</div>
				</div>

				{/* Frosted overlay card on desktop / bottom sheet on mobile */}
				<div className="relative z-10 -mt-6 flex flex-1 flex-col lg:pointer-events-none lg:col-start-1 lg:row-start-1 lg:mt-0 lg:block">
					<section
						aria-label={ariaLabel}
						className="rs-page-enter lg:rs-glass-strong flex flex-1 flex-col items-center rounded-t-[var(--rs-radius-compact)] border-[var(--rs-line)] border-t bg-[var(--rs-surface)] px-6 pt-7 pb-6 text-center shadow-[var(--rs-shadow-3)] lg:pointer-events-auto lg:absolute lg:inset-y-8 lg:right-8 lg:w-[min(27.5rem,44%)] lg:overflow-y-auto lg:rounded-rs-panel lg:border lg:px-10 lg:pt-8 lg:pb-6"
					>
						{/* Brand wordmark */}
						<div className="inline-flex items-center gap-2.5">
							<span className="inline-flex size-9 items-center justify-center overflow-hidden rounded-rs-sm bg-[var(--rs-surface)] p-1 shadow-[var(--rs-shadow-logo)]">
								<img
									src="/Logo-Teldorm.png"
									alt=""
									className="size-full object-contain"
								/>
							</span>
							<span className="rs-text-title-2 font-extrabold text-[var(--rs-ink)] tracking-tight">
								resora
								<span className="text-[var(--rs-accent)]" aria-hidden="true">
									.
								</span>
							</span>
						</div>

						{children}

						<footer className="mt-auto pt-6 font-normal text-[length:var(--rs-text-footnote)] text-[var(--rs-ink-muted)] leading-[var(--rs-leading-footnote)] tracking-[var(--rs-tracking-footnote)]">
							© 2026 Research and Development | Senior Resident XVI
						</footer>
					</section>
				</div>
			</div>
		</main>
	);
}

export interface AuthPillInputProps {
	id: string;
	name: string;
	label: string;
	type?: "text" | "email" | "password";
	autoComplete?: string;
	placeholder: string;
	value: string;
	onChange: (value: string) => void;
	icon: React.ReactNode;
	required?: boolean;
	minLength?: number;
	showToggle?: boolean;
}

/**
 * Pill-shaped authentication input matching the RESORA login design system.
 */
export function AuthPillInput({
	id,
	name,
	label,
	type = "text",
	autoComplete,
	placeholder,
	value,
	onChange,
	icon,
	required = true,
	minLength,
	showToggle = false,
}: AuthPillInputProps) {
	const [revealed, setRevealed] = React.useState(false);
	const resolvedType = showToggle ? (revealed ? "text" : "password") : type;

	return (
		<div>
			<label htmlFor={id} className="sr-only">
				{label}
			</label>
			<div className="flex h-12.5 items-center gap-2.5 rounded-rs-full border border-[var(--rs-line-strong)] bg-[var(--rs-field-bg)] pr-2 pl-4.5 text-[var(--rs-ink-muted)] transition-[border-color,box-shadow] duration-[var(--rs-dur-fast)] focus-within:border-[var(--rs-brand)] focus-within:ring-2 focus-within:ring-[var(--rs-brand-tint-2)]">
				<span aria-hidden="true" className="inline-flex shrink-0">
					{icon}
				</span>
				<input
					id={id}
					name={name}
					type={resolvedType}
					autoComplete={autoComplete}
					placeholder={placeholder}
					value={value}
					onChange={(event) => onChange(event.target.value)}
					required={required}
					minLength={minLength}
					className="rs-text-callout h-full min-w-0 flex-1 bg-transparent text-[var(--rs-ink)] placeholder:text-[var(--rs-field-placeholder)] focus:outline-none"
				/>
				{showToggle && (
					<button
						type="button"
						aria-label={
							revealed ? "Sembunyikan password" : "Tampilkan password"
						}
						onClick={() => setRevealed((prev) => !prev)}
						className="inline-flex size-9 min-h-9 min-w-9 shrink-0 cursor-pointer items-center justify-center rounded-rs-full text-[var(--rs-ink-muted)] hover:bg-[var(--rs-surface-2)] hover:text-[var(--rs-ink)]"
					>
						{revealed ? <EyeSlash size={18} /> : <Eye size={18} />}
					</button>
				)}
			</div>
		</div>
	);
}
