"use client";

import { DotsThree } from "@phosphor-icons/react";
import type { ActionMenuItem } from "@resora/ui/components/action-menu";
import { Sheet } from "@resora/ui/components/sheet";
import { cn } from "@resora/ui/lib/utils";
import * as React from "react";
import { useLebar } from "@/components/pola/dua-panel";

const LEBAR_TOMBOL = 76;

/** Sama dengan butir ActionMenu; `pendek` menggantikan labelnya di tombol geser. */
export type AksiGeser = ActionMenuItem & { pendek?: string };
/** Butir yang tidak berlaku cukup ditulis `syarat && {...}`. */
export type DaftarAksi = readonly (
	| AksiGeser
	| false
	| null
	| undefined
	| ""
	| 0
)[];

interface PropsGeserAksi {
	items?: DaftarAksi | false | null;
	nama?: string;
	children: React.ReactNode;
	className?: string;
}

interface Geseran {
	id: number;
	x: number;
	y: number;
	awal: number;
	kunci: boolean;
	kini: number;
	waktu: number;
}

/** Hanya satu baris yang terbuka dalam satu waktu. */
let tutupYangTerbuka: (() => void) | null = null;

/**
 * Baris daftar yang aksinya muncul saat digeser ke kiri. items sama dengan ActionMenu: [{ label, icon, onSelect, tone, disabled }].
 * Dipakai di HP dan tablet; di layar lebar menu ⋯ di dalam barisnya yang tampil (di HP menu itu disembunyikan).
 * Tombolnya tetap bisa dicapai pembaca layar dan papan ketik tanpa menggeser.
 */
