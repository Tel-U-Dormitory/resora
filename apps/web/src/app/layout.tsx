import type { Metadata } from "next";
import localFont from "next/font/local";
import { Providers } from "@/components/providers";
import { ShellHost } from "@/components/shell-host";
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
				<Providers>
					<ShellHost>{children}</ShellHost>
				</Providers>
			</body>
		</html>
	);
}
