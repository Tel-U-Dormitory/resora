"use client";

import { isLiteModeActive, prefersReducedMotion } from "@resora/ui/motion";
import * as React from "react";

const HP = "(max-width: 767px)";

/** Yang punya geserannya sendiri tidak memindahkan menu. */
const SENDIRI =
	"input, textarea, select, canvas, .leaflet-container, .k-urut, [role='slider'], [data-tanpa-geser]";

const bisaGulirSamping = (el: Element, batas: Element) => {
	for (let e: Element | null = el; e && e !== batas; e = e.parentElement)
		if (
			e.scrollWidth > e.clientWidth + 2 &&
			/auto|scroll/.test(getComputedStyle(e).overflowX)
		)
			return true;
	return false;
};

interface PindahMenuOptions {
	utama: React.RefObject<HTMLElement | null>;
	halaman: React.RefObject<HTMLElement | null>;
	tabs: readonly { id: string }[];
	aktif: string;
	kini?: string;
	pilih: (id: string) => void;
	mati: boolean;
}

interface Geseran {
	x: number;
	y: number;
	waktu: number;
	indeks: number;
	kunci: boolean;
	dx: number;
	hanyaKanan: boolean;
}

const LENSA = ".k-nav-bawah .k-lensa";

/**
 * Geser halaman ke kiri atau kanan untuk pindah ke tab bawah di sebelahnya. Halaman ikut jari, lensa di navigasi ikut bergeser,
 * dan halaman baru masuk dari arah yang sama. Hanya di halaman tab itu sendiri, bukan di halaman turunannya.
 */
export function usePindahMenu({
	utama,
	halaman,
	tabs,
	aktif,
	kini,
	pilih,
	mati,
}: PindahMenuOptions) {
	const isi = React.useRef({ tabs, kini, pilih, mati });
	React.useLayoutEffect(() => {
		isi.current = { tabs, kini, pilih, mati };
	});
	const sebelum = React.useRef(aktif);
	const letak = (id: string) => tabs.findIndex((t) => t.id === id);
	React.useLayoutEffect(() => {
		const [dari, ke] = [letak(sebelum.current), letak(aktif)];
		sebelum.current = aktif;
		const el = halaman.current;
		const lensa = document.querySelector<HTMLElement>(LENSA);
		if (lensa) lensa.style.translate = "";
		if (!el) return;
		el.style.transform = el.style.opacity = "";
		if (
			dari < 0 ||
			ke < 0 ||
			dari === ke ||
			!matchMedia(HP).matches ||
			isLiteModeActive() ||
			prefersReducedMotion()
		)
			return;
		const arah = ke > dari ? 1 : -1;
		el.dataset.arah = "";
		el.animate(
			[
				{ transform: `translateX(${arah * 34}%)`, opacity: 0 },
				{ transform: "none", opacity: 1 },
			],
			{ duration: 340, easing: "cubic-bezier(0.22, 0.8, 0.2, 1)" },
		);
	}, [aktif]);
	React.useEffect(() => {
		const el = utama.current;
		if (!el) return;
		let g: Geseran | null = null;
		const mulai = (e: TouchEvent) => {
			const { tabs: daftar, kini: sekarang, mati: berhenti } = isi.current;
			const t = e.touches[0];
			const target = e.target as Element;
			const indeks = daftar.findIndex((x) => x.id === sekarang);
			g = null;
			// Tepi layar milik gerakan kembali bawaan perangkat.
			if (
				!t ||
				berhenti ||
				indeks < 0 ||
				e.touches.length > 1 ||
				!matchMedia(HP).matches ||
				t.clientX < 18 ||
				t.clientX > innerWidth - 18
			)
				return;
			if (target.closest(SENDIRI) || bisaGulirSamping(target, el)) return;
			const baris = target.closest(".k-sapu[data-aktif]");
			if (baris?.hasAttribute("data-buka")) return;
			g = {
				x: t.clientX,
				y: t.clientY,
				waktu: performance.now(),
				indeks,
				kunci: false,
				dx: 0,
				hanyaKanan: Boolean(baris),
			};
		};
		const gerak = (e: TouchEvent) => {
			const t = e.touches[0];
			const p = halaman.current;
			if (!g || !t || !p) return;
			const dx = t.clientX - g.x;
			const dy = t.clientY - g.y;
			if (!g.kunci) {
				if (Math.hypot(dx, dy) < 12) return;
				if (Math.abs(dx) < Math.abs(dy) * 1.4 || (g.hanyaKanan && dx < 0)) {
					g = null;
					return;
				}
				g.kunci = true;
			}
			if (e.cancelable) e.preventDefault();
			const { tabs: daftar } = isi.current;
			const ada = daftar[g.indeks + (dx < 0 ? 1 : -1)];
			g.dx = ada ? dx : Math.sign(dx) * Math.abs(dx) ** 0.7;
			p.style.transform = `translateX(${g.dx * 0.92}px)`;
			p.style.opacity = String(1 - Math.min(0.55, Math.abs(g.dx) / innerWidth));
			const lensa = document.querySelector<HTMLElement>(LENSA);
			if (lensa && ada)
				lensa.style.translate = `${(-g.dx / innerWidth) * 52}px`;
		};
		const lepas = (e: TouchEvent) => {
			const s = g;
			const p = halaman.current;
			g = null;
			if (!s?.kunci || !p) return;
			const { tabs: daftar, pilih: buka } = isi.current;
			const tujuan = daftar[s.indeks + (s.dx < 0 ? 1 : -1)];
			const laju = Math.abs(s.dx) / Math.max(1, performance.now() - s.waktu);
			const jadi =
				e.type === "touchend" &&
				tujuan &&
				(Math.abs(s.dx) > innerWidth * 0.28 ||
					(laju > 0.45 && Math.abs(s.dx) > 40));
			const [t0, o0] = [p.style.transform, p.style.opacity];
			const lensa = document.querySelector<HTMLElement>(LENSA);
			if (!jadi) {
				p.style.transform = p.style.opacity = "";
				if (lensa) lensa.style.translate = "";
				p.animate(
					[
						{ transform: t0, opacity: o0 },
						{ transform: "none", opacity: 1 },
					],
					{ duration: 240, easing: "cubic-bezier(0.22, 0.8, 0.2, 1)" },
				);
				return;
			}
			navigator.vibrate?.(8);
			const pindah = () => buka(tujuan.id);
			if (isLiteModeActive() || prefersReducedMotion()) return pindah();
			p.style.transform = `translateX(${Math.sign(s.dx) * 60}%)`;
			p.style.opacity = "0";
			p.animate(
				[
					{ transform: t0, opacity: o0 },
					{ transform: p.style.transform, opacity: 0 },
				],
				{ duration: 130, easing: "ease-out" },
			).finished.then(pindah, pindah);
		};
		el.addEventListener("touchstart", mulai, { passive: true });
		el.addEventListener("touchmove", gerak, { passive: false });
		el.addEventListener("touchend", lepas);
		el.addEventListener("touchcancel", lepas);
		return () => {
			el.removeEventListener("touchstart", mulai);
			el.removeEventListener("touchmove", gerak);
			el.removeEventListener("touchend", lepas);
			el.removeEventListener("touchcancel", lepas);
		};
	}, []);
}
