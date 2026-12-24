"use client";

import { usePathname } from "next/navigation";
import * as React from "react";
import { useAccess } from "@/components/providers";

/** Alamat awal `/` selalu memakai layar pembuka; halaman lain cukup sekali per tab, lalu memakai versi ringkasnya. Dibaca juga oleh `SKRIP_AWAL` di layout akar. */
const KUNCI_PEMBUKA = "resora-pembuka";

/** Cukup untuk kalimatnya selesai muncul, dihitung sejak halaman mulai dibuka. */
const TAMPIL_MIN_MS = 1600;
/** Saat dimuat ulang: secepatnya, asal tidak cuma berkedip. */
const RINGKAS_MIN_MS = 600;
const KELUAR_MS = 420;

function Kalimat({ isi, className }: { isi: string; className: string }) {
	return (
		<p className={`k-pembuka-kalimat ${className}`}>
			<span className="sr-only">{isi}</span>
			<span aria-hidden="true">
				{Array.from(isi, (huruf, i) => (
					<span key={i} style={{ "--i": i } as React.CSSProperties}>
						{huruf}
					</span>
				))}
			</span>
		</p>
	);
}

const SedangDimuat = () => (
	<Kalimat
		isi="Bentar, RESORA lagi dimuat…"
		className="rs-text-section k-pembuka-ringkas"
	/>
);

const Rel = () => (
	<div
		role="progressbar"
		aria-label="Memuat RESORA"
		className="k-pembuka-rel"
	/>
);

/** Layar muat satu halaman penuh: seperti layar pembuka, tanpa gambar. */
export function LayarMuat() {
	return (
		<main className="k-pembuka" data-hidup="">
			<SedangDimuat />
			<Rel />
		</main>
	);
}

/**
 * Ikut HTML pertama dari server supaya tampil sebelum JavaScript siap, lalu
 * pergi begitu sesi diketahui dan `/` sudah beralih ke halaman tujuannya. Bila JavaScript gagal dimuat, CSS melepasnya sendiri.
 * Saat dimuat ulang (`data-pembuka="lewat"`), CSS menukarnya dengan versi ringkas.
 */
export function LayarPembuka() {
	const { isLoading, terputus } = useAccess();
	const pathname = usePathname();
	const siap = !isLoading && (pathname !== "/" || terputus);
	const [hidup, setHidup] = React.useState(false);
	const [fase, setFase] = React.useState<"tampil" | "keluar" | "lepas">(
		"tampil",
	);

	React.useEffect(() => {
		setHidup(true);
	}, []);
	React.useEffect(() => {
		if (!siap || fase === "lepas") return;
		const minimum =
			document.documentElement.dataset.pembuka === "lewat"
				? RINGKAS_MIN_MS
				: TAMPIL_MIN_MS;
		const jeda =
			fase === "keluar" ? KELUAR_MS : Math.max(0, minimum - performance.now());
		const pewaktu = setTimeout(() => {
			if (fase === "keluar") return setFase("lepas");
			try {
				sessionStorage.setItem(KUNCI_PEMBUKA, "1");
			} catch {
				// Penyimpanan diblokir: layar pembuka tampil lagi lain kali, tidak masalah.
			}
			setFase("keluar");
		}, jeda);
		return () => clearTimeout(pewaktu);
	}, [siap, fase]);

	if (fase === "lepas") return null;
	return (
		<div
			className="k-pembuka"
			data-hidup={hidup || undefined}
			data-keluar={fase === "keluar" || undefined}
		>
			<img
				src="/assets/galih-keren.webp"
				alt=""
				width={390}
				height={560}
				fetchPriority="high"
				className="k-pembuka-galih"
			/>
			<Kalimat isi="RESORA otw, nih!" className="rs-text-hero k-pembuka-awal" />
			<SedangDimuat />
			<Rel />
		</div>
	);
}
