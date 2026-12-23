"use client";

import { CalendarBlank, Clock, MapPin } from "@phosphor-icons/react";
import { DaftarData } from "@/components/pola/data-profil";
import { hari, jadwal } from "@/features/activity/bagian";

export const HalamanPublik = ({ children, testId }) => (
	<main
		className="k-verifikasi k-publik-daftar rs-ambient-shell"
		data-testid={testId}
	>
		<div className="flex w-full max-w-md flex-col gap-4">
			<div className="flex min-h-11 items-center justify-center gap-2.5">
				<img
					src="/assets/Logo-Teldorm.webp"
					alt=""
					className="size-9 object-contain"
				/>
				<span className="rs-text-section text-[var(--rs-ink)]">
					Kegiatan asrama
				</span>
			</div>
			{children}
		</div>
	</main>
);

export const WaktuKegiatan = ({ k }) => (
	<DaftarData

		data={[
			{ label: "Tanggal", nilai: hari(k.mulai), Ikon: CalendarBlank },
			{ label: "Waktu", nilai: jadwal(k), Ikon: Clock },
			{ label: "Lokasi", nilai: k.lokasi, Ikon: MapPin },
		]}
	/>
);

/**
 * Tanda acak yang dibuat di perangkat ini. Browser tidak memberi MAC address ke situs web,
 * jadi inilah gantinya: satu perangkat, satu pendaftaran per kegiatan.
 */
export function tandaPerangkat() {
	try {
		let tanda = localStorage.getItem("resora-perangkat");
		if (!tanda) {
			tanda = crypto.randomUUID();
			localStorage.setItem("resora-perangkat", tanda);
		}
		return tanda;
	} catch {
		return null;
	}
}
