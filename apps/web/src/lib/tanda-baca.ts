"use client";

import * as React from "react";

const PERISTIWA = "resora:tanda-baca";

function pantau(panggil: () => void) {
	window.addEventListener(PERISTIWA, panggil);
	return () => window.removeEventListener(PERISTIWA, panggil);
}

export function useTandaBaca(userId: string | undefined) {
	const kunci = `resora-broadcast-dismissed:${userId ?? "anon"}`;
	const teks = React.useSyncExternalStore(
		pantau,
		() => localStorage.getItem(kunci) ?? "[]",
		() => "[]",
	);
	return React.useMemo(() => {
		const urai = (isi: string | null): Set<string> => {
			try {
				return new Set(JSON.parse(isi ?? "[]"));
			} catch {
				return new Set();
			}
		};
		const tulis = (ids: readonly string[]) => {
			try {
				localStorage.setItem(kunci, JSON.stringify([...ids]));
			} catch {
				// Penyimpanan penuh: tanda baca saja yang tidak tersimpan.
			}
			window.dispatchEvent(new Event(PERISTIWA));
		};
		return {
			dibaca: urai(teks),
			tandai: (ids: readonly string[]) =>
				tulis([...new Set([...urai(localStorage.getItem(kunci)), ...ids])]),
			ulang: (ids: readonly string[]) =>
				tulis(
					[...urai(localStorage.getItem(kunci))].filter(
						(id) => !ids.includes(id),
					),
				),
		};
	}, [kunci, teks]);
}