export function GeserAksi({
	items,
	nama,
	children,
	className,
}: PropsGeserAksi) {
	const lebar = useLebar();
	const aksi = (items || []).filter(
		(a): a is AksiGeser => Boolean(a) && !(a as AksiGeser).disabled,
	);
	const aktif = !lebar && aksi.length > 0;
	const sisa = aksi.length > 3;
	const tampil = sisa ? aksi.slice(0, 2) : aksi;
	const penuh = (tampil.length + (sisa ? 1 : 0)) * LEBAR_TOMBOL;
	const wadah = React.useRef<HTMLDivElement>(null);
	const isi = React.useRef<HTMLDivElement>(null);
	const [buka, setBuka] = React.useState(false);
	const [lembar, setLembar] = React.useState(false);
	const geser = React.useRef<Geseran | null>(null);
	const tutup = React.useCallback(() => setBuka(false), []);
	React.useEffect(() => {
		if (!buka) return;
		if (tutupYangTerbuka !== tutup) tutupYangTerbuka?.();
		tutupYangTerbuka = tutup;
		const diLuar = (e: PointerEvent) =>
			!wadah.current?.contains(e.target as Node) && setBuka(false);
		addEventListener("pointerdown", diLuar, true);
		return () => {
			removeEventListener("pointerdown", diLuar, true);
			if (tutupYangTerbuka === tutup) tutupYangTerbuka = null;
		};
	}, [buka, tutup]);
	if (!aktif) return <div className={cn("k-sapu", className)}>{children}</div>;
	const letak = (x: number) => {
		if (!isi.current || !wadah.current) return;
		isi.current.style.transform = x ? `translateX(${x}px)` : "";
		wadah.current.style.setProperty("--buka", String(Math.min(1, -x / penuh)));
	};
	const mulai = (e: React.PointerEvent) => {
		if (
			e.button ||
			!e.isPrimary ||
			(e.target as Element).closest("[data-pegangan], input, textarea")
		)
			return;
		geser.current = {
			id: e.pointerId,
			x: e.clientX,
			y: e.clientY,
			awal: buka ? -penuh : 0,
			kunci: false,
			kini: buka ? -penuh : 0,
			waktu: performance.now(),
		};
	};
	const gerak = (e: React.PointerEvent) => {
		const g = geser.current;
		if (!g || g.id !== e.pointerId) return;
		const dx = e.clientX - g.x;
		const dy = e.clientY - g.y;
		if (!g.kunci) {
			if (Math.hypot(dx, dy) < 8) return;
			// Gulir ke atas-bawah, atau geser ke kanan pada baris tertutup, bukan urusan baris ini.
			if (Math.abs(dy) > Math.abs(dx) || (dx > 0 && !buka)) {
				geser.current = null;
				return;
			}
			g.kunci = true;
			if (wadah.current) wadah.current.dataset.menggeser = "";
			isi.current?.setPointerCapture?.(e.pointerId);
		}
		const x = Math.min(0, g.awal + dx);
		g.kini = x < -penuh ? -penuh - (-x - penuh) ** 0.7 : x;
		letak(g.kini);
	};
	const lepas = (e: React.PointerEvent) => {
		const g = geser.current;
		geser.current = null;
		if (!g?.kunci) return;
		delete wadah.current?.dataset.menggeser;
		const laju = (e.clientX - g.x) / Math.max(1, performance.now() - g.waktu);
		const jadi =
			e.type !== "pointercancel" &&
			(laju < -0.35 || (laju < 0.35 && g.kini < -penuh / 2));
		letak(jadi ? -penuh : 0);
		setBuka(jadi);
		if (jadi) {
			navigator.vibrate?.(8);
			dispatchEvent(new CustomEvent("resora:geser"));
		}
		// Klik yang menyusul lepasnya jari bukan ketukan pada baris.
		const telan = (ev: Event) => {
			ev.stopPropagation();
			ev.preventDefault();
		};
		addEventListener("click", telan, { capture: true, once: true });
		setTimeout(() => removeEventListener("click", telan, true), 60);
	};
	const jalankan = (a: AksiGeser) => {
		setBuka(false);
		setLembar(false);
		a.onSelect();
	};
	const tombol = (a: AksiGeser) => (
		<button
			key={a.label}
			type="button"
			data-nada={a.tone}
			data-testid={a.testId}
			aria-label={nama ? `${a.label}, ${nama}` : a.label}
			onFocus={(e) => e.target.matches(":focus-visible") && setBuka(true)}
			onClick={() => jalankan(a)}
		>
			<span aria-hidden="true">{a.icon}</span>
			<span className="rs-text-caption" aria-hidden="true">
				{a.pendek ?? a.label}
			</span>
		</button>
	);
	return (
		<div
			ref={wadah}
			className={cn("k-sapu", className)}
			data-aktif=""
			data-buka={buka || undefined}
			style={
				{
					"--penuh": `${penuh}px`,
					"--buka": buka ? 1 : 0,
				} as React.CSSProperties
			}
		>
			{/** biome-ignore lint/a11y/useSemanticElements: elemen bawaan membawa gaya dan perilaku lain; tampilan harus sama dengan desain */}
			<div
				className="k-sapu-aksi"
				role="group"
				aria-label={nama ? `Aksi untuk ${nama}` : "Aksi"}
			>
				{tampil.map(tombol)}
				{sisa &&
					tombol({
						label: "Lainnya",
						icon: <DotsThree size={20} weight="bold" />,
						onSelect: () => setLembar(true),
					})}
			</div>
			<div
				ref={isi}
				className="k-sapu-isi"
				style={{ transform: buka ? `translateX(${-penuh}px)` : undefined }}
				onPointerDown={mulai}
				onPointerMove={gerak}
				onPointerUp={lepas}
				onPointerCancel={lepas}
				onClickCapture={(e) => {
					if (!buka) return;
					e.stopPropagation();
					e.preventDefault();
					setBuka(false);
				}}
			>
				{children}
			</div>
			{sisa && (
				<Sheet
					open={lembar}
					onOpenChange={setLembar}
					side="compact"
					title={nama ?? "Aksi"}
				>
					<div className="k-sapu-lembar">
						{aksi.map((a) => (
							<button
								key={a.label}
								type="button"
								className="rs-text-menu"
								data-nada={a.tone}
								onClick={() => jalankan(a)}
							>
								{a.icon}
								{a.label}
							</button>
						))}
					</div>
				</Sheet>
			)}
		</div>
	);
}
