import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
	openScenario,
	photo,
	type Scenario,
	TEST_DB_URL,
} from "../../../../tests/scenario.fixture";
import { addDays, jakartaDate } from "../../../../utils/date";

describe.skipIf(!TEST_DB_URL)("kebersihan di database uji", () => {
	let s: Scenario;
	const hari = jakartaDate();
	beforeAll(async () => {
		s = await openScenario("clean_dorm");
	});
	afterAll(() => s?.close());
	const lihat = (role: "anggota" | "ditmawa" | "kadepAdaptif" = "anggota") =>
		s.as(role).cleanDorm.view({});

	test("SR menata kamar gedungnya sendiri", async () => {
		const milikku = s.as("anggota").cleanDorm;
		const { id } = await milikku.saveRoom({ nomor: "A101", lantai: 1 });
		await milikku.saveRoom({ nomor: "A102", lantai: 1 });
		expect(id).toStartWith("A-");
		await expect(
			milikku.saveRoom({ nomor: "A101", lantai: 2 }),
		).rejects.toMatchObject({ message: "KAMAR_SUDAH_ADA" });
		await expect(
			s
				.as("anggotaB")
				.cleanDorm.setRoomActive({ id, aktif: false, alasan: "Coba" }),
		).rejects.toMatchObject({ message: "KAMAR_GEDUNG_LAIN" });
		await milikku.setRoomActive({ id, aktif: false, alasan: "Atap bocor" });
		expect((await lihat()).kamar[0]).toMatchObject({
			aktif: false,
			alasanNonaktif: "Atap bocor",
		});
		await milikku.setRoomActive({ id, aktif: true });
	});

	test("periode dibuat pengelola dan tidak boleh bentrok", async () => {
		const periode = {
			nama: "Pekan uji",
			mulai: hari,
			selesai: addDays(hari, 3),
			gedung: ["A"],
		};
		await expect(
			s.as("anggota").cleanDorm.savePeriod(periode),
		).rejects.toMatchObject({ code: "FORBIDDEN" });
		await s.as("kadepAdaptif").cleanDorm.savePeriod(periode);
		await expect(
			s.as("kadepAdaptif").cleanDorm.savePeriod(periode),
		).rejects.toMatchObject({ message: "PERIODE_BENTROK" });
		expect(await s.as("anggota").cleanDorm.task()).toMatchObject({ sisa: 2 });
	});

	test("draf tersimpan, laporan final terkunci, fotonya bertahan", async () => {
		const milikku = s.as("anggota").cleanDorm;
		const { periode, kamar } = await lihat();
		const laporan = {
			periodeId: periode?.id ?? "",
			kamarId: kamar[0]?.id ?? "",
			toilet: 4,
			tidur: 0,
			aroma: 5,
			catatan: "",
			konflik: false,
			penjelasan: "",
			fotoToilet: [{ url: await photo() }],
			fotoTidur: [],
		};
		await milikku.saveDraft(laporan);
		await expect(milikku.submit(laporan)).rejects.toBeDefined();
		const draf = (await lihat()).kamar[0]?.laporan;
		expect(draf).toMatchObject({ status: "DRAF", toilet: 4 });
		await milikku.submit({
			...laporan,
			tidur: 3,
			fotoToilet: draf?.fotoToilet ?? [],
			fotoTidur: [{ url: await photo("#1e6bb3") }],
		});
		expect((await lihat()).kamar[0]?.laporan).toMatchObject({
			status: "TERKIRIM",
			tidur: 3,
		});
		expect(s.files.size).toBe(2);
		expect(await milikku.task()).toMatchObject({ sisa: 1 });
		expect(await s.as("kadepAdaptif").cleanDorm.periods()).toMatchObject([
			{ kemajuan: [{ gedung: "A", jumlah: 2, terkirim: 1 }] },
		]);
	});
});
