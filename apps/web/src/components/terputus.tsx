"use client";

import * as React from "react";
import { LayarGangguan, LayarLuring } from "@/components/layar-kondisi";
import { usePwa } from "@/lib/pwa";

/** Layar penuh saat RESORA belum bisa dihubungi. Sesi tidak dianggap berakhir. */
export function Terputus({ onRetry }: { onRetry: () => void }) {
	const { luring } = usePwa();
	const cobaLagi = React.useEffectEvent(onRetry);
	// TanStack Query tidak menyadari jaringan kembali bila aplikasi dibuka saat luring.
	React.useEffect(() => {
		const ulang = () => cobaLagi();
		window.addEventListener("online", ulang);
		return () => window.removeEventListener("online", ulang);
	}, []);
	const Layar = luring ? LayarLuring : LayarGangguan;
	return <Layar onRetry={onRetry} />;
}
