"use client";

import * as React from "react";
import { getar } from "@/lib/getar";

type AjakanPasang = Event & {
	prompt: () => Promise<void>;
	userChoice: Promise<unknown>;
};

const AWAL = {
	ajakan: null as AjakanPasang | null,
	terpasang: false,
	luring: false,
	versiBaru: null as ServiceWorker | null,
	didukung: true,
	ios: false,
};
type KeadaanPwa = typeof AWAL;

let keadaan: KeadaanPwa = AWAL;
const pendengar = new Set<() => void>();

export function ubahPwa(perubahan: Partial<KeadaanPwa>) {
	keadaan = { ...keadaan, ...perubahan };
	for (const kabari of pendengar) kabari();
}

const pantau = (kabari: () => void) => {
	pendengar.add(kabari);
	return () => {
		pendengar.delete(kabari);
	};
};

export const usePwa = () =>
	React.useSyncExternalStore(
		pantau,
		() => keadaan,
		() => AWAL,
	);

/** Service worker hanya untuk build produksi, supaya perubahan saat dev langsung terlihat. */
async function daftarkanPekerja(signal: AbortSignal) {
	if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator))
		return;
	try {
		const daftar = await navigator.serviceWorker.register("/sw.js", {
			updateViaCache: "none",
		});
		const tawarkan = (pekerja: ServiceWorker | null) => {
			if (pekerja && navigator.serviceWorker.controller)
				ubahPwa({ versiBaru: pekerja });
		};
		const tandai = (pekerja: ServiceWorker | null) =>
			pekerja?.addEventListener("statechange", () => {
				if (pekerja.state === "installed") tawarkan(pekerja);
			});
		tawarkan(daftar.waiting);
		tandai(daftar.installing);
		daftar.addEventListener("updatefound", () => tandai(daftar.installing), {
			signal,
		});
		// Aplikasi terpasang jarang dimuat ulang, jadi versi baru dicek saat dibuka lagi.
		document.addEventListener(
			"visibilitychange",
			() => {
				if (document.visibilityState === "visible")
					daftar.update().catch(() => undefined);
			},
			{ signal },
		);
	} catch (galat) {
		console.warn("Service worker tidak terdaftar:", galat);
	}
}

/** Isian teks membuka papan ketik; navigasi bawah menyingkir selama itu. */
const ISIAN =
	'textarea, input:not([type="checkbox"], [type="radio"], [type="range"], [type="file"])';
const BERGETAR =
	'[role="tab"], [role="switch"], .k-nav-bawah button, .k-pita button';

/** Pendengar tingkat aplikasi: pasang, luring, navigasi yang mengecil, dan getar. */
export function pasangPendengarAplikasi() {
	const akar = document.documentElement;
	const kendali = new AbortController();
	const { signal } = kendali;
	let terakhir = 0;

	void daftarkanPekerja(signal);
	ubahPwa({
		terpasang:
			window.matchMedia("(display-mode: standalone)").matches ||
			(navigator as { standalone?: boolean }).standalone === true,
		luring: !navigator.onLine,
		didukung: "serviceWorker" in navigator,
		ios: /iphone|ipad|ipod/i.test(navigator.userAgent),
	});
	window.addEventListener(
		"beforeinstallprompt",
		(event) => {
			event.preventDefault();
			ubahPwa({ ajakan: event as AjakanPasang });
		},
		{ signal },
	);
	window.addEventListener(
		"appinstalled",
		() => ubahPwa({ ajakan: null, terpasang: true }),
		{ signal },
	);
	window.addEventListener("online", () => ubahPwa({ luring: false }), {
		signal,
	});
	window.addEventListener("offline", () => ubahPwa({ luring: true }), {
		signal,
	});
	window.addEventListener(
		"scroll",
		() => {
			const y = Math.max(0, window.scrollY);
			const diUjung = y < 48 || y + window.innerHeight > akar.scrollHeight - 24;
			if (diUjung) akar.dataset.gulir = "diam";
			else if (Math.abs(y - terakhir) > 8)
				akar.dataset.gulir = y > terakhir ? "turun" : "naik";
			if (diUjung || Math.abs(y - terakhir) > 8) terakhir = y;
		},
		{ passive: true, signal },
	);
	window.addEventListener(
		"focusin",
		(event) => {
			if ((event.target as Element).matches?.(ISIAN))
				akar.dataset.mengetik = "true";
		},
		{ signal },
	);
	window.addEventListener("focusout", () => delete akar.dataset.mengetik, {
		signal,
	});
	window.addEventListener(
		"click",
		(event) => {
			if ((event.target as Element).closest?.(BERGETAR)) getar();
		},
		{ signal },
	);
	return () => kendali.abort();
}
