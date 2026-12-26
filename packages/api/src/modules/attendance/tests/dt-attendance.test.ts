import { expect, test } from "bun:test";
import { rosterSchema } from "../../events/event.inputs";
import { manualCorrect, manualInsert } from "../manual-attendance";
import { auditHistory, recap } from "../reporting";
import { fixture } from "./fixtures/reporting";

const FORBIDDEN = { code: "FORBIDDEN" };

/** Pelaku dengan departemen dan jabatan tertentu; `hasGrant` berarti memegang izin tambahan. */
function sebagai(
	departmentCode: string,
	positionCode: string,
	{ hasGrant = false, peserta = "DT" } = {},
) {
	const f = fixture();
	Object.assign(f.identity, { departmentCode, positionCode });
	Object.assign(f.state, {
		operatorPosition: positionCode,
		participantPosition: peserta,
		hasGrant,
	});
	const audit = { eventId: f.event.id, userId: f.input.userId };
	return {
		...f,
		catat: () => manualInsert(f.db, f.identity, f.input),
		koreksi: () => {
			f.state.record = { ...f.original };
			return manualCorrect(f.db, f.identity, f.correction);
		},
		audit: () => auditHistory(f.db, f.identity, audit),
		recap: () => recap(f.db, f.identity, f.event.id),
	};
}

test("absensi DT dicatat, dikoreksi, dan diaudit Kadep Adaptif dan PIC", async () => {
	for (const f of [
		sebagai("ADAPTIF", "KADEP"),
		sebagai("ADAPTIF", "ANGGOTA", { hasGrant: true }),
	]) {
		await f.catat();
		await f.koreksi();
		expect((await f.audit()).items).toHaveLength(2);
	}
});

test("absensi DT ditolak untuk HCO, anggota Adaptif biasa, dan SR lain", async () => {
	for (const f of [
		sebagai("HCO", "KADEP"),
		sebagai("HCO", "ANGGOTA", { hasGrant: true }),
		sebagai("ADAPTIF", "ANGGOTA"),
		sebagai("RND", "KADEP"),
	]) {
		await expect(f.catat()).rejects.toThrow("MANUAL_ACCESS_REQUIRED");
		await expect(f.koreksi()).rejects.toThrow("MANUAL_ACCESS_REQUIRED");
		await expect(f.audit()).rejects.toMatchObject(FORBIDDEN);
		expect(f.state.audits).toHaveLength(0);
	}
});

test("absensi SR tetap milik HCO, bukan Adaptif", async () => {
	const peserta = "ANGGOTA";
	await sebagai("HCO", "KADEP", { peserta }).catat();
	await sebagai("HCO", "ANGGOTA", { peserta, hasGrant: true }).catat();
	for (const f of [
		sebagai("ADAPTIF", "KADEP", { peserta }),
		sebagai("ADAPTIF", "ANGGOTA", { peserta, hasGrant: true }),
	]) {
		await expect(f.catat()).rejects.toThrow("MANUAL_ACCESS_REQUIRED");
		await expect(f.koreksi()).rejects.toThrow("MANUAL_ACCESS_REQUIRED");
		await expect(f.audit()).rejects.toMatchObject(FORBIDDEN);
	}
});

const undangan = ["ANGGOTA", "DT"].map((positionCode) => ({
	participant: {
		userId: `synthetic-${positionCode}`,
		nim: "0000000002",
		name: positionCode,
		departmentCode: "ADAPTIF",
		positionCode,
		buildingCode: "A",
		buildingName: "Gedung A",
	},
	record: null,
}));

test("rekap campuran: Adaptif hanya melihat DT, HCO melihat semua tetapi hanya mengubah SR", async () => {
	const adaptif = sebagai("ADAPTIF", "KADEP");
	adaptif.state.reports = undangan;
	const milikAdaptif = await adaptif.recap();
	expect(
		milikAdaptif.participants.map((row) => [row.positionCode, row.canManual]),
	).toEqual([["DT", true]]);
	expect(milikAdaptif.counts.invited).toBe(1);

	const hco = sebagai("HCO", "KADEP");
	hco.state.reports = undangan;
	expect(
		(await hco.recap()).participants.map((row) => [
			row.positionCode,
			row.canManual,
		]),
	).toEqual([
		["ANGGOTA", true],
		["DT", false],
	]);
});

test("rekap Adaptif ditolak bila tidak ada DT atau kegiatannya disembunyikan", async () => {
	const tanpaDt = sebagai("ADAPTIF", "KADEP");
	tanpaDt.state.reports = undangan.slice(0, 1);
	await expect(tanpaDt.recap()).rejects.toMatchObject(FORBIDDEN);
	const tersembunyi = sebagai("ADAPTIF", "KADEP");
	tersembunyi.state.reports = undangan;
	tersembunyi.event.visibility = "HIDDEN";
	await expect(tersembunyi.recap()).rejects.toMatchObject(FORBIDDEN);
});

test("rekap kegiatan khusus DT tertutup untuk HCO", async () => {
	for (const [departemen, boleh] of [
		["HCO", false],
		["ADAPTIF", true],
	] as const) {
		const f = sebagai(departemen, "KADEP");
		f.event.rosterCriteria = rosterSchema.parse({ allDt: true });
		f.state.reports = undangan.slice(1);
		if (boleh) expect((await f.recap()).participants).toHaveLength(1);
		else await expect(f.recap()).rejects.toMatchObject(FORBIDDEN);
	}
});
