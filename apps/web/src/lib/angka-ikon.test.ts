import { describe, expect, it, mock } from "bun:test";
import { aturAngkaIkon } from "./angka-ikon";

describe("angka di ikon aplikasi", () => {
	it("memasang jumlahnya, menghapus saat nol, dan diam bila tidak didukung", () => {
		const pasang = mock(async () => {});
		const hapus = mock(async () => {
			throw new Error("ditolak");
		});
		Object.assign(navigator, {
			setAppBadge: pasang,
			clearAppBadge: hapus,
		});
		aturAngkaIkon(3);
		aturAngkaIkon(0);
		expect(pasang).toHaveBeenCalledWith(3);
		expect(hapus).toHaveBeenCalledTimes(1);

		Object.assign(navigator, {
			setAppBadge: undefined,
			clearAppBadge: undefined,
		});
		expect(() => aturAngkaIkon(1)).not.toThrow();
	});
});
