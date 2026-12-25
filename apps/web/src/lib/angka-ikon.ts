/**
 * Angka di ikon aplikasi terpasang. iPhone (butuh izin notifikasi) serta Chrome dan Edge
 * di Windows dan Mac; peramban lain tidak punya kemampuannya, jadi diam saja.
 */
export function aturAngkaIkon(jumlah: number) {
	const tunggu =
		jumlah > 0 ? navigator.setAppBadge?.(jumlah) : navigator.clearAppBadge?.();
	tunggu?.catch(() => undefined);
}
