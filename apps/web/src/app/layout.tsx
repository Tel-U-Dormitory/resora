import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { JudulHalaman } from "@/components/judul-halaman";
import { LayarPembuka } from "@/components/layar-pembuka";
import { Providers } from "@/components/providers";
import { ShellHost } from "@/components/shell-host";
import { plusJakartaSans } from "@/lib/huruf";
import { PenghubungNavigasi } from "@/lib/navigasi";
import "../index.css";

export const metadata: Metadata = {
	title: "RESORA",
	description:
		"Kegiatan, kehadiran, dan penilaian Senior Resident Telkom University.",
	applicationName: "RESORA",
	appleWebApp: { capable: true, title: "RESORA" },
	formatDetection: { telephone: false },
	icons: { icon: "/ikon/ikon-192.png", apple: "/ikon/ikon-apple-180.png" },
};

export const viewport: Viewport = {
	width: "device-width",
	initialScale: 1,
	viewportFit: "cover",
	interactiveWidget: "resizes-content",
	themeColor: "#fdf1ef",
};

/** Dijalankan sebelum layar digambar supaya tema gelap dan layar pembuka yang sudah lewat tidak berkedip dulu. */
const SKRIP_AWAL = `try{var t=localStorage.getItem("resora-theme");if(t==="dark"||(t==="system"&&matchMedia("(prefers-color-scheme: dark)").matches)){var r=document.documentElement;r.classList.add("dark");r.dataset.theme="dark"}if(location.pathname!=="/"&&sessionStorage.getItem("resora-pembuka"))document.documentElement.dataset.pembuka="lewat"}catch(e){}`;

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
				{/* biome-ignore lint/security/noDangerouslySetInnerHtml: skrip tetap, tanpa masukan pengguna */}
				<script dangerouslySetInnerHTML={{ __html: SKRIP_AWAL }} />
				<div id="aplikasi">
					<Providers>
						<LayarPembuka />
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
