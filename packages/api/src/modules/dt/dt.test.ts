import { expect, test } from "bun:test";
import { isDtScopedCriteria } from "../events/events.public";
import { dtState, saveCandidateSchema } from "./dt.contracts";

test("masa DT habis sehari setelah tanggal akhirnya", () => {
	const aktif = { status: "ACTIVE", endsOn: "2026-06-30", endedAt: null };
	expect(dtState(aktif, "2026-06-30")).toBe("AKTIF");
	expect(dtState(aktif, "2026-07-01")).toBe("HABIS");
});

test("arsip tetap menunjukkan keadaan terakhirnya", () => {
	const arsip = { status: "ARCHIVED", endsOn: null };
	expect(dtState({ ...arsip, endedAt: new Date() })).toBe("BERAKHIR");
	expect(dtState({ ...arsip, endedAt: null })).toBe("DITOLAK");
	expect(dtState({ ...arsip, status: "CANDIDATE", endedAt: null })).toBe(
		"CALON",
	);
});

test("calon DT: email dirapikan, NIM angka, tanpa isian selundupan", () => {
	const calon = {
		nama: "Calon Dorm",
		nim: "1202269988",
		email: " Calon@Uji.invalid ",
		gedung: "A",
		program: "",
		periode: "Masa Uji",
		mulai: "2026-01-01",
		akhir: "2026-06-30",
		catatan: "",
	};
	expect(saveCandidateSchema.parse(calon).email).toBe("calon@uji.invalid");
	expect(saveCandidateSchema.safeParse({ ...calon, nim: "12a" }).success).toBe(
		false,
	);
	expect(
		saveCandidateSchema.safeParse({ ...calon, status: "ACTIVE" }).success,
	).toBe(false);
});

test("kegiatan khusus DT hanya bila semua undangannya anggota DT", () => {
	const kosong = {
		allSr: false,
		allDt: false,
		departments: [],
		inti: false,
		kadep: false,
		individuals: [],
		include: [],
	};
	const dt = new Set(["dt-1"]);
	const khusus = (ubah: object, konteks = "SR") =>
		isDtScopedCriteria({ ...kosong, ...ubah }, konteks, dt);
	expect(khusus({ allDt: true })).toBe(true);
	expect(khusus({ individuals: ["dt-1"] })).toBe(true);
	expect(khusus({ allDt: true, allSr: true })).toBe(false);
	expect(khusus({ allDt: true, include: ["sr-1"] })).toBe(false);
	expect(khusus({ allDt: true }, "COMMITTEE")).toBe(false);
});
