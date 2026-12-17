"use client";

import {
	CaretRight,
	GearSix,
	IdentificationCard,
	Lightning,
	Megaphone,
	Monitor,
	Moon,
	SignOut,
	Sun,
	UsersThree,
} from "@phosphor-icons/react";
import { Badge } from "@resora/ui/components/badge";
import { Dialog } from "@resora/ui/components/dialog";
import { Segmented } from "@resora/ui/components/segmented";
import { Sheet } from "@resora/ui/components/sheet";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import * as React from "react";
import { authClient } from "@/lib/auth-client";
import { hasPermission } from "@/lib/rbac";
import {
	CURRENT_APP_VERSION,
	WHATS_NEW_STORAGE_KEY,
} from "@/lib/whats-new";
import { clearClientCache } from "@/utils/trpc";
import { useAccess, useThemeSettings } from "./providers";
import { WhatsNewSheet } from "./whats-new-sheet";

export interface AccountSheetProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
}

/**
 * EISD-exact `Akun saya` compact floating sheet (`media_1797483842119_15efd1c5.png`):
 * - Soft blue-lavender `.account-card` with avatar, full name, NIM & role pill
 * - Lavender "Apa yang baru" banner row with white circle icon & indigo version pill
 * - 3-option Terang / Gelap / Sistem segmented with WebGL2 glass-lens & button-origin reveal
 * - Circular-icon action rows + red Keluar row
 */
