function normalize(value: string): string {
	return value
		.normalize("NFD")
		.replace(/\p{Diacritic}/gu, "")
		.toLowerCase();
}

/**
 * Pencarian di klien untuk daftar yang sudah dimuat penuh: setiap kata pada
 * `query` harus muncul di salah satu `fields` (urutan bebas, huruf besar-kecil
 * diabaikan). Query kosong selalu cocok.
 */
export function matchesSearch(
	query: string,
	fields: readonly (string | number | null | undefined)[],
): boolean {
	const words = normalize(query).split(/\s+/).filter(Boolean);
	if (words.length === 0) return true;
	const haystack = normalize(fields.filter((f) => f != null).join(" "));
	return words.every((word) => haystack.includes(word));
}
