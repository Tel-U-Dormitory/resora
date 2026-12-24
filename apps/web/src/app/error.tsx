"use client";

import Tautan from "@/components/tautan";
import { Terputus } from "@/components/terputus";

export default function Galat({ error }: { error: Error }) {
	// Bagian halaman gagal diunduh: sedang luring, atau versi lama sudah diganti.
	if (error.name === "ChunkLoadError")
		return <Terputus onRetry={() => location.reload()} />;
	return (
		<main className="mx-auto max-w-md">
			<h1 className="rs-text-page-title">Aduh, halaman ini tersandung</h1>
			<p className="rs-text-body mt-2">{error.message}</p>
			<Tautan href="/beranda" className="rs-text-action">
				Kembali ke Beranda
			</Tautan>
		</main>
	);
}
