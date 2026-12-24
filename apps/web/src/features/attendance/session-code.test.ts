import { describe, expect, test } from "bun:test";
import { codeRefetchMs } from "./session-code";

describe("jeda ambil kode kehadiran", () => {
	const now = Date.parse("2026-01-01T00:00:00Z");
	const dalam = (ms: number) => new Date(now + ms).toISOString();

	test("tepat setelah kode berganti", () => {
		expect(codeRefetchMs(dalam(20_000), now)).toBe(20_300);
		expect(codeRefetchMs(dalam(100), now)).toBe(1_000);
		expect(codeRefetchMs(dalam(600_000), now)).toBe(60_000);
	});

	test("kode tanpa batas atau sudah lewat tidak diambil tiap detik", () => {
		expect(codeRefetchMs(null, now)).toBe(30_000);
		expect(codeRefetchMs(dalam(0), now)).toBe(5_000);
		expect(codeRefetchMs(dalam(-90_000), now)).toBe(5_000);
	});
});
