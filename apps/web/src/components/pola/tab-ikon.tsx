"use client";

import * as React from "react";

/**
 * Tab berikon untuk bagian-bagian satu modul. Penandanya meluncur: lapisan "nyala" menyalin semua tab dalam
 * warna aktif lalu dipotong selebar tab terpilih, jadi warna teks ikut berganti tepat di tepinya.
 * pilihan: [{ id, label, Ikon, lencana, testId }]
 */
export function TabIkon({ label, pilihan, nilai, ubah }) {
	const rel = React.useRef(null);
	const sebelum = React.useRef(null);
	React.useLayoutEffect(() => {
		const el = rel.current;
		const ukur = () => {
			const tab = el.querySelector('[aria-current="page"]');
			el.style.setProperty("--kiri", `${tab.offsetLeft}px`);
			el.style.setProperty(
				"--kanan",
				`${el.offsetWidth - tab.offsetLeft - tab.offsetWidth}px`,
			);
			return tab;
		};
		const tab = ukur();
		const kini = pilihan.findIndex((p) => p.id === nilai);
		const pertama = sebelum.current === null;
		el.dataset.arah = kini < sebelum.current ? "mundur" : "maju";
		sebelum.current = kini;
		el.parentElement.scrollTo({
			left:
				tab.offsetLeft - (el.parentElement.clientWidth - tab.offsetWidth) / 2,
			behavior: pertama ? "instant" : "smooth",
		});
		const pengamat = new ResizeObserver(ukur);
		pengamat.observe(el);
		// Transisi baru dinyalakan setelah posisi awal terpasang.
		const bingkai = requestAnimationFrame(() => (el.dataset.siap = ""));
		return () => {
			pengamat.disconnect();
			cancelAnimationFrame(bingkai);
		};
	}, [nilai]);
	const isi = ({ Ikon, label: teks, lencana }, weight) => (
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
				style={{ "--n": pilihan.length }}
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
export function useArah(pilihan, nilai) {
	const kini = pilihan.findIndex((p) => p.id === nilai);
	const letak = React.useRef({ kini, arah: undefined });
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
