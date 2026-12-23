import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
	openScenario,
	type Scenario,
	TEST_DB_URL,
} from "../../../../tests/scenario.fixture";
import { addDays, jakartaDate } from "../../../../utils/date";

describe.skipIf(!TEST_DB_URL)("Dorm Team di database uji", () => {
	let s: Scenario;
	const hari = jakartaDate();
	const calon = {
		nama: "Calon Dorm",
		nim: "1202269988",
		email: "Calon.Dorm@uji.invalid",
		gedung: "A",
		program: "Pojok baca",
		periode: "Masa Uji",
		mulai: hari,
		akhir: addDays(hari, 30),
		catatan: "Hasil wawancara baik",
	};
	beforeAll(async () => {
		s = await openScenario("dt");
	});
	afterAll(() => s?.close());
	const anggota = async () => {
		const found = (await s.as("kadepAdaptif").dt.list()).find(
			(row) => row.nim === calon.nim,
		);
		if (!found) throw new Error("Anggota tidak ada");
		return found;
	};

	test("hanya pengelola Adaptif yang membuka dan mendaftarkan", async () => {
		await expect(s.as("anggota").dt.list()).rejects.toMatchObject({
			code: "FORBIDDEN",
		});
		await expect(s.as("kadepRnd").dt.save(calon)).rejects.toMatchObject({
			code: "FORBIDDEN",
		});
		await s.as("kadepAdaptif").dt.save(calon);
		expect(await anggota()).toMatchObject({
			keadaan: "CALON",
			email: "calon.dorm@uji.invalid",
			gedung: "A",
		});
		await expect(s.as("kadepAdaptif").dt.save(calon)).rejects.toMatchObject({
			code: "CONFLICT",
		});
	});

	test("aktif, dipindah, diperpanjang, berakhir, lalu diarsipkan", async () => {
		const kelola = s.as("kadepAdaptif").dt;
		const { id } = await anggota();
		const akun = await kelola.activate({ id });
		expect(JSON.stringify(akun)).toContain(calon.nim);
		await kelola.assign({
			id,
			gedung: "B",
			program: "Mentor belajar",
			alasan: "Kebutuhan gedung",
		});
		await kelola.extend({
			id,
			akhir: addDays(hari, 60),
			alasan: "Lanjut semester",
		});
		expect(await anggota()).toMatchObject({
			keadaan: "AKTIF",
			gedung: "B",
			sisaHari: 60,
		});
		await kelola.end({ id, alasan: "Mengundurkan diri" });
		expect((await anggota()).keadaan).toBe("BERAKHIR");
		await kelola.archive({ id, alasan: "Selesai" });
		const akhir = await anggota();
		expect(akhir.arsip).toBe(true);
		expect(akhir.riwayat.map((row) => row.catatan)).toContain(
			"Mengundurkan diri",
		);
	});

	test("anggota melihat keanggotaannya tanpa catatan pengelola", async () => {
		const milikku = await s.as("dt").dt.mine();
		expect(milikku).toMatchObject({ keadaan: "AKTIF", gedung: "A" });
		expect(milikku).not.toHaveProperty("catatan");
		expect(await s.as("anggota").dt.mine()).toBeNull();
	});
});
