"use client";

import { isLiteModeActive, prefersReducedMotion } from "@resora/ui/motion";
import * as React from "react";
import { flushSync } from "react-dom";

const geserkan = <T,>(daftar: readonly T[], dari: number, ke: number) => {
	const baru = [...daftar];
	baru.splice(ke, 0, ...baru.splice(dari, 1));
	return baru;
};

function penggulir(el: HTMLElement) {
	for (let e = el.parentElement; e && e !== document.body; e = e.parentElement)
		if (
			/auto|scroll/.test(getComputedStyle(e).overflowY) &&
			e.scrollHeight > e.clientHeight
		)
			return e;
	return document.scrollingElement ?? document.documentElement;
}

const Titik = () => (
	<svg
		width={18}
		height={18}
		viewBox="0 0 18 18"
		fill="currentColor"
		aria-hidden="true"
	>
		{[4, 9, 14].flatMap((y) =>
			[6, 12].map((x) => <circle key={`${x}-${y}`} cx={x} cy={y} r={1.6} />),
		)}
	</svg>
);

interface PropsUrutkan<T> {
	items: readonly T[];
	kunci: (item: T) => string;
	nama: (item: T, indeks: number) => string;
	onUbah: (baru: T[]) => unknown;
	label: string;
	className?: string;
	children: (
		item: T,
		indeks: number,
		pegangan: React.ReactNode,
	) => React.ReactNode;
}

/**
 * Daftar yang urutannya diatur dengan menggeser. Berlaku untuk daftar satu kolom maupun petak.
 * Jari menggeser lewat pegangan (supaya halaman tetap bisa digulir); tetikus boleh dari mana saja di baris.
 * Tanpa menggeser: ketuk pegangan lalu ketuk pegangan tujuannya, atau pakai tombol panah.
 * children(item, indeks, pegangan) mengembalikan isi baris. onUbah(baru) boleh mengembalikan Promise; hasil false membatalkan.
 */
