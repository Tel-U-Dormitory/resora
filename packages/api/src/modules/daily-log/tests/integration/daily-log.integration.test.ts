import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
	openScenario,
	photo,
	type Scenario,
	TEST_DB_URL,
} from "../../../../tests/scenario.fixture";

describe.skipIf(!TEST_DB_URL)("inDorm di database uji", () => {
	let s: Scenario;
	beforeAll(async () => {
		s = await openScenario("daily_log");
	});
	afterAll(() => s?.close());
	const satu = async (role: "anggota" | "dt" | "ditmawa" | "superadmin") => {
		const [post] = await s.as(role).dailyLog.list();
		if (!post) throw new Error("Postingan tidak ada");
		return post;
	};

	test("posting dengan foto, lalu foto lama dipertahankan saat diubah", async () => {
		await s.as("anggota").dailyLog.save({
			teks: "Jaga malam",
			topik: "TUGAS",
			gedung: "A",
			foto: [{ url: await photo() }, { url: await photo("#1e6bb3") }],
		});
		const awal = await satu("anggota");
		expect(awal).toMatchObject({ gedung: "A", penulis: s.nameOf("anggota") });
		expect(awal.foto).toHaveLength(2);
		const [, kedua] = awal.foto;
		await s.as("anggota").dailyLog.save({
			id: awal.id,
			teks: "Jaga malam selesai",
			topik: "TUGAS",
			gedung: null,
			foto: kedua ? [kedua] : [],
		});
		const akhir = await satu("anggota");
		expect(akhir.foto.map((item) => item.id)).toEqual([kedua?.id ?? ""]);
		expect(akhir.diubahPada).not.toBeNull();
		expect(s.files.size).toBe(1);
	});

	test("suka dan komentar; Ditmawa hanya membaca", async () => {
		const { id } = await satu("anggota");
		await s.as("dt").dailyLog.like({ id, suka: true });
		await s.as("dt").dailyLog.like({ id, suka: true });
		await s.as("dt").dailyLog.comment({ id, teks: "Semangat!" });
		expect(await satu("dt")).toMatchObject({
			suka: [s.nameOf("dt")],
			sukaku: true,
			komentar: [{ teks: "Semangat!", bolehHapus: true }],
		});
		expect(await satu("ditmawa")).toMatchObject({
			bolehTanggapi: false,
			bolehHapus: false,
		});
		await expect(
			s.as("ditmawa").dailyLog.comment({ id, teks: "Halo" }),
		).rejects.toMatchObject({ code: "FORBIDDEN" });
	});

	test("hanya pemilik atau superadmin yang menghapus, beserta fotonya", async () => {
		const { id } = await satu("anggota");
		await expect(
			s.as("anggotaB").dailyLog.remove({ id }),
		).rejects.toMatchObject({ code: "FORBIDDEN" });
		await s.as("superadmin").dailyLog.remove({ id });
		expect(await s.as("anggota").dailyLog.list()).toHaveLength(0);
		expect(s.files.size).toBe(0);
	});
});
