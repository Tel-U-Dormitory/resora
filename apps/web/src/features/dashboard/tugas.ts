import type { ReactNode } from "react";

/** Satu baris "Tugas belum selesai" di beranda. */
export type TaskItem = {
	id: string;
	icon: ReactNode;
	title: string;
	/** Label status singkat (kata kerja tugasnya), tampil berwarna di baris kedua. */
	status: string;
	/** Keterangan singkat satu baris setelah status. */
	meta?: string;
	href: string;
	actionLabel: string;
};
