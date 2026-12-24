import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
	openScenario,
	photo,
	type Scenario,
	TEST_DB_URL,
} from "../../../../tests/scenario.fixture";
import { jakartaDate } from "../../../../utils/date";

describe.skipIf(!TEST_DB_URL)("pelanggaran di database uji", () => {
	let s: Scenario;
	beforeAll(async () => {
		s = await openScenario("violations");
	});
	afterAll(() => s?.close());

	const laporan = async () => ({
		jenis: "GADUH" as const,
		nim: "1202260099",
		nama: "Residen Uji",
		gedung: "A",
		tanggal: jakartaDate(),
		kronologi: "Memutar musik keras setelah pukul sebelas malam.",
		ktm: await photo(),
	});

	test("laporan dibuat, dihitung per residen, dan fotonya privat", async () => {
		await s.as("anggota").violations.create(await laporan());
		await s.as("anggota").violations.create(await laporan());
		const [pertama] = await s.as("anggota").violations.list();
		expect(pertama?.isi).toMatchObject({
			nama: "Residen Uji",
			gedung: "A",
			tercatat: 2,
			milikku: true,
			bolehUbah: true,
		});
		const rinci = await s
			.as("anggota")
			.violations.detail({ id: pertama?.id ?? "" });
		expect(rinci.ktm).toStartWith("https://privat.invalid/violations/ktm/");
	});

	test("orang lain tidak bisa mengubah; tanpa akses tidak bisa membaca", async () => {
		const [pertama] = await s.as("anggota").violations.list();
		const { ktm: _ktm, ...isi } = await laporan();
		await expect(
			s
				.as("anggotaB")
				.violations.update({ ...isi, id: pertama?.id ?? "", alasan: "Coba" }),
		).rejects.toMatchObject({ code: "FORBIDDEN" });
		await expect(s.as("ditmawa").violations.list()).rejects.toMatchObject({
			code: "FORBIDDEN",
		});
	});

	test("ubah dan hapus meninggalkan jejak; isi yang terhapus tertutup", async () => {
		const milikku = s.as("anggota").violations;
		const [pertama] = await milikku.list();
		const id = pertama?.id ?? "";
		const { ktm: _ktm, ...isi } = await laporan();
		await milikku.update({
			...isi,
			id,
			jenis: "MEROKOK",
			alasan: "Salah pilih jenis",
		});
		expect(
			(await milikku.detail({ id })).riwayat.map((row) => row.catatan),
		).toContain("Salah pilih jenis");
		await milikku.remove({ id, alasan: "Laporan ganda" });
		const terhapus = (rows: Awaited<ReturnType<typeof milikku.list>>) =>
			rows.find((row) => row.id === id);
		expect(terhapus(await milikku.list())).toMatchObject({
			isi: null,
			dihapus: { alasan: "Laporan ganda" },
		});
		expect(
			terhapus(await s.as("superadmin").violations.list())?.isi,
		).not.toBeNull();
	});

	test("berkas yang bukan gambar ditolak sebelum tersimpan", async () => {
		const sebelum = s.files.size;
		await expect(
			s.as("anggota").violations.create({
				...(await laporan()),
				ktm: `data:image/jpeg;base64,${Buffer.from("bukan gambar").toString("base64")}`,
			}),
		).rejects.toMatchObject({ message: "FOTO_TIDAK_VALID" });
		expect(s.files.size).toBe(sebelum);
	});
});
