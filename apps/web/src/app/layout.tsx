import type { Metadata } from "next";
import "../index.css";

export const metadata: Metadata = {
	title: "RESORA",
};

export default function RootLayout({
	children,
}: Readonly<{
	children: React.ReactNode;
}>) {
	return (
		<html lang="id" suppressHydrationWarning>
			<body>{children}</body>
		</html>
	);
}
