import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
	openScenario,
	photo,
	type Role,
	type Scenario,
	TEST_DB_URL,
} from "../../../../tests/scenario.fixture";
import { jakartaDate } from "../../../../utils/date";

describe.skipIf(!TEST_DB_URL)("dashboard di database uji", () => {
	let s: Scenario;
	beforeAll(async () => {
		s = await openScenario("dashboard");
	});
	afterAll(() => s?.close());

	test("ringkasan hanya untuk Ditmawa dan semua bagiannya terisi", async () => {
		await expect(
			s.as("anggota").dashboard.ditmawaSummary({}),
		).rejects.toMatchObject({ code: "FORBIDDEN" });
		await s.as("anggota").violations.create({
			jenis: "GADUH",
			nim: "1202260099",
			nama: "Residen Uji",
			gedung: "A",
			tanggal: jakartaDate(),
			kronologi: "Memutar musik keras setelah pukul sebelas malam.",
			ktm: await photo(),
		});
		await s.as("anggota").dailyLog.save({
			teks: "Jaga malam",
			topik: "TUGAS",
			gedung: "A",
			foto: [{ url: await photo() }],
		});
		const ringkasan = await s.as("ditmawa").dashboard.ditmawaSummary({});
		expect(ringkasan).toMatchObject({
			periode: { id: s.periodId },
			organisasi: { jumlah: 9, dt: 1 },
			kegiatan: { total: 0, umum: 0 },
			kehadiran: { undangan: 0, rasio: null },
			penilaian: [],
			pelanggaran: {
				jumlah: 1,
				perJenis: [{ kunci: "GADUH", jumlah: 1 }],
				perGedung: [{ kunci: "A", jumlah: 1 }],
			},
			kebersihan: { nama: null },
			beritaAcara: { jumlah: 1, terbaru: [{ teks: "Jaga malam" }] },
		});
		expect(ringkasan?.beritaAcara?.terbaru[0]?.foto).toStartWith("https://");
		// Pelaku dan kronologi tidak ikut terbawa.
		expect(JSON.stringify(ringkasan)).not.toContain("Residen Uji");
	});

	test("sorotan diurutkan dari yang paling penting dan sesuai orangnya", async () => {
		await s.as("superadmin").broadcast.create({
			jenis: "SISTEM",
			title: "Versi baru",
			content: "Sudah tayang",
			linkUrl: null,
			hari: 7,
		});
		const [momen] = await s.as("dt").dailyLog.list();
		const penyuka: Role[] = [
			"ketum",
			"kadepHco",
			"kadepRnd",
			"kadepMedia",
			"kadepSosial",
		];
		for (const role of penyuka)
			await s.as(role).dailyLog.like({ id: momen?.id ?? "", suka: true });
		const jenis = async (role: Role) =>
			(await s.as(role).dashboard.highlights()).map(
				(card) => card.id.split(":")[0],
			);
		expect(await jenis("dt")).toEqual(["kabar", "momen"]);
		// Penulis dan yang sudah menyukai tidak diajak lagi.
		expect(await jenis("anggota")).toEqual(["kabar"]);
		expect(await jenis("ketum")).toEqual(["kabar"]);
	});
});
