/** `Object.entries` yang mempertahankan jenis kuncinya. */
export const entri = <K extends string, V>(peta: Record<K, V>) =>
	Object.entries(peta) as [K, V][];
