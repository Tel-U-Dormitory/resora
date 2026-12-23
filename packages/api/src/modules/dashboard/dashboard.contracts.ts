import { z } from "zod";

export const ditmawaSummarySchema = z.strictObject({
	periodeId: z.uuid().optional(),
	kebersihanId: z.uuid().optional(),
});

/** Kartu sorotan beranda. Bobot lebih besar tampil lebih depan. */
export type Highlight = {
	/** Memuat versi isinya, jadi kabar yang sudah ditutup muncul lagi hanya bila berubah. */
	id: string;
	bobot: number;
	nada: "gold" | "mint" | "dark";
	gambar: string;
	judul: string;
	isi?: string;
	aksi: string;
	href: string;
	/** Pengumuman yang ikut ditandai sudah dibaca. */
	kabar?: string;
};
