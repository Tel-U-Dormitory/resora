"use client";

import * as React from "react";
import { LayarGangguan } from "@/components/layar-kondisi";
import { Terputus } from "@/components/terputus";

export default function Galat({
	error,
	retry,
}: {
	error: Error & { digest?: string };
	retry: () => void;
}) {
	React.useEffect(() => console.error(error), [error]);
	// Bagian halaman gagal diunduh: sedang luring, atau versi lama sudah diganti.
	if (error.name === "ChunkLoadError")
		return <Terputus onRetry={() => location.reload()} />;
	return <LayarGangguan onRetry={retry} kode={error.digest} />;
}
