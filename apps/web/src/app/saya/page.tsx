"use client";

import {
	IdentificationCard,
	Megaphone,
	Monitor,
	Moon,
	SignOut,
	Sun,
	UsersThree,
} from "@phosphor-icons/react";
import { Badge } from "@resora/ui/components/badge";
import { Button } from "@resora/ui/components/button";
import { Card, CardBody } from "@resora/ui/components/card";
import { Dialog } from "@resora/ui/components/dialog";
import { ListRow } from "@resora/ui/components/list-row";
import { Segmented } from "@resora/ui/components/segmented";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import * as React from "react";
import { AccountSheet } from "@/components/account-sheet";
import { useAccess, useThemeSettings } from "@/components/providers";
import { RouteGuard } from "@/components/route-guard";
import { WhatsNewSheet } from "@/components/whats-new-sheet";
import { authClient } from "@/lib/auth-client";
import { hasPermission } from "@/lib/rbac";
import { CURRENT_APP_VERSION } from "@/lib/whats-new";
import { clearClientCache } from "@/utils/trpc";

/**
 * EISD-exact `#settings` full-width layout (`step_77.png`):
 * - Profile header card with "Akun saya" compact sheet trigger
 * - Dedicated Mode ringan card (description left, right-aligned Segmented)
 * - Dedicated Tampilan card (full-width Segmented with button-origin theme-reveal)
 * - Account links + Keluar card
 */
export default function SayaPage() {
	const router = useRouter();
	const { access, refetch } = useAccess();
	const { theme, liteMode, setTheme, setLiteMode } = useThemeSettings();
	const [accountSheetOpen, setAccountSheetOpen] = React.useState(false);
	const [whatsNewOpen, setWhatsNewOpen] = React.useState(false);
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
			router.replace("/masuk" as Route);
		} finally {
			setSigningOut(false);
			setLogoutOpen(false);
		}
	}

	return (
		<RouteGuard title="Saya">
			<div className="flex flex-col gap-5">
				<h1 className="rs-text-display text-[var(--rs-ink)]">
					Saya
					<span className="rs-heading-dot" aria-hidden="true">
						.
					</span>
				</h1>

				{/* EISD Profile header card with right "Akun saya" button */}
				<Card surface="solid">
					<CardBody>
						<div className="flex flex-wrap items-center justify-between gap-4">
							<div className="flex min-w-0 items-center gap-4">
								<span
									className="inline-flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-rs-full border border-[var(--rs-glass-edge)] bg-[var(--rs-surface)] p-1.5 shadow-[var(--rs-shadow-logo)]"
									aria-hidden="true"
								>
									<img
										src="/Logo-Teldorm.png"
										alt=""
										className="size-full object-contain"
									/>
								</span>
								<div className="min-w-0">
									<h2 className="rs-text-title-3 truncate text-[var(--rs-ink)]">
										{access.displayName}
									</h2>
									<div className="mt-1 flex flex-wrap items-center gap-2">
										<Badge tone="info" showDot={false}>
											{access.accountBadge}
										</Badge>
									</div>
								</div>
							</div>
							<Button
								variant="secondary"
								size="sm"
								onClick={() => setAccountSheetOpen(true)}
							>
								Akun saya
							</Button>
						</div>
					</CardBody>
				</Card>

				{/* EISD dedicated Mode ringan card (title+desc left, right-aligned segmented) */}
				<Card surface="solid">
					<CardBody>
						<div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
							<div className="min-w-0 max-w-xl">
								<h2 className="rs-text-title-3 text-[var(--rs-ink)]">
									Mode ringan
								</h2>
								<p className="rs-text-footnote mt-1 text-[var(--rs-ink-muted)]">
									Matikan efek blur kaca dan seluruh animasi agar lebih ringan
									di perangkat lama atau baterai rendah.
								</p>
							</div>
							<div className="shrink-0">
								<Segmented
									ariaLabel="Pilih mode ringan"
									value={liteMode ? "on" : "off"}
									onValueChange={(val) => setLiteMode(val === "on")}
									options={[
										{ value: "off", label: "Mati" },
										{ value: "on", label: "Nyala" },
									]}
								/>
							</div>
						</div>
					</CardBody>
				</Card>

				{/* EISD dedicated Tampilan card (full-width segmented) */}
				<Card surface="solid">
					<CardBody className="gap-3">
						<h2 className="rs-text-title-3 text-[var(--rs-ink)]">Tampilan</h2>
						<Segmented
							ariaLabel="Pilih tema"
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
								{
									value: "system",
									label: "Sistem",
									icon: <Monitor size={16} weight="bold" />,
								},
							]}
						/>
					</CardBody>
				</Card>

				<Card surface="solid" padding="none" className="p-2">
					<ListRow
						data-testid="saya-whats-new"
						leading={<Megaphone size={20} />}
						title="Apa yang baru"
						meta="Lihat daftar pembaruan antarmuka dan fitur RESORA"
						trailing={
							<span className="inline-flex items-center rounded-rs-full bg-[var(--rs-brand)] px-2.5 py-0.5 rs-text-footnote font-bold text-[var(--rs-on-brand)]">
								{CURRENT_APP_VERSION}
							</span>
						}
						showChevron
						onPress={() => setWhatsNewOpen(true)}
					/>
					{canViewIdCard && (
						<ListRow
							data-testid="saya-id-card"
							leading={<IdentificationCard size={20} />}
							title="Kartu identitas"
							meta="Tampilkan QR identitas digital kamu"
							showChevron
							onPress={() => setAccountSheetOpen(true)}
						/>
					)}
					{hasDtPortal && (
						<ListRow
							data-testid="saya-dt-membership"
							leading={<UsersThree size={20} />}
							title="Keanggotaan Dorm Team"
							meta="Periode penugasan dan riwayat aktif"
							showChevron
							onPress={() => router.push("/kegiatan" as Route)}
						/>
					)}
				</Card>

				<Card surface="solid">
					<CardBody>
						<div className="flex flex-wrap items-center justify-between gap-3">
							<div>
								<h2 className="rs-text-title-3 text-[var(--rs-ink)]">
									Sesi akun
								</h2>
								<p className="rs-text-footnote mt-0.5 text-[var(--rs-ink-muted)]">
									Keluar dari ruang kerja pada perangkat ini.
								</p>
							</div>
							<Button
								variant="danger"
								size="md"
								leadingIcon={<SignOut size={18} weight="bold" />}
								onClick={() => setLogoutOpen(true)}
							>
								Keluar
							</Button>
						</div>
					</CardBody>
				</Card>

				<AccountSheet
					open={accountSheetOpen}
					onOpenChange={setAccountSheetOpen}
				/>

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
			</div>
		</RouteGuard>
	);
}
