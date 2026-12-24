"use client";

import { CaretRight, Monitor, Moon, SignOut, Sun } from "@phosphor-icons/react";
import { Avatar } from "@resora/ui/components/avatar";
import { Segmented } from "@resora/ui/components/segmented";
import { Sheet } from "@resora/ui/components/sheet";
import * as React from "react";
import { LogoutDialog } from "@/components/logout-dialog";
import { NavIcon } from "@/components/nav-icon";
import { useAccess, useThemeSettings } from "@/components/providers";
import { QrIdentitas } from "@/features/profile/public";
import { useRouter } from "@/lib/navigasi";
import { hasPermission } from "@/lib/rbac";

export interface AccountSheetProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
}

/** Jalan pintas dari pil akun: kartu identitas, tema, keluar. Selebihnya ada di halaman Profil. */
export function AccountSheet({ open, onOpenChange }: AccountSheetProps) {
	const router = useRouter();
	const { access } = useAccess();
	const { theme, setTheme } = useThemeSettings();
	const [qrOpen, setQrOpen] = React.useState(false);
	const [logoutOpen, setLogoutOpen] = React.useState(false);
	const baris = (
		ikon: React.ReactNode,
		label: string,
		onClick: () => void,
		bahaya?: boolean,
	) => (
		<button
			type="button"
			onClick={onClick}
			className={`rs-text-menu flex min-h-13 w-full cursor-pointer items-center gap-3 rounded-rs-md px-3.5 text-left transition-[background-color,transform] duration-[var(--rs-dur-press)] active:scale-[0.98] ${bahaya ? "k-baris-keluar" : "bg-[var(--rs-account-row-bg)] text-[var(--rs-ink)] hover:bg-[var(--rs-brand-tint)]"}`}
		>
			<span
				className={`inline-flex size-8.5 shrink-0 items-center justify-center rounded-rs-full ${bahaya ? "bg-[var(--rs-danger-bg)]" : "bg-[var(--rs-brand-tint)] text-[var(--rs-brand-ink)]"}`}
			>
				{ikon}
			</span>
			<span className="flex-1">{label}</span>
			{!bahaya && (
				<CaretRight
					size={16}
					className="text-[var(--rs-ink-subtle)]"
					aria-hidden="true"
				/>
			)}
		</button>
	);
	return (
		<>
			<Sheet
				open={open}
				onOpenChange={onOpenChange}
				side="compact"
				title="Akun saya"
			>
				<div className="flex flex-col gap-3" data-testid="account-sheet-body">
					<div className="k-kartu-akun flex items-center gap-3.5 rounded-rs-xl p-3.5">
						<Avatar
							name={access.displayName}
							className="size-14 bg-[var(--rs-rail-active-fg)] text-[var(--rs-rail-active-bg)]"
						/>
						<div className="min-w-0 flex-1">
							<p className="rs-text-title truncate">
								{access.shortName || "Pengguna"}
							</p>
							<p className="rs-text-caption">{access.roleDetail}</p>
						</div>
					</div>
					<div className="flex flex-col gap-2">
						{baris(
							<NavIcon name="user" size={22} />,
							"Profil dan pengaturan",
							() => {
								onOpenChange(false);
								router.push("/saya");
							},
						)}
						{hasPermission(access, "identity_card.view") &&
							baris(<NavIcon name="admin" size={22} />, "Kartu identitas", () =>
								setQrOpen(true),
							)}
					</div>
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
					{baris(
						<SignOut size={18} weight="bold" aria-hidden="true" />,
						"Keluar",
						() => setLogoutOpen(true),
						true,
					)}
				</div>
				{/* Di dalam lembar ini, supaya menutup QR kembali ke "Akun saya", bukan menutup keduanya. */}
				<QrIdentitas
					open={qrOpen}
					onOpenChange={setQrOpen}
					onPindah={() => onOpenChange(false)}
				/>
			</Sheet>
			<LogoutDialog
				open={logoutOpen}
				onOpenChange={setLogoutOpen}
				onBeforeRedirect={() => onOpenChange(false)}
			/>
		</>
	);
}
