"use client";

import { buttonVariants } from "@resora/ui/components/button";
import { cn } from "@resora/ui/lib/utils";

export type StatusMasuk = "siap" | "memuat" | "sukses";

const KABAR: Record<StatusMasuk, string> = {
	siap: "",
	memuat: "Memeriksa akunmu…",
	sukses: "Berhasil masuk!",
};

/** Tombol masuk yang menyusut jadi lingkaran saat memuat, lalu jadi centang saat berhasil. */
export function TombolMasuk({ status }: { status: StatusMasuk }) {
	return (
		<>
			<button
				type="submit"
				disabled={status !== "siap"}
				aria-busy={status === "memuat" || undefined}
				data-status={status}
				className={cn(
					buttonVariants({ variant: "primary", size: "lg", block: true }),
					"k-morf",
				)}
			>
				<span className="k-morf-teks">Masuk</span>
				<svg viewBox="0 0 52 52" fill="none" aria-hidden="true">
					<circle className="k-morf-putar" cx="26" cy="26" r="15" />
					<path
						className="k-morf-centang"
						d="M17.5 27l6 6 11.5-13"
						pathLength={1}
					/>
				</svg>
			</button>
			<p role="status" className="sr-only">
				{KABAR[status]}
			</p>
		</>
	);
}
