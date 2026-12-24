"use client";

import * as React from "react";
import { LayarGangguan } from "@/components/layar-kondisi";
import { plusJakartaSans } from "@/lib/huruf";
import "../index.css";

/** Pengganti seluruh dokumen saat kerangka aplikasinya sendiri yang gagal, jadi tema dipasang ulang di sini. */
export default function GalatKerangka({
	error,
}: {
	error: Error & { digest?: string };
}) {
	const [gelap, setGelap] = React.useState(false);
	React.useEffect(() => {
		console.error(error);
		const tema = localStorage.getItem("resora-theme");
		setGelap(
			tema === "dark" ||
				(tema === "system" &&
					matchMedia("(prefers-color-scheme: dark)").matches),
		);
	}, [error]);
	return (
		<html
			lang="id"
			className={`${plusJakartaSans.variable} ${gelap ? "dark" : ""}`}
			data-theme={gelap ? "dark" : "light"}
		>
			<body>
				<title>Layanan sedang bermasalah · RESORA</title>
				<LayarGangguan onRetry={() => location.reload()} kode={error.digest} />
			</body>
		</html>
	);
}
