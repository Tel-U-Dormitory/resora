import type { Metadata } from "next";
import { Geist, Geist_Mono, Inter } from "next/font/google";
import localFont from "next/font/local";
import { cookies } from "next/headers";

import "../index.css";
import Providers from "@/components/providers";
import { EvaluatorBar } from "@/features/identity/public";
import {
	EVALUATOR_ROLE_COOKIE,
	getEvaluatorRoles,
} from "@/features/identity/server";

const geistSans = Geist({
	variable: "--font-geist-sans",
	subsets: ["latin"],
});
const geistMono = Geist_Mono({
	variable: "--font-geist-mono",
	subsets: ["latin"],
});
const inter = Inter({
	variable: "--font-inter",
	subsets: ["latin"],
	display: "swap",
});
const jakartaSans = localFont({
	src: "../styles/fonts/PlusJakartaSans.ttf",
	variable: "--font-plus-jakarta-sans",
	weight: "400 700",
	display: "swap",
	preload: false,
});

export const metadata: Metadata = {
	title: "RESORA | Platform Senior Resident Telkom University",
	description:
		"Platform internal Senior Resident Telkom University untuk mengelola kegiatan, undangan event, absensi QR, dan riwayat kehadiran.",
};

export default async function RootLayout({
	children,
}: Readonly<{
	children: React.ReactNode;
}>) {
	const evaluatorRoles = getEvaluatorRoles();
	const evaluatorRole = evaluatorRoles
		? ((await cookies()).get(EVALUATOR_ROLE_COOKIE)?.value ?? null)
		: null;
	return (
		<html
			lang="id"
			className={`${jakartaSans.variable} ${inter.variable}`}
			suppressHydrationWarning
		>
			<body
				className={`${geistSans.variable} ${geistMono.variable} min-h-screen bg-background font-sans text-foreground antialiased`}
			>
				{evaluatorRoles && (
					<EvaluatorBar roles={evaluatorRoles} currentRole={evaluatorRole} />
				)}
				<Providers>{children}</Providers>
			</body>
		</html>
	);
}
