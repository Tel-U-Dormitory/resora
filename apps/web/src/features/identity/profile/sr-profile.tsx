"use client";

import { Avatar, AvatarFallback } from "@resora/ui/components/avatar";
import { useQuery } from "@tanstack/react-query";
import {
	ArrowRight,
	ChevronDown,
	KeyRound,
	LogOut,
	Moon,
	Sun,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { authClient } from "@/lib/auth-client";
import { queryErrorMessage } from "@/utils/request-error";
import { getPersonalTrpc, queryClient } from "@/utils/trpc";
import PasswordChangeForm from "../auth/password-change-form";

const themes = [
	{ value: "light", label: "Terang", icon: Sun },
	{ value: "dark", label: "Gelap", icon: Moon },
] as const;

export default function SrProfile({ userId }: { userId: string }) {
	const router = useRouter();
	const options = getPersonalTrpc(userId).identity.profile.queryOptions();
	const profile = useQuery({
		...options,
		retry: false,
		staleTime: 0,
		refetchOnMount: "always",
		placeholderData: undefined,
		meta: { errorHandledLocally: true },
	});
	const { theme, setTheme } = useTheme();
	const [mounted, setMounted] = useState(false);
	const [signingOut, setSigningOut] = useState(false);
	useEffect(() => setMounted(true), []);
	const handleSignOut = async () => {
		if (signingOut) return;
		setSigningOut(true);
		try {
			const result = await authClient.signOut();
			if (result.error) {
				toast.error("Sesi belum berhasil diakhiri. Coba kembali.");
				return;
			}
			queryClient.clear();
			router.replace("/login");
			router.refresh();
		} catch {
			toast.error("Layanan tidak tersedia. Sesi belum berhasil diakhiri.");
		} finally {
			setSigningOut(false);
		}
	};
	useEffect(() => {
		if (!profile.error) return;
		if (
			profile.error.data?.code === "UNAUTHORIZED" ||
			profile.error.message === "PASSWORD_CHANGE_REQUIRED"
		) {
			queryClient.clear();
			router.replace(
				profile.error.message === "PASSWORD_CHANGE_REQUIRED"
					? "/change-password"
					: "/login?reason=session",
			);
			router.refresh();
		}
	}, [profile.error, router]);
	if (profile.isPending)
		return (
			<div role="status" className="min-w-0 space-y-4">
				<p className="text-muted-foreground text-sm">Memuat profil…</p>
				{profile.fetchStatus === "paused" && (
					<p role="status">
						Koneksi terputus. Sambungkan internet untuk memuat profil.
					</p>
				)}
				<Skeleton className="h-28 w-full rounded-xl" />
				<Skeleton className="h-64 w-full rounded-xl" />
			</div>
		);
	if (profile.error)
		return (
			<Card>
				<CardContent className="space-y-4">
					<p role="alert" className="text-destructive text-sm">
						{queryErrorMessage(profile.error)}
					</p>
					<Button onClick={() => profile.refetch()}>Coba kembali</Button>
				</CardContent>
			</Card>
		);
	const info = profile.data;
	const fields =
		info.actor === "SR"
			? ([
					["Nama lengkap", info.name],
					["NIM", info.nim],
					["Email", info.email],
					["Departemen", info.department],
					["Jabatan", info.position],
					["Gedung", info.building],
				] as const)
			: info.actor === "DT"
				? ([
						["Nama lengkap", info.name],
						["NIM", info.nim],
						["Email", info.email],
						["Periode DT", info.periodName],
						["Masa berlaku", `${info.startsOn} s/d ${info.endsOn}`],
						["Gedung tugas", info.building ?? "Belum ditentukan"],
						["Program kerja", info.workProgram ?? "Belum ditentukan"],
					] as const)
				: ([
						["Nama lengkap", info.name],
						["Username", info.username],
						["Email", info.email],
					] as const);
	return (
		<section className="resora-page resora-profile min-w-0 space-y-6">
			{profile.fetchStatus === "paused" && (
				<p role="status">
					Koneksi terputus. Informasi yang sudah dimuat bisa belum terbaru.
				</p>
			)}
			<div>
				<p className="font-semibold text-primary text-xs uppercase tracking-wider">
					{info.actor === "SR"
						? "Akun SR"
						: info.actor === "DT"
							? "Akun Dorm Team (DT)"
							: "Akun Sistem / SUPERADMIN"}
				</p>
				<h1 className="mt-1.5 font-bold text-2xl tracking-tight">Profil</h1>
				<p className="mt-1.5 hidden text-muted-foreground text-sm sm:block">
					Informasi akun, keamanan, dan tampilan RESORA kamu.
				</p>
			</div>
			<div className="grid gap-5 lg:grid-cols-12 lg:items-start">
				<div className="space-y-5 lg:col-span-7">
					<Card className="resora-profile-identity">
						<CardContent className="flex items-center gap-4">
							<Avatar className="size-14">
								<AvatarFallback
									className="bg-accent font-extrabold text-accent-foreground text-lg"
									aria-label={info.name}
								>
									{info.name
										.split(/\s+/)
										.filter(Boolean)
										.slice(0, 2)
										.map((part) => part[0]?.toUpperCase())
										.join("")}
								</AvatarFallback>
							</Avatar>
							<div className="min-w-0">
								<h2 className="truncate font-bold text-xl">{info.name}</h2>
								<p className="mt-0.5 truncate text-muted-foreground text-sm">
									{info.actor === "SR"
										? "Akun Senior Resident"
										: info.actor === "DT"
											? "Akun Dorm Team (Pembantu SR)"
											: "Akun Sistem / SUPERADMIN"}
								</p>
							</div>
						</CardContent>
					</Card>
					<Card className="resora-profile-info">
						<CardHeader>
							<h2 className="font-bold text-base sm:text-lg">
								Informasi pribadi
							</h2>
						</CardHeader>
						<CardContent>
							<dl className="resora-profile-fields grid grid-cols-2 gap-x-4 gap-y-3.5">
								{fields.map(([label, value]) => (
									<div
										key={label}
										className={
											label === "Nama lengkap" || label === "Email"
												? "col-span-2 sm:col-span-1"
												: undefined
										}
									>
										<dt className="text-muted-foreground text-xs">{label}</dt>
										<dd className="mt-0.5 break-words font-medium text-foreground text-sm">
											{value || "Belum tersedia"}
										</dd>
									</div>
								))}
								<div>
									<dt className="text-muted-foreground text-xs">Status akun</dt>
									<dd
										className={`mt-1 inline-flex rounded-full border px-2.5 py-0.5 font-semibold text-xs ${
											info.isActive
												? "border-success/25 bg-[var(--success-tint)] text-success"
												: "border-danger/25 bg-[var(--danger-tint)] text-danger"
										}`}
									>
										{info.isActive ? "Aktif" : "Nonaktif"}
									</dd>
								</div>
							</dl>
						</CardContent>
					</Card>
				</div>
				<div className="space-y-4 lg:col-span-5">
					{(info.actor === "SR" || info.actor === "DT") && (
						<section aria-label="Kehadiran pribadi">
							<Card className="resora-profile-attendance">
								<CardHeader className="pb-2">
									<h2 className="font-bold text-base sm:text-lg">
										Kehadiran pribadi
									</h2>
									<p className="text-muted-foreground text-xs">
										Cakupan: pribadi · Periode belum tersedia
									</p>
								</CardHeader>
								<CardContent className="space-y-2.5 text-sm">
									<p className="text-muted-foreground text-xs leading-relaxed">
										Ringkasan kehadiran belum tersedia. Kamu tetap bisa melihat
										status dan waktu kehadiran pada setiap kegiatan.
									</p>
									<Link
										href="/attendance/history"
										className="focus-ring inline-flex h-9 items-center gap-1.5 rounded-lg font-semibold text-link text-xs hover:underline"
									>
										<span>Lihat riwayat kehadiran</span>
										<ArrowRight size={15} aria-hidden="true" />
									</Link>
								</CardContent>
							</Card>
						</section>
					)}
					<Card>
						<CardHeader className="pb-2">
							<h2 className="font-bold text-base sm:text-lg">
								Pengaturan tampilan
							</h2>
							<p className="text-muted-foreground text-xs">
								Preferensi tema disimpan di perangkat ini.
							</p>
						</CardHeader>
						<CardContent>
							<fieldset className="grid grid-cols-2 gap-1.5 rounded-xl border border-border bg-surface-subtle p-1">
								<legend className="sr-only">Tema tampilan</legend>
								{themes.map(({ value, label, icon: Icon }) => {
									const active = mounted && theme === value;
									return (
										<button
											type="button"
											key={value}
											disabled={!mounted}
											aria-pressed={active}
											onClick={() => setTheme(value)}
											className={`focus-ring flex h-10 items-center justify-center gap-2 rounded-lg px-3 text-sm transition-all disabled:opacity-50 ${
												active
													? "bg-surface font-semibold text-foreground shadow-xs ring-1 ring-border dark:bg-surface-raised"
													: "font-medium text-muted-foreground hover:text-foreground"
											}`}
										>
											<Icon size={16} aria-hidden="true" />
											<span>{label}</span>
										</button>
									);
								})}
							</fieldset>
						</CardContent>
					</Card>
					<details className="group resora-profile-security rounded-2xl border border-border bg-surface">
						<summary className="focus-ring flex cursor-pointer list-none items-center justify-between gap-3 rounded-2xl px-4 py-3.5 font-semibold text-foreground text-sm [&::-webkit-details-marker]:hidden">
							<span className="flex items-center gap-2">
								<KeyRound
									size={16}
									aria-hidden="true"
									className="text-muted-foreground"
								/>
								<span>Ganti password</span>
							</span>
							<ChevronDown
								size={16}
								aria-hidden="true"
								className="text-muted-foreground transition-transform duration-150 group-open:rotate-180"
							/>
						</summary>
						<div className="border-border border-t px-4 pt-3 pb-4">
							<PasswordChangeForm mandatory={false} />
						</div>
					</details>
				</div>
			</div>
			<div className="pb-2 min-[1200px]:hidden">
				<Button
					variant="outline"
					fullWidth
					className="border-danger/30 text-danger hover:border-danger/50 hover:bg-[var(--danger-tint)] hover:text-danger"
					loading={signingOut}
					leftIcon={<LogOut size={16} aria-hidden="true" />}
					onClick={() => void handleSignOut()}
				>
					Keluar dari akun
				</Button>
			</div>
		</section>
	);
}
