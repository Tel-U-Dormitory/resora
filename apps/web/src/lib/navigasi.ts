"use client";

import type { Route } from "next";
import { usePathname, useRouter as useRouterNext } from "next/navigation";
import * as React from "react";

type Opsi = { scroll?: boolean };
type RouterNext = ReturnType<typeof useRouterNext>;
/** Mengembalikan true bila perpindahan ditahan; `lanjut` menjalankannya nanti. */
type Penjaga = (lanjut?: () => void) => boolean;

let router: RouterNext | null = null;
let gulirKeAtas = false;

const penuh = () => window.location.pathname + window.location.search;
/**
 * Lembar melepas langkah riwayatnya sesaat setelah menutup. Bila halaman baru
 * belum selesai dimuat, langkah mundur itu membatalkan perpindahannya; jadi
 * tandanya dilepas dulu dan langkahnya ditempati halaman baru.
 */
function lepasLangkahLembar() {
	const status = window.history.state;
	if (!status?.lembar) return false;
	window.history.replaceState({ ...status, lembar: false }, "");
	return true;
}

const tanpaKueri = (alamat?: string) => alamat?.split("?")[0];

/**
 * Router aplikasi di atas App Router Next.js: menahan perpindahan saat ada isian
 * belum disimpan, dan menjaga riwayat tetap rapi saat lembar atau wizard terbuka.
 */
export const perute = {
	/** Alamat sebelum halaman ini, untuk tombol kembali di kepala halaman. */
	jejak: [] as string[],
	/** Benar bila halaman dicapai lewat tombol kembali; dipakai untuk memulihkan pencarian. */
	mundur: false,
	/** Diisi halaman yang punya perubahan belum disimpan. */
	penjaga: null as Penjaga | null,
	push(tujuan: string, opsi?: Opsi) {
		if (tujuan === penuh()) return;
		if (this.penjaga?.(() => this.push(tujuan, opsi))) return;
		this.jejak.push(penuh());
		this.mundur = false;
		gulirKeAtas = opsi?.scroll !== false;
		// Lembar yang terbuka memegang satu langkah riwayat; halaman baru menempatinya.
		const cara = lepasLangkahLembar() ? "replace" : "push";
		router?.[cara](tujuan as Route, { scroll: false });
	},
	/** Kembali ke halaman induk tanpa menumpuk riwayat. */
	kembaliKe(tujuan: string) {
		if (this.penjaga?.(() => this.kembaliKe(tujuan))) return;
		if (tanpaKueri(this.jejak.at(-1)) === tanpaKueri(tujuan))
			window.history.go(-1 - (window.history.state?.dalam ?? 0));
		else this.gantiHalaman(tujuan);
	},
	/** Mengganti halaman beserta langkah di dalamnya (wizard, lembar). */
	gantiHalaman(tujuan: string) {
		const dalam = window.history.state?.dalam ?? 0;
		if (!dalam) return this.replace(tujuan);
		window.addEventListener("popstate", () => this.replace(tujuan), {
			once: true,
		});
		window.history.go(-dalam);
	},
	replace(tujuan: string, opsi?: Opsi) {
		if (tujuan === penuh()) return;
		this.mundur = false;
		gulirKeAtas = opsi?.scroll !== false;
		if (tanpaKueri(tujuan) === window.location.pathname) {
			// Hanya parameter yang berubah: langkah riwayat (lembar, wizard) tetap utuh.
			const { lembar, dalam } = window.history.state ?? {};
			window.history.replaceState({ lembar, dalam }, "", tujuan);
			if (gulirKeAtas) window.scrollTo(0, 0);
		} else {
			lepasLangkahLembar();
			router?.replace(tujuan as Route, { scroll: false });
		}
	},
	back: () => window.history.back(),
	forward: () => window.history.forward(),
	refresh: () => router?.refresh(),
	prefetch: (tujuan: string) => router?.prefetch(tujuan as Route),
};

if (typeof window !== "undefined") {
	window.addEventListener("popstate", () => {
		perute.mundur = perute.jejak.at(-1) === penuh();
		if (perute.mundur) perute.jejak.pop();
	});
	window.addEventListener("beforeunload", (event) => {
		if (perute.penjaga?.()) event.preventDefault();
	});
}

export const useRouter = () => perute;

/** Menyambungkan `perute` ke router Next.js. Dipasang sekali di layout akar. */
export function PenghubungNavigasi() {
	const next = useRouterNext();
	const pathname = usePathname();
	React.useLayoutEffect(() => {
		router = next;
	}, [next]);
	// biome-ignore lint/correctness/useExhaustiveDependencies: dijalankan tiap halaman berganti.
	React.useLayoutEffect(() => {
		if (gulirKeAtas) window.scrollTo(0, 0);
		gulirKeAtas = false;
	}, [pathname]);
	return null;
}

const INGATAN = new Map<string, unknown>();

/** Seperti useState, tetapi nilainya dipulihkan saat halaman dicapai lewat tombol kembali. */
export function useIngatan<T>(kunci: string, awal: T) {
	const [nilai, setNilai] = React.useState<T>(
		() =>
			(perute.mundur ? (INGATAN.get(kunci) as T | undefined) : undefined) ??
			awal,
	);
	const ubah = (baru: T) => {
		INGATAN.set(kunci, baru);
		setNilai(baru);
	};
	return [nilai, ubah] as const;
}

/** Halaman yang daftar dan isinya berbagi satu layar (lihat layout `(utama)`). */
const DAFTAR_DAN_ISI = [
	"/kegiatan",
	"/kelola/kepanitiaan",
	"/admin/akun",
	"/inbox",
	"/pengumuman",
	"/berita-acara",
	"/pelanggaran",
	"/aspirasi",
	"/dt",
	"/kebersihan",
	"/peserta-luar",
	"/cms",
];

/** Kunci pembeda halaman; daftar dan isinya dianggap satu halaman. */
export function kunciHalaman(pathname: string) {
	if (/\/(baru|ubah|izin)$/.test(pathname)) return pathname;
	return (
		DAFTAR_DAN_ISI.find(
			(induk) => pathname === induk || pathname.startsWith(`${induk}/`),
		) ?? pathname
	);
}
