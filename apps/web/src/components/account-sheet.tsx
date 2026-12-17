"use client";

import {
	CaretRight,
	GearSix,
	IdentificationCard,
	Lightning,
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
import { clearClientCache } from "@/utils/trpc";
import { useAccess, useThemeSettings } from "./providers";

export interface AccountSheetProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
}

/**
 * EISD-exact `Akun saya` compact floating sheet (`step_129_shot_2.png`):
 * - Desktop: 380px floating rounded-30px glass card sliding UP from bottom-right
 * - Mobile: full-width rounded-t-30px bottom sheet with drag handle
 * - Contains soft gradient `.account-card`, exact button-origin theme switcher,
 *   Mode ringan toggle, quick profile links, and danger Sign Out row.
 */
export function AccountSheet({ open, onOpenChange }: AccountSheetProps) {
	const router = useRouter();
	const { access, refetch } = useAccess();
	const { theme, liteMode, setTheme, setLiteMode } = useThemeSettings();
	const [logoutOpen, setLogoutOpen] = React.useState(false);
	const [signingOut, setSigningOut] = React.useState(false);

	const canViewIdCard = hasPermission(access, "identity_card.view");
	const hasDtPortal = hasPermission(access, "dt.portal");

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
				description="RESORA · Tel-U Dormitory"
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
								<Badge tone="info" showDot={false}>
									{access.accountBadge}
								</Badge>
							</div>
						</div>
					</div>

					{/* EISD `.theme-compact` segmented with exact clicked-button origin reveal */}
					<Segmented
						ariaLabel="Pilih tema tampilan"
						fullWidth
						value={theme}
						onValueChange={(next, origin) => setTheme(next, origin)}
						options={[
							{
								value: "light",
								label: "Terang",
								icon: <Sun size={16} weight="bold" />,
							},
							{
								value: "dark",
								label: "Gelap",
								icon: <Moon size={16} weight="bold" />,
							},
						]}
					/>

					{/* EISD `.account-row` action stack */}
					<div className="flex flex-col gap-2">
						<button
							type="button"
							onClick={() => setLiteMode(!liteMode)}
							className="grid min-h-12.5 w-full cursor-pointer grid-cols-[20px_minmax(0,1fr)_auto] items-center gap-3 rounded-rs-md bg-[var(--rs-account-row-bg)] px-4 text-left rs-text-callout font-semibold text-[var(--rs-ink)] transition-[background-color,transform] duration-[var(--rs-dur-press)] hover:bg-[var(--rs-brand-tint)] active:scale-[0.98]"
						>
							<Lightning
								size={18}
								weight="bold"
								className="text-[var(--rs-brand-ink)]"
								aria-hidden="true"
							/>
							<span>Mode ringan</span>
							<Badge tone={liteMode ? "success" : "neutral"} showDot={false}>
								{liteMode ? "Nyala" : "Mati"}
							</Badge>
						</button>

						{canViewIdCard && (
							<button
								type="button"
								onClick={() => goTo("/saya" as Route)}
								className="grid min-h-12.5 w-full cursor-pointer grid-cols-[20px_minmax(0,1fr)_auto] items-center gap-3 rounded-rs-md bg-[var(--rs-account-row-bg)] px-4 text-left rs-text-callout font-semibold text-[var(--rs-ink)] transition-[background-color,transform] duration-[var(--rs-dur-press)] hover:bg-[var(--rs-brand-tint)] active:scale-[0.98]"
							>
								<IdentificationCard
									size={18}
									weight="bold"
									className="text-[var(--rs-brand-ink)]"
									aria-hidden="true"
								/>
								<span>Kartu identitas</span>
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
								className="grid min-h-12.5 w-full cursor-pointer grid-cols-[20px_minmax(0,1fr)_auto] items-center gap-3 rounded-rs-md bg-[var(--rs-account-row-bg)] px-4 text-left rs-text-callout font-semibold text-[var(--rs-ink)] transition-[background-color,transform] duration-[var(--rs-dur-press)] hover:bg-[var(--rs-brand-tint)] active:scale-[0.98]"
							>
								<UsersThree
									size={18}
									weight="bold"
									className="text-[var(--rs-brand-ink)]"
									aria-hidden="true"
								/>
								<span>Keanggotaan Dorm Team</span>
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
							className="grid min-h-12.5 w-full cursor-pointer grid-cols-[20px_minmax(0,1fr)_auto] items-center gap-3 rounded-rs-md bg-[var(--rs-account-row-bg)] px-4 text-left rs-text-callout font-semibold text-[var(--rs-ink)] transition-[background-color,transform] duration-[var(--rs-dur-press)] hover:bg-[var(--rs-brand-tint)] active:scale-[0.98]"
						>
							<GearSix
								size={18}
								weight="bold"
								className="text-[var(--rs-brand-ink)]"
								aria-hidden="true"
							/>
							<span>Pengaturan akun lengkap</span>
							<CaretRight
								size={16}
								className="text-[var(--rs-ink-subtle)]"
								aria-hidden="true"
							/>
						</button>

						<button
							type="button"
							onClick={() => setLogoutOpen(true)}
							className="mt-1 grid min-h-12.5 w-full cursor-pointer grid-cols-[20px_minmax(0,1fr)_auto] items-center gap-3 rounded-rs-md bg-[var(--rs-danger-bg)] px-4 text-left rs-text-callout font-bold text-[var(--rs-danger-ink)] transition-[opacity,transform] duration-[var(--rs-dur-press)] hover:opacity-90 active:scale-[0.98]"
						>
							<SignOut size={18} weight="bold" aria-hidden="true" />
							<span>Keluar</span>
							<CaretRight size={16} aria-hidden="true" />
						</button>
					</div>
				</div>
			</Sheet>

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