export function AccountSheet({ open, onOpenChange }: AccountSheetProps) {
	const router = useRouter();
	const { access, refetch } = useAccess();
	const { theme, liteMode, setTheme, setLiteMode } = useThemeSettings();
	const [whatsNewOpen, setWhatsNewOpen] = React.useState(false);
	const [hasUnreadRelease, setHasUnreadRelease] = React.useState(false);
	const [logoutOpen, setLogoutOpen] = React.useState(false);
	const [signingOut, setSigningOut] = React.useState(false);

	const canViewIdCard = hasPermission(access, "identity_card.view");
	const hasDtPortal = hasPermission(access, "dt.portal");

	React.useEffect(() => {
		if (!open) return;
		try {
			const seen = window.localStorage.getItem(WHATS_NEW_STORAGE_KEY);
			setHasUnreadRelease(seen !== CURRENT_APP_VERSION);
		} catch {
			setHasUnreadRelease(false);
		}
	}, [open]);

	async function handleSignOut() {
		setSigningOut(true);
		try {
			await authClient.signOut();
			clearClientCache();
			await refetch();
			onOpenChange(false);
			router.replace("/masuk" as Route);
		} finally {
			setSigningOut(false);
			setLogoutOpen(false);
		}
	}

	function goTo(href: Route) {
		onOpenChange(false);
		router.push(href);
	}

	return (
		<>
			<Sheet
				open={open}
				onOpenChange={onOpenChange}
				side="compact"
				title="Akun saya"
				description="RESORA · 2026/2027"
			>
				<div className="flex flex-col gap-3" data-testid="account-sheet-body">
					{/* EISD `.account-card` soft blue-lavender gradient card */}
					<div className="flex items-center gap-3.5 rounded-rs-xl bg-[image:var(--rs-account-card-bg)] p-3.5">
						<span className="inline-flex size-13 shrink-0 items-center justify-center overflow-hidden rounded-rs-full border border-[var(--rs-glass-edge)] bg-[var(--rs-surface)] p-1.5 shadow-[var(--rs-shadow-logo)]">
							<img
								src="/Logo-Teldorm.png"
								alt=""
								className="size-full object-contain"
							/>
						</span>
						<div className="min-w-0 flex-1">
							<p className="rs-text-headline truncate text-[var(--rs-ink)]">
								{access.displayName || "Pengguna"}
							</p>
							<div className="mt-1 flex flex-wrap items-center gap-1.5">
								<span className="inline-flex items-center rounded-rs-full bg-[var(--rs-surface)] px-2.5 py-0.5 rs-text-caption font-bold text-[var(--rs-brand-ink)] shadow-[var(--rs-shadow-nav-pill)]">
									{access.accountBadge}
								</span>
							</div>
						</div>
					</div>

					{/* EISD "Apa yang baru" lavender banner row with version badge */}
					<button
						type="button"
						data-testid="btn-whats-new"
						onClick={() => {
							setHasUnreadRelease(false);
							setWhatsNewOpen(true);
						}}
						className="flex min-h-14 w-full cursor-pointer items-center gap-3 rounded-rs-xl bg-[var(--rs-brand-tint-2)] px-3.5 py-2.5 text-left transition-[background-color,transform] duration-[var(--rs-dur-press)] hover:opacity-95 active:scale-[0.98]"
					>
						<span className="relative inline-flex size-9 shrink-0 items-center justify-center rounded-rs-full bg-[var(--rs-surface)] text-[var(--rs-brand-ink)] shadow-[var(--rs-shadow-nav-pill)]">
							<Megaphone size={18} weight="bold" aria-hidden="true" />
							{hasUnreadRelease && (
								<span
									aria-hidden="true"
									className="absolute -top-0.5 -right-0.5 size-2.5 rounded-rs-full bg-[var(--rs-accent)] ring-2 ring-[var(--rs-surface)]"
								/>
							)}
						</span>
						<span className="rs-text-headline flex-1 text-[var(--rs-brand-ink)]">
							Apa yang baru
						</span>
						<span className="inline-flex items-center rounded-rs-full bg-[var(--rs-brand)] px-3 py-1 rs-text-footnote font-bold text-[var(--rs-on-brand)]">
							{CURRENT_APP_VERSION}
						</span>
					</button>

					{/* EISD 3-option Terang / Gelap / Sistem segmented with WebGL2 glass lens & button-origin reveal */}
					<Segmented
						ariaLabel="Pilih tema tampilan"
						fullWidth
						value={theme}
						onValueChange={(next, origin) => setTheme(next, origin)}
						options={[
							{
								value: "light",
								label: "Terang",
								icon: <Sun size={15} weight="bold" />,
							},
							{
								value: "dark",
								label: "Gelap",
								icon: <Moon size={15} weight="bold" />,
							},
							{
								value: "system",
								label: "Sistem",
								icon: <Monitor size={15} weight="bold" />,
							},
						]}
					/>

					{/* EISD `.account-row` action stack with circular tinted icon badges */}
					<div className="flex flex-col gap-2">
						<button
							type="button"
							onClick={() => setLiteMode(!liteMode)}
							className="flex min-h-13 w-full cursor-pointer items-center gap-3 rounded-rs-md bg-[var(--rs-account-row-bg)] px-3.5 text-left rs-text-callout font-semibold text-[var(--rs-ink)] transition-[background-color,transform] duration-[var(--rs-dur-press)] hover:bg-[var(--rs-brand-tint)] active:scale-[0.98]"
						>
							<span className="inline-flex size-8.5 shrink-0 items-center justify-center rounded-rs-full bg-[var(--rs-brand-tint)] text-[var(--rs-brand-ink)]">
								<Lightning size={16} weight="bold" aria-hidden="true" />
							</span>
							<span className="flex-1">Mode ringan</span>
							<Badge tone={liteMode ? "success" : "neutral"} showDot={false}>
								{liteMode ? "Nyala" : "Mati"}
							</Badge>
						</button>

						{canViewIdCard && (
							<button
								type="button"
								onClick={() => goTo("/saya" as Route)}
								className="flex min-h-13 w-full cursor-pointer items-center gap-3 rounded-rs-md bg-[var(--rs-account-row-bg)] px-3.5 text-left rs-text-callout font-semibold text-[var(--rs-ink)] transition-[background-color,transform] duration-[var(--rs-dur-press)] hover:bg-[var(--rs-brand-tint)] active:scale-[0.98]"
							>
								<span className="inline-flex size-8.5 shrink-0 items-center justify-center rounded-rs-full bg-[var(--rs-brand-tint)] text-[var(--rs-brand-ink)]">
									<IdentificationCard
										size={16}
										weight="bold"
										aria-hidden="true"
									/>
								</span>
								<span className="flex-1">Kartu identitas</span>
								<CaretRight
									size={16}
									className="text-[var(--rs-ink-subtle)]"
									aria-hidden="true"
								/>
							</button>
						)}

						{hasDtPortal && (
							<button
								type="button"
								onClick={() => goTo("/kegiatan" as Route)}
								className="flex min-h-13 w-full cursor-pointer items-center gap-3 rounded-rs-md bg-[var(--rs-account-row-bg)] px-3.5 text-left rs-text-callout font-semibold text-[var(--rs-ink)] transition-[background-color,transform] duration-[var(--rs-dur-press)] hover:bg-[var(--rs-brand-tint)] active:scale-[0.98]"
							>
								<span className="inline-flex size-8.5 shrink-0 items-center justify-center rounded-rs-full bg-[var(--rs-brand-tint)] text-[var(--rs-brand-ink)]">
									<UsersThree size={16} weight="bold" aria-hidden="true" />
								</span>
								<span className="flex-1">Keanggotaan Dorm Team</span>
								<CaretRight
									size={16}
									className="text-[var(--rs-ink-subtle)]"
									aria-hidden="true"
								/>
							</button>
						)}

						<button
							type="button"
							onClick={() => goTo("/saya" as Route)}
							className="flex min-h-13 w-full cursor-pointer items-center gap-3 rounded-rs-md bg-[var(--rs-account-row-bg)] px-3.5 text-left rs-text-callout font-semibold text-[var(--rs-ink)] transition-[background-color,transform] duration-[var(--rs-dur-press)] hover:bg-[var(--rs-brand-tint)] active:scale-[0.98]"
						>
							<span className="inline-flex size-8.5 shrink-0 items-center justify-center rounded-rs-full bg-[var(--rs-brand-tint)] text-[var(--rs-brand-ink)]">
								<GearSix size={16} weight="bold" aria-hidden="true" />
							</span>
							<span className="flex-1">Pengaturan akun lengkap</span>
							<CaretRight
								size={16}
								className="text-[var(--rs-ink-subtle)]"
								aria-hidden="true"
							/>
						</button>

						<button
							type="button"
							onClick={() => setLogoutOpen(true)}
							className="mt-1 flex min-h-13 w-full cursor-pointer items-center gap-3 rounded-rs-md bg-[var(--rs-danger-bg)] px-3.5 text-left rs-text-callout font-bold text-[var(--rs-danger-ink)] transition-[opacity,transform] duration-[var(--rs-dur-press)] hover:opacity-90 active:scale-[0.98]"
						>
							<span className="inline-flex size-8.5 shrink-0 items-center justify-center rounded-rs-full bg-[var(--rs-surface)] text-[var(--rs-danger-ink)]">
								<SignOut size={16} weight="bold" aria-hidden="true" />
							</span>
							<span className="flex-1">Keluar</span>
						</button>
					</div>
				</div>
			</Sheet>

			<WhatsNewSheet open={whatsNewOpen} onOpenChange={setWhatsNewOpen} />

			<Dialog
				open={logoutOpen}
				onOpenChange={setLogoutOpen}
				title="Keluar dari akun ini?"
				description="Kamu perlu masuk kembali dengan NIM atau username untuk membuka ruang kerja."
				confirmLabel="Keluar"
				confirmTone="danger"
				confirmLoading={signingOut}
				onConfirm={handleSignOut}
			/>
		</>
	);
}
