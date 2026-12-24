"use client";

import type { Icon } from "@phosphor-icons/react";
import {
	Buildings,
	CalendarBlank,
	EnvelopeSimple,
	IdentificationCard,
	Key,
	Lightning,
	Medal,
	Megaphone,
	Monitor,
	Moon,
	Notebook,
	QrCode,
	SignOut,
	Sparkle,
	Sun,
	UsersThree,
} from "@phosphor-icons/react";
import { Button } from "@resora/ui/components/button";
import { Card } from "@resora/ui/components/card";
import { ErrorState } from "@resora/ui/components/error-state";
import { HeroPanel } from "@resora/ui/components/hero-panel";
import { ListRow } from "@resora/ui/components/list-row";
import type { SegmentedOption } from "@resora/ui/components/segmented";
import { Segmented } from "@resora/ui/components/segmented";
import { SkeletonRow } from "@resora/ui/components/skeleton";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import * as React from "react";
import { LogoutDialog } from "@/components/logout-dialog";
import { KartuNotifikasi } from "@/components/notifikasi";
import { DaftarData, masa, useProfil } from "@/components/pola/data-profil";
import type {
	LiteModePreference,
	ThemePreference,
} from "@/components/providers";
import {
	alasanRingan,
	useAccess,
	useThemeSettings,
} from "@/components/providers";
import { KartuPasang } from "@/components/pwa";
import { RouteGuard } from "@/components/route-guard";
import { mintaTur, PesanRilis } from "@/components/tur";
import { FotoProfil } from "@/features/profile/foto";
import { GantiPassword } from "@/features/profile/ganti-password";
import { QrIdentitas } from "@/features/profile/qr-identitas";
import { useRouter } from "@/lib/navigasi";
import { notify } from "@/lib/notify";
import { hasPermission } from "@/lib/rbac";
import { VERSI_APP } from "@/lib/whats-new";
import { trpc } from "@/utils/trpc";

const TEMA: SegmentedOption<ThemePreference>[] = [
	{ value: "light", label: "Terang", icon: <Sun size={16} weight="bold" /> },
	{ value: "dark", label: "Gelap", icon: <Moon size={16} weight="bold" /> },
	{
		value: "system",
		label: "Sistem",
		icon: <Monitor size={16} weight="bold" />,
	},
];

const RINGAN: SegmentedOption<LiteModePreference>[] = [
	{ value: "auto", label: "Otomatis" },
	{ value: "on", label: "Nyala" },
	{ value: "off", label: "Mati" },
];

function Bagian({
	judul,
	children,
}: {
	judul: string;
	children: React.ReactNode;
}) {
	const id = React.useId();
	return (
		<section aria-labelledby={id} className="flex flex-col gap-2.5">
			<h2 id={id} className="rs-text-card-title px-1 text-[var(--rs-ink)]">
				{judul}
			</h2>
			<Card padding="none" className="p-2">
				{children}
			</Card>
		</section>
	);
}

/** Pilihan dengan judul di atas dan segmen selebar kartu. */
function Pilihan({
	Ikon,
	judul,
	catatan,
	testId,
	children,
}: {
	Ikon: Icon;
	judul: string;
	catatan: string;
	testId?: string;
	children: React.ReactNode;
}) {
	return (
		<div className="k-pilihan" data-testid={testId}>
			<div className="flex items-center gap-3">
				<span
					aria-hidden="true"
					className="k-baris-ikon inline-flex size-10 shrink-0 items-center justify-center rounded-rs-md bg-[var(--rs-row-tile-bg)] text-[var(--rs-row-tile-fg)]"
				>
					<Ikon size={20} />
				</span>
				<div className="min-w-0">
					<p className="rs-text-item text-[var(--rs-ink)]">{judul}</p>
					<p className="rs-text-meta text-[var(--rs-ink-muted)]">{catatan}</p>
				</div>
			</div>
			{children}
		</div>
	);
}

type Lembar = "password" | "qr" | "baru" | "keluar";

