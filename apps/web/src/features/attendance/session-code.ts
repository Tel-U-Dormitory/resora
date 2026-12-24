/** Jeda sebelum panel mengambil kode kehadiran lagi, dalam milidetik. */
export function codeRefetchMs(
	expiresAt: Date | string | null | undefined,
	now = Date.now(),
) {
	if (!expiresAt) return 30_000;
	const sisa = new Date(expiresAt).getTime() - now;
	// Sudah lewat: jam perangkat lebih maju atau pengambilan terakhir gagal.
	if (sisa <= 0) return 5_000;
	return Math.min(60_000, Math.max(1_000, sisa + 300));
}
