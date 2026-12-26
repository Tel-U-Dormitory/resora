import { expect, test } from "bun:test";
import { leaderboardSchema, setEventScoreSchema } from "./dt.contracts";
import { rankScores, type ScoredEvent, scoreAttendance } from "./dt-score";

const kegiatan = (ubah: Partial<ScoredEvent> = {}): ScoredEvent => ({
	eventId: crypto.randomUUID(),
	judul: "Kegiatan uji",
	asas: "ADAPTIF",
	poin: 10,
	peran: "PESERTA",
	hadir: true,
	...ubah,
});

test("poin kegiatan yang dihadiri masuk ke asasnya dan ke total", () => {
	const skor = scoreAttendance([
		kegiatan({ asas: "ADAPTIF", poin: 10 }),
		kegiatan({ asas: "ADAPTIF", poin: 5 }),
		kegiatan({ asas: "SOSIAL", poin: 15 }),
		kegiatan({ asas: "SPIRITUAL", poin: 20 }),
	]);
	expect(skor.asas).toEqual({
		ADAPTIF: 15,
		SOSIAL: 15,
		AKADEMIK: 0,
		SPIRITUAL: 20,
	});
	expect(skor.total).toBe(50);
});

test("tidak hadir, termasuk karena izin, mendapat 0", () => {
	expect(scoreAttendance([kegiatan({ hadir: false })]).total).toBe(0);
});

test("kegiatan tanpa asas dan poin tidak dihitung", () => {
	const skor = scoreAttendance([kegiatan({ asas: null, poin: null })]);
	expect(skor.total).toBe(0);
	expect(skor.kegiatan).toEqual([]);
});

test("panitia dan peserta mendapat poin yang sama, perannya tetap tercatat", () => {
	const panitia = scoreAttendance([kegiatan({ peran: "PANITIA" })]);
	const peserta = scoreAttendance([kegiatan({ peran: "PESERTA" })]);
	expect(panitia.total).toBe(peserta.total);
	expect(panitia.kegiatan[0]?.peran).toBe("PANITIA");
	expect(peserta.kegiatan[0]?.peran).toBe("PESERTA");
});

test("rincian menyebut setiap kegiatan yang dinilai, hadir atau tidak", () => {
	const { kegiatan: rincian } = scoreAttendance([
		kegiatan({ judul: "Dorm Cleaning", poin: 10 }),
		kegiatan({ judul: "Bakti sosial", poin: 15, hadir: false }),
	]);
	expect(rincian.map(({ judul, didapat }) => [judul, didapat])).toEqual([
		["Dorm Cleaning", 10],
		["Bakti sosial", 0],
	]);
});

test("peringkat dari total tertinggi; nilai sama berbagi peringkat", () => {
	const hasil = rankScores([
		{ nama: "Citra", total: 10 },
		{ nama: "Budi", total: 30 },
		{ nama: "Andi", total: 30 },
		{ nama: "Dewi", total: 0 },
	]);
	expect(hasil.map(({ nama, peringkat }) => [nama, peringkat])).toEqual([
		["Andi", 1],
		["Budi", 1],
		["Citra", 3],
		// Belum punya poin berarti belum berperingkat, bukan juru kunci.
		["Dewi", null],
	]);
});

test("asas dan poin diisi berdua atau dikosongkan berdua", () => {
	const eventId = crypto.randomUUID();
	const sah = (asas: unknown, poin: unknown) =>
		setEventScoreSchema.safeParse({ eventId, asas, poin }).success;
	for (const asas of ["ADAPTIF", "SOSIAL", "AKADEMIK", "SPIRITUAL"])
		expect(sah(asas, 10)).toBe(true);
	expect(sah(null, null)).toBe(true);
	expect(sah("SOSIAL", null)).toBe(false);
	expect(sah(null, 10)).toBe(false);
	expect(sah("HCO", 10)).toBe(false);
	for (const poin of [0, -5, 2.5, 101]) expect(sah("SOSIAL", poin)).toBe(false);
});

test("leaderboard menerima triwulan 1 sampai 4 atau semuanya", () => {
	const sah = (triwulan: unknown) =>
		leaderboardSchema.safeParse({ triwulan }).success;
	for (const triwulan of [undefined, 1, 4, "SEMUA"])
		expect(sah(triwulan)).toBe(true);
	for (const triwulan of [0, 5, 1.5, "1"]) expect(sah(triwulan)).toBe(false);
});
