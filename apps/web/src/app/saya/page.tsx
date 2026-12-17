"use client";

import {
	IdentificationCard,
	Moon,
	SignOut,
	Sun,
	UsersThree,
} from "@phosphor-icons/react";
import { Badge } from "@resora/ui/components/badge";
import { Button } from "@resora/ui/components/button";
import { Card, CardBody, CardHeader } from "@resora/ui/components/card";
import { Dialog } from "@resora/ui/components/dialog";
import { ListRow } from "@resora/ui/components/list-row";
import { Segmented } from "@resora/ui/components/segmented";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import * as React from "react";
import { useAccess, useThemeSettings } from "@/components/providers";
import { RouteGuard } from "@/components/route-guard";
import { authClient } from "@/lib/auth-client";
import { hasPermission } from "@/lib/rbac";
import { clearClientCache } from "@/utils/trpc";

export default function SayaPage() {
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
			router.replace("/masuk" as Route);
		} finally {
			setSigningOut(false);
			setLogoutOpen(false);
		}
	}

	return (
		<RouteGuard title="Saya">
			<div className="mx-auto flex max-w-2xl flex-col gap-5">
				<h1 className="rs-text-display text-[var(--rs-ink)]">
					Saya
					<span className="text-[var(--rs-accent)]" aria-hidden="true">
						.
					</span>
				</h1>
				<Card wash="brand">
					<CardBody>
						<div className="flex items-center gap-4">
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
							<div className="min-w-0 flex-1">
								<h2 className="rs-text-title-2 truncate text-[var(--rs-ink)]">
									{access.displayName}
								</h2>
								<div className="mt-1 flex flex-wrap items-center gap-2">
									<Badge tone="info">{access.accountBadge}</Badge>
								</div>
							</div>
						</div>
					</CardBody>
				</Card>

				{(canViewIdCard || hasDtPortal) && (
					<Card padding="none" className="p-2">
						{canViewIdCard && (
							<ListRow
								data-testid="saya-id-card"
								leading={<IdentificationCard size={20} />}
								title="Kartu identitas"
								meta="Tampilkan QR identitas digital kamu"
								showChevron
								onPress={() => router.push("/saya" as Route)}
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
				)}

				<Card>
					<CardHeader eyebrow="TAMPILAN" title="Tema dan performa" />
					<CardBody>
						<div className="flex flex-col gap-2">
							<span className="rs-text-subhead text-[var(--rs-ink)]">Tema</span>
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
								]}
							/>
						</div>
						<div className="flex flex-col gap-2">
							<span className="rs-text-subhead text-[var(--rs-ink)]">
								Mode ringan
							</span>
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
					</CardBody>
				</Card>

				<Card>
					<CardBody>
						<Button
							variant="danger"
							block
							leadingIcon={<SignOut size={18} />}
							onClick={() => setLogoutOpen(true)}
						>
							Keluar
						</Button>
					</CardBody>
				</Card>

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
