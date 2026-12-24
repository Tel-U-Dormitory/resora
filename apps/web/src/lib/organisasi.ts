/** Nama resmi untuk kode departemen dan jabatan SR. */
export const officialDepartments = [
	{ code: "INTI", name: "Inti" },
	{ code: "ADAPTIF", name: "Adaptif" },
	{ code: "SOSIAL", name: "Sosial" },
	{ code: "AKADEMIK", name: "Akademik" },
	{ code: "SPIRITUAL", name: "Spiritual" },
	{ code: "HCO", name: "HCO" },
	{ code: "MEDIA", name: "Media" },
	{ code: "RND", name: "RnD" },
] as const;

export const officialPositions = [
	{ code: "KETUM", name: "Ketum" },
	{ code: "WAKETUM", name: "Waketum" },
	{ code: "SEKRETARIS", name: "Sekretaris" },
	{ code: "BENDAHARA", name: "Bendahara" },
	{ code: "KADEP", name: "Kadep" },
	{ code: "SEKDEP", name: "Sekdep" },
	{ code: "ANGGOTA", name: "Anggota" },
] as const;

const DEPARTEMEN_PANJANG: Record<string, string> = {
	RND: "Research & Development",
	HCO: "Human Capital & Operation",
};
const JABATAN_INTI: Record<string, string> = {
	KETUM: "Ketua Umum",
	WAKETUM: "Wakil Ketua Umum",
	SEKRETARIS: "Sekretaris",
	BENDAHARA: "Bendahara",
};
const JABATAN_DEPARTEMEN: Record<string, string> = {
	KADEP: "Kepala",
	SEKDEP: "Sekretaris",
	ANGGOTA: "Anggota",
};

/** "RND" → "Research & Development". Kode yang tidak dikenal dikembalikan apa adanya. */
export const namaDepartemen = (kode?: string | null) =>
	DEPARTEMEN_PANJANG[kode ?? ""] ??
	officialDepartments.find((d) => d.code === kode)?.name ??
	kode;

/** "KADEP" + "RND" → "Kepala Departemen Research & Development". */
export function jabatanSr(
	jabatan?: string | null,
	departemen?: string | null,
): string | null {
	if (!jabatan) return null;
	if (JABATAN_INTI[jabatan]) return JABATAN_INTI[jabatan];
	const sebutan = JABATAN_DEPARTEMEN[jabatan];
	const nama = namaDepartemen(departemen);
	if (!sebutan || !nama) return null;
	return departemen === "INTI"
		? `${sebutan} Inti`
		: `${sebutan} Departemen ${nama}`;
}
