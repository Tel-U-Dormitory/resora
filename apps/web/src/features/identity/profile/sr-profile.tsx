"use client";

import { BottomSheet } from "@resora/ui/components/bottom-sheet";
import { useQuery } from "@tanstack/react-query";
import {
	BadgeCheck,
	Building2,
	CalendarRange,
	CircleUserRound,
	ClipboardList,
	Hash,
	History,
	IdCard,
	KeyRound,
	LogOut,
	Mail,
	Moon,
	Network,
	QrCode,
	UserRoundX,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { type ReactNode, useEffect, useState } from "react";
import { toast } from "sonner";
import {
	ListGroup,
	ListMessage,
	ListRow,
	ListSkeleton,
	SectionLabel,
	Segmented,
	StatusDot,
} from "@/components/native/list";
import { Page, PageBanner } from "@/components/native/page";
import { useUrlTab } from "@/components/page-subnav";
import { Button } from "@/components/ui/button";
import { AttendanceHistoryList } from "@/features/attendance/public";
import { authClient } from "@/lib/auth-client";
import { queryErrorMessage } from "@/utils/request-error";
import { clearClientCache, getPersonalTrpc } from "@/utils/trpc";
import PasswordChangeForm from "../auth/password-change-form";
import IdentityQrPanel from "../card/identity-qr-panel";

const tabs = ["kehadiran", "akun"] as const;
type Tab = (typeof tabs)[number];

function initials(name: string) {
	return name
		.split(/\s+/)
		.filter(Boolean)
		.slice(0, 2)
		.map((part) => part[0]?.toUpperCase())
		.join("");
}

/**
 * Profil (Design System 2.0 §8): compact identity header, then a segmented
 * switch between personal attendance and account settings. Accounts without
 * attendance (system administrators) only see the account list.
 */
export default function SrProfile({ userId }: { userId: string }) {
	const router = useRouter();
	const profile = useQuery({
		...getPersonalTrpc(userId).identity.profile.queryOptions(),
		retry: false,
		staleTime: 0,
		refetchOnMount: "always",
		placeholderData: undefined,
		meta: { errorHandledLocally: true },
	});
	const [urlTab, setUrlTab] = useUrlTab(tabs, "kehadiran");
	const [tab, setTabState] = useState<Tab>(urlTab);
	const setTab = (next: Tab) => {
		setTabState(next);
		setUrlTab(next);
	};
	const { resolvedTheme, setTheme } = useTheme();
	const [mounted, setMounted] = useState(false);
	const [passwordOpen, setPasswordOpen] = useState(false);
	const [qrOpen, setQrOpen] = useState(false);
	const [signingOut, setSigningOut] = useState(false);
	useEffect(() => setMounted(true), []);

	useEffect(() => {
		if (!profile.error) return;
		const passwordRequired =
			profile.error.message === "PASSWORD_CHANGE_REQUIRED";
		if (profile.error.data?.code === "UNAUTHORIZED" || passwordRequired) {
			clearClientCache();
			router.replace(
				passwordRequired ? "/change-password" : "/login?reason=session",
			);
			router.refresh();
		}
	}, [profile.error, router]);

	const signOut = async () => {
		if (signingOut) return;
		setSigningOut(true);
		try {
			const result = await authClient.signOut();
			if (result.error) {
				toast.error("Belum berhasil keluar. Coba lagi.");
				return;
			}
			clearClientCache();
			router.replace("/login");
			router.refresh();
		} catch {
			toast.error("Layanan tidak tersedia. Kamu belum keluar dari akun.");
		} finally {
			setSigningOut(false);
		}
	};

	if (profile.isPending)
		return (
			<Page title="Profil">
				{profile.fetchStatus === "paused" && (
					<PageBanner>
						Kamu sedang offline. Sambungkan internet untuk memuat profil.
					</PageBanner>
				)}
				<ListSkeleton rows={1} label="Memuat profil…" />
				<ListSkeleton rows={4} label="" />
			</Page>
		);

	if (profile.error)
		return (
			<Page title="Profil">
				<ListMessage
					alert
					tone="danger"
					icon={<UserRoundX aria-hidden="true" />}
					title="Profil belum bisa dimuat"
					description={queryErrorMessage(profile.error)}
					action={
						<Button variant="outline" onClick={() => profile.refetch()}>
							Coba lagi
						</Button>
					}
				/>
			</Page>
		);

	const info = profile.data;
	const hasAttendance = info.actor === "SR" || info.actor === "DT";
	const activeTab: Tab = hasAttendance ? tab : "akun";
	const roleLabel =
		info.actor === "SR"
			? "Senior Resident"
			: info.actor === "DT"
				? "Dorm Team"
				: info.actor === "DITMAWA"
					? "Ditmawa"
					: "Admin sistem";

	const fields: Array<{
		label: string;
		value: string | null;
		icon: ReactNode;
	}> =
		info.actor === "SR"
			? [
					{ label: "NIM", value: info.nim, icon: <Hash /> },
					{ label: "Email", value: info.email, icon: <Mail /> },
					{ label: "Departemen", value: info.department, icon: <Network /> },
					{ label: "Jabatan", value: info.position, icon: <IdCard /> },
					{ label: "Gedung", value: info.building, icon: <Building2 /> },
				]
			: info.actor === "DT"
				? [
						{ label: "NIM", value: info.nim, icon: <Hash /> },
						{ label: "Email", value: info.email, icon: <Mail /> },
						{
							label: "Periode DT",
							value: info.periodName,
							icon: <CalendarRange />,
						},
						{
							label: "Masa berlaku",
							value: `${info.startsOn} s/d ${info.endsOn}`,
							icon: <BadgeCheck />,
						},
						{
							label: "Gedung tugas",
							value: info.building ?? "Belum ditentukan",
							icon: <Building2 />,
						},
						{
							label: "Program kerja",
							value: info.workProgram ?? "Belum ditentukan",
							icon: <ClipboardList />,
						},
					]
				: [
						{
							label: "Username",
							value: info.username,
							icon: <CircleUserRound />,
						},
						{ label: "Email", value: info.email, icon: <Mail /> },
					];

	const dark = mounted && resolvedTheme === "dark";

	return (
		<Page
			title="Profil"
			banner={
				profile.fetchStatus === "paused" ? (
					<PageBanner>
						Kamu sedang offline. Data profil bisa belum terbaru.
					</PageBanner>
				) : undefined
			}
		>
			<section className="n-identity" aria-label="Identitas akun">
				<span className="n-avatar" aria-hidden="true">
					{initials(info.name)}
				</span>
				<div className="min-w-0">
					<p className="n-identity-name">{info.name}</p>
					<p className="n-identity-meta">
						<span className="n-pill">{roleLabel}</span>
						<StatusDot tone={info.isActive ? "success" : "danger"}>
							{info.isActive ? "Aktif" : "Nonaktif"}
						</StatusDot>
					</p>
				</div>
			</section>

			{hasAttendance && (
				<Segmented<Tab>
					label="Bagian profil"
					value={activeTab}
					onChange={setTab}
					options={[
						{
							value: "kehadiran",
							label: "Kehadiran",
							icon: <History aria-hidden="true" />,
						},
						{
							value: "akun",
							label: "Akun",
							icon: <CircleUserRound aria-hidden="true" />,
						},
					]}
				/>
			)}

			{activeTab === "kehadiran" ? (
				<section
					aria-labelledby="profile-attendance"
					className="flex flex-col gap-4"
				>
					<SectionLabel id="profile-attendance">Riwayat kegiatan</SectionLabel>
					<AttendanceHistoryList userId={userId} />
				</section>
			) : (
				<>
					<section
						aria-labelledby="profile-data"
						className="flex flex-col gap-4"
					>
						<SectionLabel id="profile-data">Data diri</SectionLabel>
						<ListGroup>
							{fields.map(({ label, value, icon }) => (
								<ListRow
									key={label}
									leading={icon}
									overline={label}
									title={value || "Belum tersedia"}
								/>
							))}
						</ListGroup>
						{hasAttendance && (
							<ListGroup>
								<ListRow
									leading={<QrCode aria-hidden="true" />}
									tone="accent"
									title="QR identitas"
									supporting="Tampilkan, unduh, atau cetak QR verifikasi"
									chevron
									onClick={() => setQrOpen(true)}
								/>
							</ListGroup>
						)}
					</section>
					<section
						aria-labelledby="profile-settings"
						className="flex flex-col gap-4"
					>
						<SectionLabel id="profile-settings">Pengaturan</SectionLabel>
						<ListGroup>
							<ListRow
								leading={<Moon aria-hidden="true" />}
								tone="accent"
								title="Tema gelap"
								supporting="Disimpan di perangkat ini"
								pressed={dark}
								disabled={!mounted}
								onClick={() => setTheme(dark ? "light" : "dark")}
							/>
							<ListRow
								leading={<KeyRound aria-hidden="true" />}
								tone="warning"
								title="Ganti password"
								chevron
								onClick={() => setPasswordOpen(true)}
							/>
							<ListRow
								leading={<LogOut aria-hidden="true" />}
								title={signingOut ? "Sedang keluar…" : "Keluar"}
								danger
								disabled={signingOut}
								onClick={() => void signOut()}
							/>
						</ListGroup>
					</section>
				</>
			)}

			<BottomSheet
				open={passwordOpen}
				onOpenChange={setPasswordOpen}
				title="Ganti password"
			>
				<PasswordChangeForm mandatory={false} />
			</BottomSheet>
			{hasAttendance && (
				<BottomSheet
					open={qrOpen}
					onOpenChange={setQrOpen}
					title="QR identitas"
				>
					{qrOpen && <IdentityQrPanel userId={userId} name={info.name} />}
				</BottomSheet>
			)}
		</Page>
	);
}
