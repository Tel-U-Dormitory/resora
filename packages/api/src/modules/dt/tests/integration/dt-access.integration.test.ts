import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { attendanceExcuseUploadIntents } from "@resora/db/schema/attendance";
import { eq } from "drizzle-orm";
import {
	openScenario,
	photoBytes,
	type Role,
	type Scenario,
	TEST_DB_URL,
} from "../../../../tests/scenario.fixture";
import { addDays, jakartaDate } from "../../../../utils/date";

const FORBIDDEN = { code: "FORBIDDEN" };

describe.skipIf(!TEST_DB_URL)("Hak Dorm Team per gedung dan absensinya", () => {
	let s: Scenario;
	const hari = jakartaDate();
	let nomor = 0;
	const calon = (gedung: string) => {
		nomor += 1;
		return {
			nama: `Calon Gedung ${gedung}`,
			nim: `12022688${String(nomor).padStart(2, "0")}`,
			email: `calon${nomor}@uji.invalid`,
			gedung,
			program: "",
			periode: "Masa Uji",
			mulai: hari,
			akhir: addDays(hari, 30),
			catatan: "",
		};
	};
	const daftar = async (role: Role, gedung: string) =>
		(await s.as(role).dt.save(calon(gedung))).id;
	const aktif = async (gedung: string) => {
		const id = await daftar("kadepAdaptif", gedung);
		await s.as("kadepAdaptif").dt.activate({ id });
		return id;
	};
	const aturPic = (enabled: boolean) =>
		s.as("superadmin").identity.setAccountPermission({
			userId: s.ids.anggotaAdaptif,
			permissionCode: "DT_MANAGE",
			enabled,
		});
	/** Kegiatan yang sedang berlangsung, sesi absensinya sudah dibuka. */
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
	const catat = (role: Role, eventId: string, peserta: Role) =>
		s.as(role).attendance.manualInsert({
			eventId,
			userId: s.ids[peserta],
			reason: "Kamera rusak",
		});

	beforeAll(async () => {
		s = await openScenario("dt_access");
	});
	afterAll(() => s?.close());

	test("SR hanya melihat DT gedungnya; Kadep Adaptif melihat semuanya", async () => {
		await daftar("kadepAdaptif", "A");
		await daftar("kadepAdaptif", "B");
		const gedung = async (role: Role) =>
			[
				...new Set((await s.as(role).dt.list()).map((row) => row.gedung)),
			].sort();
		expect(await gedung("kadepAdaptif")).toEqual(["A", "B"]);
		for (const role of ["anggota", "kadepHco", "kadepRnd"] as const)
			expect(await gedung(role)).toEqual(["A"]);
		for (const role of ["anggotaAdaptif", "anggotaB"] as const)
			expect(await gedung(role)).toEqual(["B"]);
		for (const role of ["dt", "ditmawa"] as const)
			await expect(s.as(role).dt.list()).rejects.toMatchObject(FORBIDDEN);
	});

	test("SR mengurus DT gedungnya dari pendaftaran sampai dinonaktifkan", async () => {
		const kelola = s.as("anggota").dt;
		const id = await daftar("anggota", "A");
		expect((await kelola.activate({ id })).kredensial.password).toBeString();
		expect(
			(await kelola.resetPassword({ id })).kredensial.password,
		).toBeString();
		await kelola.assign({
			id,
			gedung: "A",
			program: "Pojok baca",
			alasan: "Ganti program",
		});
		await kelola.end({ id, alasan: "Mengundurkan diri" });
		await kelola.reject({
			id: await daftar("anggota", "A"),
			alasan: "Salah daftar",
		});
	});

	test("SR ditolak mengubah DT gedung lain", async () => {
		const kelola = s.as("anggota").dt;
		await expect(kelola.save(calon("B"))).rejects.toMatchObject(FORBIDDEN);
		const diCalon = await daftar("kadepAdaptif", "B");
		const alasan = "Bukan gedungnya";
		await expect(
			kelola.save({ ...calon("A"), id: diCalon }),
		).rejects.toMatchObject(FORBIDDEN);
		await expect(kelola.activate({ id: diCalon })).rejects.toMatchObject(
			FORBIDDEN,
		);
		await expect(kelola.reject({ id: diCalon, alasan })).rejects.toMatchObject(
			FORBIDDEN,
		);
		const diAktif = await aktif("B");
		await expect(
			kelola.assign({ id: diAktif, gedung: "B", program: "", alasan }),
		).rejects.toMatchObject(FORBIDDEN);
		await expect(kelola.resetPassword({ id: diAktif })).rejects.toMatchObject(
			FORBIDDEN,
		);
		await expect(kelola.end({ id: diAktif, alasan })).rejects.toMatchObject(
			FORBIDDEN,
		);
	});

	test("SR ditolak memindah, memperpanjang, dan mengarsipkan DT gedungnya", async () => {
		const kelola = s.as("anggota").dt;
		const id = await aktif("A");
		const alasan = "Uji batas hak";
		await expect(
			kelola.assign({ id, gedung: "B", program: "", alasan }),
		).rejects.toMatchObject(FORBIDDEN);
		await expect(
			kelola.extend({ id, akhir: addDays(hari, 60), alasan }),
		).rejects.toMatchObject(FORBIDDEN);
		await kelola.end({ id, alasan });
		await expect(kelola.archive({ id, alasan })).rejects.toMatchObject(
			FORBIDDEN,
		);
	});

	test("PIC mengelola semua gedung selama izinnya aktif", async () => {
		const pic = s.as("anggotaAdaptif").dt;
		const id = await aktif("A");
		const alasan = "Kebutuhan gedung";
		await aturPic(true);
		await pic.assign({ id, gedung: "B", program: "", alasan });
		await pic.assign({ id, gedung: "A", program: "", alasan });
		await aturPic(false);
		await expect(
			pic.assign({ id, gedung: "B", program: "", alasan }),
		).rejects.toMatchObject(FORBIDDEN);
	});

	test("kegiatan khusus DT hanya dibuat Kadep Adaptif, PIC, dan superadmin", async () => {
		const khususDt = { allDt: true };
		for (const role of ["kadepHco", "anggotaAdaptif", "anggota"] as const)
			await expect(kegiatan(role, khususDt)).rejects.toMatchObject(FORBIDDEN);
		await aturPic(true);
		for (const role of [
			"kadepAdaptif",
			"anggotaAdaptif",
			"superadmin",
		] as const) {
			const eventId = await kegiatan(role, khususDt);
			const qr = await s.as(role).attendance.qr({ eventId });
			expect(qr.dtImage).toBeString();
			expect(qr.srImage).toBeNull();
			await expect(
				s.as("kadepHco").attendance.qr({ eventId }),
			).rejects.toThrow();
		}
		await aturPic(false);
	});

	test("kegiatan campuran: HCO memegang QR SR, Adaptif memegang QR DT", async () => {
		const eventId = await kegiatan("kadepHco", { allSr: true, allDt: true });
		const hco = await s.as("kadepHco").attendance.qr({ eventId });
		expect(hco.srImage).toBeString();
		expect(hco.srCode).toBeString();
		expect(hco.dtImage).toBeNull();
		expect(hco.dtCode).toBeNull();
		const adaptif = await s.as("kadepAdaptif").attendance.qr({ eventId });
		expect(adaptif.dtImage).toBeString();
		expect(adaptif.srImage).toBeNull();
		await expect(
			s.as("anggotaAdaptif").attendance.qr({ eventId }),
		).rejects.toThrow();
	});

	test("input manual mengikuti pesertanya: SR oleh HCO, DT oleh Adaptif", async () => {
		const eventId = await kegiatan("kadepHco", { allSr: true, allDt: true });
		await expect(catat("kadepHco", eventId, "dt")).rejects.toMatchObject(
			FORBIDDEN,
		);
		await expect(catat("anggotaAdaptif", eventId, "dt")).rejects.toMatchObject(
			FORBIDDEN,
		);
		await expect(
			catat("kadepAdaptif", eventId, "anggota"),
		).rejects.toMatchObject(FORBIDDEN);
		const { attendanceId } = await catat("kadepAdaptif", eventId, "dt");
		const koreksi = {
			attendanceId,
			attendanceAt: new Date().toISOString(),
			reason: "Jamnya keliru",
		};
		await expect(
			s.as("kadepHco").attendance.manualCorrect(koreksi),
		).rejects.toMatchObject(FORBIDDEN);
		await s.as("kadepAdaptif").attendance.manualCorrect(koreksi);
		await catat("kadepHco", eventId, "anggota");
		const peserta = async (role: Role) =>
			(await s.as(role).attendance.recap({ eventId })).participants;
		expect(
			(await peserta("kadepAdaptif")).every((row) => row.positionCode === "DT"),
		).toBe(true);
		// Undangan "semua DT" juga memuat DT yang diaktifkan tes sebelumnya.
		const dilihatHco = await peserta("kadepHco");
		expect(dilihatHco.map((row) => row.userId)).toContain(s.ids.dt);
		for (const row of dilihatHco)
			expect(row.canManual).toBe(row.positionCode !== "DT");
	});

	test("PIC mencatat hadir DT selama izinnya aktif", async () => {
		const eventId = await kegiatan("kadepAdaptif", { allDt: true });
		await aturPic(true);
		await catat("anggotaAdaptif", eventId, "dt");
		await aturPic(false);
		await expect(
			s.as("anggotaAdaptif").attendance.recap({ eventId }),
		).rejects.toMatchObject(FORBIDDEN);
	});

	test("izin DT diajukan DT, lalu diputuskan Adaptif, bukan HCO", async () => {
		const eventId = await kegiatan("kadepHco", { allSr: true, allDt: true });
		const ajukan = async (role: Role) => {
			const saya = s.as(role).attendance;
			const { uploadIntentId } = await saya.excuseUploadIntent({
				contentType: "image/jpeg",
			});
			const [unggahan] = await s.db
				.select()
				.from(attendanceExcuseUploadIntents)
				.where(eq(attendanceExcuseUploadIntents.id, uploadIntentId));
			await s.storage.putPrivateObject(
				String(unggahan?.temporaryObjectKey),
				await photoBytes(),
				"image/jpeg",
			);
			const { mediaId } = await saya.completeExcuseUpload({ uploadIntentId });
			return saya.submitExcuseRequest({
				eventId,
				excuseKind: "ABSENT_NON_5K",
				reason: "Ada urusan",
				mediaIds: [mediaId],
			});
		};
		const izinDt = await ajukan("dt");
		const izinSr = await ajukan("anggota");
		const daftar = async (role: Role) =>
			(await s.as(role).attendance.listEventExcuseRequests({ eventId })).map(
				(row) => row.id,
			);
		expect(await daftar("kadepAdaptif")).toEqual([izinDt.id]);
		expect(await daftar("kadepHco")).toEqual([izinSr.id]);
		const setujui = (role: Role, excuseId: string) =>
			s
				.as(role)
				.attendance.reviewExcuseRequest({ excuseId, decision: "APPROVED" });
		await expect(setujui("kadepHco", izinDt.id)).rejects.toMatchObject(
			FORBIDDEN,
		);
		await expect(setujui("kadepAdaptif", izinSr.id)).rejects.toMatchObject(
			FORBIDDEN,
		);
		await setujui("kadepAdaptif", izinDt.id);
		expect(
			(await s.as("dt").attendance.listMyExcuseRequests()).map(
				(row) => row.status,
			),
		).toEqual(["APPROVED"]);
	});
});
