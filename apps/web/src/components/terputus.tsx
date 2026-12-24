"use client";

import { ErrorState } from "@resora/ui/components/error-state";
import * as React from "react";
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
	return (
		<main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-4 py-8">
			<ErrorState
				{...(luring && {
					title: "Kamu lagi offline",
					description:
						"Halaman ini butuh internet. Sambungkan dulu, lalu coba lagi, ya.",
				})}
				onRetry={onRetry}
			/>
		</main>
	);
}
