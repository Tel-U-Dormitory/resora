import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
	openScenario,
	photo,
	type Scenario,
	TEST_DB_URL,
} from "../../../../tests/scenario.fixture";

describe.skipIf(!TEST_DB_URL)("peserta luar di database uji", () => {
	let s: Scenario;
	const jam = (n: number) => new Date(Date.now() + n * 3_600_000).toISOString();
	const peserta = (n: number) => ({
		nama: `Tamu Uji ${n}`,
		nim: `99000000${n}`,
		email: `tamu${n}@uji.invalid`,
		wa: "",
	});
	beforeAll(async () => {
		s = await openScenario("guest_event");
	});
	afterAll(() => s?.close());
	const acara = async () => {
		const [found] = await s.as("kadepSosial").guestEvent.list();
		if (!found) throw new Error("Acara tidak ada");
		return found;
	};

	test("acara dibuat dan tampil di tautan publik", async () => {
		await s.as("kadepSosial").guestEvent.save({
			judul: "Donor darah asrama",
			keterangan: "Terbuka untuk umum",
			lokasi: "Aula",
			poster: [{ url: await photo() }],
			mulai: jam(-1),
			selesai: jam(3),
			buka: jam(-24),
			tutup: jam(2),
			kuota: 2,
		});
		const { token } = await acara();
		const publik = await s.visitor.guestEvent.publicEvent({ token });
		expect(JSON.stringify(publik)).toContain("Donor darah asrama");
		expect(JSON.stringify(publik)).not.toContain(s.ids.kadepSosial);
	});

	test("pendaftaran menolak data ganda dan berhenti saat penuh", async () => {
		const { token } = await acara();
		const daftar = (n: number, perangkat = `perangkat-${n}`) =>
			s.visitor.guestEvent.register({ token, perangkat, ...peserta(n) });
		await daftar(1);
		await expect(
			s.visitor.guestEvent.register({
				token,
				perangkat: "perangkat-lain",
				...peserta(3),
				email: "TAMU1@uji.invalid",
			}),
		).rejects.toMatchObject({ message: "EMAIL_SUDAH_ADA" });
		await daftar(2);
		await expect(daftar(3)).rejects.toBeDefined();
	});

	test("kehadiran dipindai sekali dan dapat dikoreksi dengan alasan", async () => {
		const kelola = s.as("kadepSosial").guestEvent;
		const { id: acaraId } = await acara();
		const isi = { acaraId, isi: "tamu1@uji.invalid", cara: "EMAIL" as const };
		await kelola.scan(isi);
		const hadir = async () =>
			(await acara()).peserta.filter((row) => row.hadir).length;
		expect(await hadir()).toBe(1);
		await kelola.scan(isi).catch(() => null);
		expect(await hadir()).toBe(1);
		const tamu = (await acara()).peserta.find((row) => row.hadir);
		await kelola.correctAttendance({
			id: tamu?.id ?? "",
			hadir: false,
			alasan: "Salah orang",
		});
		expect(await hadir()).toBe(0);
	});

	test("tanpa hak tidak bisa mengelola; acara batal menutup pendaftaran", async () => {
		const { id, token } = await acara();
		await expect(
			s.as("anggotaB").guestEvent.cancelEvent({ id, alasan: "Iseng" }),
		).rejects.toMatchObject({ code: "FORBIDDEN" });
		await s
			.as("kadepSosial")
			.guestEvent.cancelEvent({ id, alasan: "Cuaca buruk" });
		await expect(
			s.visitor.guestEvent.register({
				token,
				perangkat: "perangkat-9",
				...peserta(9),
			}),
		).rejects.toBeDefined();
	});
});
