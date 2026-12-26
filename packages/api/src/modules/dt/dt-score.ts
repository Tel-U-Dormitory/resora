import type { DtAsas } from "./dt.contracts";

export type ScoredEvent = {
	eventId: string;
	judul: string;
	asas: DtAsas | null;
	poin: number | null;
	/** Poinnya masih sama; disimpan supaya bisa dibedakan nanti. */
	peran: "PANITIA" | "PESERTA";
	hadir: boolean;
};

/** Hadir berarti poin penuh, termasuk yang telat; tidak hadir atau izin berarti 0. */
export function scoreAttendance(events: readonly ScoredEvent[]) {
	const asas: Record<DtAsas, number> = {
		ADAPTIF: 0,
		SOSIAL: 0,
		AKADEMIK: 0,
		SPIRITUAL: 0,
	};
	let total = 0;
	const kegiatan = events.flatMap((event) => {
		if (event.asas === null || event.poin === null) return [];
		const didapat = event.hadir ? event.poin : 0;
		asas[event.asas] += didapat;
		total += didapat;
		return [{ ...event, asas: event.asas, poin: event.poin, didapat }];
	});
	return { asas, total, kegiatan };
}

/** Total yang sama berbagi peringkat; yang belum punya poin belum diperingkat. */
export function rankScores<T extends { nama: string; total: number }>(
	rows: readonly T[],
) {
	return rows
		.toSorted((a, b) => b.total - a.total || a.nama.localeCompare(b.nama, "id"))
		.map((row) => ({
			...row,
			peringkat: row.total
				? rows.filter((other) => other.total > row.total).length + 1
				: null,
		}));
}
