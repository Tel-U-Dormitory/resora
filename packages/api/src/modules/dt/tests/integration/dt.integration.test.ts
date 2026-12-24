import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { dtAudits } from "@resora/db/schema/dt";
import { buildings } from "@resora/db/schema/identity";
import { eq } from "drizzle-orm";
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

	/** Superadmin mengganti gedung dari layar akun. */
	const pindahGedungAkun = async (nim: string, buildingCode: string) => {
		const admin = s.as("superadmin").identity;
		const [found] = (await admin.listAccounts({ actor: "DT", search: nim }))
			.accounts;
		const row = found && (await admin.account({ userId: found.userId }));
		if (!found || !row) throw new Error("Akun uji tidak ada");
		await admin.updateAccount({
			userId: found.userId,
			name: row.name,
			email: row.email,
			departmentCode: row.departmentCode,
			positionCode: row.positionCode,
			buildingCode,
			isActive: row.isActive,
			expectedUpdatedAt: row.updatedAt.toISOString(),
		});
	};

	test("gedung akun calon ikut pindah", async () => {
		const lain = { ...calon, nim: "1202269989", email: "lain@uji.invalid" };
		await s.as("kadepAdaptif").dt.save(lain);
		await pindahGedungAkun(lain.nim, "B");
		expect(
			(await s.as("kadepAdaptif").dt.list()).find(
				(row) => row.nim === lain.nim,
			),
		).toMatchObject({ keadaan: "CALON", gedung: "B" });
	});

	test("calon di gedung nonaktif belum bisa diaktifkan", async () => {
		const kelola = s.as("kadepAdaptif").dt;
		const found = (await kelola.list()).find((row) => row.keadaan === "CALON");
		if (!found) throw new Error("Calon tidak ada");
		const setAktif = (isActive: boolean) =>
			s.db.update(buildings).set({ isActive }).where(eq(buildings.code, "B"));
		await setAktif(false);
		await expect(kelola.activate({ id: found.id })).rejects.toMatchObject({
			message: "DT_GEDUNG_NONAKTIF",
		});
		await setAktif(true);
		expect((await kelola.list()).map((row) => row.keadaan)).toContain("CALON");
		await kelola.activate({ id: found.id });
	});

	test("mengubah gedung akun tidak menyentuh keanggotaan yang sudah selesai", async () => {
		const sebelum = await anggota();
		const jejak = (await s.db.select().from(dtAudits)).length;
		await pindahGedungAkun(calon.nim, "A");
		expect((await anggota()).gedung).toBe(sebelum.gedung);
		expect(await s.db.select().from(dtAudits)).toHaveLength(jejak);
	});

	test("anggota melihat keanggotaannya tanpa catatan pengelola", async () => {
		const milikku = await s.as("dt").dt.mine();
		expect(milikku).toMatchObject({ keadaan: "AKTIF", gedung: "A" });
		expect(milikku).not.toHaveProperty("catatan");
		expect(await s.as("anggota").dt.mine()).toBeNull();
	});
});
