/** Gedung asrama: putri (A–F) lalu putra (1–12). */
export const GEDUNG: Readonly<Record<string, { code: string; name: string }>> =
	Object.fromEntries(
		[..."ABCDEF", ...Array.from({ length: 12 }, (_, i) => String(i + 1))].map(
			(code) => [code, { code, name: `Gedung ${code}` }],
		),
	);

export const namaGedung = (kode?: string | null) =>
	(kode && GEDUNG[kode]?.name) || null;