export function Urutkan<T>({
	items,
	kunci,
	nama,
	onUbah,
	label,
	className = "",
	children,
}: PropsUrutkan<T>) {
	const rel = React.useRef<HTMLOListElement>(null);
	const seret = React.useRef<{ lepas: () => void } | null>(null);
	const [sementara, setSementara] = React.useState<string[] | null>(null);
	const [angkat, setAngkat] = React.useState<string | null>(null);
	const [suara, setSuara] = React.useState("");
	const urutanAsal = items.map(kunci).join("|");
	// Urutan baru langsung tampil, tanpa menunggu penyimpanan selesai.
	const susunan = sementara?.flatMap(
		(id) => items.find((x) => kunci(x) === id) ?? [],
	);
	const tampil = susunan?.length === items.length ? susunan : items;
	React.useEffect(() => {
		if (sementara?.join("|") === urutanAsal) setSementara(null);
	}, [urutanAsal, sementara]);
	React.useEffect(() => () => seret.current?.lepas(), []);

	/** Memindahkan satu item; semua baris meluncur dari tempat lamanya. */
	function taruh(dari: number, ke: number) {
		if (!rel.current) return;
		const baris = [...rel.current.children] as HTMLElement[];
		const dulu = baris.map((el) => el.getBoundingClientRect());
		for (const el of baris) el.style.transform = "";
		delete rel.current.dataset.menyeret;
		if (dari !== ke) {
			const baru = geserkan(tampil, dari, ke);
			flushSync(() => {
				setSementara(baru.map(kunci));
				setSuara(
					`${nama(tampil[dari] as T, dari)} pindah ke urutan ${ke + 1} dari ${tampil.length}.`,
				);
				Promise.resolve(onUbah(baru)).then(
					(hasil) => hasil === false && setSementara(null),
				);
			});
		}
		if (isLiteModeActive() || prefersReducedMotion())
			return baris.forEach((el) => {
				delete el.dataset.diangkat;
			});
		baris.forEach((el, i) => {
			const kini = el.getBoundingClientRect();
			const lama = dulu[i] ?? kini;
			const [x, y] = [lama.left - kini.left, lama.top - kini.top];
			const usai = () => {
				delete el.dataset.diangkat;
			};
			if (!x && !y) {
				usai();
				return;
			}
			el.animate(
				[{ transform: `translate(${x}px, ${y}px)` }, { transform: "none" }],
				{ duration: 260, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" },
			).finished.then(usai, usai);
		});
	}

	function mulai(e: React.PointerEvent, i: number) {
		const sasaran = e.target as Element;
		const pegangan = sasaran.closest("[data-pegangan]");
		if (
			e.button ||
			seret.current ||
			tampil.length < 2 ||
			(!pegangan &&
				(e.pointerType !== "mouse" ||
					sasaran.closest("input, textarea, select, label")))
		)
			return;
		const daftar = rel.current;
		const baris = [...(daftar?.children ?? [])] as HTMLElement[];
		const el = baris[i];
		if (!daftar || !el) return;
		const wadah = penggulir(daftar);
		const awal = { x: e.clientX, y: e.clientY, gulir: wadah.scrollTop };
		let { x, y } = awal;
		let ke = i;
		let kotak: DOMRect[] = [];
		let petak = false;
		let bingkai = 0;
		const kotakKe = (n: number) => kotak[n] as DOMRect;
		const geserLain = () =>
			baris.forEach((b, j) => {
				if (j === i) return;
				const tujuan = j > i && j <= ke ? j - 1 : j < i && j >= ke ? j + 1 : j;
				const jarak = kotakKe(1).top - kotakKe(0).bottom;
				b.style.transform =
					tujuan === j
						? ""
						: petak
							? `translate(${kotakKe(tujuan).left - kotakKe(j).left}px, ${kotakKe(tujuan).top - kotakKe(j).top}px)`
							: `translateY(${(kotakKe(i).height + jarak) * (tujuan < j ? -1 : 1)}px)`;
			});
		const gambar = () => {
			// Mendekati tepi layar: daftarnya ikut bergulir.
			const laju =
				y < 96 ? y - 96 : y > innerHeight - 112 ? y - innerHeight + 112 : 0;
			if (laju) wadah.scrollBy({ top: laju / 6, behavior: "instant" });
			const dy = y - awal.y + wadah.scrollTop - awal.gulir;
			const dx = petak ? x - awal.x : 0;
			const k = kotakKe(i);
			el.style.transform = `translate(${dx}px, ${dy}px)`;
			let baru = i;
			if (petak) {
				const jauh = kotak.map((q) =>
					Math.hypot(q.left - k.left - dx, q.top - k.top - dy),
				);
				baru = jauh.indexOf(Math.min(...jauh));
			} else
				kotak.forEach((q, j) => {
					const tengah = q.top + q.height / 2;
					if (j > i && k.bottom + dy > tengah) baru = j;
					if (j < i && baru >= i && k.top + dy < tengah) baru = j;
				});
			if (baru !== ke) {
				ke = baru;
				geserLain();
			}
			bingkai = requestAnimationFrame(gambar);
		};
		const gerak = (ev: PointerEvent) => {
			if (ev.pointerId !== e.pointerId) return;
			[x, y] = [ev.clientX, ev.clientY];
			if (kotak.length || Math.hypot(x - awal.x, y - awal.y) < 6) return;
			kotak = baris.map((b) => b.getBoundingClientRect());
			petak = Math.abs(kotakKe(1).top - kotakKe(0).top) < 2;
			daftar.dataset.menyeret = "";
			el.dataset.diangkat = "";
			document.documentElement.dataset.menyeret = "";
			setAngkat(null);
			navigator.vibrate?.(8);
			gambar();
		};
		const lepas = () => {
			cancelAnimationFrame(bingkai);
			delete document.documentElement.dataset.menyeret;
			window.removeEventListener("pointermove", gerak);
			window.removeEventListener("pointerup", selesai);
			window.removeEventListener("pointercancel", batal);
			window.removeEventListener("keydown", tombol, true);
			seret.current = null;
		};
		const akhiri = (tujuan: number) => {
			lepas();
			if (!kotak.length) return;
			// Klik yang menyusul lepasnya jari bukan ketukan pada baris.
			const telan = (ev: Event) => {
				ev.stopPropagation();
				ev.preventDefault();
			};
			window.addEventListener("click", telan, { capture: true, once: true });
			setTimeout(() => window.removeEventListener("click", telan, true), 60);
			taruh(i, tujuan);
		};
		const selesai = (ev: PointerEvent) =>
			ev.pointerId === e.pointerId && akhiri(ke);
		const batal = (ev: PointerEvent) =>
			ev.pointerId === e.pointerId && akhiri(i);
		const tombol = (ev: KeyboardEvent) => {
			if (ev.key !== "Escape") return;
			ev.stopPropagation();
			akhiri(i);
		};
		window.addEventListener("pointermove", gerak);
		window.addEventListener("pointerup", selesai);
		window.addEventListener("pointercancel", batal);
		window.addEventListener("keydown", tombol, true);
		seret.current = { lepas };
	}

	const pindahFokus = (dari: number, ke: number) => {
		if (ke < 0 || ke >= tampil.length) return;
		taruh(dari, ke);
		rel.current?.children[ke]
			?.querySelector<HTMLElement>("[data-pegangan]")
			?.focus();
	};
	const diangkat = tampil.findIndex((x) => kunci(x) === angkat);
	const pegangan = (item: T, i: number) =>
		tampil.length > 1 && (
			<button
				type="button"
				data-pegangan=""
				className="k-pegangan"
				title="Geser untuk mengubah urutan"
				aria-label={`Ubah urutan ${nama(item, i)}`}
				aria-pressed={i === diangkat}
				onClick={() => {
					if (diangkat < 0) return setAngkat(kunci(item));
					setAngkat(null);
					pindahFokus(diangkat, i);
				}}
				onKeyDown={(e) => {
					const ke = (
						{
							ArrowUp: i - 1,
							ArrowLeft: i - 1,
							ArrowDown: i + 1,
							ArrowRight: i + 1,
							Home: 0,
							End: tampil.length - 1,
						} as Record<string, number>
					)[e.key];
					if (ke === undefined) return;
					e.preventDefault();
					pindahFokus(i, ke);
				}}
			>
				<Titik />
			</button>
		);
	return (
		<>
			{diangkat >= 0 && (
				<p className="k-urut-petunjuk rs-text-meta">
					{`Ketuk pegangan lain untuk menaruh "${nama(tampil[diangkat] as T, diangkat)}" di sana.`}
				</p>
			)}
			<ol
				ref={rel}
				className={`k-urut ${className}`}
				aria-label={label}
				onDragStart={(e) => e.preventDefault()}
			>
				{tampil.map((item, i) => (
					<li
						key={kunci(item)}
						data-pilih={i === diangkat || undefined}
						onPointerDown={(e) => mulai(e, i)}
					>
						{children(item, i, pegangan(item, i))}
					</li>
				))}
			</ol>
			<p className="sr-only" role="status">
				{diangkat >= 0
					? `${nama(tampil[diangkat] as T, diangkat)} diangkat. Pilih pegangan tujuan, atau pakai tombol panah.`
					: suara}
			</p>
		</>
	);
}
