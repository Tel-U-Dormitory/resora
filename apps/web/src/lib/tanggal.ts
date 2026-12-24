/** Tanggal kalender WIB (YYYY-MM-DD). */
export const tanggalWib = (waktu: Date | number = new Date()) =>
	new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(waktu);

export const geserHari = (tanggal: string, n: number) =>
	new Date(Date.parse(`${tanggal}T00:00:00Z`) + n * 86_400_000)
		.toISOString()
		.slice(0, 10);
