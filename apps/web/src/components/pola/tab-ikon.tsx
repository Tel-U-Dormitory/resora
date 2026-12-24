"use client";

import type { Icon, IconWeight } from "@phosphor-icons/react";
import * as React from "react";

export interface PilihanTab<V extends string = string> {
	id: V;
	label: string;
	Ikon: Icon;
	lencana?: React.ReactNode;
	testId?: string;
}

/**
 * Tab berikon untuk bagian-bagian satu modul. Penandanya meluncur: lapisan "nyala" menyalin semua tab dalam
 * warna aktif lalu dipotong selebar tab terpilih, jadi warna teks ikut berganti tepat di tepinya.
 * pilihan: [{ id, label, Ikon, lencana, testId }]
 */
export function TabIkon<V extends string>({
	label,
	pilihan,
	nilai,
	ubah,
}: {
	label: string;
	pilihan: readonly PilihanTab<V>[];
	nilai: V;
	ubah: (nilai: V) => void;
}) {
	const rel = React.useRef<HTMLDivElement>(null);
	const sebelum = React.useRef<number | null>(null);
	React.useLayoutEffect(() => {
		const el = rel.current;
		const gulir = el?.parentElement;
		const tab = el?.querySelector<HTMLElement>('[aria-current="page"]');
		if (!el || !gulir || !tab) return;
		const ukur = () => {
			el.style.setProperty("--kiri", `${tab.offsetLeft}px`);
			el.style.setProperty(
				"--kanan",
				`${el.offsetWidth - tab.offsetLeft - tab.offsetWidth}px`,
			);
		};
		ukur();
		const kini = pilihan.findIndex((p) => p.id === nilai);
		const pertama = sebelum.current === null;
		el.dataset.arah =
			sebelum.current !== null && kini < sebelum.current ? "mundur" : "maju";
		sebelum.current = kini;
		gulir.scrollTo({
			left: tab.offsetLeft - (gulir.clientWidth - tab.offsetWidth) / 2,
			behavior: pertama ? "instant" : "smooth",
		});
		const pengamat = new ResizeObserver(ukur);
		pengamat.observe(el);
		// Transisi baru dinyalakan setelah posisi awal terpasang.
		const bingkai = requestAnimationFrame(() => {
			el.dataset.siap = "";
		});
		return () => {
			pengamat.disconnect();
			cancelAnimationFrame(bingkai);
		};
	}, [nilai]);
	const isi = (
		{ Ikon, label: teks, lencana }: PilihanTab<V>,
		weight: IconWeight,
	) => (
		<>
			<Ikon size={18} weight={weight} aria-hidden="true" />
			{teks}
			{lencana && (
				<small className="k-tabikon-lencana rs-tabular">{lencana}</small>
			)}
		</>
	);
	return (
		<nav className="k-tabikon" aria-label={label}>
			<div
				ref={rel}
				className="k-tabikon-rel rs-text-chip"
				style={{ "--n": pilihan.length } as React.CSSProperties}
			>
				{pilihan.map((p) => (
					<button
						key={p.id}
						type="button"
						data-testid={p.testId}
						aria-current={p.id === nilai ? "page" : undefined}
						onClick={() => p.id !== nilai && ubah(p.id)}
					>
						{isi(p, "bold")}
					</button>
				))}
				<div className="k-tabikon-nyala" aria-hidden="true">
					{pilihan.map((p) => (
						<span key={p.id}>{isi(p, "fill")}</span>
					))}
				</div>
			</div>
		</nav>
	);
}

/** Arah masuk isi ("maju" atau "mundur"), mengikuti letak tabnya. Kosong saat halaman baru dibuka. */
export function useArah(
	pilihan: readonly { id: string }[],
	nilai: string | null,
) {
	const kini = pilihan.findIndex((p) => p.id === nilai);
	const letak = React.useRef<{ kini: number; arah?: "maju" | "mundur" }>({
		kini,
	});
	if (letak.current.kini !== kini)
		letak.current = {
			kini,
			arah:
				letak.current.kini < 0
					? undefined
					: kini > letak.current.kini
						? "maju"
						: "mundur",
		};
	return letak.current.arah;
}
