"use client";

import * as React from "react";

/*
 * Tombol kembali menutup lembar, bukan meninggalkan halaman.
 * Selama ada lembar atau dialog, satu langkah riwayat tambahan dipasang.
 */
type Penutup = React.RefObject<() => void>;

let tumpukan: Penutup[] = [];
let tunda: ReturnType<typeof setTimeout> | undefined;
let sendiri = false;

function rapikan(ms = 60) {
	clearTimeout(tunda);
	tunda = setTimeout(() => {
		const terpasang = Boolean(history.state?.lembar);
		if (tumpukan.length && !terpasang)
			history.pushState(
				{
					...history.state,
					lembar: true,
					dalam: (history.state?.dalam ?? 0) + 1,
				},
				"",
			);
		else if (!tumpukan.length && terpasang) {
			sendiri = true;
			history.back();
		}
	}, ms);
}

function saatMundur(event: PopStateEvent) {
	if (sendiri) {
		sendiri = false;
		return rapikan();
	}
	if (event.state?.lembar) return rapikan();
	const atas = tumpukan.at(-1);
	if (!atas) return;
	atas.current();
	// Lembar bisa menolak ditutup (isian belum disimpan) atau masih ada lembar di bawahnya.
	rapikan(420);
}

if (typeof window !== "undefined")
	window.addEventListener("popstate", saatMundur);

/** Mendaftarkan lembar, dialog, atau subhalaman agar tombol kembali menutupnya. */
export function useKembali(buka: boolean, tutup: () => void) {
	const ref = React.useRef(tutup);
	React.useLayoutEffect(() => {
		ref.current = tutup;
	});
	React.useEffect(() => {
		if (!buka) return;
		tumpukan.push(ref);
		rapikan();
		return () => {
			tumpukan = tumpukan.filter((r) => r !== ref);
			rapikan();
		};
	}, [buka]);
}
