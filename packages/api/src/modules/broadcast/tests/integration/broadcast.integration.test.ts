import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
	openScenario,
	type Scenario,
	TEST_DB_URL,
} from "../../../../tests/scenario.fixture";

describe.skipIf(!TEST_DB_URL)("broadcast di database uji", () => {
	let s: Scenario;
	beforeAll(async () => {
		s = await openScenario("broadcast");
	});
	afterAll(() => s?.close());

	const isi = {
		title: "Kerja bakti",
		content: "Baris satu\nBaris dua",
		linkUrl: null,
		hari: 3,
	};
	const aktif = (jenis: "INBOX" | "SISTEM") => ({
		jenis,
		view: "ACTIVE" as const,
	});

	test("pengurus mengirim ke Inbox; anggota membaca tetapi tidak mengirim", async () => {
		await s.as("kadepHco").broadcast.create({ jenis: "INBOX", ...isi });
		const { items } = await s.as("anggota").broadcast.list(aktif("INBOX"));
		expect(items).toHaveLength(1);
		expect(items[0]).toMatchObject({ title: isi.title, content: isi.content });
		await expect(
			s.as("anggota").broadcast.create({ jenis: "INBOX", ...isi }),
		).rejects.toMatchObject({ code: "FORBIDDEN" });
	});

	test("pengumuman sistem hanya dari superadmin dan sampai ke semua akun", async () => {
		await expect(
			s.as("kadepHco").broadcast.create({ jenis: "SISTEM", ...isi }),
		).rejects.toMatchObject({ code: "FORBIDDEN" });
		await s.as("superadmin").broadcast.create({ jenis: "SISTEM", ...isi });
		for (const role of ["anggota", "dt", "ditmawa"] as const)
			expect(
				(await s.as(role).broadcast.list(aktif("SISTEM"))).items,
			).toHaveLength(1);
		// Kedua saluran tidak bercampur.
		expect(
			(await s.as("anggota").broadcast.list(aktif("INBOX"))).items,
		).toHaveLength(1);
	});

	test("hanya pengirimnya yang mengubah, dan arsip pindah ke riwayat", async () => {
		const {
			items: [item],
		} = await s.as("kadepHco").broadcast.list(aktif("INBOX"));
		const id = item?.id ?? "";
		await expect(
			s.as("kadepRnd").broadcast.update({ id, ...isi, title: "Bukan punyaku" }),
		).rejects.toMatchObject({ code: "FORBIDDEN" });
		await s.as("kadepHco").broadcast.update({ id, ...isi, title: "Diubah" });
		await s.as("kadepHco").broadcast.archive({ id });
		expect(
			(await s.as("anggota").broadcast.list(aktif("INBOX"))).items,
		).toHaveLength(0);
		const riwayat = await s
			.as("anggota")
			.broadcast.list({ jenis: "INBOX", view: "HISTORY" });
		expect(riwayat.items.map((row) => row.title)).toEqual(["Diubah"]);
	});
});