export function HalamanProfil() {
	const router = useRouter();
	const aksi = useSearchParams().get("aksi");
	const { access } = useAccess();
	const { theme, litePreference, liteMode, setTheme, setLitePreference } =
		useThemeSettings();
	const alasan =
		litePreference === "auto" &&
		(liteMode ? alasanRingan() : "Perangkatmu cukup kuat");
	const profilQuery = useProfil();
	const p = profilQuery.data;
	const [lembar, setLembar] = React.useState<Lembar | null>(null);
	React.useEffect(() => {
		if (!aksi) return;
		// Parameter dibuang saat lembar dibuka supaya tidak terbuka lagi setelah ditutup.
		router.replace("/saya");
		if (aksi === "password") setLembar("password");
	}, [aksi]);
	const queryClient = useQueryClient();
	const gantiFoto = useMutation(trpc.identity.changePhoto.mutationOptions());
	const simpanFoto = async (foto: string | null) => {
		try {
			await gantiFoto.mutateAsync({ foto });
			await queryClient.invalidateQueries();
			notify.success(
				foto
					? "Foto baru, vibes baru!"
					: "Foto profil dihapus. Inisialmu tampil lagi.",
			);
			return true;
		} catch {
			notify.error("Fotonya belum tersimpan. Coba lagi, ya.");
			return false;
		}
	};
	const ikatan = (nama: Lembar) => ({
		open: lembar === nama,
		onOpenChange: (buka: boolean) => setLembar(buka ? nama : null),
	});
	const punyaNim = ["SR", "DT"].includes(access.session?.actor ?? "");
	return (
		<RouteGuard title="Profil">
			<div className="flex flex-col gap-6">
				<HeroPanel
					eyebrow={access.accountBadge}
					title={access.displayName}
					art={p?.foto ?? "/assets/Logo-Teldorm.webp"}
					actions={
						hasPermission(access, "identity_card.view") && (
							<Button
								variant="secondary"
								leadingIcon={<QrCode size={18} weight="bold" />}
								onClick={() => setLembar("qr")}
							>
								QR identitas
							</Button>
						)
					}
				/>
				<div className="k-profil">
					<div className="flex min-w-0 flex-col gap-6">
						<Bagian judul="Foto profil">
							<FotoProfil
								nama={access.displayName}
								foto={p?.foto ?? null}
								tunggu={gantiFoto.isPending}
								onSimpan={simpanFoto}
							/>
						</Bagian>
						<Bagian judul="Data diri">
							{profilQuery.isError ? (
								<ErrorState
									title="Data dirimu belum mau muncul"
									onRetry={() => profilQuery.refetch()}
								/>
							) : !p ? (
								<>
									<SkeletonRow />
									<SkeletonRow />
									<SkeletonRow />
								</>
							) : (
								<>
									<DaftarData
										data={[
											{
												label: punyaNim ? "NIM" : "Username",
												nilai: p.username,
												Ikon: IdentificationCard,
											},
											{ label: "Email", nilai: p.email, Ikon: EnvelopeSimple },
											{
												label: "Departemen",
												nilai: p.department,
												Ikon: UsersThree,
											},
											{ label: "Jabatan", nilai: p.position, Ikon: Medal },
											{ label: "Gedung", nilai: p.building, Ikon: Buildings },
											{
												label: "Program kerja",
												nilai: p.workProgram,
												Ikon: Notebook,
											},
											{
												label: "Masa jabatan",
												nilai: p.period?.name,
												catatan: masa(p.period),
												Ikon: CalendarBlank,
											},
										]}
									/>
									{access.session?.actor !== "SYSTEM_ADMIN" && (
										<p className="rs-text-meta px-3 pt-2 pb-2 text-[var(--rs-ink-muted)]">
											Ada yang keliru? Colek superadmin, ya.
										</p>
									)}
								</>
							)}
						</Bagian>
					</div>
					<div className="flex min-w-0 flex-col gap-6">
						<Bagian judul="Pengaturan">
							<Pilihan
								Ikon={Moon}
								judul="Tema"
								catatan="Disimpan di perangkat ini"
							>
								<Segmented
									ariaLabel="Pilih tema"
									fullWidth
									value={theme}
									onValueChange={(next, origin) => setTheme(next, origin)}
									options={TEMA}
								/>
							</Pilihan>
							<Pilihan
								Ikon={Lightning}
								judul="Mode ringan"
								testId="mode-ringan"
								catatan={
									alasan
										? `${liteMode ? "Sedang aktif" : "Tidak aktif"}. ${alasan}.`
										: "Tanpa blur dan animasi"
								}
							>
								<Segmented
									ariaLabel="Pilih mode ringan"
									fullWidth
									value={litePreference}
									onValueChange={setLitePreference}
									options={RINGAN}
								/>
							</Pilihan>
							<div className="k-pilihan">
								<KartuPasang />
							</div>
							<ListRow
								data-testid="saya-password"
								leading={<Key size={20} />}
								title="Ganti password"
								showChevron
								onPress={() => setLembar("password")}
							/>
						</Bagian>
						<Bagian judul="Notifikasi">
							<KartuNotifikasi />
						</Bagian>
						<Bagian judul="Bantuan">
							<ListRow
								data-testid="saya-tur"
								leading={<Sparkle size={20} />}
								title="Tur RESORA"
								meta="Ulangi dari awal, termasuk tur tiap halaman"
								showChevron
								onPress={() => {
									if (access.session)
										mintaTur(access.homePath, access.session.userId);
								}}
							/>
							<ListRow
								data-testid="saya-whats-new"
								leading={<Megaphone size={20} />}
								title="Apa yang baru"
								meta={`Versi ${VERSI_APP}`}
								showChevron
								onPress={() => setLembar("baru")}
							/>
						</Bagian>
						<Card padding="none" className="p-2">
							<ListRow
								data-testid="saya-keluar"
								className="k-baris-bahaya"
								leading={<SignOut size={20} />}
								title="Keluar"
								onPress={() => setLembar("keluar")}
							/>
						</Card>
					</div>
				</div>
				<QrIdentitas {...ikatan("qr")} />
				<GantiPassword {...ikatan("password")} />
				{lembar === "baru" && (
					<PesanRilis access={access} onTutup={() => setLembar(null)} />
				)}
				<LogoutDialog {...ikatan("keluar")} />
			</div>
		</RouteGuard>
	);
}
