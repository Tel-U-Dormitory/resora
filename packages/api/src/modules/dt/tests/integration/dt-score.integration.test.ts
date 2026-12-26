import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
	attendanceRecords,
	attendanceSessions,
} from "@resora/db/schema/attendance";
import { dtMemberships } from "@resora/db/schema/dt";
import { eq } from "drizzle-orm";
import {
	openScenario,
	type Role,
	type Scenario,
	TEST_DB_URL,
} from "../../../../tests/scenario.fixture";
import { addDays, jakartaDate } from "../../../../utils/date";

const FORBIDDEN = { code: "FORBIDDEN" };

describe.skipIf(!TEST_DB_URL)("Skor Dorm Team per asas", () => {
	let s: Scenario;
	/** DT kedua, di gedung B; DT bawaan (`s.ids.dt`) di gedung A. */
	let dtB: string;

	const kegiatan = async (role: Role, undangan: object) => {
		const kelola = s.as(role).attendance;
		const { eventId } = await kelola.create({
			title: "Kegiatan uji",
			startsAt: new Date(Date.now() - 60_000).toISOString(),
			endsAt: new Date(Date.now() + 3_600_000).toISOString(),
			rosterCriteria: undangan,
			session: { centerLat: -6.9, centerLng: 107.6 },
		});
		await kelola.publish({ eventId });
		await kelola.activate({ eventId });
		return eventId;
	};
	const catat = (eventId: string, userId: string) =>
		s.as("kadepAdaptif").attendance.manualInsert({
			eventId,
			userId,
			reason: "Kamera rusak",
		});
	const skor = async (role: Role, triwulan?: number) =>
		(await s.as(role).dt.scores({ triwulan })).anggota;
	const total = async (userId: string, triwulan?: number) =>
		(await skor("kadepAdaptif", triwulan)).find((row) => row.userId === userId)
			?.total;
	const aturPic = (enabled: boolean) =>
		s.as("superadmin").identity.setAccountPermission({
			userId: s.ids.anggotaAdaptif,
			permissionCode: "DT_MANAGE",
			enabled,
		});

	beforeAll(async () => {
		s = await openScenario("dt_score");
		const hari = jakartaDate();
		const { id } = await s.as("kadepAdaptif").dt.save({
			nama: "Budi Gedung B",
			nim: "1202268801",
			email: "budi@uji.invalid",
			gedung: "B",
			program: "",
			periode: "Masa Uji",
			mulai: hari,
			akhir: addDays(hari, 30),
			catatan: "",
		});
		await s.as("kadepAdaptif").dt.activate({ id });
		const [row] = await s.db
			.select({ userId: dtMemberships.userId })
			.from(dtMemberships)
			.where(eq(dtMemberships.id, id));
		if (!row) throw new Error("DT gedung B gagal dibuat");
		dtB = row.userId;
	});
	afterAll(() => s?.close());

	test("asas dan poin hanya diisi Kadep Adaptif, PIC, dan superadmin", async () => {
		const eventId = await kegiatan("kadepHco", { allSr: true, allDt: true });
		const isi = (role: Role) =>
			s.as(role).dt.setEventScore({ eventId, asas: "SOSIAL", poin: 15 });
		for (const role of [
			"kadepHco",
			"anggotaAdaptif",
			"anggota",
			"dt",
			"ditmawa",
		] as const)
			await expect(isi(role)).rejects.toMatchObject(FORBIDDEN);
		await aturPic(true);
		for (const role of [
			"kadepAdaptif",
			"anggotaAdaptif",
			"superadmin",
		] as const)
			await isi(role);
		await aturPic(false);
		await expect(isi("anggotaAdaptif")).rejects.toMatchObject(FORBIDDEN);
	});

	test("kegiatan yang tidak mengundang DT tidak bisa diberi poin", async () => {
		const eventId = await kegiatan("kadepHco", { allSr: true });
		await expect(
			s
				.as("kadepAdaptif")
				.dt.setEventScore({ eventId, asas: "SOSIAL", poin: 15 }),
		).rejects.toMatchObject({ code: "BAD_REQUEST" });
	});

	test("draf boleh diberi poin dan tetap bisa dihapus", async () => {
		const kelola = s.as("kadepAdaptif");
		const { eventId } = await kelola.attendance.create({
			title: "Draf uji",
			startsAt: new Date(Date.now() + 3_600_000).toISOString(),
			endsAt: new Date(Date.now() + 7_200_000).toISOString(),
			rosterCriteria: { allDt: true },
			session: { centerLat: -6.9, centerLng: 107.6 },
		});
		await kelola.dt.setEventScore({ eventId, asas: "SOSIAL", poin: 15 });
		await s
			.as("superadmin")
			.attendance.deleteDraft({ eventId, reason: "Batal dibuat" });
	});

	test("hadir menambah poin asasnya; yang tidak hadir tetap", async () => {
		const [awalA = 0, awalB = 0] = [await total(s.ids.dt), await total(dtB)];
		const eventId = await kegiatan("kadepAdaptif", { allDt: true });
		await catat(eventId, s.ids.dt);
		// Poin boleh diisi belakangan: kegiatannya sering dibuat orang lain.
		expect(await total(s.ids.dt)).toBe(awalA);
		await s
			.as("kadepAdaptif")
			.dt.setEventScore({ eventId, asas: "AKADEMIK", poin: 12 });
		expect(await total(s.ids.dt)).toBe(awalA + 12);
		expect(await total(dtB)).toBe(awalB);
		const saya = (await skor("kadepAdaptif")).find(
			(row) => row.userId === s.ids.dt,
		);
		expect(saya?.asas.AKADEMIK).toBe(12);
		await s
			.as("kadepAdaptif")
			.dt.setEventScore({ eventId, asas: null, poin: null });
		expect(await total(s.ids.dt)).toBe(awalA);
	});

	test("scan QR langsung sah, dan yang telat tetap mendapat poin penuh", async () => {
		const awal = (await total(dtB)) ?? 0;
		const eventId = await kegiatan("kadepAdaptif", { individuals: [dtB] });
		await s
			.as("kadepAdaptif")
			.dt.setEventScore({ eventId, asas: "ADAPTIF", poin: 10 });
		const [session] = await s.db
			.select({ id: attendanceSessions.id })
			.from(attendanceSessions)
			.where(eq(attendanceSessions.internalEventId, eventId));
		if (!session) throw new Error("Sesi absensi uji tidak ada");
		await s.db.insert(attendanceRecords).values({
			sessionId: session.id,
			userId: dtB,
			attendanceAt: new Date(),
			source: "QR",
			timingClass: "LATE",
			recordedByUserId: dtB,
			scanLat: -6.9,
			scanLng: 107.6,
			gpsAccuracyM: 5,
		});
		expect(await total(dtB)).toBe(awal + 10);
	});

	test("tiap triwulan dihitung sendiri", async () => {
		expect(await total(dtB)).toBeGreaterThan(0);
		// Masa uji 2020 sampai 2099, jadi hari ini selalu di triwulan pertama.
		expect(await total(dtB, 1)).toBe(await total(dtB));
		expect(await total(s.ids.dt, 2)).toBe(0);
		// Masa dtB hanya 30 hari, jadi tidak ikut diperingkat di triwulan berikutnya.
		expect(await total(dtB, 2)).toBeUndefined();
	});

	test("SR hanya melihat skor DT gedungnya; DT hanya skornya sendiri", async () => {
		const terlihat = async (role: Role) =>
			(await skor(role)).map((row) => row.userId).sort();
		expect(await terlihat("kadepAdaptif")).toEqual([s.ids.dt, dtB].sort());
		expect(await terlihat("anggota")).toEqual([s.ids.dt]);
		expect(await terlihat("anggotaB")).toEqual([dtB]);
		for (const role of ["dt", "ditmawa"] as const)
			await expect(skor(role)).rejects.toMatchObject(FORBIDDEN);
		const saya = await s.as("dt").dt.myScore({});
		expect(saya.total).toBe((await total(s.ids.dt)) ?? -1);
		expect(saya).not.toHaveProperty("peringkat");
	});

	test("leaderboard terbuka untuk semua SR dan DT dengan isi yang sama", async () => {
		const papan = async (role: Role) =>
			(await s.as(role).dt.leaderboard({})).anggota.map(
				({ saya: _saya, ...row }) => row,
			);
		const semua = await papan("kadepAdaptif");
		expect(semua).toHaveLength(2);
		for (const role of [
			"kadepHco",
			"anggotaAdaptif",
			"anggota",
			"anggotaB",
			"dt",
			"superadmin",
		] as const)
			expect(await papan(role)).toEqual(semua);
		await expect(papan("ditmawa")).rejects.toMatchObject(FORBIDDEN);
	});

	test("leaderboard hanya membuka nama, gedung, dan skor", async () => {
		const { anggota } = await s.as("dt").dt.leaderboard({});
		for (const row of anggota)
			expect(Object.keys(row).sort()).toEqual([
				"asas",
				"gedung",
				"gedungNama",
				"nama",
				"peringkat",
				"saya",
				"total",
			]);
		expect(anggota.filter((row) => row.saya)).toHaveLength(1);
		const milikSr = (await s.as("anggota").dt.leaderboard({})).anggota;
		expect(milikSr.some((row) => row.saya)).toBe(false);
	});

	test("filter gedung memeringkat ulang di gedung itu", async () => {
		const eventId = await kegiatan("kadepAdaptif", {
			individuals: [s.ids.dt],
		});
		await s
			.as("kadepAdaptif")
			.dt.setEventScore({ eventId, asas: "SOSIAL", poin: 100 });
		await catat(eventId, s.ids.dt);
		const papan = async (gedung?: string) =>
			(await s.as("dt").dt.leaderboard({ gedung })).anggota;
		expect((await papan()).map((row) => row.peringkat)).toEqual([1, 2]);
		expect(await papan("B")).toMatchObject([
			{ nama: "Budi Gedung B", gedung: "B", peringkat: 1 },
		]);
	});

	test("semua triwulan digabung dalam satu masa jabatan", async () => {
		const papan = async (triwulan?: number | "SEMUA") =>
			s.as("anggota").dt.leaderboard({ triwulan });
		const jumlah = (hasil: Awaited<ReturnType<typeof papan>>) =>
			hasil.anggota.reduce((n, row) => n + row.total, 0);
		const gabungan = await papan("SEMUA");
		const satuSatu = await Promise.all([1, 2, 3, 4].map((n) => papan(n)));
		expect(gabungan.triwulan?.nomor).toBeNull();
		expect(gabungan.triwulan?.mulai).toBe(satuSatu[0]?.triwulan?.mulai);
		expect(gabungan.triwulan?.akhir).toBe(satuSatu[3]?.triwulan?.akhir);
		expect(jumlah(gabungan)).toBeGreaterThan(0);
		expect(jumlah(gabungan)).toBe(
			satuSatu.reduce((n, hasil) => n + jumlah(hasil), 0),
		);
	});
});
