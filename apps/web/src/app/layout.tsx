import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { Suspense } from "react";
import { JudulHalaman } from "@/components/judul-halaman";
import { Providers } from "@/components/providers";
import { ShellHost } from "@/components/shell-host";
import { PenghubungNavigasi } from "@/lib/navigasi";
import "../index.css";

const plusJakartaSans = localFont({
	src: "../styles/fonts/PlusJakartaSans.ttf",
	variable: "--font-plus-jakarta-sans",
	weight: "200 800",
	display: "swap",
	preload: true,
});

export const metadata: Metadata = {
	title: "RESORA",
	description:
		"Kegiatan, kehadiran, dan penilaian Senior Resident Telkom University.",
};

export const viewport: Viewport = {
	width: "device-width",
	initialScale: 1,
	viewportFit: "cover",
	themeColor: "#fdf1ef",
};

export default function RootLayout({
	children,
}: Readonly<{
	children: React.ReactNode;
}>) {
	return (
		<html
			lang="id"
			className={plusJakartaSans.variable}
			suppressHydrationWarning
		>
			<body>
				<div id="aplikasi">
					<Providers>
						<PenghubungNavigasi />
						<Suspense>
							<ShellHost>
								{children}
								<JudulHalaman />
							</ShellHost>
						</Suspense>
					</Providers>
				</div>
			</body>
		</html>
	);
}
