"use client";

import { ArrowClockwise, Wrench } from "@phosphor-icons/react";
import { Button } from "@resora/ui/components/button";
import * as React from "react";
import { LayarKondisi } from "@/components/layar-kondisi";

const JEDA_CEK_MS = 60_000;

/** Tampil di alamat mana pun selama `MAINTENANCE=true`, lalu membuka halaman aslinya begitu selesai. */
export function LayarPemeliharaan() {
	React.useEffect(() => {
		const cek = async () => {
			if (document.hidden) return;
			try {
				const jawaban = await fetch(location.href, {
					method: "HEAD",
					cache: "no-store",
				});
				if (jawaban.ok) location.reload();
			} catch {
				// Servernya sedang dinyalakan ulang; dicek lagi nanti.
			}
		};
		const pewaktu = setInterval(cek, JEDA_CEK_MS);
		return () => clearInterval(pewaktu);
	}, []);
	return (
		<LayarKondisi
			pose="proyek"
			label={
				<>
					<Wrench size={16} weight="fill" aria-hidden="true" />
					Sedang pemeliharaan
				</>
			}
			judul="RESORA lagi dirapikan"
			catatan="Halaman ini terbuka sendiri begitu selesai."
			aksi={
				<Button
					variant="primary"
					leadingIcon={<ArrowClockwise size={18} weight="bold" />}
					onClick={() => location.reload()}
				>
					Cek lagi
				</Button>
			}
		>
			Galih dan tim lagi beres-beres supaya RESORA makin nyaman. Datamu aman.
			Mampir lagi sebentar lagi, ya.
		</LayarKondisi>
	);
}
