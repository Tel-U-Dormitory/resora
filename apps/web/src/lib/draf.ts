"use client";

import * as React from "react";

/** Menyimpan isian selama tab terbuka, lalu memulihkannya. Mengembalikan fungsi penghapus. */
export function useDraf<T>(
	kunci: string,
	nilai: T,
	pulihkan: (simpanan: T) => void,
) {
	const status = React.useRef<"awal" | "siap" | "selesai">("awal");
	const teks = JSON.stringify(nilai);
	// biome-ignore lint/correctness/useExhaustiveDependencies: dipulihkan sekali per kunci.
	React.useEffect(() => {
		try {
			const simpanan = sessionStorage.getItem(kunci);
			if (simpanan) pulihkan(JSON.parse(simpanan));
		} catch {
			// Simpanan rusak atau diblokir peramban: mulai dari isian kosong.
		}
	}, [kunci]);
	// biome-ignore lint/correctness/useExhaustiveDependencies: hanya perubahan isi yang disimpan.
	React.useEffect(() => {
		if (status.current === "awal") status.current = "siap";
		else if (status.current === "siap")
			try {
				sessionStorage.setItem(kunci, teks);
			} catch {
				// Penyimpanan penuh: isian tetap ada di layar.
			}
	}, [teks]);
	return () => {
		status.current = "selesai";
		sessionStorage.removeItem(kunci);
	};
}
