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
import { ListRow } from "@resora/ui/components/list-row";
import { Segmented } from "@resora/ui/components/segmented";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import * as React from "react";
import { AccountSheet } from "@/components/account-sheet";
import { LogoutDialog } from "@/components/logout-dialog";
import { useAccess, useThemeSettings } from "@/components/providers";
import { RouteGuard } from "@/components/route-guard";
import { WhatsNewSheet } from "@/components/whats-new-sheet";
import { hasPermission } from "@/lib/rbac";
import { CURRENT_APP_VERSION } from "@/lib/whats-new";

/**
 * EISD-exact `#settings` full-width layout (`step_77.png`):
 * - Profile header card with "Akun saya" compact sheet trigger
 * - Dedicated Mode ringan card (description left, right-aligned Segmented)
 * - Dedicated Tampilan card (full-width Segmented with button-origin theme-reveal)
 * - Account links + Keluar card
 */
export default function SayaPage() {
	const router = useRouter();
	const { access } = useAccess();
	const { theme, litePreference, liteMode, setTheme, setLitePreference } =
		useThemeSettings();
	const [accountSheetOpen, setAccountSheetOpen] = React.useState(false);
	const [whatsNewOpen, setWhatsNewOpen] = React.useState(false);
	const [logoutOpen, setLogoutOpen] = React.useState(false);

	const canViewIdCard = hasPermission(access, "identity_card.view");
	const hasDtPortal = hasPermission(access, "dt.portal");

	return (
		<RouteGuard title="Pengaturan">
			<div className="flex flex-col gap-5">
				<h1 className="rs-text-page-title text-[var(--rs-ink)]">
					Pengaturan
					<span className="rs-heading-dot" aria-hidden="true">
						.
					</span>
				</h1>

				{/* EISD Profile header card with right "Akun saya" button */}
				<Card>
					<CardBody>
						<div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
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
									<h2 className="rs-text-card-title truncate text-[var(--rs-ink)]">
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
								className="w-full sm:w-auto"
								onClick={() => setAccountSheetOpen(true)}
							>
								Akun saya
							</Button>
						</div>
					</CardBody>
				</Card>

				{/* EISD dedicated Mode ringan card (title+desc left, right-aligned segmented) */}
				<Card>
					<CardBody>
						<div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
							<div className="min-w-0 max-w-xl">
								<h2 className="rs-text-card-title text-[var(--rs-ink)]">
									Mode ringan
								</h2>
								<p className="rs-text-meta mt-1 text-[var(--rs-ink-muted)]">
									Matikan efek blur kaca dan seluruh animasi agar lebih ringan
									di perangkat lama atau baterai rendah.
									{litePreference === "auto" &&
										(liteMode
											? " Aktif otomatis untuk perangkat ini."
											: " Perangkat ini cukup kuat, mode ringan tidak aktif.")}
								</p>
							</div>
							<div className="sm:shrink-0">
								<Segmented
									ariaLabel="Pilih mode ringan"
									value={litePreference}
									onValueChange={(val) => setLitePreference(val)}
									options={[
										{ value: "auto", label: "Otomatis" },
										{ value: "on", label: "Nyala" },
										{ value: "off", label: "Mati" },
									]}
								/>
							</div>
						</div>
					</CardBody>
				</Card>

				{/* EISD dedicated Tampilan card (full-width segmented) */}
				<Card>
					<CardBody className="gap-3">
						<h2 className="rs-text-card-title text-[var(--rs-ink)]">
							Tampilan
						</h2>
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

				<Card padding="none" className="p-2">
					<ListRow
						data-testid="saya-whats-new"
						leading={<Megaphone size={20} />}
						title="Apa yang baru"
						meta="Lihat daftar pembaruan antarmuka dan fitur RESORA"
						trailing={
							<span className="rs-text-action inline-flex items-center rounded-rs-full bg-[var(--rs-brand)] px-2.5 py-0.5 text-[var(--rs-on-brand)]">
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

				<Card>
					<CardBody>
						<div className="flex flex-wrap items-center justify-between gap-3">
							<div>
								<h2 className="rs-text-card-title text-[var(--rs-ink)]">
									Sesi akun
								</h2>
								<p className="rs-text-meta mt-0.5 text-[var(--rs-ink-muted)]">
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

				<LogoutDialog open={logoutOpen} onOpenChange={setLogoutOpen} />
			</div>
		</RouteGuard>
	);
}
