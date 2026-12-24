"use client";

import { ArrowRight, ArrowSquareOut } from "@phosphor-icons/react";
import Linkify from "linkify-react";
import * as React from "react";

const TANGGAL = {
	weekday: "short",
	day: "numeric",
	month: "short",
	timeZone: "Asia/Jakarta",
} as const;

export const waktuPenuh = (waktu: string | number | Date) => {
	const d = new Date(waktu);
	const jam = d
		.toLocaleTimeString("id-ID", {
			hour: "2-digit",
			minute: "2-digit",
			hour12: false,
			timeZone: "Asia/Jakarta",
		})
		.replace(":", ".");
	return `${d.toLocaleDateString("id-ID", TANGGAL)}, ${jam} WIB`;
};

/** "Berakhir 2 hari lagi", supaya sisa waktunya langsung terbaca. */
export function sisaWaktu(berakhir: string) {
	const jam = Math.ceil((Date.parse(berakhir) - Date.now()) / 3_600_000);
	return jam > 24
		? `Berakhir ${Math.round(jam / 24)} hari lagi`
		: `Berakhir ${Math.max(1, jam)} jam lagi`;
}

/** Tautan "/…" membuka halaman RESORA; selain itu tab baru. */
export function TautanKabar({
	tautan,
	mati = false,
}: {
	tautan: string;
	mati?: boolean;
}) {
	const dalam = tautan.startsWith("/");
	const isi = [
		<span key="teks">
			{dalam ? "Buka di RESORA" : new URL(tautan).hostname}
		</span>,
		React.createElement(dalam ? ArrowRight : ArrowSquareOut, {
			key: "ikon",
			size: 16,
			weight: "bold",
			"aria-hidden": "true",
		}),
	];
	const gaya = "k-tautan-isi rs-text-button";
	if (mati) return <span className={gaya}>{isi}</span>;
	return (
		<a
			className={gaya}
			{...(dalam
				? { href: tautan }
				: { href: tautan, target: "_blank", rel: "noopener noreferrer" })}
		>
			{isi}
		</a>
	);
}

/** Teks polos yang alamat webnya bisa diketuk. */
export function TeksBertaut({ children }: { children: string }) {
	return (
		<Linkify
			options={{
				defaultProtocol: "https",
				target: "_blank",
				rel: "noopener noreferrer",
				className: "k-tautan-teks",
			}}
		>
			{children}
		</Linkify>
	);
}
