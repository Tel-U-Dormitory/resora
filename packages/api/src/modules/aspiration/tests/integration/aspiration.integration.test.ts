import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
	aspirationAudits,
	aspirationSubmissionCounters,
	aspirations,
} from "@resora/db/schema/aspiration";
import {
	openScenario,
	type Scenario,
	TEST_DB_URL,
} from "../../../../tests/scenario.fixture";
import { listPublishedAspirations } from "../../aspiration.public";

describe.skipIf(!TEST_DB_URL)("aspirasi di database uji", () => {
	let s: Scenario;
	beforeAll(async () => {
		s = await openScenario("aspiration");
	});
	afterAll(() => s?.close());

	const isi = {
		jenis: "KELUHAN" as const,
		tujuan: "A",
		isi: "Air di lantai dua sering mati sore hari.",
	};

	test("pengirim tidak pernah tersimpan di mana pun", async () => {
		await s.as("anggota").aspiration.submit(isi);
		const semua = JSON.stringify([
			await s.db.select().from(aspirations),
			await s.db.select().from(aspirationAudits),
			await s.db.select().from(aspirationSubmissionCounters),
		]);
		expect(semua).not.toContain(s.ids.anggota);
		expect(semua).not.toContain(s.nameOf("anggota"));
	});

	test("kuota berkurang dan kiriman beruntun ditahan", async () => {
		expect(await s.as("anggota").aspiration.quota()).toEqual({
			sisa: 2,
			maksimal: 3,
		});
		await expect(s.as("anggota").aspiration.submit(isi)).rejects.toMatchObject({
			message: "ASPIRASI_JEDA",
		});
	});

	test("ditinjau, disusun, terbit, lalu ditarik", async () => {
		await expect(s.as("anggota").aspiration.managed()).rejects.toMatchObject({
			code: "FORBIDDEN",
		});
		const pengelola = s.as("superadmin").aspiration;
		const [baru] = await pengelola.managed();
		const id = baru?.id ?? "";
		// Status tidak bisa dilompati.
		await expect(
			pengelola.changeStatus({ id, status: "SELESAI" }),
		).rejects.toBeDefined();
		for (const status of ["DITINJAU", "DITINDAKLANJUTI", "SELESAI"] as const)
			await pengelola.changeStatus({ id, status });
		await pengelola.draft({ id, teks: "Pompa air sudah diperbaiki teknisi." });
		expect(await s.as("anggota").aspiration.published()).toHaveLength(0);
		// Penyusun teks tidak menerbitkan karyanya sendiri.
		await expect(pengelola.publish({ id })).rejects.toMatchObject({
			message: "ASPIRASI_PENYUSUN_SAMA",
		});
		await s.as("kadepHco").aspiration.publish({ id });
		expect(await s.as("anggota").aspiration.published()).toMatchObject([
			{ teks: "Pompa air sudah diperbaiki teknisi.", tujuanNama: "Gedung A" },
		]);
		const publik = await listPublishedAspirations(s.db, {
			limit: 12,
			offset: 0,
		});
		expect(JSON.stringify(publik)).not.toContain(isi.isi);
		await pengelola.withdraw({ id, alasan: "Masih ada koreksi" });
		expect(await s.as("anggota").aspiration.published()).toHaveLength(0);
	});
});
