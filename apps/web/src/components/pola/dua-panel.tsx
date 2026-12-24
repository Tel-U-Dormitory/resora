"use client";

import { EmptyState } from "@resora/ui/components/empty-state";
import { useParams } from "next/navigation";
import * as React from "react";
import { perute, useRouter } from "@/lib/navigasi";

const LEBAR = "(min-width: 1024px)";

function pantauLebar(panggil: () => void) {
	const media = window.matchMedia(LEBAR);
	media.addEventListener("change", panggil);
	return () => media.removeEventListener("change", panggil);
}

/** Benar bila layar cukup lebar untuk dua panel. */
export const useLebar = () =>
	React.useSyncExternalStore(
		pantauLebar,
		() => window.matchMedia(LEBAR).matches,
		() => false,
	);

/** Pilihan disimpan di alamat (`/modul/[id]`), jadi tombol kembali dan tautan langsung tetap jalan. */
export function usePilihan(dasar: string) {
	const lebar = useLebar();
	const router = useRouter();
	const { id } = useParams<{ id?: string }>();
	return {
		id: id ?? null,
		lebar,
		buka(tujuan: string) {
			const alamatIsi = `${dasar}/${tujuan}`;
			if (lebar) router[id ? "replace" : "push"](alamatIsi, { scroll: false });
			else router.push(alamatIsi);
		},
		tutup: () => perute.kembaliKe(dasar),
	};
}

interface PropsDuaPanel {
	kepala?: React.ReactNode;
	daftar?: React.ReactNode;
	isi?: React.ReactNode;
	penuh?: React.ReactNode;
	terpilih?: string | null;
	ajakan: { title: string; description: string; action?: React.ReactNode };
	art?: string;
	testId?: string;
	kunci?: string;
	arah?: "maju" | "mundur";
}

/**
 * kepala: panel judul. daftar: DaftarModul. isi: IsiModul, atau null bila belum ada yang dipilih.
 * penuh: menggantikan daftar dan isi, misalnya untuk rekap.
 * kunci dan arah: berganti saat pindah bagian (TabIkon), supaya isinya meluncur masuk.
 * Daftar tetap terpasang saat isi dibuka di HP, jadi pencarian dan posisi gulirnya tidak hilang.
 */
export function DuaPanel({
	kepala,
	daftar,
	isi,
	penuh,
	terpilih,
	ajakan,
	art,
	testId,
	kunci,
	arah,
}: PropsDuaPanel) {
	const lebar = useLebar();
	const layarIsi = !lebar && Boolean(terpilih);
	const refIsi = React.useRef<HTMLDivElement>(null);
	const asal = React.useRef<{ y: number; baris: HTMLElement | null }>({
		y: 0,
		baris: null,
	});
	const sebelumnya = React.useRef(layarIsi);
	React.useLayoutEffect(() => {
		if (sebelumnya.current === layarIsi) return;
		sebelumnya.current = layarIsi;
		if (lebar) return;
		if (layarIsi) {
			refIsi.current?.querySelector("h1")?.focus({ preventScroll: true });
			return;
		}
		const pulihkan = () => window.scrollTo(0, asal.current.y);
		pulihkan();
		asal.current.baris?.focus?.({ preventScroll: true });
		// Peramban kadang memulihkan posisinya sendiri sesaat setelah langkah riwayat.
		const jam = setTimeout(pulihkan, 60);
		return () => clearTimeout(jam);
	}, [layarIsi, lebar]);
	return (
		<div
			className="k-dua"
			data-layar={layarIsi ? "isi" : "daftar"}
			data-testid={testId}
		>
			<div className="k-dua-kepala">{kepala}</div>
			{penuh || (
				<div key={kunci} className="k-dua-kolom" data-arah={arah}>
					<div
						className="k-dua-daftar"
						onClickCapture={(event) => {
							asal.current = {
								y: window.scrollY,
								baris: (event.target as Element).closest<HTMLElement>(
									"button, a",
								),
							};
						}}
					>
						{daftar}
					</div>
					{(terpilih || lebar) && (
						// biome-ignore lint/a11y/useSemanticElements: elemen bawaan membawa gaya dan perilaku lain; tampilan harus sama dengan desain
						<div
							key={terpilih ?? "kosong"}
							ref={refIsi}
							className="k-dua-isi"
							role="region"
							aria-label="Isi terpilih"
						>
							{terpilih ? isi : <EmptyState art={art} {...ajakan} />}
						</div>
					)}
				</div>
			)}
		</div>
	);
}
