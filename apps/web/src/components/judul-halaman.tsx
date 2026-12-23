"use client";

import { usePathname } from "next/navigation";
import * as React from "react";

/** Judul tab mengikuti judul halaman, juga diumumkan ke pembaca layar. */
export function JudulHalaman() {
	const pathname = usePathname();
	const [judul, setJudul] = React.useState("");
	React.useEffect(() => {
		const baca = () => {
			const h1 = document.querySelector("main h1, h1")?.textContent?.trim();
			const nama = pathname === "/beranda" ? "Beranda" : h1;
			if (!nama) return;
			document.title = `${nama} · RESORA`;
			setJudul(nama);
		};
		// Judul bisa baru ada setelah datanya sampai.
		const jam = [80, 500, 1500].map((ms) => setTimeout(baca, ms));
		return () => jam.forEach(clearTimeout);
	}, [pathname]);
	return (
		<p className="sr-only" aria-live="polite">
			{judul}
		</p>
	);
}
